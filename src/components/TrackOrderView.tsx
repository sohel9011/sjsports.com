import React, { useEffect, useState } from 'react';
import { PackageCheck, Search, Truck } from 'lucide-react';
import type { Language, OrderStatus, OrderTracking } from '../types/store';
import { formatBDT, TRANSLATIONS } from '../lib/i18n';

interface TrackOrderViewProps {
  initialOrderId?: string;
  lang: Language;
}

const STEPS: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];

export const TrackOrderView: React.FC<TrackOrderViewProps> = ({ initialOrderId = '', lang }) => {
  const t = TRANSLATIONS[lang];
  const [queryId, setQueryId] = useState(initialOrderId);
  const [tracking, setTracking] = useState<OrderTracking | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchTracking = async (idToFetch: string) => {
    const clean = idToFetch.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const resp = await fetch(`/api/orders/track/${encodeURIComponent(clean)}`);
      if (!resp.ok) {
        setTracking(null);
        setError(lang === 'bn' ? 'অর্ডারটি খুঁজে পাওয়া যায়নি।' : 'Order ID not found.');
        return;
      }
      const data = (await resp.json()) as OrderTracking;
      setTracking(data);
    } catch {
      setError('Failed to check order status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderId) {
      setQueryId(initialOrderId);
      void fetchTracking(initialOrderId);
    }
  }, [initialOrderId]);

  const activeIdx = tracking ? STEPS.indexOf(tracking.status) : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">{t.trackOrderHeading}</h1>
        <p className="text-sm text-neutral-600">
          {lang === 'bn'
            ? 'আপনার Order ID দিয়ে ডেলিভারির লাইভ অবস্থা এবং কুরিয়ার কোড দেখুন।'
            : 'Enter your Order ID to view non-PII live fulfillment status and Steadfast courier tracking.'}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchTracking(queryId);
        }}
        className="flex flex-col sm:flex-row gap-2.5"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryId}
            onChange={(e) => setQueryId(e.target.value)}
            placeholder={t.enterOrderId}
            className="w-full pl-10 pr-4 py-3 text-sm font-mono bg-white border border-neutral-300 rounded-xl focus:outline-none focus:border-neutral-900"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 bg-neutral-900 text-white text-sm font-semibold rounded-xl hover:bg-neutral-800 whitespace-nowrap"
        >
          {loading ? '...' : t.checkStatus}
        </button>
      </form>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-4 text-center">
          {error}
        </div>
      )}

      {tracking && (
        <div className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-200">
            <div>
              <p className="text-xs text-neutral-500">Order ID</p>
              <p className="text-lg font-mono font-bold text-neutral-900">{tracking.orderId}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-neutral-500">
                {tracking.district} · {tracking.itemCount} items
              </p>
              <p className="text-lg font-mono font-bold text-neutral-900 tabular-nums">
                {formatBDT(tracking.total)}
              </p>
            </div>
          </div>

          {tracking.status === 'cancelled' ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold text-center">
              {lang === 'bn' ? 'এই অর্ডারটি বাতিল করা হয়েছে।' : 'This order has been cancelled.'}
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2">
              {STEPS.map((step, idx) => {
                const done = idx <= activeIdx;
                return (
                  <div key={step} className="text-center space-y-1.5">
                    <div
                      className={`h-2 rounded-full ${
                        done ? 'bg-neutral-900' : 'bg-neutral-200'
                      }`}
                    />
                    <p
                      className={`text-[11px] font-semibold capitalize ${
                        done ? 'text-neutral-900' : 'text-neutral-400'
                      }`}
                    >
                      {step}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-neutral-700 shrink-0" />
              <div>
                <p className="text-xs text-neutral-500">Courier</p>
                <p className="font-semibold text-neutral-900">{tracking.courier}</p>
              </div>
            </div>
            <div>
              <p className="text-xs text-neutral-500">Tracking / Consignment</p>
              <p className="font-mono font-semibold text-neutral-900">
                {tracking.trackingCode || tracking.consignmentId || 'Preparing dispatch'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-neutral-700 shrink-0" />
              <div>
                <p className="text-xs text-neutral-500">Courier Status</p>
                <p className="font-semibold text-neutral-900 capitalize">
                  {tracking.courierStatus || tracking.status}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
