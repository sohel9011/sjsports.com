import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeftRight, Heart, ShoppingBag } from 'lucide-react';
import type { Category, Language, Product } from '../types/store';
import { formatBDT, TRANSLATIONS } from '../lib/i18n';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  categories: Category[];
  lang: Language;
  isWishlisted: boolean;
  isCompared: boolean;
  onOpen: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  categories,
  lang,
  isWishlisted,
  isCompared,
  onOpen,
  onToggleWishlist,
  onToggleCompare,
  onQuickAdd,
}) => {
  const t = TRANSLATIONS[lang];
  const title = lang === 'bn' ? product.nameBn : product.nameEn;
  const cat = categories.find((c) => c.slug === product.categorySlug);
  const catLabel = cat ? (lang === 'bn' ? cat.nameBn : cat.nameEn) : product.categorySlug;
  const primaryImage = product.images[0]?.url || '';
  const secondaryImage = product.images[1]?.url || '';
  const effectivePrice = product.salePrice > 0 ? product.salePrice : product.regularPrice;
  const hasDiscount = product.regularPrice > effectivePrice && product.discountPercent > 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="group bg-white border border-neutral-200/80 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      <div
        onClick={() => onOpen(product)}
        className="relative aspect-[4/3] bg-neutral-100 overflow-hidden cursor-pointer"
      >
        <SafeImage
          src={primaryImage}
          alt={title}
          className="w-full h-full object-cover transition-opacity duration-300 group-hover:opacity-95"
        />
        {secondaryImage && (
          <SafeImage
            src={secondaryImage}
            alt={`${title} alternate`}
            className="w-full h-full object-cover absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          />
        )}

        {hasDiscount && (
          <span className="absolute top-3 left-3 bg-neutral-900/90 text-white text-[11px] font-mono tabular-nums px-2 py-0.5 rounded">
            -{product.discountPercent}%
          </span>
        )}

        <div
          className="absolute top-2.5 right-2.5 flex flex-col gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={t.wishlist}
            className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-colors ${
              isWishlisted
                ? 'bg-red-700 text-white border-red-700'
                : 'bg-white/95 text-neutral-700 border-neutral-200 hover:bg-neutral-900 hover:text-white'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onToggleCompare(product)}
            aria-label={t.compare}
            className={`w-9 h-9 rounded-lg flex items-center justify-center border transition-colors ${
              isCompared
                ? 'bg-neutral-900 text-white border-neutral-900'
                : 'bg-white/95 text-neutral-700 border-neutral-200 hover:bg-neutral-900 hover:text-white'
            }`}
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-neutral-500 mb-1">
            <span className="truncate">{catLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {product.stock > 0 ? `${t.inStock} (${product.stock})` : t.outOfStock}
            </span>
          </div>

          <h3
            onClick={() => onOpen(product)}
            className="text-[15px] font-semibold text-neutral-900 leading-snug line-clamp-2 cursor-pointer hover:underline"
          >
            {title}
          </h3>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-base font-bold text-neutral-900 font-mono">
                {formatBDT(effectivePrice)}
              </span>
              {hasDiscount && (
                <span className="text-xs text-neutral-400 line-through font-mono">
                  {formatBDT(product.regularPrice)}
                </span>
              )}
            </div>
            {product.wholesalePrice > 0 && (
              <span className="text-[11px] text-neutral-500 font-mono tabular-nums whitespace-nowrap">
                {t.wholesalePrice}: {formatBDT(product.wholesalePrice)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpen(product)}
              className="flex-1 py-2 px-3 text-xs font-semibold border border-neutral-300 text-neutral-800 rounded-lg hover:bg-neutral-100 transition-colors whitespace-nowrap"
            >
              {t.viewDetails}
            </button>
            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => onQuickAdd(product)}
              className="py-2 px-3 text-xs font-semibold bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 disabled:opacity-40 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{t.addToBag}</span>
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
};
