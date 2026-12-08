import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Expand,
  ExternalLink,
  Heart,
  MessageCircle,
  Minus,
  Play,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import type { CartItem, Category, Language, Product, Review } from '../types/store';
import { extractYouTubeId, formatBDT, TRANSLATIONS } from '../lib/i18n';
import { SafeImage } from './SafeImage';

interface SelectedVariantRow {
  rowId: string;
  imageIndex: number;
  image: string;
  colorName: string;
  size: string;
  qty: number;
}

interface ProductDetailViewProps {
  product: Product;
  categories: Category[];
  reviews: Review[];
  lang: Language;
  whatsappNumber: string;
  isWishlisted: boolean;
  currentUserName: string;
  currentUserId: string;
  onBack: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddVariantsToCart: (items: CartItem[], openCheckout?: boolean) => void;
  onSubmitReview: (productId: string, authorName: string, rating: number, comment: string) => Promise<void>;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  categories,
  reviews,
  lang,
  whatsappNumber,
  isWishlisted,
  currentUserName,
  onBack,
  onToggleWishlist,
  onAddVariantsToCart,
  onSubmitReview,
}) => {
  const t = TRANSLATIONS[lang];
  const title = lang === 'bn' ? product.nameBn : product.nameEn;
  const description = lang === 'bn' ? product.descriptionBn : product.descriptionEn;
  const cat = categories.find((c) => c.slug === product.categorySlug);
  const catLabel = cat ? (lang === 'bn' ? cat.nameBn : cat.nameEn) : product.categorySlug;

  const images =
    product.images.length > 0
      ? product.images
      : [{ url: '', colorName: product.colors[0] || 'Standard' }];
  const sizes = product.sizes.length > 0 ? product.sizes : ['M', 'L', 'XL'];
  const unitPrice = product.salePrice > 0 ? product.salePrice : product.regularPrice;

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  // Multi-Color & Multi-Size Selection Rows
  const [variantRows, setVariantRows] = useState<SelectedVariantRow[]>([
    {
      rowId: `row-0-${Date.now()}`,
      imageIndex: 0,
      image: images[0]?.url || '',
      colorName: images[0]?.colorName || product.colors[0] || 'Standard',
      size: sizes[0] || 'M',
      qty: 1,
    },
  ]);

  // Review Form State
  const [revName, setRevName] = useState(currentUserName || '');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revStatus, setRevStatus] = useState<string>('');

  const selectedImageIndices = useMemo(
    () => new Set(variantRows.map((r) => r.imageIndex)),
    [variantRows]
  );

  const togglePickColorImage = (imgIdx: number) => {
    setActiveImageIdx(imgIdx);
    const imgObj = images[imgIdx];
    const colorName = imgObj?.colorName || product.colors[imgIdx] || `Color ${imgIdx + 1}`;
    const alreadyExists = variantRows.some((r) => r.imageIndex === imgIdx);
    if (alreadyExists) {
      if (variantRows.length > 1) {
        setVariantRows((prev) => prev.filter((r) => r.imageIndex !== imgIdx));
      }
      return;
    }
    setVariantRows((prev) => [
      ...prev,
      {
        rowId: `row-${imgIdx}-${Date.now()}`,
        imageIndex: imgIdx,
        image: imgObj?.url || '',
        colorName,
        size: sizes[0] || 'M',
        qty: 1,
      },
    ]);
  };

  const addAnotherSizeForColor = (row: SelectedVariantRow) => {
    const nextSizeIdx = (sizes.indexOf(row.size) + 1) % sizes.length;
    setVariantRows((prev) => [
      ...prev,
      {
        rowId: `row-${row.imageIndex}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        imageIndex: row.imageIndex,
        image: row.image,
        colorName: row.colorName,
        size: sizes[nextSizeIdx] || sizes[0] || 'M',
        qty: 1,
      },
    ]);
  };

  const updateRowSize = (rowId: string, size: string) => {
    setVariantRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, size } : r)));
  };

  const updateRowQty = (rowId: string, delta: number) => {
    setVariantRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, qty: Math.max(1, Math.min(99, r.qty + delta)) } : r))
    );
  };

  const removeRow = (rowId: string) => {
    if (variantRows.length <= 1) return;
    setVariantRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const totalQty = variantRows.reduce((s, r) => s + r.qty, 0);
  const totalAmount = totalQty * unitPrice;

  const buildCartItems = (): CartItem[] =>
    variantRows.map((r) => ({
      id: `${product.id}-${r.colorName}-${r.size}`,
      productId: product.id,
      nameBn: product.nameBn,
      nameEn: product.nameEn,
      image: r.image || images[0]?.url || '',
      colorName: r.colorName,
      size: r.size,
      qty: r.qty,
      unitPrice,
      regularPrice: product.regularPrice,
      sku: product.sku,
    }));

  const handleWhatsAppOrder = () => {
    const lines = variantRows
      .map(
        (r, idx) =>
          `${idx + 1}. ${r.colorName} | Size: ${r.size} | Qty: ${r.qty} = ${formatBDT(r.qty * unitPrice)}`
      )
      .join('\n');
    const msg = encodeURIComponent(
      `Assalamu Alaikum SJ Sports!\nI want to order:\n*${title}* (${product.sku})\n${lines}\n*Total (${totalQty} pcs): ${formatBDT(totalAmount)}*`
    );
    const cleanPhone = whatsappNumber.replace(/[^\d]/g, '') || '8801604703820';
    window.open(`https://wa.me/${cleanPhone}?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  const youtubeId = extractYouTubeId(product.youtubeUrl);
  const productReviews = reviews.filter((r) => r.productId === product.id);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revComment.trim()) return;
    await onSubmitReview(product.id, revName.trim(), revRating, revComment.trim());
    setRevComment('');
    setRevStatus(
      lang === 'bn'
        ? 'আপনার রিভিউ জমা হয়েছে। অ্যাডমিন অনুমোদনের পর দেখাবে।'
        : 'Review submitted! It will appear once approved by admin.'
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-12"
    >
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-neutral-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{lang === 'bn' ? 'শপে ফিরে যান' : 'Back to Shop'}</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Gallery Column */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
          <div
            className="relative aspect-[4/3] bg-neutral-100 rounded-xl overflow-hidden border border-neutral-200 cursor-crosshair"
            onMouseMove={(e) => {
              if (!zoomActive) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomPos({ x, y });
            }}
            onClick={() => setZoomActive((z) => !z)}
          >
            <SafeImage
              src={images[activeImageIdx]?.url}
              alt={`${title} - ${images[activeImageIdx]?.colorName || ''}`}
              className="w-full h-full object-cover transition-transform duration-200"
            />
            {zoomActive && images[activeImageIdx]?.url && (
              <div
                className="absolute inset-0 bg-no-repeat pointer-events-none"
                style={{
                  backgroundImage: `url(${images[activeImageIdx].url})`,
                  backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                  backgroundSize: '210%',
                }}
              />
            )}

            <div
              className="absolute bottom-3 right-3 flex items-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setZoomActive((z) => !z)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                  zoomActive
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-white/95 text-neutral-800 border-neutral-200 hover:bg-white'
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>{t.zoomView}</span>
              </button>
              <button
                type="button"
                onClick={() => setFullscreenOpen(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/95 text-neutral-800 border border-neutral-200 hover:bg-white flex items-center gap-1.5"
              >
                <Expand className="w-3.5 h-3.5" />
                <span>{t.fullScreenGallery}</span>
              </button>
            </div>
          </div>

          {/* Multi-Color Photo Picker Grid */}
          <div>
            <p className="text-xs font-medium text-neutral-600 mb-2.5">{t.multiVariantHint}</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {images.map((img, idx) => {
                const isPicked = selectedImageIndices.has(idx);
                const isActive = activeImageIdx === idx;
                return (
                  <div
                    key={`${img.colorName}-${idx}`}
                    className={`rounded-xl border p-1.5 bg-white transition-colors ${
                      isActive ? 'border-neutral-900' : 'border-neutral-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className="w-full aspect-square rounded-lg overflow-hidden bg-neutral-100 mb-1.5"
                    >
                      <SafeImage
                        src={img.url}
                        alt={img.colorName}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <p className="text-[11px] font-medium text-neutral-800 truncate text-center mb-1">
                      {img.colorName}
                    </p>
                    <button
                      type="button"
                      onClick={() => togglePickColorImage(idx)}
                      className={`w-full py-1.5 px-2 rounded-md text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                        isPicked
                          ? 'bg-neutral-900 text-white'
                          : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200'
                      }`}
                    >
                      {isPicked ? <Check className="w-3 h-3" /> : null}
                      <span>{isPicked ? t.pickedColor : t.pickColor}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Purchase Module */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <span>{catLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{product.sku}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {product.stock > 0 ? `${t.inStock} (${product.stock})` : t.outOfStock}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  className={`p-2 rounded-lg border transition-colors ${
                    isWishlisted
                      ? 'bg-red-700 text-white border-red-700'
                      : 'border-neutral-200 text-neutral-600 hover:text-neutral-900'
                  }`}
                  aria-label={t.wishlist}
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                </button>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 mt-2 leading-tight">
                {title}
              </h1>

              <div className="flex flex-wrap items-baseline gap-3 mt-3 tabular-nums">
                <span className="text-2xl font-bold font-mono text-neutral-900">
                  {formatBDT(unitPrice)}
                </span>
                {product.regularPrice > unitPrice && (
                  <>
                    <span className="text-base text-neutral-400 line-through font-mono">
                      {formatBDT(product.regularPrice)}
                    </span>
                    <span className="text-xs font-semibold text-red-700">
                      -{product.discountPercent}% OFF
                    </span>
                  </>
                )}
                {product.wholesalePrice > 0 && (
                  <span className="text-xs text-neutral-500 font-mono">
                    · {t.wholesalePrice}: {formatBDT(product.wholesalePrice)}
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-neutral-600 leading-relaxed">{description}</p>

            {/* Multi-Color & Multi-Size Rows */}
            <div className="border-t border-neutral-200 pt-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-900">{t.multiVariantTitle}</h2>
                <span className="text-xs text-neutral-500 tabular-nums">
                  {variantRows.length} {lang === 'bn' ? 'টি ভ্যারিয়েন্ট' : 'variants'}
                </span>
              </div>

              <div className="space-y-3">
                {variantRows.map((row) => (
                  <div
                    key={row.rowId}
                    className="border border-neutral-200 rounded-xl p-3 bg-neutral-50/70 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SafeImage
                          src={row.image}
                          alt={row.colorName}
                          className="w-11 h-11 rounded-lg object-cover border border-neutral-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-neutral-900 truncate">
                            {row.colorName}
                          </p>
                          <p className="text-xs font-mono text-neutral-500 tabular-nums">
                            {formatBDT(unitPrice)} × {row.qty} = {formatBDT(unitPrice * row.qty)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center border border-neutral-300 bg-white rounded-lg">
                          <button
                            type="button"
                            onClick={() => updateRowQty(row.rowId, -1)}
                            className="w-8 h-8 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 rounded-l-lg"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-mono tabular-nums font-semibold">
                            {row.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateRowQty(row.rowId, 1)}
                            className="w-8 h-8 flex items-center justify-center text-neutral-700 hover:bg-neutral-100 rounded-r-lg"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {variantRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRow(row.rowId)}
                            className="p-2 text-neutral-400 hover:text-red-700"
                            aria-label="Remove variant"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sizes.map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => updateRowSize(row.rowId, sz)}
                            className={`px-2.5 py-1 text-xs font-mono rounded-md border transition-colors ${
                              row.size === sz
                                ? 'bg-neutral-900 text-white border-neutral-900'
                                : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-900'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => addAnotherSizeForColor(row)}
                        className="text-xs font-semibold text-neutral-800 hover:underline whitespace-nowrap"
                      >
                        {t.addAnotherSize}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Selected Total Summary & CTAs */}
            <div className="border-t border-neutral-200 pt-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-neutral-600">{t.selectedVariantsTotal}</span>
                <span className="font-mono font-bold text-lg text-neutral-900 tabular-nums">
                  {totalQty} pcs · {formatBDT(totalAmount)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => onAddVariantsToCart(buildCartItems(), false)}
                  className="py-3 px-4 rounded-xl border border-neutral-900 text-neutral-900 text-sm font-semibold hover:bg-neutral-100 disabled:opacity-40 transition-colors flex items-center justify-center gap-2"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{t.addToBag}</span>
                </button>
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => onAddVariantsToCart(buildCartItems(), true)}
                  className="py-3 px-4 rounded-xl bg-neutral-900 text-white text-sm font-semibold hover:bg-neutral-800 disabled:opacity-40 transition-colors"
                >
                  {t.orderNow}
                </button>
              </div>

              <button
                type="button"
                onClick={handleWhatsAppOrder}
                className="w-full py-2.5 px-4 rounded-xl border border-emerald-700 text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.whatsappOrder}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* YouTube Video Review Section (Auto-shown if admin added youtubeUrl) */}
      {youtubeId && (
        <section className="mt-10 bg-white border border-neutral-200 rounded-xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Play className="w-4 h-4 text-red-700" />
              <h2 className="text-lg font-bold text-neutral-900">{t.youtubeReview}</h2>
            </div>
            <a
              href={product.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 hover:underline"
            >
              <span>{t.watchOnYoutube}</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
          <div className="aspect-video w-full max-w-3xl rounded-xl overflow-hidden bg-neutral-950 border border-neutral-200">
            <iframe
              src={`https://www.youtube.com/embed/${youtubeId}`}
              title={`${title} Video Review`}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </section>
      )}

      {/* Product Reviews & Submission */}
      <section className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-bold text-neutral-900">
            {t.customerReviews} ({productReviews.length})
          </h2>
          {productReviews.length === 0 ? (
            <p className="text-sm text-neutral-500">
              {lang === 'bn'
                ? 'এই পণ্যের জন্য এখনো কোনো অনুমোদিত রিভিউ নেই।'
                : 'No approved reviews for this product yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {productReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white border border-neutral-200 rounded-xl p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-neutral-900">{rev.authorName}</span>
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-neutral-600">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleReviewSubmit}
          className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-base font-semibold text-neutral-900">
            {lang === 'bn' ? 'আপনার রিভিউ লিখুন' : 'Write a Review'}
          </h3>
          <input
            type="text"
            required
            value={revName}
            onChange={(e) => setRevName(e.target.value)}
            placeholder={lang === 'bn' ? 'আপনার নাম ও শহর' : 'Your Name & City'}
            className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-neutral-600">{lang === 'bn' ? 'রেটিং:' : 'Rating:'}</span>
            {[1, 2, 3, 4, 5].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRevRating(r)}
                className={`p-1 ${r <= revRating ? 'text-amber-500' : 'text-neutral-300'}`}
              >
                <Star className="w-4 h-4 fill-current" />
              </button>
            ))}
          </div>
          <textarea
            required
            rows={3}
            value={revComment}
            onChange={(e) => setRevComment(e.target.value)}
            placeholder={lang === 'bn' ? 'পণ্যের মান সম্পর্কে আপনার মতামত...' : 'Share your experience...'}
            className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
          />
          <button
            type="submit"
            className="w-full py-2.5 px-4 bg-neutral-900 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800 transition-colors"
          >
            {lang === 'bn' ? 'রিভিউ পাঠান' : 'Submit Review'}
          </button>
          {revStatus && <p className="text-xs text-emerald-700 font-medium">{revStatus}</p>}
        </form>
      </section>

      {/* Fullscreen Image Gallery Modal */}
      <AnimatePresence>
        {fullscreenOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={() => setFullscreenOpen(false)}
              className="absolute top-4 right-4 p-2.5 rounded-lg bg-white/10 text-white hover:bg-white/20"
              aria-label="Close gallery"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="max-w-4xl w-full max-h-[75vh] flex items-center justify-center">
              <SafeImage
                src={images[activeImageIdx]?.url}
                alt={title}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
            <div className="flex items-center gap-2 mt-4 overflow-x-auto max-w-full pb-2">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                    activeImageIdx === idx ? 'border-white' : 'border-transparent opacity-60'
                  }`}
                >
                  <SafeImage src={img.url} alt={img.colorName} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
