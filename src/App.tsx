import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Globe,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  CartItem,
  CatalogPayload,
  Language,
  Order,
  Product,
  SectionKey,
  UserProfile,
} from './types/store';
import {
  DEFAULT_BANNERS,
  DEFAULT_CATEGORIES,
  DEFAULT_COUPONS,
  DEFAULT_PRODUCTS,
  DEFAULT_REVIEWS,
  DEFAULT_SETTINGS,
} from './data/seedData';
import {
  auth,
  cancelFirestoreOrder,
  checkGoogleRedirectResult,
  fetchUserOrdersFromFirestore,
  fetchUserProfileFromFirestore,
  saveUserProfileToFirestore,
  signInWithGoogle,
  signOutFirebase,
  syncOrderToFirestore,
} from './lib/firebase';
import { TRANSLATIONS } from './lib/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SafeImage } from './components/SafeImage';
import { StorefrontView } from './components/StorefrontView';
import { ProductDetailView } from './components/ProductDetailView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { TrackOrderView } from './components/TrackOrderView';
import { AccountView } from './components/AccountView';
import { CompareModal, WishlistDrawer } from './components/CompareAndWishlistModals';
import { AdminDashboard } from './components/admin/AdminDashboard';

type AppRoute = 'home' | 'shop' | 'product' | 'checkout' | 'track' | 'account' | 'admin';

const CACHE_KEY = 'sj_sports_catalog_v1';
const CART_KEY = 'sj_sports_cart_v1';
const WISHLIST_KEY = 'sj_sports_wishlist_v1';
const RECENT_KEY = 'sj_sports_recent_v1';

