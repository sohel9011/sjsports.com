import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FolderTree,
  Globe,
  Image as ImageIcon,
  Layers,
  Lock,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Package,
  Palette,
  Plus,
  RefreshCw,
  Settings,
  Share2,
  Shield,
  ShoppingCart,
  Tag,
  Trash2,
  Truck,
  Upload,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import type {
  Banner,
  Category,
  Coupon,
  InventoryLog,
  Language,
  NewsletterBroadcast,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  Product,
  ProductImage,
  Review,
  SectionKey,
  SectionVisibilityKey,
  SiteSettings,
} from '../../types/store';
import { BD_DISTRICTS } from '../../data/bdDistricts';
import { formatBDT } from '../../lib/i18n';
import {
  checkGoogleRedirectResult,
  signInWithGoogle,
  signOutFirebase,
  syncProductToFirestore,
  syncSettingsToFirestore,
} from '../../lib/firebase';
import { SafeImage } from '../SafeImage';
import { AdminOrderFullPage } from './AdminOrderFullPage';

type AdminTab =
  | 'overview'
  | 'products'
  | 'add_product'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'inventory'
  | 'coupons'
  | 'reviews'
  | 'banners'
  | 'branding'
  | 'settings'
  | 'shipping'
  | 'payments'
  | 'social'
  | 'newsletter'
  | 'reports'
  | 'security';

interface AdminDashboardData {
  version: number;
  products: Product[];
  categories: Category[];
  banners: Banner[];
  settings: SiteSettings;
  orders: Order[];
  coupons: Coupon[];
  reviews: Review[];
  newsletter: NewsletterSubscriber[];
  broadcasts: NewsletterBroadcast[];
  inventoryLogs: InventoryLog[];
  adminEmails: string[];
  steadfastConfigured: boolean;
}

interface AdminDashboardProps {
  lang: Language;
  onExitAdmin: () => void;
  onCatalogMutated: () => void;
}

const SECTION_KEYS: SectionKey[] = [
  'mens',
  'womens',
  'new_arrivals',
  'best_sellers',
  'special',
  'featured',
  'trending',
  'discount_deals',
  'you_may_like',
];

const VISIBILITY_KEYS: SectionVisibilityKey[] = [
  'hero',
  'categories',
  'mens',
  'womens',
  'new_arrivals',
  'best_sellers',
  'special',
  'featured',
  'trending',
  'discount_deals',
  'you_may_like',
  'reviews',
  'social_posts',
  'newsletter',
];

const CLOUDFLARE_WORKER_SNIPPET = `export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const target = 'https://portal.packzy.com/api/v1' + url.pathname;
    const resp = await fetch(target, {
      method: request.method,
      headers: {
        'Api-Key': env.STEADFAST_API_KEY,
        'Secret-Key': env.STEADFAST_SECRET_KEY,
        'Content-Type': 'application/json',
      },
      body: request.method === 'POST' ? await request.text() : undefined,
    });
    const text = await resp.text();
    return new Response(text, {
      status: resp.status,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  },
};`;

