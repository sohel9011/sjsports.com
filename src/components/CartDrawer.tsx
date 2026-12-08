import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, Language, SiteSettings } from '../types/store';
import { formatBDT, TRANSLATIONS } from '../lib/i18n';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: SiteSettings;
  lang: Language;
  onClose: () => void;
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  settings,
  lang,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}) => {
  const t = TRANSLATIONS[lang];
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const totalCount = items.reduce((sum, item) => sum + item.qty, 0);
  const freeThreshold = settings.freeDeliveryThreshold;
  const remainingForFree = Math.max(0, freeThreshold - subtotal);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-neutral-200 shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-neutral-900" />
                <h2 className="text-base font-bold text-neutral-900">
                  {t.cart} ({totalCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                aria-label="Close bag"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {freeThreshold > 0 && items.length > 0 && (
              <div className="px-5 py-2.5 bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-700">
                {remainingForFree === 0 ? (
                  <span className="font-semibold text-emerald-700">
                    {lang === 'bn'
                      ? 'অভিনন্দন! আপনি ফ্রি ডেলিভারি পাচ্ছেন।'
                      : 'Congratulations! You unlocked free delivery.'}
                  </span>
                ) : (
                  <span>
                    {lang === 'bn'
                      ? `আরো ${formatBDT(remainingForFree)} যোগ করলে ফ্রি ডেলিভারি পাবেন`
                      : `Add ${formatBDT(remainingForFree)} more for free delivery`}
                  </span>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingBag className="w-10 h-10 text-neutral-300 mb-3" />
                  <p className="text-sm font-medium text-neutral-600">
                    {lang === 'bn' ? 'আপনার শপিং ব্যাগ খালি।' : 'Your shopping bag is empty.'}
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3 pb-4 border-b border-neutral-100 last:border-b-0"
                  >
                    <SafeImage
                      src={item.image}
                      alt={lang === 'bn' ? item.nameBn : item.nameEn}
                      className="w-20 h-20 rounded-lg object-cover border border-neutral-200 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-neutral-900 line-clamp-1">
                          {lang === 'bn' ? item.nameBn : item.nameEn}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          className="text-neutral-400 hover:text-red-700 p-0.5"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {item.colorName} · {item.size}
                      </p>
                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center border border-neutral-200 rounded-lg">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, -1)}
                            className="w-7 h-7 flex items-center justify-center hover:bg-neutral-100"
                            aria-label="Decrease"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-7 text-center text-xs font-mono font-semibold tabular-nums">
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, 1)}
                            className="w-7 h-7 flex items-center justify-center hover:bg-neutral-100"
                            aria-label="Increase"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-sm font-mono font-bold text-neutral-900 tabular-nums">
                          {formatBDT(item.unitPrice * item.qty)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <div className="p-5 border-t border-neutral-200 bg-neutral-50 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-neutral-600">{t.subtotal}</span>
                  <span className="text-lg font-bold font-mono text-neutral-900 tabular-nums">
                    {formatBDT(subtotal)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onCheckout}
                  className="w-full py-3 px-4 bg-neutral-900 text-white text-sm font-semibold rounded-xl hover:bg-neutral-800 transition-colors"
                >
                  {t.orderNow}
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