const FALLBACK_CATALOG: CatalogPayload = {
  version: 1,
  products: DEFAULT_PRODUCTS,
  categories: DEFAULT_CATEGORIES,
  banners: DEFAULT_BANNERS,
  settings: DEFAULT_SETTINGS,
  reviews: DEFAULT_REVIEWS,
  coupons: DEFAULT_COUPONS,
};

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [catalog, setCatalog] = useState<CatalogPayload>(() =>
    readLocalJson<CatalogPayload>(CACHE_KEY, FALLBACK_CATALOG)
  );
  const [lang, setLang] = useState<Language>(
    () => catalog.settings?.defaultLang || 'bn'
  );
  const [route, setRoute] = useState<AppRoute>(() => {
    const h = window.location.hash.toLowerCase();
    if (h.startsWith('#track')) return 'track';
    if (h.startsWith('#admin')) return 'admin';
    return 'home';
  });
  const [trackPrefillId, setTrackPrefillId] = useState('');

  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSection, setSelectedSection] = useState<SectionKey | 'all'>('all');

  const [cart, setCart] = useState<CartItem[]>(() => readLocalJson<CartItem[]>(CART_KEY, []));
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() =>
    readLocalJson<string[]>(WISHLIST_KEY, [])
  );
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    readLocalJson<string[]>(RECENT_KEY, [])
  );

  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Firebase Customer Auth
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [fbToken, setFbToken] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);

  // Secret footer click counter for Admin login trigger
  const secretClickRef = useRef<{ count: number; last: number }>({ count: 0, last: 0 });

  const showAppToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 3000);
  }, []);

  const fetchLatestCatalog = useCallback(async () => {
    try {
      const resp = await fetch('/api/catalog', { cache: 'no-store' });
      const data = resp.ok
        ? ((await resp.json()) as CatalogPayload)
        : ((await (await fetch('/catalog.json', { cache: 'no-store' })).json()) as CatalogPayload);
      if (data && Array.isArray(data.products)) {
        setCatalog(data);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(data));
        } catch {
          // ignore storage quota errors
        }
      }
    } catch {
      // keep cached/fallback catalog
    }
  }, []);

  // Initial sync + real-time SSE cross-device sync
  useEffect(() => {
    void fetchLatestCatalog();
    const es = new EventSource('/api/events');
    es.addEventListener('catalog_updated', () => {
      void fetchLatestCatalog();
    });
    return () => es.close();
  }, [fetchLatestCatalog]);

  // Hash navigation listener (#track, #admin)
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash;
      if (h.toLowerCase().startsWith('#track')) {
        const parts = h.split('=');
        if (parts[1]) setTrackPrefillId(parts[1]);
        setRoute('track');
      } else if (h.toLowerCase().startsWith('#admin')) {
        setRoute('admin');
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Persist cart/wishlist/recent locally
  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlistIds));
    } catch {}
  }, [wishlistIds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentIds));
    } catch {}
  }, [recentIds]);

  // Sync dynamic document title & favicon
  useEffect(() => {
    if (catalog.settings?.brandName) {
      document.title = `${catalog.settings.brandName} — Modern Fashion & Athletic Apparel`;
    }
  }, [catalog.settings?.brandName]);

  // Firebase Auth listener & mobile redirect completion
  useEffect(() => {
    void checkGoogleRedirectResult();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFbUser(u);
      if (u) {
        const token = await u.getIdToken();
        setFbToken(token);
        const prof = await fetchUserProfileFromFirestore(u.uid).catch(() => null);
        if (prof) setUserProfile(prof);
        try {
          const resp = await fetch('/api/orders/my', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (resp.ok) {
            const json = (await resp.json()) as { orders: Order[] };
            setCustomerOrders(json.orders || []);
          } else {
            const fsOrders = await fetchUserOrdersFromFirestore(u.uid).catch(() => []);
            setCustomerOrders(fsOrders);
          }
        } catch {
          // ignore
        }
      } else {
        setFbToken(null);
        setUserProfile(null);
        setCustomerOrders([]);
      }
    });
    return unsub;
  }, []);

  const t = TRANSLATIONS[lang];
  const { settings, products, categories, banners, reviews } = catalog;

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId]
  );

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const compareProducts = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  const recentlyViewedProducts = useMemo(
    () =>
      recentIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [products, recentIds]
  );

  const openProduct = (prod: Product) => {
    setSelectedProductId(prod.id);
    setRecentIds((prev) => [prod.id, ...prev.filter((id) => id !== prod.id)].slice(0, 8));
    setRoute('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addCartItems = (newItems: CartItem[], openCheckout = false) => {
    setCart((prev) => {
      const next = [...prev];
      for (const incoming of newItems) {
        const idx = next.findIndex((c) => c.id === incoming.id);
        if (idx >= 0) {
          next[idx] = { ...next[idx], qty: next[idx].qty + incoming.qty };
        } else {
          next.push(incoming);
        }
      }
      return next;
    });
    if (openCheckout) {
      setCartOpen(false);
      setRoute('checkout');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setCartOpen(true);
    }
  };

  const handleQuickAdd = (prod: Product) => {
    const unitPrice = prod.salePrice > 0 ? prod.salePrice : prod.regularPrice;
    addCartItems(
      [
        {
          id: `${prod.id}-${prod.images[0]?.colorName || 'Standard'}-${prod.sizes[0] || 'M'}`,
          productId: prod.id,
          nameBn: prod.nameBn,
          nameEn: prod.nameEn,
          image: prod.images[0]?.url || '',
          colorName: prod.images[0]?.colorName || prod.colors[0] || 'Standard',
          size: prod.sizes[0] || 'M',
          qty: 1,
          unitPrice,
          regularPrice: prod.regularPrice,
          sku: prod.sku,
        },
      ],
      false
    );
  };

  const toggleWishlist = (id: string) => {
    setWishlistIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleCompare = (prod: Product) => {
    setCompareIds((prev) => {
      if (prev.includes(prod.id)) return prev.filter((x) => x !== prod.id);
      if (prev.length >= 3) {
        return [...prev.slice(1), prod.id];
      }
      return [...prev, prod.id];
    });
  };

  const handleSecretFooterClick = () => {
    const now = Date.now();
    if (now - secretClickRef.current.last > 2500) {
      secretClickRef.current = { count: 1, last: now };
    } else {
      secretClickRef.current = { count: secretClickRef.current.count + 1, last: now };
    }
    if (secretClickRef.current.count >= 3) {
      secretClickRef.current.count = 0;
      setRoute('admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const safeHref = (raw?: string): string => {
    const s = String(raw || '').trim();
    if (!s) return '#';
    if (/^https?:\/\//i.test(s)) return s;
    return '#';
  };

  const waClean =
    (settings.socialConfig?.whatsapp || '8801604703820').replace(/[^\d]/g, '') || '8801604703820';
  const waHref = `https://wa.me/${waClean}`;
  const fbHref = safeHref(
    settings.socialConfig?.facebook ||
      'https://www.facebook.com/profile.php?id=61582416454164'
  );
  const ytHref = safeHref(
    settings.socialConfig?.youtube || 'https://youtube.com/@msfashion20?si=FQeeDNKdNXFfzoZb'
  );
  const ttHref = safeHref(
    settings.socialConfig?.tiktok ||
      'https://www.tiktok.com/@msafashion20?_r=1&_t=ZS-9C3VcqcfDwy'
  );
  const bkashNum = settings.paymentConfig?.bkash?.accountNumber || '01789637029';
  const nagadNum = settings.paymentConfig?.nagad?.accountNumber || '01604703820';

  const copyPaymentNumber = (label: string, num: string) => {
    if (!num) return;
    navigator.clipboard
      ?.writeText(num)
      .then(() =>
        showAppToast(lang === 'bn' ? `${label} নম্বর কপি হয়েছে: ${num}` : `${label} copied: ${num}`)
      )
      .catch(() => showAppToast(`${label}: ${num}`));
  };

  const totalCartCount = cart.reduce((s, c) => s + c.qty, 0);

  if (route === 'admin') {
    return (
      <ErrorBoundary>
        <AdminDashboard
          lang={lang}
          onExitAdmin={() => {
            if (window.location.hash === '#admin') {
              window.history.replaceState(null, '', window.location.pathname);
            }
            setRoute('home');
          }}
          onCatalogMutated={() => void fetchLatestCatalog()}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111827]">
        {/* Slim Dismissible Announcement Bar */}
        {announcementVisible && (settings.announcementBn || settings.announcementEn) && (
          <div className="bg-neutral-900 text-white text-xs py-2 px-4 flex items-center justify-center relative">
            <p className="font-medium text-center pr-6 truncate">
              {lang === 'bn' ? settings.announcementBn : settings.announcementEn}
            </p>
            <button
              type="button"
              onClick={() => setAnnouncementVisible(false)}
              aria-label="Dismiss announcement"
              className="absolute right-3 p-1 text-neutral-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Strict 3-Zone Top Bar Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            {/* Zone 1: Brand Title */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-2 -ml-2 text-neutral-700 hover:text-neutral-900"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setRoute('home')}
                className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
              >
                <SafeImage
                  src={settings.logoUrl}
                  alt={settings.brandName}
                  className="h-8 w-8 rounded object-contain shrink-0"
                />
                <span className="font-display text-lg font-bold tracking-tight text-neutral-900 whitespace-nowrap">
                  {settings.brandName}
                </span>
              </button>
            </div>

            {/* Zone 2: 5 Clean Single-Line Nav Links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-600">
              <button
                type="button"
                onClick={() => setRoute('home')}
                className={`hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 ${
                  route === 'home' ? 'text-neutral-900 underline underline-offset-4' : ''
                }`}
              >
                {t.home}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedSection('all');
                  setRoute('shop');
                }}
                className={`hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 ${
                  route === 'shop' ? 'text-neutral-900 underline underline-offset-4' : ''
                }`}
              >
                {t.shop}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoute('home');
                  setTimeout(() => window.scrollTo({ top: 460, behavior: 'smooth' }), 60);
                }}
                className="hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0"
              >
                {t.categories}
              </button>
              <button
                type="button"
                onClick={() => setRoute('track')}
                className={`hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 ${
                  route === 'track' ? 'text-neutral-900 underline underline-offset-4' : ''
                }`}
              >
                {t.trackOrder}
              </button>
              <button
                type="button"
                onClick={() => setRoute('account')}
                className={`hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 ${
                  route === 'account' ? 'text-neutral-900 underline underline-offset-4' : ''
                }`}
              >
                {t.account}
              </button>
            </nav>

            {/* Zone 3: 1 Primary Action (Bag) */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="px-4 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="tabular-nums">
                  {t.cart} ({totalCartCount})
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Storefront Utility Strip: Search, Bilingual Toggle, Wishlist, Compare */}
        {route !== 'checkout' && (
          <div className="bg-white border-b border-neutral-200/80">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setRoute('shop');
                }}
                className="relative flex-1 min-w-[200px] max-w-md"
              >
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (route === 'home' && e.target.value.trim()) {
                      setRoute('shop');
                    }
                  }}
                  placeholder={t.searchPlaceholder}
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-none focus:bg-white focus:border-neutral-900"
                />
              </form>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                  className="px-3 py-1.5 text-xs font-semibold border border-neutral-200 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWishlistOpen(true)}
                  className="px-3 py-1.5 text-xs font-semibold border border-neutral-200 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums"
                >
                  <Heart className="w-3.5 h-3.5" />
                  <span>{wishlistIds.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="px-3 py-1.5 text-xs font-semibold border border-neutral-200 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>
                    {t.compare} ({compareIds.length}/3)
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1">
          {(route === 'home' || route === 'shop') && (
            <StorefrontView
              mode={route}
              products={products}
              categories={categories}
              banners={banners}
              reviews={reviews}
              recentlyViewed={recentlyViewedProducts}
              settings={settings}
              lang={lang}
              wishlistIds={wishlistIds}
              compareIds={compareIds}
              searchQuery={searchQuery}
              selectedCategory={selectedCategory}
              selectedSection={selectedSection}
              onSearchChange={setSearchQuery}
              onSelectCategory={(slug) => setSelectedCategory(slug)}
              onSelectSection={(sec) => setSelectedSection(sec)}
              onGoShop={(opts) => {
                setSelectedCategory(opts?.category || 'all');
                setSelectedSection(opts?.section || 'all');
                setRoute('shop');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenProduct={openProduct}
              onToggleWishlist={toggleWishlist}
              onToggleCompare={toggleCompare}
              onQuickAdd={handleQuickAdd}
              onSubscribeNewsletter={async (email) => {
                await fetch('/api/newsletter', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ email }),
                });
              }}
            />
          )}

          {route === 'product' && selectedProduct && (
            <ProductDetailView
              product={selectedProduct}
              categories={categories}
              reviews={reviews}
              lang={lang}
              whatsappNumber={settings.socialConfig.whatsapp}
              isWishlisted={wishlistIds.includes(selectedProduct.id)}
              currentUserName={fbUser?.displayName || ''}
              currentUserId={fbUser?.uid || 'guest'}
              onBack={() => setRoute('shop')}
              onToggleWishlist={toggleWishlist}
              onAddVariantsToCart={addCartItems}
              onSubmitReview={async (productId, authorName, rating, comment) => {
                await fetch('/api/reviews', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    productId,
                    authorName,
                    rating,
                    comment,
                    userId: fbUser?.uid || 'customer',
                  }),
                });
              }}
            />
          )}

          {route === 'checkout' && (
            <CheckoutView
              items={cart}
              settings={settings}
              lang={lang}
              userProfile={userProfile}
              firebaseIdToken={fbToken}
              onBack={() => setRoute('shop')}
              onOrderSuccess={(ord) => {
                setCart([]);
                setCustomerOrders((prev) => [ord, ...prev]);
                if (fbUser) {
                  void syncOrderToFirestore(ord).catch(() => {});
                }
              }}
              onTrackOrder={(orderId) => {
                setTrackPrefillId(orderId);
                setRoute('track');
              }}
            />
          )}

          {route === 'track' && (
            <TrackOrderView initialOrderId={trackPrefillId} lang={lang} />
          )}

          {route === 'account' && (
            <AccountView
              user={fbUser}
              profile={userProfile}
              orders={customerOrders}
              lang={lang}
              onSignIn={async () => {
                await signInWithGoogle();
              }}
              onSignOut={async () => {
                await signOutFirebase();
              }}
              onSaveProfile={async (prof) => {
                setUserProfile(prof);
                await saveUserProfileToFirestore(prof);
              }}
              onCancelOrder={async (orderId) => {
                if (fbToken) {
                  await fetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${fbToken}` },
                  });
                }
                await cancelFirestoreOrder(orderId).catch(() => {});
                setCustomerOrders((prev) =>
                  prev.map((o) => (o.orderId === orderId ? { ...o, status: 'cancelled' } : o))
                );
              }}
              onTrackOrder={(orderId) => {
                setTrackPrefillId(orderId);
                setRoute('track');
              }}
            />
          )}
        </main>

        {/* Footer with Secret Logo Click Admin Trigger */}
        <footer className="bg-white border-t border-neutral-200 mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleSecretFooterClick}
                title="SJ Sports (Triple-click for Admin)"
                className="flex items-center gap-2.5 text-left"
              >
                <SafeImage
                  src={settings.logoUrl}
                  alt={settings.brandName}
                  className="h-9 w-9 rounded object-contain"
                />
                <span className="font-display text-lg font-bold text-neutral-900">
                  {settings.brandName}
                </span>
              </button>
              <p className="text-xs text-neutral-500 leading-relaxed">
                {lang === 'bn'
                  ? 'বাংলাদেশের আধুনিক অ্যাথলেটিক ও মিনিমালিস্ট ফ্যাশন ব্র্যান্ড। ৬৪ জেলায় দ্রুত হোম ডেলিভারি।'
                  : 'Modern athletic & minimalist fashion apparel crafted in Bangladesh with 64-district delivery.'}
              </p>
            </div>

            <div className="space-y-2 text-sm">
              <h3 className="font-semibold text-neutral-900">{t.shop}</h3>
              <ul className="space-y-1.5 text-xs text-neutral-600">
                {categories.map((c) => (
                  <li key={c.slug}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(c.slug);
                        setSelectedSection('all');
                        setRoute('shop');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="hover:text-neutral-900"
                    >
                      {lang === 'bn' ? c.nameBn : c.nameEn}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 text-sm">
              <h3 className="font-semibold text-neutral-900">
                {lang === 'bn' ? 'গ্রাহক সেবা' : 'Customer Care'}
              </h3>
              <ul className="space-y-1.5 text-xs text-neutral-600">
                <li>
                  <button
                    type="button"
                    onClick={() => setRoute('track')}
                    className="hover:text-neutral-900"
                  >
                    {t.trackOrder}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setRoute('account')}
                    className="hover:text-neutral-900"
                  >
                    {t.account}
                  </button>
                </li>
                <li>
                  <span>
                    {lang === 'bn'
                      ? `ঢাকায় ডেলিভারি: ৳${settings.dhakaDeliveryCharge} · বাইরে: ৳${settings.outsideDhakaCharge}`
                      : `Dhaka: ৳${settings.dhakaDeliveryCharge} · Nationwide: ৳${settings.outsideDhakaCharge}`}
                  </span>
                </li>
              </ul>
            </div>

            <div className="space-y-3 text-sm">
              <h3 className="font-semibold text-neutral-900">
                {lang === 'bn' ? 'সংযুক্ত থাকুন ও পেমেন্ট' : 'Connect & Pay'}
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg font-semibold bg-[#25D366] text-white hover:opacity-90 transition-opacity"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                  <span className="truncate">WhatsApp</span>
                </a>
                <a
                  href={fbHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg font-semibold bg-[#1877F2] text-white hover:opacity-90 transition-opacity"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  <span className="truncate">Facebook</span>
                </a>
                <a
                  href={ytHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg font-semibold bg-[#FF0000] text-white hover:opacity-90 transition-opacity"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                  </svg>
                  <span className="truncate">YouTube</span>
                </a>
                <a
                  href={ttHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg font-semibold bg-neutral-900 text-white hover:opacity-90 transition-opacity"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                  </svg>
                  <span className="truncate">TikTok</span>
                </a>
                <button
                  type="button"
                  onClick={() => copyPaymentNumber('bKash', bkashNum)}
                  className="inline-flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg font-semibold bg-[#E2136E] text-white hover:opacity-90 transition-opacity text-left"
                  title={`bKash: ${bkashNum}`}
                >
                  <span className="truncate">bKash · {bkashNum}</span>
                  <Copy className="w-3 h-3 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => copyPaymentNumber('Nagad', nagadNum)}
                  className="inline-flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg font-semibold bg-[#F6921E] text-white hover:opacity-90 transition-opacity text-left"
                  title={`Nagad: ${nagadNum}`}
                >
                  <span className="truncate">Nagad · {nagadNum}</span>
                  <Copy className="w-3 h-3 shrink-0" />
                </button>
              </div>
              <p className="text-[11px] text-neutral-500">
                WhatsApp: <span className="font-mono font-semibold text-neutral-700">01604703820</span>
              </p>
            </div>
          </div>

          <div className="border-t border-neutral-200 py-4 px-4 text-center text-xs text-neutral-500">
            © {new Date().getFullYear()} {settings.brandName}. All rights reserved.
          </div>
        </footer>

        {/* Mobile Drawer Menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="fixed inset-0 bg-black/50"
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.2 }}
                className="relative z-10 w-72 bg-white h-full p-5 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                  <span className="font-bold text-neutral-900">{settings.brandName}</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-neutral-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex flex-col gap-2 text-sm font-semibold text-neutral-800">
                  <button
                    type="button"
                    onClick={() => {
                      setRoute('home');
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 text-left"
                  >
                    {t.home}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setSelectedSection('all');
                      setRoute('shop');
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 text-left"
                  >
                    {t.shop}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoute('track');
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 text-left"
                  >
                    {t.trackOrder}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoute('account');
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 text-left"
                  >
                    {t.account}
                  </button>
                </div>

                <div className="border-t border-neutral-200 pt-3">
                  <p className="text-xs font-semibold text-neutral-500 mb-2">{t.categories}</p>
                  <div className="flex flex-col gap-1.5 text-sm text-neutral-700">
                    {categories.map((c) => (
                      <button
                        key={c.slug}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(c.slug);
                          setRoute('shop');
                          setMobileMenuOpen(false);
                        }}
                        className="py-1.5 text-left"
                      >
                        {lang === 'bn' ? c.nameBn : c.nameEn}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Cart Drawer, Wishlist Drawer, Compare Modal */}
        <CartDrawer
          open={cartOpen}
          items={cart}
          settings={settings}
          lang={lang}
          onClose={() => setCartOpen(false)}
          onUpdateQty={(id, delta) =>
            setCart((prev) =>
              prev.map((c) => (c.id === id ? { ...c, qty: Math.max(1, c.qty + delta) } : c))
            )
          }
          onRemoveItem={(id) => setCart((prev) => prev.filter((c) => c.id !== id))}
          onCheckout={() => {
            setCartOpen(false);
            setRoute('checkout');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <WishlistDrawer
          open={wishlistOpen}
          products={wishlistProducts}
          lang={lang}
          onClose={() => setWishlistOpen(false)}
          onRemove={(id) => setWishlistIds((prev) => prev.filter((x) => x !== id))}
          onOpenProduct={openProduct}
        />

        <CompareModal
          open={compareOpen}
          products={compareProducts}
          lang={lang}
          onClose={() => setCompareOpen(false)}
          onRemove={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
          onOpenProduct={openProduct}
        />

        {/* Floating Side WhatsApp & Facebook Buttons */}
        <div
          aria-label="Quick social contact"
          className="fixed right-3 sm:right-5 bottom-5 z-40 flex flex-col gap-2.5"
        >
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp 01604703820"
            title="WhatsApp: 01604703820"
            className="w-11 h-11 rounded-full bg-[#25D366] text-white shadow-lg hover:scale-105 transition-transform flex items-center justify-center"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
          </a>
          <a
            href={fbHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Facebook Page"
            title="Facebook Page"
            className="w-11 h-11 rounded-full bg-[#1877F2] text-white shadow-lg hover:scale-105 transition-transform flex items-center justify-center"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
          </a>
        </div>

        {/* App Toast Notification */}
        {toastMsg && (
          <div className="fixed left-4 bottom-5 z-50 bg-neutral-900 text-white px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
