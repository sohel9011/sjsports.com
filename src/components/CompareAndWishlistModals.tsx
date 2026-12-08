import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Trash2, X } from 'lucide-react';
import type { Language, Product } from '../types/store';
import { formatBDT, TRANSLATIONS } from '../lib/i18n';
import { SafeImage } from './SafeImage';

interface CompareModalProps {
  open: boolean;
  products: Product[];
  lang: Language;
  onClose: () => void;
  onRemove: (productId: string) => void;
  onOpenProduct: (product: Product) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  open,
  products,
  lang,
  onClose,
  onRemove,
  onOpenProduct,
}) => {
  const t = TRANSLATIONS[lang];

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            className="relative z-10 bg-white border border-neutral-200 rounded-2xl max-w-4xl w-full max-h-[85vh] overflow-auto p-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 mb-5">
              <h2 className="text-lg font-bold text-neutral-900">{t.compareProducts}</h2>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-neutral-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {products.length === 0 ? (
              <p className="text-sm text-neutral-500 py-8 text-center">
                {lang === 'bn'
                  ? 'তুলনা করার জন্য সর্বোচ্চ ৩টি পণ্য সিলেক্ট করুন।'
                  : 'Select up to 3 products to compare side by side.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200">
                      <th className="py-3 pr-4 text-xs font-semibold text-neutral-500 w-32">
                        {lang === 'bn' ? 'বৈশিষ্ট্য' : 'Attribute'}
                      </th>
                      {products.map((p) => (
                        <th key={p.id} className="py-3 px-3 min-w-[180px] align-top">
                          <div className="space-y-2">
                            <SafeImage
                              src={p.images[0]?.url}
                              alt={p.nameEn}
                              className="w-full aspect-[4/3] rounded-lg object-cover border border-neutral-200"
                            />
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenProduct(p);
                                }}
                                className="font-semibold text-neutral-900 text-left hover:underline line-clamp-2"
                              >
                                {lang === 'bn' ? p.nameBn : p.nameEn}
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemove(p.id)}
                                className="text-neutral-400 hover:text-red-700 shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 tabular-nums">
                    <tr>
                      <td className="py-3 pr-4 text-xs text-neutral-500">Sale Price</td>
                      {products.map((p) => (
                        <td key={p.id} className="py-3 px-3 font-mono font-bold text-neutral-900">
                          {formatBDT(p.salePrice || p.regularPrice)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-neutral-500">Regular Price</td>
                      {products.map((p) => (
                        <td key={p.id} className="py-3 px-3 font-mono text-neutral-500">
                          {formatBDT(p.regularPrice)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-neutral-500">{t.wholesalePrice}</td>
                      {products.map((p) => (
                        <td key={p.id} className="py-3 px-3 font-mono text-neutral-700">
                          {p.wholesalePrice > 0 ? formatBDT(p.wholesalePrice) : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-neutral-500">Discount</td>
                      {products.map((p) => (
                        <td key={p.id} className="py-3 px-3 font-mono text-red-700 font-semibold">
                          {p.discountPercent > 0 ? `-${p.discountPercent}%` : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-neutral-500">Stock</td>
                      {products.map((p) => (
                        <td key={p.id} className="py-3 px-3 font-mono">
                          {p.stock}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-neutral-500">Sizes</td>
                      {products.map((p) => (
                        <td key={p.id} className="py-3 px-3 text-xs font-mono">
                          {p.sizes.join(', ')}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-xs text-neutral-500">Colors</td>
                      {products.map((p) => (
                        <td key={p.id} className="py-3 px-3 text-xs">
                          {p.images.map((i) => i.colorName).join(', ') || p.colors.join(', ')}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

interface WishlistDrawerProps {
  open: boolean;
  products: Product[];
  lang: Language;
  onClose: () => void;
  onRemove: (productId: string) => void;
  onOpenProduct: (product: Product) => void;
}

export const WishlistDrawer: React.FC<WishlistDrawerProps> = ({
  open,
  products,
  lang,
  onClose,
  onRemove,
  onOpenProduct,
}) => {
  const t = TRANSLATIONS[lang];
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-neutral-200 p-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <h2 className="text-base font-bold text-neutral-900">
                {t.wishlist} ({products.length})
              </h2>
              <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-neutral-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {products.length === 0 ? (
                <p className="text-sm text-neutral-500 text-center py-12">
                  {lang === 'bn' ? 'পছন্দের তালিকায় কোনো পণ্য নেই।' : 'Your wishlist is empty.'}
                </p>
              ) : (
                products.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-3 p-2.5 border border-neutral-200 rounded-xl"
                  >
                    <SafeImage
                      src={p.images[0]?.url}
                      alt={p.nameEn}
                      className="w-16 h-16 rounded-lg object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenProduct(p);
                        }}
                        className="text-sm font-semibold text-neutral-900 truncate block text-left w-full hover:underline"
                      >
                        {lang === 'bn' ? p.nameBn : p.nameEn}
                      </button>
                      <p className="text-xs font-mono font-bold text-neutral-700 mt-1 tabular-nums">
                        {formatBDT(p.salePrice || p.regularPrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(p.id)}
                      className="p-2 text-neutral-400 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
