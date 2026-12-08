import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Check, CheckCircle2, Copy, MessageCircle, ShieldCheck, Tag } from 'lucide-react';
import type {
  CartItem,
  Language,
  Order,
  PaymentMethod,
  SiteSettings,
  UserProfile,
} from '../types/store';
import { BD_DISTRICTS } from '../data/bdDistricts';
import { formatBDT, TRANSLATIONS } from '../lib/i18n';
import { SafeImage } from './SafeImage';

interface CheckoutViewProps {
  items: CartItem[];
  settings: SiteSettings;
  lang: Language;
  userProfile: UserProfile | null;
  firebaseIdToken: string | null;
  onBack: () => void;
  onOrderSuccess: (order: Order) => void;
  onTrackOrder: (orderId: string) => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  items,
  settings,
  lang,
  userProfile,
  firebaseIdToken,
  onBack,
  onOrderSuccess,
  onTrackOrder,
}) => {
  const t = TRANSLATIONS[lang];
  const [customerName, setCustomerName] = useState(userProfile?.name || '');
  const [customerEmail, setCustomerEmail] = useState(userProfile?.email || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [district, setDistrict] = useState(userProfile?.district || 'Dhaka');
  const [address, setAddress] = useState(userProfile?.address || '');
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [trxId, setTrxId] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discount: number;
    freeDelivery: boolean;
  } | null>(null);
  const [couponMsg, setCouponMsg] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copiedNum, setCopiedNum] = useState(false);

  const subtotal = useMemo(
    () => items.reduce((s, i) => s + i.unitPrice * i.qty, 0),
    [items]
  );

  const baseDeliveryCharge = useMemo(() => {
    const key = district.trim().toLowerCase();
    const custom = settings.districtCharges?.[key];
    if (typeof custom === 'number' && custom >= 0) return custom;
    return key === 'dhaka' ? settings.dhakaDeliveryCharge : settings.outsideDhakaCharge;
  }, [district, settings]);

  const deliveryCharge = useMemo(() => {
    if (appliedCoupon?.freeDelivery) return 0;
    if (settings.freeDeliveryThreshold > 0 && subtotal >= settings.freeDeliveryThreshold) return 0;
    return baseDeliveryCharge;
  }, [appliedCoupon, baseDeliveryCharge, settings.freeDeliveryThreshold, subtotal]);

  const discount = appliedCoupon && !appliedCoupon.freeDelivery ? appliedCoupon.discount : 0;
  const grandTotal = Math.max(0, subtotal - discount + deliveryCharge);

  const handleApplyCoupon = async () => {
    setCouponMsg('');
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal, district }),
      });
      const data = (await resp.json()) as {
        error?: string;
        discount?: number;
        freeDelivery?: boolean;
        coupon?: { code: string };
      };
      if (!resp.ok) {
        setAppliedCoupon(null);
        setCouponMsg(data.error || 'Invalid coupon');
        return;
      }
      setAppliedCoupon({
        code: data.coupon?.code || code,
        discount: data.discount || 0,
        freeDelivery: Boolean(data.freeDelivery),
      });
      setCouponMsg(
        lang === 'bn' ? `কুপন "${code}" প্রয়োগ হয়েছে!` : `Coupon "${code}" applied!`
      );
    } catch {
      setCouponMsg('Failed to validate coupon');
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (items.length === 0) {
      setErrorMsg(lang === 'bn' ? 'ব্যাগে কোনো পণ্য নেই।' : 'Your bag is empty.');
      return;
    }
    if (paymentMethod !== 'cod' && !trxId.trim()) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে পেমেন্ট Transaction ID লিখুন।'
          : 'Please enter your payment Transaction ID.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (firebaseIdToken) {
        headers.Authorization = `Bearer ${firebaseIdToken}`;
      }
      const resp = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customerName,
          customerEmail,
          phone,
          district,
          address,
          note,
          items,
          couponCode: appliedCoupon?.code || '',
          paymentMethod,
          trxId,
        }),
      });
      const data = (await resp.json()) as { order?: Order; error?: string };
      if (!resp.ok || !data.order) {
        setErrorMsg(data.error || 'Could not place order.');
        setSubmitting(false);
        return;
      }
      setConfirmedOrder(data.order);
      onOrderSuccess(data.order);
    } catch {
      setErrorMsg('Network error placing order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWhatsAppCheckout = () => {
    const lines = items
      .map(
        (i, idx) =>
          `${idx + 1}. ${i.nameEn} (${i.colorName}, ${i.size}) x${i.qty} = ${formatBDT(
            i.unitPrice * i.qty
          )}`
      )
      .join('\n');
    const msg = encodeURIComponent(
      `New Order Request — SJ Sports\nName: ${customerName}\nPhone: ${phone}\nDistrict: ${district}\nAddress: ${address}\n\nItems:\n${lines}\n\nDelivery: ${formatBDT(
        deliveryCharge
      )}\nTotal: ${formatBDT(grandTotal)}`
    );
    const wa = settings.socialConfig.whatsapp.replace(/[^\d]/g, '') || '8801604703820';
    window.open(`https://wa.me/${wa}?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  if (confirmedOrder) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl mx-auto px-4 py-12"
      >
        <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <div>
            <h1 className="text-2xl font-bold text-neutral-900">{t.orderConfirmed}</h1>
            <p className="text-sm text-neutral-600 mt-1">
              {lang === 'bn' ? 'আপনার অর্ডার নম্বর:' : 'Your Order ID:'}{' '}
              <span className="font-mono font-bold text-neutral-900">
                {confirmedOrder.orderId}
              </span>
            </p>
          </div>

          <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 text-left space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-neutral-500">{t.customerName}</span>
              <span className="font-medium text-neutral-900">{confirmedOrder.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">{t.selectDistrict}</span>
              <span className="font-medium text-neutral-900">{confirmedOrder.district}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">{t.paymentMethod}</span>
              <span className="font-mono uppercase font-medium text-neutral-900">
                {confirmedOrder.paymentMethod}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-neutral-200">
              <span className="font-semibold text-neutral-900">{t.grandTotal}</span>
              <span className="font-mono font-bold text-neutral-900 tabular-nums">
                {formatBDT(confirmedOrder.total)}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={() => onTrackOrder(confirmedOrder.orderId)}
              className="px-5 py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-xl hover:bg-neutral-800"
            >
              {t.trackOrder}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 border border-neutral-300 text-neutral-800 text-sm font-semibold rounded-xl hover:bg-neutral-100"
            >
              {lang === 'bn' ? 'শপিং চালিয়ে যান' : 'Continue Shopping'}
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  const enabledPayments = (
    ['cod', 'bkash', 'nagad', 'rocket', 'bank'] as PaymentMethod[]
  ).filter((m) => settings.paymentConfig[m]?.enabled);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-neutral-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{lang === 'bn' ? 'শপে ফিরে যান' : 'Back to Store'}</span>
      </button>

      <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 mb-6">{t.checkout}</h1>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-neutral-900">
              {lang === 'bn' ? 'ডেলিভারি তথ্য' : 'Delivery Information'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  {t.customerName} *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  {t.phoneNumber} *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  {t.selectDistrict} *
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-neutral-900"
                >
                  {BD_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.nameEn}>
                      {lang === 'bn' ? `${d.nameBn} (${d.nameEn})` : d.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  Email ({lang === 'bn' ? 'ঐচ্ছিক' : 'Optional'})
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">
                {t.fullAddress} *
              </label>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">{t.orderNote}</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
              />
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-neutral-900">{t.paymentMethod}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {enabledPayments.map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`py-2.5 px-3 rounded-lg border text-sm font-semibold uppercase transition-colors ${
                    paymentMethod === method
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-white text-neutral-700 border-neutral-300 hover:border-neutral-900'
                  }`}
                >
                  {method === 'cod' ? 'Cash on Delivery' : method}
                </button>
              ))}
            </div>

            <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-4 text-sm space-y-2">
              <p className="text-neutral-700">
                {lang === 'bn'
                  ? settings.paymentConfig[paymentMethod]?.instructionsBn
                  : settings.paymentConfig[paymentMethod]?.instructionsEn}
              </p>
              {settings.paymentConfig[paymentMethod]?.accountNumber && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-neutral-200 rounded-lg px-3 py-2">
                  <p className="font-mono font-semibold text-neutral-900">
                    {settings.paymentConfig[paymentMethod]?.accountName}:{' '}
                    {settings.paymentConfig[paymentMethod]?.accountNumber}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const num = settings.paymentConfig[paymentMethod]?.accountNumber || '';
                      if (!num) return;
                      navigator.clipboard?.writeText(num).then(() => {
                        setCopiedNum(true);
                        window.setTimeout(() => setCopiedNum(false), 2000);
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-neutral-900 text-white hover:bg-neutral-800"
                  >
                    {copiedNum ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedNum ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : (lang === 'bn' ? 'কপি করুন' : 'Copy')}</span>
                  </button>
                </div>
              )}
              {paymentMethod !== 'cod' && (
                <input
                  type="text"
                  required
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder={t.trxIdPlaceholder}
                  className="w-full mt-2 px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm font-mono focus:outline-none focus:border-neutral-900"
                />
              )}
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="text-base font-bold text-neutral-900">
            {lang === 'bn' ? 'অর্ডার সামারি' : 'Order Summary'}
          </h2>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 text-sm">
                <SafeImage
                  src={item.image}
                  alt={item.nameEn}
                  className="w-12 h-12 rounded-lg object-cover border border-neutral-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-neutral-900 truncate">
                    {lang === 'bn' ? item.nameBn : item.nameEn}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {item.colorName} · {item.size} × {item.qty}
                  </p>
                </div>
                <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                  {formatBDT(item.unitPrice * item.qty)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2 border-t border-neutral-200">
            <div className="relative flex-1">
              <Tag className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder={t.couponCode}
                className="w-full pl-9 pr-3 py-2 text-sm font-mono uppercase border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyCoupon}
              className="px-4 py-2 text-sm font-semibold border border-neutral-900 text-neutral-900 rounded-lg hover:bg-neutral-100"
            >
              {t.applyCoupon}
            </button>
          </div>
          {couponMsg && <p className="text-xs font-medium text-neutral-700">{couponMsg}</p>}

          <div className="space-y-2 text-sm border-t border-neutral-200 pt-4 tabular-nums">
            <div className="flex justify-between">
              <span className="text-neutral-600">{t.subtotal}</span>
              <span className="font-mono font-medium">{formatBDT(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">{t.deliveryCharge}</span>
              <span className="font-mono font-medium">
                {deliveryCharge === 0 ? t.freeDelivery : formatBDT(deliveryCharge)}
              </span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>{t.discount}</span>
                <span className="font-mono font-medium">-{formatBDT(discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-neutral-900 pt-2 border-t border-neutral-200">
              <span>{t.grandTotal}</span>
              <span className="font-mono text-lg">{formatBDT(grandTotal)}</span>
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || items.length === 0}
            className="w-full py-3 px-4 bg-neutral-900 text-white text-sm font-semibold rounded-xl hover:bg-neutral-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{submitting ? '...' : t.placeOrder}</span>
          </button>

          <button
            type="button"
            onClick={handleWhatsAppCheckout}
            className="w-full py-2.5 px-4 border border-emerald-700 text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100 text-sm font-semibold rounded-xl flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t.whatsappOrder}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
