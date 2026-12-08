import React, { useState } from 'react';
import { LogOut, Package, User as UserIcon } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Language, Order, UserProfile } from '../types/store';
import { BD_DISTRICTS } from '../data/bdDistricts';
import { formatBDT, TRANSLATIONS } from '../lib/i18n';

interface AccountViewProps {
  user: User | null;
  profile: UserProfile | null;
  orders: Order[];
  lang: Language;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (profile: UserProfile) => Promise<void>;
  onCancelOrder: (orderId: string) => Promise<void>;
  onTrackOrder: (orderId: string) => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  user,
  profile,
  orders,
  lang,
  onSignIn,
  onSignOut,
  onSaveProfile,
  onCancelOrder,
  onTrackOrder,
}) => {
  const t = TRANSLATIONS[lang];
  const [name, setName] = useState(profile?.name || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [district, setDistrict] = useState(profile?.district || 'Dhaka');
  const [address, setAddress] = useState(profile?.address || '');
  const [savedMsg, setSavedMsg] = useState('');

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-neutral-200 rounded-2xl p-8 space-y-5">
          <div className="w-12 h-12 rounded-xl bg-neutral-100 flex items-center justify-center mx-auto">
            <UserIcon className="w-6 h-6 text-neutral-800" />
          </div>
          <h1 className="text-xl font-bold text-neutral-900">{t.account}</h1>
          <p className="text-sm text-neutral-600">
            {lang === 'bn'
              ? 'আপনার সেভ করা ঠিকানা এবং অর্ডার হিস্ট্রি দেখতে Google দিয়ে সাইন ইন করুন।'
              : 'Sign in with Google to manage saved delivery addresses and view your order history.'}
          </p>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="w-full py-3 px-4 bg-neutral-900 text-white text-sm font-semibold rounded-xl hover:bg-neutral-800 transition-colors"
          >
            {t.signInGoogle}
          </button>
        </div>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveProfile({
      uid: user.uid,
      name: name || user.displayName || 'Customer',
      email: user.email || '',
      phone,
      district,
      address,
      updatedAt: new Date().toISOString(),
    });
    setSavedMsg(lang === 'bn' ? 'প্রোফাইল সংরক্ষিত হয়েছে!' : 'Profile & address saved!');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-neutral-200">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">{user.displayName || user.email}</h1>
          <p className="text-sm text-neutral-500">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="px-4 py-2 border border-neutral-300 text-sm font-semibold rounded-lg hover:bg-neutral-100 flex items-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          <span>{t.signOut}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-neutral-900">{t.savedProfile}</h2>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              {t.customerName}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              {t.phoneNumber}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">
              {t.selectDistrict}
            </label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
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
              {t.fullAddress}
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-lg hover:bg-neutral-800"
          >
            {lang === 'bn' ? 'সেভ করুন' : 'Save Address'}
          </button>
          {savedMsg && <p className="text-xs text-emerald-700 font-medium">{savedMsg}</p>}
        </form>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-base font-bold text-neutral-900 flex items-center gap-2">
            <Package className="w-4 h-4" />
            <span>
              {t.myOrders} ({orders.length})
            </span>
          </h2>
          {orders.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-sm text-neutral-500">
              {lang === 'bn' ? 'এখনো কোনো অর্ডার নেই।' : 'You have not placed any orders yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.orderId}
                  className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono font-bold text-sm text-neutral-900">{ord.orderId}</p>
                      <p className="text-xs text-neutral-500">
                        {new Date(ord.createdAt).toLocaleDateString()} · {ord.district} ·{' '}
                        <span className="capitalize font-semibold text-neutral-800">{ord.status}</span>
                      </p>
                    </div>
                    <p className="font-mono font-bold text-neutral-900 tabular-nums">
                      {formatBDT(ord.total)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onTrackOrder(ord.orderId)}
                      className="px-3 py-1.5 text-xs font-semibold border border-neutral-300 rounded-lg hover:bg-neutral-100"
                    >
                      {t.trackOrder}
                    </button>
                    {ord.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => void onCancelOrder(ord.orderId)}
                        className="px-3 py-1.5 text-xs font-semibold border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
                      >
                        {t.cancelOrder}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
