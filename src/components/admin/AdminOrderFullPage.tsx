import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Printer,
  RefreshCw,
  Send,
  Truck,
} from 'lucide-react';
import type { Language, Order, OrderStatus, SiteSettings } from '../../types/store';
import { formatBDT } from '../../lib/i18n';
import { SafeImage } from '../SafeImage';

interface AdminOrderFullPageProps {
  order: Order;
  settings: SiteSettings;
  lang: Language;
  onBack: () => void;
  onUpdateOrder: (
    orderId: string,
    patch: { status?: OrderStatus; paymentVerified?: boolean; note?: string }
  ) => Promise<void>;
  onDispatchSteadfast: (orderId: string) => Promise<string | null>;
  onCheckSteadfastStatus: (orderId: string) => Promise<string | null>;
}

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

export const AdminOrderFullPage: React.FC<AdminOrderFullPageProps> = ({
  order,
  settings,
  lang,
  onBack,
  onUpdateOrder,
  onDispatchSteadfast,
  onCheckSteadfastStatus,
}) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handleDispatch = async () => {
    setBusy(true);
    setFeedback('');
    const err = await onDispatchSteadfast(order.orderId);
    setFeedback(err || (lang === 'bn' ? 'Steadfast-এ পার্সেল বুকিং সম্পন্ন হয়েছে!' : 'Dispatched to Steadfast Courier!'));
    setBusy(false);
  };

  const handleCheckStatus = async () => {
    setBusy(true);
    setFeedback('');
    const err = await onCheckSteadfastStatus(order.orderId);
    setFeedback(err || (lang === 'bn' ? 'Steadfast স্ট্যাটাস আপডেট হয়েছে।' : 'Steadfast delivery status refreshed.'));
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Top Action Bar (hidden when printing) */}
      <div className="no-print bg-white border-b border-neutral-200 sticky top-0 z-20 px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-100"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'bn' ? 'অর্ডার তালিকায় ফিরুন' : 'Back to Orders'}</span>
          </button>
          <div>
            <p className="text-xs text-neutral-500">Order Details</p>
            <p className="font-mono font-bold text-neutral-900">{order.orderId}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!order.consignmentId ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleDispatch}
              className="px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-600 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'Steadfast-এ পাঠান' : 'Send to Steadfast'}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleCheckStatus}
              className="px-4 py-2 border border-neutral-300 bg-white text-neutral-900 text-xs font-semibold rounded-lg hover:bg-neutral-100 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'কুরিয়ার স্ট্যাটাস চেক' : 'Check Steadfast Status'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg hover:bg-neutral-800 inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'ইনভয়েস প্রিন্ট করুন' : 'Print Invoice'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="no-print max-w-5xl mx-auto px-4 sm:px-8 pt-4">
          <div className="p-3 rounded-xl bg-neutral-900 text-white text-xs font-medium">
            {feedback}
          </div>
        </div>
      )}

      {/* Printable Invoice + Full Order View */}
      <div className="max-w-5xl mx-auto p-4 sm:p-8 space-y-6">
        <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
          {/* Branded Invoice Header with Site Logo */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-neutral-200">
            <div className="flex items-center gap-3">
              <SafeImage
                src={settings.logoUrl}
                alt={settings.brandName}
                className="h-12 w-auto object-contain rounded-lg"
              />
              <div>
                <h1 className="text-xl font-bold text-neutral-900">{settings.brandName}</h1>
                <p className="text-xs text-neutral-500">Official Order Invoice · Bangladesh</p>
              </div>
            </div>
            <div className="text-right space-y-1">
              <p className="text-xs text-neutral-500">Invoice / Order ID</p>
              <p className="text-lg font-mono font-bold text-neutral-900">{order.orderId}</p>
              <p className="text-xs text-neutral-500 font-mono">
                {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          {/* Customer & Status Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-neutral-500 uppercase">Customer</p>
              <p className="font-bold text-neutral-900">{order.customerName}</p>
              <p className="font-mono text-neutral-700">{order.phone}</p>
              {order.customerEmail && <p className="text-neutral-600">{order.customerEmail}</p>}
              <p className="text-neutral-700">
                {order.address}, <span className="font-semibold">{order.district}</span>
              </p>
              {order.note && (
                <p className="text-xs text-amber-800 bg-amber-50 p-2 rounded mt-1">
                  Note: {order.note}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-500 uppercase">Payment</p>
              <p className="font-mono font-bold uppercase text-neutral-900">
                {order.paymentMethod}
              </p>
              {order.trxId && (
                <p className="text-xs font-mono text-neutral-700">TrxID: {order.trxId}</p>
              )}
              <div className="no-print pt-1">
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateOrder(order.orderId, { paymentVerified: !order.paymentVerified })
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    order.paymentVerified
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-neutral-100 text-neutral-700 border-neutral-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{order.paymentVerified ? 'Payment Verified' : 'Mark Payment Verified'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-500 uppercase">Fulfillment & Courier</p>
              <div className="no-print">
                <select
                  value={order.status}
                  onChange={(e) =>
                    void onUpdateOrder(order.orderId, { status: e.target.value as OrderStatus })
                  }
                  className="w-full px-3 py-2 text-sm font-semibold border border-neutral-300 rounded-lg bg-white capitalize"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <p className="hidden print:block font-semibold capitalize">{order.status}</p>

              {order.consignmentId && (
                <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-2.5 text-xs space-y-1">
                  <p className="flex items-center gap-1.5 font-semibold text-neutral-900">
                    <Truck className="w-3.5 h-3.5" />
                    <span>Steadfast Courier</span>
                  </p>
                  <p className="font-mono">CID: {order.consignmentId}</p>
                  <p className="font-mono">Tracking: {order.trackingCode}</p>
                  <p className="capitalize text-neutral-700">Status: {order.courierStatus}</p>
                </div>
              )}
            </div>
          </div>

          {/* Ordered Items with Product Photos */}
          <div className="border-t border-neutral-200 pt-5">
            <h2 className="text-sm font-bold text-neutral-900 mb-3">
              Ordered Items ({order.items.reduce((s, i) => s + i.qty, 0)} pcs)
            </h2>
            <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-xl overflow-hidden">
              {order.items.map((item, idx) => (
                <div
                  key={`${item.id}-${idx}`}
                  className="flex items-center justify-between gap-4 p-3.5 bg-white"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <SafeImage
                      src={item.image}
                      alt={item.nameEn}
                      className="w-16 h-16 rounded-lg object-cover border border-neutral-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-900">{item.nameBn}</p>
                      <p className="text-xs text-neutral-500">{item.nameEn}</p>
                      <p className="text-xs font-mono text-neutral-700 mt-1">
                        SKU: {item.sku} · Color: <span className="font-semibold">{item.colorName}</span> · Size:{' '}
                        <span className="font-semibold">{item.size}</span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums font-mono">
                    <p className="text-xs text-neutral-500">
                      {formatBDT(item.unitPrice)} × {item.qty}
                    </p>
                    <p className="text-sm font-bold text-neutral-900">
                      {formatBDT(item.unitPrice * item.qty)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Totals */}
          <div className="flex justify-end pt-2">
            <div className="w-full max-w-xs space-y-2 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-neutral-600">Subtotal</span>
                <span className="font-mono font-medium">{formatBDT(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600">Delivery Charge ({order.district})</span>
                <span className="font-mono font-medium">{formatBDT(order.deliveryCharge)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
                  <span className="font-mono font-medium">-{formatBDT(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-neutral-900 pt-2 border-t border-neutral-200">
                <span>Grand Total</span>
                <span className="font-mono text-lg">{formatBDT(order.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
