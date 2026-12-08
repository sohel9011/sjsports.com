import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Mail,
  Search,
  Star,
} from 'lucide-react';
import type {
  Banner,
  Category,
  Language,
  Product,
  Review,
  SectionKey,
  SiteSettings,
} from '../types/store';
import { TRANSLATIONS } from '../lib/i18n';
import { ProductCard } from './ProductCard';
import { SafeImage } from './SafeImage';

interface StorefrontViewProps {
  mode: 'home' | 'shop';
  products: Product[];
  categories: Category[];
  banners: Banner[];
  reviews: Review[];
  recentlyViewed: Product[];
  settings: SiteSettings;
  lang: Language;
  wishlistIds: string[];
  compareIds: string[];
  searchQuery: string;
  selectedCategory: string;
  selectedSection: SectionKey | 'all';
  onSearchChange: (q: string) => void;
  onSelectCategory: (slug: string) => void;
  onSelectSection: (sec: SectionKey | 'all') => void;
  onGoShop: (opts?: { category?: string; section?: SectionKey | 'all' }) => void;
  onOpenProduct: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onSubscribeNewsletter: (email: string) => Promise<void>;
}

const SECTION_CONFIG: Array<{
  key: SectionKey;
  labelKey: keyof typeof TRANSLATIONS.en;
}> = [
  { key: 'mens', labelKey: 'mensFashion' },
  { key: 'womens', labelKey: 'womensFashion' },
  { key: 'new_arrivals', labelKey: 'newArrivals' },
  { key: 'best_sellers', labelKey: 'bestSellers' },
  { key: 'special', labelKey: 'specialCollection' },
  { key: 'featured', labelKey: 'featured' },
  { key: 'trending', labelKey: 'trending' },
  { key: 'discount_deals', labelKey: 'discountDeals' },
  { key: 'you_may_like', labelKey: 'youMayLike' },
];

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  mode,
  products,
  categories,
  banners,
  reviews,
  recentlyViewed,
  settings,
  lang,
  wishlistIds,
  compareIds,
  searchQuery,
  selectedCategory,
  selectedSection,
  onSearchChange,
  onSelectCategory,
  onSelectSection,
  onGoShop,
  onOpenProduct,
  onToggleWishlist,
  onToggleCompare,
  onQuickAdd,
  onSubscribeNewsletter,
}) => {
  const t = TRANSLATIONS[lang];
  const [bannerIdx, setBannerIdx] = useState(0);
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'discount'>('newest');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterMsg, setNewsletterMsg] = useState('');

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % banners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [banners.length]);

  const activeBanner = banners[bannerIdx % Math.max(1, banners.length)];

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.active) return false;
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;
      if (selectedSection !== 'all' && !p.sections.includes(selectedSection)) return false;
      if (q) {
        const hay = `${p.nameBn} ${p.nameEn} ${p.sku} ${p.categorySlug} ${p.colors.join(' ')} ${p.images.map((i) => i.colorName).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const pa = a.salePrice > 0 ? a.salePrice : a.regularPrice;
      const pb = b.salePrice > 0 ? b.salePrice : b.regularPrice;
      if (sortBy === 'price_asc') return pa - pb;
      if (sortBy === 'price_desc') return pb - pa;
      if (sortBy === 'discount') return b.discountPercent - a.discountPercent;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [products, searchQuery, selectedCategory, selectedSection, sortBy]);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    await onSubscribeNewsletter(newsletterEmail.trim());
    setNewsletterEmail('');
    setNewsletterMsg(
      lang === 'bn' ? 'সাবস্ক্রিপশন সফল হয়েছে!' : 'Subscribed successfully!'
    );
  };

  if (mode === 'shop') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-neutral-200">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">{t.allProducts}</h1>
            <p className="text-xs text-neutral-500 mt-1 tabular-nums">
              {filteredProducts.length} {lang === 'bn' ? 'টি পণ্য পাওয়া গেছে' : 'products available'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
            >
              <option value="newest">{t.sortNewest}</option>
              <option value="price_asc">{t.sortPriceLow}</option>
              <option value="price_desc">{t.sortPriceHigh}</option>
              <option value="discount">{t.sortDiscount}</option>
            </select>
          </div>
        </div>

        {/* Category & Section Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onSelectCategory('all');
              onSelectSection('all');
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              selectedCategory === 'all' && selectedSection === 'all'
                ? 'bg-neutral-900 text-white border-neutral-900'
                : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900'
            }`}
          >
            {t.allProducts}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onSelectCategory(cat.slug)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                selectedCategory === cat.slug
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900'
              }`}
            >
              {lang === 'bn' ? cat.nameBn : cat.nameEn}
            </button>
          ))}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center">
            <p className="text-neutral-600 text-sm">{t.noProductsFound}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredProducts.map((prod) => (
              <ProductCard
                key={prod.id}
                product={prod}
                categories={categories}
                lang={lang}
                isWishlisted={wishlistIds.includes(prod.id)}
                isCompared={compareIds.includes(prod.id)}
                onOpen={onOpenProduct}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-12 pb-16">
      {/* 1. Hero Banner Slider */}
      {settings.sections.hero && activeBanner && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="relative rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-900 aspect-[16/9] max-h-[540px] w-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeBanner.id}
                initial={{ opacity: 0.3 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0.3 }}
                transition={{ duration: 0.35 }}
                className="absolute inset-0"
              >
                <SafeImage
                  src={activeBanner.image}
                  alt={lang === 'bn' ? activeBanner.titleBn : activeBanner.titleEn}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
              </motion.div>
            </AnimatePresence>

            <div className="relative z-10 h-full flex flex-col justify-end p-6 sm:p-10 lg:p-14 max-w-2xl text-white">
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
                {lang === 'bn' ? activeBanner.titleBn : activeBanner.titleEn}
              </h1>
              <p className="text-sm sm:text-base text-neutral-200 mt-3 line-clamp-2">
                {lang === 'bn' ? activeBanner.subtitleBn : activeBanner.subtitleEn}
              </p>
              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const link = activeBanner.ctaLink;
                    if (link === 'shop' || !link) {
                      onGoShop({ category: 'all', section: 'all' });
                    } else {
                      onGoShop({ category: 'all', section: link as SectionKey });
                    }
                  }}
                  className="px-5 py-2.5 bg-white text-neutral-900 text-sm font-semibold rounded-xl hover:bg-neutral-100 transition-colors inline-flex items-center gap-2"
                >
                  <span>{lang === 'bn' ? activeBanner.ctaBn : activeBanner.ctaEn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {banners.length > 1 && (
              <div className="absolute bottom-5 right-5 z-10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setBannerIdx((prev) => (prev - 1 + banners.length) % banners.length)
                  }
                  className="w-9 h-9 rounded-lg bg-white/90 text-neutral-900 flex items-center justify-center hover:bg-white"
                  aria-label="Previous slide"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setBannerIdx((prev) => (prev + 1) % banners.length)}
                  className="w-9 h-9 rounded-lg bg-white/90 text-neutral-900 flex items-center justify-center hover:bg-white"
                  aria-label="Next slide"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Categories Grid */}
      {settings.sections.categories && categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl sm:text-2xl font-bold text-neutral-900">{t.categories}</h2>
            <button
              type="button"
              onClick={() => onGoShop({ category: 'all', section: 'all' })}
              className="text-sm font-semibold text-neutral-700 hover:text-neutral-900 inline-flex items-center gap-1"
            >
              <span>{t.allProducts}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => onGoShop({ category: cat.slug, section: 'all' })}
                className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100 text-left"
              >
                <SafeImage
                  src={cat.image}
                  alt={lang === 'bn' ? cat.nameBn : cat.nameEn}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <h3 className="text-base font-bold leading-snug">
                    {lang === 'bn' ? cat.nameBn : cat.nameEn}
                  </h3>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3. Dynamic Section Carousels (Controlled by Admin Toggles) */}
      {SECTION_CONFIG.map(({ key, labelKey }) => {
        if (!settings.sections[key]) return null;
        const sectionProducts = products.filter((p) => p.active && p.sections.includes(key));
        if (sectionProducts.length === 0) return null;

        return (
          <section
            key={key}
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 border-t border-neutral-200/80"
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl sm:text-2xl font-bold text-neutral-900">{t[labelKey]}</h2>
              <button
                type="button"
                onClick={() => onGoShop({ category: 'all', section: key })}
                className="text-sm font-semibold text-neutral-700 hover:text-neutral-900 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{lang === 'bn' ? 'সব দেখুন' : 'View All'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {sectionProducts.slice(0, 4).map((prod) => (
                <ProductCard
                  key={`${key}-${prod.id}`}
                  product={prod}
                  categories={categories}
                  lang={lang}
                  isWishlisted={wishlistIds.includes(prod.id)}
                  isCompared={compareIds.includes(prod.id)}
                  onOpen={onOpenProduct}
                  onToggleWishlist={onToggleWishlist}
                  onToggleCompare={onToggleCompare}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          </section>
        );
      })}

      {/* 4. Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 border-t border-neutral-200/80">
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 mb-5">
            {t.recentlyViewed}
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {recentlyViewed.slice(0, 4).map((prod) => (
              <ProductCard
                key={`recent-${prod.id}`}
                product={prod}
                categories={categories}
                lang={lang}
                isWishlisted={wishlistIds.includes(prod.id)}
                isCompared={compareIds.includes(prod.id)}
                onOpen={onOpenProduct}
                onToggleWishlist={onToggleWishlist}
                onToggleCompare={onToggleCompare}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        </section>
      )}

      {/* 5. Approved Reviews */}
      {settings.sections.reviews && reviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 border-t border-neutral-200/80">
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 mb-5">
            {t.customerReviews}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.slice(0, 6).map((rev) => (
              <div
                key={rev.id}
                className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-neutral-700 leading-relaxed">{rev.comment}</p>
                <p className="text-xs font-semibold text-neutral-900">{rev.authorName}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. Social Feed */}
      {settings.sections.social_posts && settings.socialPosts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 border-t border-neutral-200/80">
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 mb-5">{t.socialFeed}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {settings.socialPosts.map((post) => (
              <a
                key={post.id}
                href={post.link}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100 block"
              >
                <SafeImage
                  src={post.image}
                  alt={lang === 'bn' ? post.titleBn : post.titleEn}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-3.5 left-4 right-4 text-white">
                  <p className="text-[11px] uppercase tracking-wider text-neutral-300">
                    {post.platform}
                  </p>
                  <p className="text-sm font-semibold mt-0.5">
                    {lang === 'bn' ? post.titleBn : post.titleEn}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* 7. Newsletter Subscription */}
      {settings.sections.newsletter && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
          <div className="bg-neutral-900 text-white rounded-2xl p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl space-y-1.5">
              <h2 className="text-xl sm:text-2xl font-bold">{t.newsletterTitle}</h2>
              <p className="text-sm text-neutral-300">{t.newsletterSubtitle}</p>
            </div>
            <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
              <div className="relative sm:w-72">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-white text-neutral-900 rounded-xl focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-red-700 text-white text-sm font-semibold rounded-xl hover:bg-red-600 transition-colors whitespace-nowrap"
              >
                {t.subscribe}
              </button>
            </form>
            {newsletterMsg && <p className="text-xs text-emerald-400 font-medium">{newsletterMsg}</p>}
          </div>
        </section>
      )}
    </div>
  );
};