function downloadFile(filename: string, content: string, mime = 'application/json'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function toCsvCell(val: unknown): string {
  const str = String(val ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  lang,
  onExitAdmin,
  onCatalogMutated,
}) => {
  // Admin token stored exclusively in React memory (never localStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authMethod, setAuthMethod] = useState<'password' | 'google' | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    envConfigured: boolean;
    hasClaimedPassword: boolean;
    requiresSetup: boolean;
    emailRequired?: boolean;
  } | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const [openOrderId, setOpenOrderId] = useState<string | null>(null);

  // Filter states
  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');

  // Product Form State (strictly empty defaults — no auto-filled prices, stock, sizes, or sections)
  const emptyProductForm = (): Partial<Product> => ({
    id: '',
    nameBn: '',
    nameEn: '',
    descriptionBn: '',
    descriptionEn: '',
    categorySlug: '',
    regularPrice: undefined,
    salePrice: undefined,
    wholesalePrice: undefined,
    costPrice: undefined,
    discountPercent: undefined,
    stock: undefined,
    sizes: [],
    colors: [],
    images: [{ url: '', colorName: '' }],
    youtubeUrl: '',
    sections: [],
    sku: '',
    active: true,
  });
  const [prodForm, setProdForm] = useState<Partial<Product>>(emptyProductForm);
  const [sizesText, setSizesText] = useState('');

  // Category Form State
  const [catForm, setCatForm] = useState<Partial<Category>>({
    slug: '',
    nameBn: '',
    nameEn: '',
    image: '',
    order: 1,
    active: true,
  });

  // Banner Form State
  const [bannerForm, setBannerForm] = useState<Partial<Banner>>({
    id: '',
    titleBn: '',
    titleEn: '',
    subtitleBn: '',
    subtitleEn: '',
    ctaBn: 'কালেকশন দেখুন',
    ctaEn: 'Shop Now',
    ctaLink: 'shop',
    image: '',
    order: 1,
    active: true,
  });

  // Coupon Form State
  const [couponForm, setCouponForm] = useState<Partial<Coupon>>({
    code: '',
    type: 'percent',
    value: 10,
    minOrder: 500,
    active: true,
  });

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings | null>(null);
  const [districtChargeDistrict, setDistrictChargeDistrict] = useState('dhaka');
  const [districtChargeAmount, setDistrictChargeAmount] = useState(70);

  // Newsletter Broadcast draft
  const [bcSubject, setBcSubject] = useState('');
  const [bcBody, setBcBody] = useState('');

  // Security Tab
  const [newAdminPass, setNewAdminPass] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [copiedWorker, setCopiedWorker] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  useEffect(() => {
    void fetch('/api/admin/auth-status')
      .then((r) => r.json())
      .then((s) => setAuthStatus(s))
      .catch(() => {});

    void checkGoogleRedirectResult().then(async (redirectUser) => {
      if (!redirectUser) return;
      setAuthBusy(true);
      try {
        const idToken = await redirectUser.getIdToken();
        const resp = await fetch('/api/admin/google-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        const json = (await resp.json()) as { token?: string; error?: string };
        if (resp.ok && json.token) {
          setAdminToken(json.token);
          setAuthMethod('google');
          await loadDashboard(json.token);
        } else {
          await signOutFirebase().catch(() => {});
          setAuthError(json.error || 'Only the authorized admin Google account can sign in here.');
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed');
      } finally {
        setAuthBusy(false);
      }
    });
  }, []);

  const loadDashboard = async (tokenOverride?: string) => {
    const tk = tokenOverride || adminToken;
    if (!tk) return;
    setLoading(true);
    try {
      const resp = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${tk}` },
      });
      if (resp.status === 401) {
        setAdminToken(null);
        return;
      }
      const json = (await resp.json()) as AdminDashboardData;
      setData(json);
      setSettingsDraft(json.settings);
    } finally {
      setLoading(false);
    }
  };

  // Subscribe to SSE order updates while admin is open
  useEffect(() => {
    if (!adminToken) return;
    const es = new EventSource('/api/events');
    es.addEventListener('orders_updated', () => {
      void loadDashboard(adminToken);
    });
    es.addEventListener('catalog_updated', () => {
      void loadDashboard(adminToken);
    });
    return () => es.close();
  }, [adminToken]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const email = loginEmail.trim().toLowerCase();
    if (!email || !loginPassword) {
      setAuthError(
        lang === 'bn'
          ? 'অ্যাডমিন ইমেইল এবং পাসওয়ার্ড দুটিই লিখুন।'
          : 'Please enter both admin email and password.'
      );
      return;
    }
    setAuthBusy(true);
    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: loginPassword }),
      });
      const json = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !json.token) {
        setAuthError(json.error || 'Invalid admin email or password');
        return;
      }
      setAdminToken(json.token);
      setAuthMethod('password');
      await loadDashboard(json.token);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleAdminLogin = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const user = await signInWithGoogle();
      if (!user) return; // Mobile redirect flow in progress
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/admin/google-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const json = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !json.token) {
        await signOutFirebase().catch(() => {});
        setAuthError(json.error || 'Only the authorized admin Google account can sign in here.');
        return;
      }
      setAdminToken(json.token);
      setAuthMethod('google');
      await loadDashboard(json.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const adminFetch = async (url: string, options: RequestInit = {}) => {
    if (!adminToken) throw new Error('Not authenticated');
    const resp = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        ...(options.headers || {}),
      },
    });
    const json = await resp.json();
    if (!resp.ok) {
      throw new Error((json as { error?: string }).error || 'Request failed');
    }
    return json;
  };

  // Image file reader helper (resizes cleanly to max 900px JPEG for lightweight persistence)
  const handleImageFileUpload = (
    file: File,
    onDone: (dataUrl: string) => void
  ) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          onDone(canvas.toDataURL('image/jpeg', 0.82));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Computed KPIs & Customers
  const kpis = useMemo(() => {
    if (!data) {
      return {
        totalRevenue: 0,
        todaySales: 0,
        monthSales: 0,
        pendingCount: 0,
        shippedCount: 0,
        deliveredCount: 0,
      };
    }
    const now = new Date();
    const todayPrefix = now.toISOString().slice(0, 10);
    const monthPrefix = now.toISOString().slice(0, 7);
    let totalRevenue = 0;
    let todaySales = 0;
    let monthSales = 0;
    let pendingCount = 0;
    let shippedCount = 0;
    let deliveredCount = 0;

    for (const o of data.orders) {
      if (o.status !== 'cancelled') {
        totalRevenue += o.total;
        if (o.createdAt.startsWith(todayPrefix)) todaySales += o.total;
        if (o.createdAt.startsWith(monthPrefix)) monthSales += o.total;
      }
      if (o.status === 'pending') pendingCount++;
      if (o.status === 'shipped') shippedCount++;
      if (o.status === 'delivered') deliveredCount++;
    }
    return {
      totalRevenue,
      todaySales,
      monthSales,
      pendingCount,
      shippedCount,
      deliveredCount,
    };
  }, [data]);

  const customers = useMemo(() => {
    if (!data) return [];
    const map = new Map<
      string,
      { key: string; name: string; phone: string; email: string; district: string; count: number; spent: number }
    >();
    for (const o of data.orders) {
      const key = o.phone || o.customerEmail || o.customerName;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (o.status !== 'cancelled') existing.spent += o.total;
      } else {
        map.set(key, {
          key,
          name: o.customerName,
          phone: o.phone,
          email: o.customerEmail || '—',
          district: o.district,
          count: 1,
          spent: o.status !== 'cancelled' ? o.total : 0,
        });
      }
    }
    return Array.from(map.values());
  }, [data]);

  // --- Admin Auth Screen ---
  if (!adminToken) {
    return (
      <div className="min-h-screen bg-neutral-100 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-neutral-900">SJ Sports Admin</h1>
                <p className="text-xs text-neutral-500">Secure Store Control Panel</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onExitAdmin}
              className="text-xs font-semibold text-neutral-600 hover:text-neutral-900"
            >
              Back to Store
            </button>
          </div>

          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <p className="text-xs text-neutral-600 bg-neutral-50 border border-neutral-200 rounded-xl p-3">
              {lang === 'bn'
                ? 'অ্যাডমিন প্যানেলে প্রবেশ করতে অনুমোদিত ইমেইল এবং পাসওয়ার্ড একসাথে দিন।'
                : 'Enter both your authorized admin email and password together to unlock.'}
            </p>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Admin Email *
              </label>
              <input
                type="email"
                required
                autoComplete="off"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Enter admin email"
                className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:border-neutral-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Admin Password *
              </label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:border-neutral-900"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-xl hover:bg-neutral-800"
            >
              {authBusy ? '...' : 'Sign In with Email & Password'}
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-neutral-200" />
            <span className="shrink mx-3 text-xs text-neutral-400">or</span>
            <div className="flex-grow border-t border-neutral-200" />
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleGoogleAdminLogin()}
            className="w-full py-2.5 px-4 border border-neutral-300 bg-white text-neutral-900 text-sm font-semibold rounded-xl hover:bg-neutral-50 transition-colors"
          >
            Sign in with Google Admin (Desktop & Mobile)
          </button>
          {authStatus?.emailRequired && (
            <p className="text-[11px] text-neutral-500 text-center">
              {lang === 'bn'
                ? 'মোবাইল ও ডেস্কটপ দুই জায়গাতেই Google Sign-In সাপোর্ট করে।'
                : 'Google Sign-In works on both mobile redirect and desktop popup.'}
            </p>
          )}

          {authError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5 text-center">
              {authError}
            </p>
          )}
        </motion.div>
      </div>
    );
  }

  // Full-Page Order Detail View
  if (openOrderId && data) {
    const selectedOrder = data.orders.find((o) => o.orderId === openOrderId);
    if (selectedOrder) {
      return (
        <AdminOrderFullPage
          order={selectedOrder}
          settings={data.settings}
          lang={lang}
          onBack={() => setOpenOrderId(null)}
          onUpdateOrder={async (orderId, patch) => {
            await adminFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
              method: 'PUT',
              body: JSON.stringify(patch),
            });
            await loadDashboard();
            showToast('Order updated');
          }}
          onDispatchSteadfast={async (orderId) => {
            try {
              await adminFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/steadfast`, {
                method: 'POST',
              });
              await loadDashboard();
              return null;
            } catch (err) {
              return err instanceof Error ? err.message : 'Steadfast booking failed';
            }
          }}
          onCheckSteadfastStatus={async (orderId) => {
            try {
              await adminFetch(
                `/api/admin/orders/${encodeURIComponent(orderId)}/steadfast-status`,
                { method: 'POST' }
              );
              await loadDashboard();
              return null;
            } catch (err) {
              return err instanceof Error ? err.message : 'Status check failed';
            }
          }}
        />
      );
    }
  }

  const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: '1. Overview', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'products', label: '2. Products', icon: <Package className="w-4 h-4" /> },
    { id: 'add_product', label: '3. Add / Edit Product', icon: <Plus className="w-4 h-4" /> },
    { id: 'categories', label: '4. Categories', icon: <FolderTree className="w-4 h-4" /> },
    { id: 'orders', label: '5. Orders', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'customers', label: '6. Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'inventory', label: '7. Inventory', icon: <Warehouse className="w-4 h-4" /> },
    { id: 'coupons', label: '8. Coupons', icon: <Tag className="w-4 h-4" /> },
    { id: 'reviews', label: '9. Reviews', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'banners', label: '10. Banners', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'branding', label: '11. Logo & Branding', icon: <Palette className="w-4 h-4" /> },
    { id: 'settings', label: '12. Website Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'shipping', label: '13. Shipping & Steadfast', icon: <Truck className="w-4 h-4" /> },
    { id: 'payments', label: '14. Payment Settings', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'social', label: '15. Social Media', icon: <Share2 className="w-4 h-4" /> },
    { id: 'newsletter', label: '16. Newsletter', icon: <Mail className="w-4 h-4" /> },
    { id: 'reports', label: '17. Reports & CSV', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'security', label: '18. Password & Session', icon: <Shield className="w-4 h-4" /> },
  ];

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!String(prodForm.nameBn || '').trim() && !String(prodForm.nameEn || '').trim()) {
        showToast('Please enter a product name');
        return;
      }
      if (!String(prodForm.categorySlug || '').trim()) {
        showToast('Please select a category');
        return;
      }
      if (!prodForm.regularPrice || prodForm.regularPrice <= 0) {
        showToast('Regular price must be greater than 0');
        return;
      }
      const images = (prodForm.images || []).filter((i) => i.url.trim());
      if (images.length === 0) {
        showToast('Please upload or add at least one product image');
        return;
      }
      const sizes = sizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const colors = images.map((i) => i.colorName.trim()).filter(Boolean);
      const saved = (await adminFetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          ...prodForm,
          regularPrice: Number(prodForm.regularPrice),
          salePrice: prodForm.salePrice !== undefined ? Number(prodForm.salePrice) : 0,
          wholesalePrice: prodForm.wholesalePrice !== undefined ? Number(prodForm.wholesalePrice) : 0,
          costPrice: prodForm.costPrice !== undefined ? Number(prodForm.costPrice) : 0,
          stock: prodForm.stock !== undefined ? Number(prodForm.stock) : 0,
          sizes,
          colors,
          images,
        }),
      })) as { product: Product };
      if (authMethod === 'google') {
        await syncProductToFirestore(saved.product).catch(() => {});
      }
      await loadDashboard();
      onCatalogMutated();
      setProdForm(emptyProductForm());
      setSizesText('');
      setTab('products');
      showToast('Product saved & synced to all devices!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product');
    }
  };

  const handleSaveSettings = async (override?: Partial<SiteSettings>) => {
    if (!settingsDraft) return;
    const next = { ...settingsDraft, ...(override || {}) };
    try {
      const res = (await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(next),
      })) as { settings: SiteSettings };
      if (authMethod === 'google') {
        await syncSettingsToFirestore(res.settings).catch(() => {});
      }
      setSettingsDraft(res.settings);
      await loadDashboard();
      onCatalogMutated();
      showToast('Settings saved & synced!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === tab)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col">
      {/* Top Admin Header with Three-Line Menu Button */}
      <header className="sticky top-0 z-30 bg-white border-b border-neutral-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open admin menu"
            className="p-2 -ml-1 rounded-lg border border-neutral-200 bg-white text-neutral-900 hover:bg-neutral-100 transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <SafeImage
              src={data?.settings.logoUrl}
              alt="Admin"
              className="w-7 h-7 rounded object-contain shrink-0"
            />
            <span className="font-bold text-sm text-neutral-900 whitespace-nowrap">
              SJ Sports Admin
            </span>
            <span className="hidden sm:inline text-xs text-neutral-400" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline text-xs font-semibold text-neutral-600 truncate">
              {activeNavLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExitAdmin}
            className="px-3 py-1.5 text-xs font-semibold border border-neutral-300 bg-white text-neutral-800 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'স্টোরে ফিরুন' : 'Storefront'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAdminToken(null);
              onExitAdmin();
            }}
            className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50/60 hover:bg-red-100 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Lock</span>
          </button>
        </div>
      </header>

      {/* Slide-in Side Drawer triggered by the Three-Line Menu Button */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-72 max-w-[85vw] bg-white h-full border-r border-neutral-200 shadow-2xl flex flex-col"
            >
              <div className="p-4 border-b border-neutral-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SafeImage
                    src={data?.settings.logoUrl}
                    alt="Admin"
                    className="w-8 h-8 rounded object-contain shrink-0"
                  />
                  <span className="font-bold text-sm text-neutral-900 truncate">
                    SJ Sports Admin
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close admin menu"
                  className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-lg hover:bg-neutral-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex flex-col gap-1 p-2.5 overflow-y-auto flex-1">
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors text-left ${
                      tab === item.id
                        ? 'bg-neutral-900 text-white'
                        : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>

              <div className="p-3 border-t border-neutral-200 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    onExitAdmin();
                  }}
                  className="w-full py-2 px-3 text-xs font-semibold text-neutral-700 border border-neutral-200 hover:bg-neutral-100 rounded-lg flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'স্টোরফ্রন্টে যান' : 'Back to Storefront'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    setAdminToken(null);
                    onExitAdmin();
                  }}
                  className="w-full py-2 px-3 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Lock & Exit Admin</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-neutral-900 text-white px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg">
            {toast}
          </div>
        )}

        {loading && !data ? (
          <div className="py-20 text-center text-sm text-neutral-500">Loading admin data...</div>
        ) : null}

        {/* 1. OVERVIEW */}
        {tab === 'overview' && data && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-neutral-900">Store Overview</h1>
                <p className="text-xs text-neutral-500">
                  Catalog Version v{data.version} · {data.products.length} products · {data.orders.length} orders
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch('/catalog.json');
                    const text = await res.text();
                    downloadFile('catalog.json', text);
                    showToast('catalog.json downloaded');
                  }}
                  className="px-3.5 py-2 text-xs font-semibold border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download catalog.json</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch('/api/admin/refresh-cache', { method: 'POST' });
                    await loadDashboard();
                    onCatalogMutated();
                    showToast('Cache & all connected devices refreshed');
                  }}
                  className="px-3.5 py-2 text-xs font-semibold bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>DB Refresh</span>
                </button>
              </div>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-emerald-900">
                <p className="font-bold">High-Traffic Ad Mode Active (0 Firestore Reads / Visitor)</p>
                <p className="text-emerald-800 mt-0.5">
                  Visitors load catalog from server RAM cache and static catalog.json, preventing Firestore daily quota limits even during large ad campaigns.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = (await adminFetch('/api/admin/sync-firestore', { method: 'POST' })) as {
                    synced?: boolean;
                  };
                  await loadDashboard();
                  onCatalogMutated();
                  showToast(res.synced ? 'Firestore backup synced!' : 'No Firestore changes found');
                }}
                className="px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 shrink-0"
              >
                Sync from Firestore Backup
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
              <div className="bg-white border border-neutral-200 rounded-xl p-4">
                <p className="text-xs text-neutral-500">Total Revenue</p>
                <p className="text-xl font-bold font-mono text-neutral-900 mt-1">
                  {formatBDT(kpis.totalRevenue)}
                </p>
              </div>
              <div className="bg-white border border-neutral-200 rounded-xl p-4">
                <p className="text-xs text-neutral-500">Today Sales</p>
                <p className="text-xl font-bold font-mono text-neutral-900 mt-1">
                  {formatBDT(kpis.todaySales)}
                </p>
              </div>
              <div className="bg-white border border-neutral-200 rounded-xl p-4">
                <p className="text-xs text-neutral-500">Monthly Sales</p>
                <p className="text-xl font-bold font-mono text-neutral-900 mt-1">
                  {formatBDT(kpis.monthSales)}
                </p>
              </div>
              <div className="bg-white border border-neutral-200 rounded-xl p-4">
                <p className="text-xs text-neutral-500">Order Statuses</p>
                <p className="text-xs font-mono text-neutral-800 mt-2">
                  Pending: {kpis.pendingCount} · Shipped: {kpis.shippedCount} · Delivered:{' '}
                  {kpis.deliveredCount}
                </p>
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-neutral-900">Recent Orders</h2>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs font-semibold text-neutral-700 hover:underline"
                >
                  Manage All
                </button>
              </div>
              {data.orders.length === 0 ? (
                <p className="text-sm text-neutral-500 py-4">No orders received yet.</p>
              ) : (
                <div className="divide-y divide-neutral-100">
                  {data.orders.slice(0, 5).map((o) => (
                    <div key={o.orderId} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-mono text-sm font-bold text-neutral-900">{o.orderId}</p>
                        <p className="text-xs text-neutral-500">
                          {o.customerName} · {o.district} · {o.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-bold tabular-nums">
                          {formatBDT(o.total)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpenOrderId(o.orderId)}
                          className="px-3 py-1.5 text-xs font-semibold bg-neutral-900 text-white rounded-lg"
                        >
                          Open Order
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. PRODUCTS LIST */}
        {tab === 'products' && data && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl font-bold text-neutral-900">
                Products ({data.products.length})
              </h1>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search products..."
                  className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    setProdForm(emptyProductForm());
                    setSizesText('');
                    setTab('add_product');
                  }}
                  className="px-4 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg"
                >
                  + Add Product
                </button>
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600">
                  <tr>
                    <th className="p-3">Product</th>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Sale / Reg</th>
                    <th className="p-3">Cost</th>
                    <th className="p-3">Stock</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 tabular-nums">
                  {data.products
                    .filter((p) =>
                      `${p.nameEn} ${p.nameBn} ${p.sku}`
                        .toLowerCase()
                        .includes(productSearch.toLowerCase())
                    )
                    .map((p) => (
                      <tr key={p.id} className="hover:bg-neutral-50/70">
                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            <SafeImage
                              src={p.images[0]?.url}
                              alt={p.nameEn}
                              className="w-11 h-11 rounded-lg object-cover border border-neutral-200 shrink-0"
                            />
                            <div>
                              <p className="font-semibold text-neutral-900">{p.nameEn}</p>
                              <p className="text-xs text-neutral-500">{p.nameBn}</p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 font-mono text-xs">{p.sku}</td>
                        <td className="p-3 font-mono text-xs">
                          <span className="font-bold">{formatBDT(p.salePrice)}</span> /{' '}
                          <span className="text-neutral-500">{formatBDT(p.regularPrice)}</span>
                        </td>
                        <td className="p-3 font-mono text-xs text-neutral-600">
                          {p.costPrice ? formatBDT(p.costPrice) : '—'}
                        </td>
                        <td className="p-3 font-mono text-xs">{p.stock}</td>
                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setProdForm(structuredClone(p));
                              setSizesText(p.sizes.join(', '));
                              setTab('add_product');
                            }}
                            className="px-2.5 py-1 text-xs font-semibold border border-neutral-300 rounded-md hover:bg-neutral-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminFetch(
                                `/api/admin/products/${encodeURIComponent(p.id)}/duplicate`,
                                { method: 'POST' }
                              );
                              await loadDashboard();
                              onCatalogMutated();
                              showToast('Product duplicated');
                            }}
                            className="px-2.5 py-1 text-xs font-semibold border border-neutral-300 rounded-md hover:bg-neutral-100"
                          >
                            Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminFetch(`/api/admin/products/${encodeURIComponent(p.id)}`, {
                                method: 'DELETE',
                              });
                              await loadDashboard();
                              onCatalogMutated();
                              showToast('Product deleted');
                            }}
                            className="px-2.5 py-1 text-xs font-semibold border border-red-200 text-red-700 rounded-md hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. ADD / EDIT PRODUCT */}
        {tab === 'add_product' && data && (
          <form
            onSubmit={handleSaveProduct}
            className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5 max-w-4xl"
          >
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-bold text-neutral-900">
                {prodForm.id ? 'Edit Product' : 'Add New Product'}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setProdForm(emptyProductForm());
                  setSizesText('');
                }}
                className="text-xs font-semibold text-neutral-600 hover:underline"
              >
                Reset Form
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Product Name (Bangla) *</label>
                <input
                  type="text"
                  required
                  value={prodForm.nameBn || ''}
                  onChange={(e) => setProdForm({ ...prodForm, nameBn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Product Name (English) *</label>
                <input
                  type="text"
                  required
                  value={prodForm.nameEn || ''}
                  onChange={(e) => setProdForm({ ...prodForm, nameEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Description (Bangla)</label>
                <textarea
                  rows={3}
                  value={prodForm.descriptionBn || ''}
                  onChange={(e) => setProdForm({ ...prodForm, descriptionBn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Description (English)</label>
                <textarea
                  rows={3}
                  value={prodForm.descriptionEn || ''}
                  onChange={(e) => setProdForm({ ...prodForm, descriptionEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Regular (৳) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={prodForm.regularPrice ?? ''}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      regularPrice: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 1250"
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Sale (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={prodForm.salePrice ?? ''}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      salePrice: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 990"
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Wholesale (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={prodForm.wholesalePrice ?? ''}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      wholesalePrice: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Cost Price (Admin)</label>
                <input
                  type="number"
                  min={0}
                  value={prodForm.costPrice ?? ''}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      costPrice: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Stock</label>
                <input
                  type="number"
                  min={0}
                  value={prodForm.stock ?? ''}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      stock: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 25"
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select
                  required
                  value={prodForm.categorySlug || ''}
                  onChange={(e) => setProdForm({ ...prodForm, categorySlug: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="">-- Select Category --</option>
                  {data.categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">SKU</label>
                <input
                  type="text"
                  value={prodForm.sku || ''}
                  onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                  placeholder="SJ-NEW-01"
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Sizes (comma separated)</label>
                <input
                  type="text"
                  value={sizesText}
                  onChange={(e) => setSizesText(e.target.value)}
                  placeholder="e.g. M, L, XL"
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                YouTube Video Review URL (Auto-embeds on Product Page)
              </label>
              <input
                type="url"
                value={prodForm.youtubeUrl || ''}
                onChange={(e) => setProdForm({ ...prodForm, youtubeUrl: e.target.value })}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>

            {/* Multiple Color Images */}
            <div className="space-y-3 border-t border-neutral-200 pt-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-neutral-900">
                  Product Images & Color Variants
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setProdForm({
                      ...prodForm,
                      images: [...(prodForm.images || []), { url: '', colorName: '' }],
                    })
                  }
                  className="px-3 py-1.5 text-xs font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-100"
                >
                  + Add Color Photo
                </button>
              </div>

              {(prodForm.images || []).map((img: ProductImage, idx: number) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row items-center gap-3 p-3 border border-neutral-200 rounded-xl bg-neutral-50"
                >
                  <SafeImage
                    src={img.url}
                    alt={img.colorName}
                    className="w-14 h-14 rounded-lg object-cover border border-neutral-200 shrink-0"
                  />
                  <input
                    type="text"
                    value={img.colorName}
                    onChange={(e) => {
                      const next = [...(prodForm.images || [])];
                      next[idx] = { ...next[idx], colorName: e.target.value };
                      setProdForm({ ...prodForm, images: next });
                    }}
                    placeholder="Color Name (e.g. Obsidian Black)"
                    className="w-full sm:w-44 px-3 py-2 text-xs bg-white border border-neutral-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={img.url}
                    onChange={(e) => {
                      const next = [...(prodForm.images || [])];
                      next[idx] = { ...next[idx], url: e.target.value };
                      setProdForm({ ...prodForm, images: next });
                    }}
                    placeholder="Image URL or upload"
                    className="w-full flex-1 px-3 py-2 text-xs bg-white border border-neutral-300 rounded-lg"
                  />
                  <label className="px-3 py-2 text-xs font-semibold bg-white border border-neutral-300 rounded-lg cursor-pointer hover:bg-neutral-100 shrink-0">
                    <Upload className="w-3.5 h-3.5 inline mr-1" />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        handleImageFileUpload(file, (dataUrl) => {
                          const next = [...(prodForm.images || [])];
                          next[idx] = { ...next[idx], url: dataUrl };
                          setProdForm({ ...prodForm, images: next });
                        });
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (prodForm.images || []).filter((_, i) => i !== idx);
                      setProdForm({ ...prodForm, images: next });
                    }}
                    className="p-2 text-neutral-400 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Sections */}
            <div>
              <label className="block text-xs font-bold mb-2">Show in Homepage Sections</label>
              <div className="flex flex-wrap gap-2">
                {SECTION_KEYS.map((sec) => {
                  const active = (prodForm.sections || []).includes(sec);
                  return (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        const current = prodForm.sections || [];
                        const next = active
                          ? current.filter((s) => s !== sec)
                          : [...current, sec];
                        setProdForm({ ...prodForm, sections: next });
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                        active
                          ? 'bg-neutral-900 text-white border-neutral-900'
                          : 'bg-white text-neutral-700 border-neutral-300'
                      }`}
                    >
                      {sec}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-xl hover:bg-neutral-800"
            >
              Save & Publish Product
            </button>
          </form>
        )}

        {/* 4. CATEGORIES */}
        {tab === 'categories' && data && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-bold text-neutral-900">Categories</h1>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch('/api/admin/categories/seed', { method: 'POST' });
                  await loadDashboard();
                  onCatalogMutated();
                  showToast('Default categories seeded');
                }}
                className="px-4 py-2 text-xs font-semibold border border-neutral-300 bg-white rounded-lg hover:bg-neutral-100"
              >
                Seed Default Categories
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminFetch('/api/admin/categories', {
                  method: 'POST',
                  body: JSON.stringify(catForm),
                });
                setCatForm({ slug: '', nameBn: '', nameEn: '', image: '', order: 1, active: true });
                await loadDashboard();
                onCatalogMutated();
                showToast('Category saved');
              }}
              className="bg-white border border-neutral-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">Name (Bangla)</label>
                <input
                  type="text"
                  required
                  value={catForm.nameBn || ''}
                  onChange={(e) => setCatForm({ ...catForm, nameBn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Name (English)</label>
                <input
                  type="text"
                  required
                  value={catForm.nameEn || ''}
                  onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Image URL</label>
                <input
                  type="text"
                  value={catForm.image || ''}
                  onChange={(e) => setCatForm({ ...catForm, image: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Order</label>
                <input
                  type="number"
                  value={catForm.order ?? 1}
                  onChange={(e) => setCatForm({ ...catForm, order: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="py-2 px-4 bg-neutral-900 text-white text-sm font-semibold rounded-lg"
              >
                Save Category
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.categories.map((cat) => (
                <div
                  key={cat.slug}
                  className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3"
                >
                  <SafeImage
                    src={cat.image}
                    alt={cat.nameEn}
                    className="w-full aspect-[4/3] rounded-lg object-cover"
                  />
                  <div>
                    <p className="font-bold text-sm">{cat.nameEn}</p>
                    <p className="text-xs text-neutral-500">{cat.nameBn} · #{cat.order}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCatForm(cat)}
                      className="flex-1 py-1.5 text-xs font-semibold border border-neutral-300 rounded-lg"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminFetch(`/api/admin/categories/${encodeURIComponent(cat.slug)}`, {
                          method: 'DELETE',
                        });
                        await loadDashboard();
                        onCatalogMutated();
                      }}
                      className="px-3 py-1.5 text-xs font-semibold border border-red-200 text-red-700 rounded-lg"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. ORDERS */}
        {tab === 'orders' && data && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl font-bold text-neutral-900">
                Orders ({data.orders.length})
              </h1>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Order ID, name, phone..."
                  className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg"
                >
                  <option value="all">All Statuses</option>
                  {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600">
                  <tr>
                    <th className="p-3">Order ID</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">District</th>
                    <th className="p-3">Payment</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Total</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 tabular-nums">
                  {data.orders
                    .filter((o) => {
                      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
                      if (!orderSearch) return true;
                      return `${o.orderId} ${o.customerName} ${o.phone} ${o.district}`
                        .toLowerCase()
                        .includes(orderSearch.toLowerCase());
                    })
                    .map((o) => (
                      <tr key={o.orderId} className="hover:bg-neutral-50/70">
                        <td className="p-3 font-mono font-bold text-xs">{o.orderId}</td>
                        <td className="p-3">
                          <p className="font-semibold text-neutral-900">{o.customerName}</p>
                          <p className="text-xs font-mono text-neutral-500">{o.phone}</p>
                        </td>
                        <td className="p-3 text-xs">{o.district}</td>
                        <td className="p-3 text-xs font-mono uppercase">
                          {o.paymentMethod} {o.paymentVerified ? '✓' : ''}
                        </td>
                        <td className="p-3">
                          <select
                            value={o.status}
                            onChange={async (e) => {
                              await adminFetch(
                                `/api/admin/orders/${encodeURIComponent(o.orderId)}`,
                                {
                                  method: 'PUT',
                                  body: JSON.stringify({ status: e.target.value as OrderStatus }),
                                }
                              );
                              await loadDashboard();
                            }}
                            className="px-2 py-1 text-xs font-semibold border border-neutral-300 rounded bg-white capitalize"
                          >
                            {['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map(
                              (st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                        <td className="p-3 font-mono font-bold">{formatBDT(o.total)}</td>
                        <td className="p-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => setOpenOrderId(o.orderId)}
                            className="px-3 py-1.5 text-xs font-semibold bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>অর্ডার ওপেন / Open</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6. CUSTOMERS */}
        {tab === 'customers' && data && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-neutral-900">
              Customers ({customers.length})
            </h1>
            <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600">
                  <tr>
                    <th className="p-3">Name</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">District</th>
                    <th className="p-3">Orders</th>
                    <th className="p-3">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 tabular-nums">
                  {customers.map((c) => (
                    <tr key={c.key}>
                      <td className="p-3 font-semibold">{c.name}</td>
                      <td className="p-3 font-mono text-xs">{c.phone}</td>
                      <td className="p-3 text-xs text-neutral-600">{c.email}</td>
                      <td className="p-3 text-xs">{c.district}</td>
                      <td className="p-3 font-mono">{c.count}</td>
                      <td className="p-3 font-mono font-bold">{formatBDT(c.spent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. INVENTORY */}
        {tab === 'inventory' && data && settingsDraft && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl font-bold text-neutral-900">Inventory & Audit Log</h1>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-neutral-600">
                  Low-Stock Alert Threshold:
                </label>
                <input
                  type="number"
                  min={1}
                  value={settingsDraft.lowStockThreshold}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      lowStockThreshold: Number(e.target.value),
                    })
                  }
                  className="w-20 px-2.5 py-1.5 text-sm font-mono border border-neutral-300 rounded-lg bg-white"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveSettings()}
                  className="px-3 py-1.5 text-xs font-semibold bg-neutral-900 text-white rounded-lg"
                >
                  Save Threshold
                </button>
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-600">
                  <tr>
                    <th className="p-3">Product</th>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Current Stock</th>
                    <th className="p-3 text-right">Adjust Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 tabular-nums">
                  {data.products.map((p) => {
                    const isLow = p.stock <= settingsDraft.lowStockThreshold;
                    return (
                      <tr key={p.id} className={isLow ? 'bg-red-50/40' : ''}>
                        <td className="p-3 font-semibold">{p.nameEn}</td>
                        <td className="p-3 font-mono text-xs">{p.sku}</td>
                        <td className="p-3 font-mono font-bold">
                          {p.stock}{' '}
                          {isLow && (
                            <span className="text-xs text-red-700 font-semibold ml-1">
                              (Low Stock)
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await adminFetch('/api/admin/inventory/adjust', {
                                method: 'POST',
                                body: JSON.stringify({
                                  productId: p.id,
                                  delta: -1,
                                  reason: 'Quick -1 adjustment',
                                }),
                              });
                              await loadDashboard();
                              onCatalogMutated();
                            }}
                            className="px-2.5 py-1 text-xs font-mono border border-neutral-300 rounded"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminFetch('/api/admin/inventory/adjust', {
                                method: 'POST',
                                body: JSON.stringify({
                                  productId: p.id,
                                  delta: 10,
                                  reason: 'Quick Restock +10',
                                }),
                              });
                              await loadDashboard();
                              onCatalogMutated();
                              showToast(`Restocked +10 for ${p.nameEn}`);
                            }}
                            className="px-3 py-1 text-xs font-semibold bg-neutral-900 text-white rounded"
                          >
                            Quick Restock +10
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-neutral-900">Inventory Audit Log</h2>
              <div className="max-h-64 overflow-y-auto divide-y divide-neutral-100 text-xs">
                {data.inventoryLogs.map((log) => (
                  <div key={log.id} className="py-2 flex justify-between gap-4">
                    <span>
                      <span className="font-semibold">{log.productName}</span> · {log.reason}
                    </span>
                    <span className="font-mono tabular-nums">
                      {log.delta > 0 ? `+${log.delta}` : log.delta} → Stock: {log.newStock}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 8. COUPONS */}
        {tab === 'coupons' && data && (
          <div className="space-y-5">
            <h1 className="text-xl font-bold text-neutral-900">Coupons</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminFetch('/api/admin/coupons', {
                  method: 'POST',
                  body: JSON.stringify(couponForm),
                });
                setCouponForm({ code: '', type: 'percent', value: 10, minOrder: 500, active: true });
                await loadDashboard();
                onCatalogMutated();
                showToast('Coupon saved');
              }}
              className="bg-white border border-neutral-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold mb-1">Code</label>
                <input
                  type="text"
                  required
                  value={couponForm.code || ''}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 text-sm font-mono uppercase border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Type</label>
                <select
                  value={couponForm.type || 'percent'}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, type: e.target.value as Coupon['type'] })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="fixed">Fixed (৳)</option>
                  <option value="free_delivery">Free Delivery</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Value</label>
                <input
                  type="number"
                  value={couponForm.value ?? 0}
                  onChange={(e) => setCouponForm({ ...couponForm, value: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Min Order (৳)</label>
                <input
                  type="number"
                  value={couponForm.minOrder ?? 0}
                  onChange={(e) => setCouponForm({ ...couponForm, minOrder: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="py-2 px-4 bg-neutral-900 text-white text-sm font-semibold rounded-lg"
              >
                Save Coupon
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {data.coupons.map((c) => (
                <div
                  key={c.code}
                  className="bg-white border border-neutral-200 rounded-xl p-4 flex items-center justify-between"
                >
                  <div>
                    <p className="font-mono font-bold text-neutral-900">{c.code}</p>
                    <p className="text-xs text-neutral-500">
                      {c.type} · Value: {c.value} · Min: {formatBDT(c.minOrder)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminFetch(`/api/admin/coupons/${encodeURIComponent(c.code)}`, {
                        method: 'DELETE',
                      });
                      await loadDashboard();
                      onCatalogMutated();
                    }}
                    className="text-xs font-semibold text-red-700 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 9. REVIEWS */}
        {tab === 'reviews' && data && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-neutral-900">Customer Reviews</h1>
            <div className="space-y-3">
              {data.reviews.map((r) => (
                <div
                  key={r.id}
                  className="bg-white border border-neutral-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-bold text-neutral-900">
                      {r.authorName} · {r.rating}/5
                    </p>
                    <p className="text-sm text-neutral-600 mt-0.5">{r.comment}</p>
                    <p className="text-xs text-neutral-400 mt-1">
                      Product: {r.productId} · Status: {r.approved ? 'Approved' : 'Pending Approval'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminFetch(`/api/admin/reviews/${encodeURIComponent(r.id)}`, {
                          method: 'PUT',
                          body: JSON.stringify({ approved: !r.approved }),
                        });
                        await loadDashboard();
                        onCatalogMutated();
                      }}
                      className="px-3 py-1.5 text-xs font-semibold border border-neutral-300 rounded-lg"
                    >
                      {r.approved ? 'Reject / Hide' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminFetch(`/api/admin/reviews/${encodeURIComponent(r.id)}`, {
                          method: 'DELETE',
                        });
                        await loadDashboard();
                        onCatalogMutated();
                      }}
                      className="px-3 py-1.5 text-xs font-semibold border border-red-200 text-red-700 rounded-lg"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 10. BANNERS */}
        {tab === 'banners' && data && (
          <div className="space-y-6">
            <h1 className="text-xl font-bold text-neutral-900">Hero Banners</h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminFetch('/api/admin/banners', {
                  method: 'POST',
                  body: JSON.stringify(bannerForm),
                });
                setBannerForm({
                  id: '',
                  titleBn: '',
                  titleEn: '',
                  subtitleBn: '',
                  subtitleEn: '',
                  ctaBn: 'কালেকশন দেখুন',
                  ctaEn: 'Shop Now',
                  ctaLink: 'shop',
                  image: '',
                  order: 1,
                  active: true,
                });
                await loadDashboard();
                onCatalogMutated();
                showToast('Banner saved');
              }}
              className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={bannerForm.titleBn || ''}
                  onChange={(e) => setBannerForm({ ...bannerForm, titleBn: e.target.value })}
                  placeholder="Title (Bangla)"
                  className="px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={bannerForm.titleEn || ''}
                  onChange={(e) => setBannerForm({ ...bannerForm, titleEn: e.target.value })}
                  placeholder="Title (English)"
                  className="px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <input
                  type="text"
                  value={bannerForm.subtitleBn || ''}
                  onChange={(e) => setBannerForm({ ...bannerForm, subtitleBn: e.target.value })}
                  placeholder="Subtitle (Bangla)"
                  className="px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <input
                  type="text"
                  value={bannerForm.subtitleEn || ''}
                  onChange={(e) => setBannerForm({ ...bannerForm, subtitleEn: e.target.value })}
                  placeholder="Subtitle (English)"
                  className="px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={bannerForm.image || ''}
                  onChange={(e) => setBannerForm({ ...bannerForm, image: e.target.value })}
                  placeholder="Banner Image URL"
                  className="px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <input
                  type="text"
                  value={bannerForm.ctaLink || 'shop'}
                  onChange={(e) => setBannerForm({ ...bannerForm, ctaLink: e.target.value })}
                  placeholder="CTA Section (shop / new_arrivals / mens)"
                  className="px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2 bg-neutral-900 text-white text-sm font-semibold rounded-lg"
              >
                Save Banner
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.banners.map((b) => (
                <div
                  key={b.id}
                  className="bg-white border border-neutral-200 rounded-xl overflow-hidden"
                >
                  <SafeImage src={b.image} alt={b.titleEn} className="w-full aspect-video object-cover" />
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm">{b.titleEn}</p>
                      <p className="text-xs text-neutral-500">{b.titleBn}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setBannerForm(b)}
                        className="px-2.5 py-1 text-xs border border-neutral-300 rounded"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminFetch(`/api/admin/banners/${encodeURIComponent(b.id)}`, {
                            method: 'DELETE',
                          });
                          await loadDashboard();
                          onCatalogMutated();
                        }}
                        className="px-2.5 py-1 text-xs border border-red-200 text-red-700 rounded"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 11. LOGO & BRANDING */}
        {tab === 'branding' && settingsDraft && (
          <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4 max-w-2xl">
            <h1 className="text-xl font-bold text-neutral-900">Logo & Branding</h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Brand Name</label>
                <input
                  type="text"
                  value={settingsDraft.brandName}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, brandName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Logo URL</label>
                <input
                  type="text"
                  value={settingsDraft.logoUrl}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, logoUrl: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Favicon URL</label>
                <input
                  type="text"
                  value={settingsDraft.faviconUrl}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, faviconUrl: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Primary Accent Hex</label>
                <input
                  type="text"
                  value={settingsDraft.accentColor}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, accentColor: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Announcement Bar (Bangla)</label>
              <input
                type="text"
                value={settingsDraft.announcementBn}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, announcementBn: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Announcement Bar (English)</label>
              <input
                type="text"
                value={settingsDraft.announcementEn}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, announcementEn: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={() => void handleSaveSettings()}
              className="px-5 py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-xl"
            >
              Save Branding
            </button>
          </div>
        )}

        {/* 12. WEBSITE SETTINGS */}
        {tab === 'settings' && settingsDraft && data && (
          <div className="space-y-6 max-w-3xl">
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
              <h1 className="text-xl font-bold text-neutral-900">Website Sections & Controls</h1>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {VISIBILITY_KEYS.map((secKey) => {
                  const enabled = settingsDraft.sections[secKey];
                  return (
                    <button
                      key={secKey}
                      type="button"
                      onClick={() =>
                        setSettingsDraft({
                          ...settingsDraft,
                          sections: { ...settingsDraft.sections, [secKey]: !enabled },
                        })
                      }
                      className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between ${
                        enabled
                          ? 'bg-neutral-900 text-white border-neutral-900'
                          : 'bg-neutral-50 text-neutral-500 border-neutral-200'
                      }`}
                    >
                      <span className="capitalize">{secKey.replace(/_/g, ' ')}</span>
                      <span>{enabled ? 'ON' : 'OFF'}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Default Store Language</label>
                  <select
                    value={settingsDraft.defaultLang}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        defaultLang: e.target.value as Language,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                  >
                    <option value="bn">বাংলা (Default)</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Minimum Order Amount (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsDraft.minOrderAmount}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        minOrderAmount: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleSaveSettings()}
                className="px-5 py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-xl"
              >
                Save Website Settings
              </button>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-neutral-900">Full Backup & Static Catalog</h2>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={async () => {
                    const backup = await adminFetch('/api/admin/backup/export');
                    downloadFile(`sj-sports-backup-${Date.now()}.json`, JSON.stringify(backup, null, 2));
                  }}
                  className="px-4 py-2 text-xs font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Export Full Backup JSON</span>
                </button>
                <label className="px-4 py-2 text-xs font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-100 cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-4 h-4" />
                  <span>Import Backup JSON</span>
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = async () => {
                        try {
                          const parsed = JSON.parse(String(reader.result));
                          await adminFetch('/api/admin/backup/import', {
                            method: 'POST',
                            body: JSON.stringify(parsed),
                          });
                          await loadDashboard();
                          onCatalogMutated();
                          showToast('Backup restored!');
                        } catch {
                          showToast('Invalid JSON backup file');
                        }
                      };
                      reader.readAsText(file);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* 13. SHIPPING & STEADFAST */}
        {tab === 'shipping' && settingsDraft && data && (
          <div className="space-y-6 max-w-3xl">
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
              <h1 className="text-xl font-bold text-neutral-900">
                Delivery Charges & Steadfast Courier Setup
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Inside Dhaka (৳)</label>
                  <input
                    type="number"
                    value={settingsDraft.dhakaDeliveryCharge}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        dhakaDeliveryCharge: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Outside Dhaka (৳)</label>
                  <input
                    type="number"
                    value={settingsDraft.outsideDhakaCharge}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        outsideDhakaCharge: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Free Delivery Min (৳)</label>
                  <input
                    type="number"
                    value={settingsDraft.freeDeliveryThreshold}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        freeDeliveryThreshold: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="border-t border-neutral-200 pt-4 space-y-2">
                <p className="text-xs font-bold text-neutral-800">
                  Custom District Charge Override (64 Districts)
                </p>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={districtChargeDistrict}
                    onChange={(e) => setDistrictChargeDistrict(e.target.value)}
                    className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                  >
                    {BD_DISTRICTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nameEn}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={districtChargeAmount}
                    onChange={(e) => setDistrictChargeAmount(Number(e.target.value))}
                    className="w-28 px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSettingsDraft({
                        ...settingsDraft,
                        districtCharges: {
                          ...settingsDraft.districtCharges,
                          [districtChargeDistrict]: districtChargeAmount,
                        },
                      })
                    }
                    className="px-3 py-2 text-xs font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-100"
                  >
                    Set Custom Charge
                  </button>
                </div>
              </div>

              <div className="border-t border-neutral-200 pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-neutral-900">
                      Steadfast Courier (Packzy API)
                    </p>
                    <p className="text-xs text-neutral-500">
                      Status:{' '}
                      <span className="font-semibold text-neutral-900">
                        {data.steadfastConfigured
                          ? 'Configured & Ready'
                          : 'Set STEADFAST_API_KEY & STEADFAST_SECRET_KEY in Secrets or add Worker URL below'}
                      </span>
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.autoDispatchSteadfast}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          autoDispatchSteadfast: e.target.checked,
                        })
                      }
                    />
                    Auto-Dispatch on Order
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Cloudflare Worker Relay URL (Optional for GitHub Pages static mode)
                  </label>
                  <input
                    type="url"
                    value={settingsDraft.cloudflareWorkerUrl}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        cloudflareWorkerUrl: e.target.value,
                      })
                    }
                    placeholder="https://sj-steadfast-relay.yourname.workers.dev"
                    className="w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleSaveSettings()}
                className="px-5 py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-xl"
              >
                Save Shipping & Courier Settings
              </button>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-neutral-900">
                  Free Cloudflare Worker Relay Script (for Static Hosting)
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(CLOUDFLARE_WORKER_SNIPPET);
                    setCopiedWorker(true);
                    setTimeout(() => setCopiedWorker(false), 2000);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold border border-neutral-300 rounded-lg inline-flex items-center gap-1"
                >
                  {copiedWorker ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedWorker ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="p-3 bg-neutral-900 text-neutral-100 rounded-lg text-xs font-mono overflow-x-auto">
                {CLOUDFLARE_WORKER_SNIPPET}
              </pre>
            </div>
          </div>
        )}

        {/* 14. PAYMENT SETTINGS */}
        {tab === 'payments' && settingsDraft && (
          <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5 max-w-3xl">
            <h1 className="text-xl font-bold text-neutral-900">Payment Gateways</h1>
            {(['cod', 'bkash', 'nagad', 'rocket', 'bank'] as const).map((method) => {
              const cfg = settingsDraft.paymentConfig[method];
              return (
                <div
                  key={method}
                  className="p-4 border border-neutral-200 rounded-xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase text-sm">{method}</span>
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={cfg.enabled}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            paymentConfig: {
                              ...settingsDraft.paymentConfig,
                              [method]: { ...cfg, enabled: e.target.checked },
                            },
                          })
                        }
                      />
                      Enabled
                    </label>
                  </div>
                  {method !== 'cod' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={cfg.accountName || ''}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            paymentConfig: {
                              ...settingsDraft.paymentConfig,
                              [method]: { ...cfg, accountName: e.target.value },
                            },
                          })
                        }
                        placeholder="Account Name"
                        className="px-3 py-2 text-xs border border-neutral-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={cfg.accountNumber || ''}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            paymentConfig: {
                              ...settingsDraft.paymentConfig,
                              [method]: { ...cfg, accountNumber: e.target.value },
                            },
                          })
                        }
                        placeholder="Account / Number"
                        className="px-3 py-2 text-xs font-mono border border-neutral-300 rounded-lg"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={cfg.instructionsBn}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          paymentConfig: {
                            ...settingsDraft.paymentConfig,
                            [method]: { ...cfg, instructionsBn: e.target.value },
                          },
                        })
                      }
                      placeholder="Bangla Instructions"
                      className="px-3 py-2 text-xs border border-neutral-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={cfg.instructionsEn}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          paymentConfig: {
                            ...settingsDraft.paymentConfig,
                            [method]: { ...cfg, instructionsEn: e.target.value },
                          },
                        })
                      }
                      placeholder="English Instructions"
                      className="px-3 py-2 text-xs border border-neutral-300 rounded-lg"
                    />
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => void handleSaveSettings()}
              className="px-5 py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-xl"
            >
              Save Payment Settings
            </button>
          </div>
        )}

        {/* 15. SOCIAL MEDIA */}
        {tab === 'social' && settingsDraft && (
          <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5 max-w-3xl">
            <h1 className="text-xl font-bold text-neutral-900">Social Media & Lookbook Feed</h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['whatsapp', 'facebook', 'tiktok', 'instagram', 'youtube'] as const).map(
                (key) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold capitalize mb-1">{key}</label>
                    <input
                      type="text"
                      value={settingsDraft.socialConfig[key]}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          socialConfig: {
                            ...settingsDraft.socialConfig,
                            [key]: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                    />
                  </div>
                )
              )}
            </div>

            <div className="border-t border-neutral-200 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Social Feed Posts</h2>
                <button
                  type="button"
                  onClick={() =>
                    setSettingsDraft({
                      ...settingsDraft,
                      socialPosts: [
                        ...settingsDraft.socialPosts,
                        {
                          id: `soc-${Date.now()}`,
                          platform: 'instagram',
                          titleBn: 'নতুন পোস্ট',
                          titleEn: 'New Lookbook Post',
                          image: '',
                          link: 'https://instagram.com',
                        },
                      ],
                    })
                  }
                  className="px-3 py-1.5 text-xs font-semibold border border-neutral-300 rounded-lg"
                >
                  + Add Post
                </button>
              </div>
              {settingsDraft.socialPosts.map((post, idx) => (
                <div
                  key={post.id}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 border border-neutral-200 rounded-lg"
                >
                  <input
                    type="text"
                    value={post.titleBn}
                    onChange={(e) => {
                      const next = [...settingsDraft.socialPosts];
                      next[idx] = { ...next[idx], titleBn: e.target.value };
                      setSettingsDraft({ ...settingsDraft, socialPosts: next });
                    }}
                    placeholder="Title Bn"
                    className="px-2.5 py-1.5 text-xs border border-neutral-300 rounded"
                  />
                  <input
                    type="text"
                    value={post.titleEn}
                    onChange={(e) => {
                      const next = [...settingsDraft.socialPosts];
                      next[idx] = { ...next[idx], titleEn: e.target.value };
                      setSettingsDraft({ ...settingsDraft, socialPosts: next });
                    }}
                    placeholder="Title En"
                    className="px-2.5 py-1.5 text-xs border border-neutral-300 rounded"
                  />
                  <input
                    type="text"
                    value={post.image}
                    onChange={(e) => {
                      const next = [...settingsDraft.socialPosts];
                      next[idx] = { ...next[idx], image: e.target.value };
                      setSettingsDraft({ ...settingsDraft, socialPosts: next });
                    }}
                    placeholder="Image URL"
                    className="px-2.5 py-1.5 text-xs border border-neutral-300 rounded"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={post.link}
                      onChange={(e) => {
                        const next = [...settingsDraft.socialPosts];
                        next[idx] = { ...next[idx], link: e.target.value };
                        setSettingsDraft({ ...settingsDraft, socialPosts: next });
                      }}
                      placeholder="Post URL"
                      className="flex-1 px-2.5 py-1.5 text-xs border border-neutral-300 rounded"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSettingsDraft({
                          ...settingsDraft,
                          socialPosts: settingsDraft.socialPosts.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-red-700 px-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleSaveSettings()}
              className="px-5 py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-xl"
            >
              Save Social Media
            </button>
          </div>
        )}

        {/* 16. NEWSLETTER */}
        {tab === 'newsletter' && data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-bold text-neutral-900">
                Subscribers ({data.newsletter.length})
              </h2>
              <div className="divide-y divide-neutral-100 max-h-96 overflow-y-auto">
                {data.newsletter.map((sub) => (
                  <div key={sub.id} className="py-2.5 flex items-center justify-between text-sm">
                    <span>{sub.email}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminFetch(`/api/admin/newsletter/${encodeURIComponent(sub.id)}`, {
                          method: 'DELETE',
                        });
                        await loadDashboard();
                      }}
                      className="text-xs text-red-700 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await adminFetch('/api/admin/newsletter/broadcast', {
                    method: 'POST',
                    body: JSON.stringify({ subject: bcSubject, body: bcBody }),
                  });
                  setBcSubject('');
                  setBcBody('');
                  await loadDashboard();
                  showToast('Broadcast saved to history!');
                }}
                className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
              >
                <h2 className="text-base font-bold text-neutral-900">Broadcast Draft</h2>
                <input
                  type="text"
                  required
                  value={bcSubject}
                  onChange={(e) => setBcSubject(e.target.value)}
                  placeholder="Campaign Subject"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <textarea
                  required
                  rows={4}
                  value={bcBody}
                  onChange={(e) => setBcBody(e.target.value)}
                  placeholder="Message content..."
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg"
                >
                  Save & Log Broadcast
                </button>
              </form>

              <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-2">
                <h3 className="text-sm font-bold text-neutral-900">Broadcast History</h3>
                {data.broadcasts.map((b) => (
                  <div key={b.id} className="p-3 bg-neutral-50 rounded-lg text-xs">
                    <p className="font-bold text-neutral-900">{b.subject}</p>
                    <p className="text-neutral-600 mt-0.5">{b.body}</p>
                    <p className="text-neutral-400 mt-1">
                      Recipients: {b.recipientCount} · {new Date(b.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 17. REPORTS & CSV */}
        {tab === 'reports' && data && (
          <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5 max-w-2xl">
            <h1 className="text-xl font-bold text-neutral-900">Reports & CSV Exports</h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  const header = ['OrderId', 'Date', 'Customer', 'Phone', 'District', 'Status', 'Payment', 'Total'];
                  const rows = data.orders.map((o) =>
                    [o.orderId, o.createdAt, o.customerName, o.phone, o.district, o.status, o.paymentMethod, o.total]
                      .map(toCsvCell)
                      .join(',')
                  );
                  downloadFile('sj-orders.csv', [header.join(','), ...rows].join('\n'), 'text/csv');
                }}
                className="p-4 border border-neutral-300 rounded-xl hover:bg-neutral-50 text-left space-y-1"
              >
                <p className="font-bold text-sm">Export Orders CSV</p>
                <p className="text-xs text-neutral-500">{data.orders.length} records</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  const header = ['ID', 'SKU', 'NameEn', 'NameBn', 'Regular', 'Sale', 'Wholesale', 'Cost', 'Stock'];
                  const rows = data.products.map((p) =>
                    [p.id, p.sku, p.nameEn, p.nameBn, p.regularPrice, p.salePrice, p.wholesalePrice, p.costPrice ?? 0, p.stock]
                      .map(toCsvCell)
                      .join(',')
                  );
                  downloadFile('sj-products.csv', [header.join(','), ...rows].join('\n'), 'text/csv');
                }}
                className="p-4 border border-neutral-300 rounded-xl hover:bg-neutral-50 text-left space-y-1"
              >
                <p className="font-bold text-sm">Export Products CSV</p>
                <p className="text-xs text-neutral-500">{data.products.length} records</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  const header = ['Name', 'Phone', 'Email', 'District', 'Orders', 'TotalSpent'];
                  const rows = customers.map((c) =>
                    [c.name, c.phone, c.email, c.district, c.count, c.spent].map(toCsvCell).join(',')
                  );
                  downloadFile('sj-customers.csv', [header.join(','), ...rows].join('\n'), 'text/csv');
                }}
                className="p-4 border border-neutral-300 rounded-xl hover:bg-neutral-50 text-left space-y-1"
              >
                <p className="font-bold text-sm">Export Customers CSV</p>
                <p className="text-xs text-neutral-500">{customers.length} records</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  const header = ['LogId', 'Date', 'Product', 'Delta', 'NewStock', 'Reason'];
                  const rows = data.inventoryLogs.map((l) =>
                    [l.id, l.createdAt, l.productName, l.delta, l.newStock, l.reason]
                      .map(toCsvCell)
                      .join(',')
                  );
                  downloadFile('sj-inventory-logs.csv', [header.join(','), ...rows].join('\n'), 'text/csv');
                }}
                className="p-4 border border-neutral-300 rounded-xl hover:bg-neutral-50 text-left space-y-1"
              >
                <p className="font-bold text-sm">Export Inventory CSV</p>
                <p className="text-xs text-neutral-500">{data.inventoryLogs.length} records</p>
              </button>
            </div>
          </div>
        )}

        {/* 18. SECURITY & GOOGLE ADMIN SESSION */}
        {tab === 'security' && data && (
          <div className="space-y-6 max-w-2xl">
            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
              <h1 className="text-xl font-bold text-neutral-900">
                Admin Password & Google Admin Session
              </h1>
              <p className="text-xs text-neutral-600">
                Active Session Method:{' '}
                <span className="font-semibold uppercase">{authMethod}</span>
              </p>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = (await adminFetch('/api/admin/change-password', {
                    method: 'POST',
                    body: JSON.stringify({ newPassword: newAdminPass }),
                  })) as { envOverrideActive?: boolean };
                  setNewAdminPass('');
                  showToast(
                    res.envOverrideActive
                      ? 'Password saved (Note: ADMIN_PASSCODE env secret currently takes priority)'
                      : 'Admin password updated successfully!'
                  );
                }}
                className="flex gap-2"
              >
                <input
                  type="password"
                  required
                  minLength={4}
                  value={newAdminPass}
                  onChange={(e) => setNewAdminPass(e.target.value)}
                  placeholder="New Admin Password"
                  className="flex-1 px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg"
                >
                  Update Password
                </button>
              </form>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-neutral-900">Authorized Google Admin Emails</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await adminFetch('/api/admin/admins', {
                    method: 'POST',
                    body: JSON.stringify({ email: newAdminEmail }),
                  });
                  setNewAdminEmail('');
                  await loadDashboard();
                }}
                className="flex gap-2"
              >
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="flex-1 px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg"
                >
                  Add Admin Email
                </button>
              </form>

              <div className="divide-y divide-neutral-100">
                {data.adminEmails.map((em) => (
                  <div key={em} className="py-2 flex items-center justify-between text-sm">
                    <span>{em}</span>
                    {data.adminEmails.length > 1 && (
                      <button
                        type="button"
                        onClick={async () => {
                          await adminFetch(`/api/admin/admins/${encodeURIComponent(em)}`, {
                            method: 'DELETE',
                          });
                          await loadDashboard();
                        }}
                        className="text-xs text-red-700 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-3">
              <h2 className="text-base font-bold text-neutral-900">
                High-Traffic Ad Mode & Firestore Backup
              </h2>
              <p className="text-xs text-neutral-600">
                Public visitors read from fast Express RAM cache + static catalog.json (0 Firestore reads per visitor), preventing daily quota exhaustion during heavy ad traffic.
              </p>
              <button
                type="button"
                onClick={async () => {
                  const res = (await adminFetch('/api/admin/sync-firestore', { method: 'POST' })) as {
                    synced?: boolean;
                  };
                  await loadDashboard();
                  onCatalogMutated();
                  showToast(res.synced ? 'Firestore backup synced!' : 'No Firestore changes found');
                }}
                className="px-4 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg"
              >
                Sync from Firestore Backup
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
