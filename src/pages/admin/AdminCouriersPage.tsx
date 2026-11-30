import React, { useEffect, useRef, useState } from 'react';
import {
  Truck,
  Plus,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  Calculator,
  Megaphone,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { CourierService } from '../../types';
import { getDistricts, isInsideDhaka } from '../../utils/location';
import {
  calculateCourierDeliveryCharge,
  formatCurrency,
  formatLocalizedNumber,
  toBengaliDigits,
} from '../../utils/pricing';
import { FormFooter } from '../../components/FormFooter';

export const AdminCouriersPage: React.FC = () => {
  const {
    couriers,
    updateCourier,
    addCourier,
    deleteCourier,
    toggleCourierStatus,
    websiteSettings,
    updateWebsiteSettings,
    adminLanguage,
    showToast,
  } = useShop();

  const [editingCourier, setEditingCourier] = useState<CourierService | null>(null);
  const [deletingCourierId, setDeletingCourierId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Announcement & Global Free Delivery Settings (moved into Courier & Delivery section)
  const [announcementActive, setAnnouncementActive] = useState(websiteSettings.announcementActive);
  const [announcementText, setAnnouncementText] = useState(websiteSettings.announcementText);
  const [freeDeliveryEnabled, setFreeDeliveryEnabled] = useState(
    websiteSettings.freeDeliveryEnabled !== false
  );
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState(
    websiteSettings.freeDeliveryThreshold
  );

  const lastSyncedSettingsRef = useRef(websiteSettings);
  useEffect(() => {
    const prev = lastSyncedSettingsRef.current;
    if (announcementActive === prev.announcementActive) {
      setAnnouncementActive(websiteSettings.announcementActive);
    }
    if (announcementText === prev.announcementText) {
      setAnnouncementText(websiteSettings.announcementText);
    }
    if (freeDeliveryEnabled === (prev.freeDeliveryEnabled !== false)) {
      setFreeDeliveryEnabled(websiteSettings.freeDeliveryEnabled !== false);
    }
    if (Number(freeDeliveryThreshold) === Number(prev.freeDeliveryThreshold)) {
      setFreeDeliveryThreshold(websiteSettings.freeDeliveryThreshold);
    }
    lastSyncedSettingsRef.current = websiteSettings;
  }, [websiteSettings]);

  const isDeliveryAnnouncementDirty =
    announcementActive !== websiteSettings.announcementActive ||
    announcementText !== websiteSettings.announcementText ||
    freeDeliveryEnabled !== (websiteSettings.freeDeliveryEnabled !== false) ||
    Number(freeDeliveryThreshold) !== Number(websiteSettings.freeDeliveryThreshold);

  const handleClearDeliveryAnnouncement = () => {
    setAnnouncementActive(websiteSettings.announcementActive);
    setAnnouncementText(websiteSettings.announcementText);
    setFreeDeliveryEnabled(websiteSettings.freeDeliveryEnabled !== false);
    setFreeDeliveryThreshold(websiteSettings.freeDeliveryThreshold);
    showToast('অ্যানাউন্সমেন্ট ও ফ্রি ডেলিভারি সেটিংস রিসেট করা হয়েছে');
  };

  const handleSaveDeliveryAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    const safeThreshold = Math.max(0, Number(freeDeliveryThreshold) || 0);
    updateWebsiteSettings({
      announcementActive,
      announcementText: announcementText.trim(),
      freeDeliveryEnabled,
      freeDeliveryThreshold: safeThreshold,
    });
    showToast('অ্যানাউন্সমেন্ট ও ফ্রি ডেলিভারি সেটিংস সংরক্ষণ করা হয়েছে!');
  };

  // Live Rate Test Simulator state
  const [testDistrict, setTestDistrict] = useState('Dhaka');
  const [testWeight, setTestWeight] = useState(1);
  const [testSubtotal, setTestSubtotal] = useState(500);
  const [testCourierId, setTestCourierId] = useState(couriers[0]?.id || 'redx');

  // New Courier Form State
  const initialNewCourier: Omit<CourierService, 'id'> = {
    name: '',
    nameBn: '',
    code: '',
    insideDhakaRate: 60,
    outsideDhakaRate: 120,
    baseWeightKg: 1,
    additionalPerKg: 20,
    estimatedDaysInside: '১২-২৪ ঘণ্টা',
    estimatedDaysOutside: '৪৮-৭২ ঘণ্টা',
    isCodAvailable: true,
    isActive: true,
    restrictedDistricts: [],
    districtOverrides: {},
    notes: '',
  };

  const [newCourierForm, setNewCourierForm] = useState(initialNewCourier);

  const districtsList = getDistricts();

  const handleCreateCourier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourierForm.name.trim() || !newCourierForm.nameBn.trim()) {
      showToast('কুরিয়ার সার্ভিসের নাম প্রদান করুন');
      return;
    }

    const created: CourierService = {
      ...newCourierForm,
      id: newCourierForm.code.toLowerCase() || `cr-${Date.now()}`,
    };

    addCourier(created);
    setIsAddModalOpen(false);
    setNewCourierForm(initialNewCourier);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourier) return;
    updateCourier(editingCourier);
    setEditingCourier(null);
  };

  // Run live calculation for the simulator wired to real websiteSettings
  const activeTestCourier = couriers.find((c) => c.id === testCourierId) || couriers[0];
  const simResult = activeTestCourier
    ? calculateCourierDeliveryCharge({
        courier: activeTestCourier,
        district: testDistrict,
        weightKg: testWeight,
        subtotal: Math.max(0, Number(testSubtotal) || 0),
        freeDeliveryThreshold: websiteSettings.freeDeliveryThreshold,
        freeDeliveryEnabled: websiteSettings.freeDeliveryEnabled !== false,
      })
    : null;

  return (
    <div className="space-y-6 pb-20 sm:pb-12">
      {/* 1. HEADER */}
      <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#27392c] shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#17231B] dark:text-slate-100 flex items-center gap-2">
            <Truck className="w-6 h-6 text-[#006B35] dark:text-emerald-400" />
            <span>কুরিয়ার, ডেলিভারি ও অ্যানাউন্সমেন্ট ব্যবস্থাপনা</span>
          </h1>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            কুরিয়ার জোন ও শিপিং চার্জ, বৈশ্বিক ফ্রি ডেলিভারি থ্রেশহোল্ড এবং স্টোরফ্রন্ট অ্যানাউন্সমেন্ট বার নিয়ন্ত্রণ করুন
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="px-4 py-2.5 bg-[#006B35] hover:bg-[#005229] text-white text-xs font-bold rounded-2xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন কুরিয়ার যোগ করুন (+ Add Courier)</span>
        </button>
      </div>

      {/* 2. GLOBAL FREE DELIVERY & STORE ANNOUNCEMENT BAR SETTINGS */}
      <form
        onSubmit={handleSaveDeliveryAnnouncement}
        className="bg-white dark:bg-[#141f17] rounded-3xl p-5 sm:p-6 border border-[#E2E8F0] dark:border-[#27392c] shadow-xs space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-[#27392c] pb-3.5">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#006B35] dark:text-emerald-400 shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-[#17231B] dark:text-slate-100">
                অ্যানাউন্সমেন্ট বার ও বৈশ্বিক ফ্রি ডেলিভারি সেটিংস
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                হোমপেজ ব্যানারের ওপরের প্রোমো ব্যানার টেক্সট এবং ন্যূনতম অর্ডারে ফ্রি ডেলিভারি নিয়ম সেট করুন।
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] cursor-pointer shrink-0 self-start sm:self-auto">
            <input
              type="checkbox"
              checked={announcementActive}
              onChange={(e) => setAnnouncementActive(e.target.checked)}
              className="w-4 h-4 accent-[#006B35] rounded cursor-pointer"
            />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {announcementActive ? 'অ্যানাউন্সমেন্ট চালু (Visible)' : 'অ্যানাউন্সমেন্ট বন্ধ (Hidden)'}
            </span>
          </label>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              টপ অ্যানাউন্সমেন্ট বার টেক্সট (Top Announcement Bar Text)
            </label>
            <input
              type="text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="যেমন: দেশীয় খাঁটি গ্রোসারি ও নিত্যপ্রয়োজনীয় পণ্য — ১,০০০+ টাকার অর্ডারে সারাদেশে ফ্রি ডেলিভারি!"
              className="w-full px-3.5 py-2.5 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
          </div>

          {/* Global Free Delivery Card */}
          <div className="p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/30 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-[#006B35] dark:text-emerald-300 shrink-0">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#17231B] dark:text-slate-100">
                    বৈশ্বিক ফ্রি ডেলিভারি থ্রেশহোল্ড (Global Free Delivery)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    চালু থাকলে নির্ধারিত সর্বনিম্ন অর্ডারের ওপর সারাদেশে ফ্রি ডেলিভারি প্রযোজ্য হবে। বন্ধ থাকলে শুধুমাত্র স্বতন্ত্র ফ্রি-ডেলিভারি পণ্য ছাড়া বাকি পণ্যে কুরিয়ার চার্জ প্রযোজ্য হবে।
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={freeDeliveryEnabled}
                  onChange={(e) => setFreeDeliveryEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#006B35] rounded cursor-pointer"
                />
                <span
                  className={`text-xs font-bold ${
                    freeDeliveryEnabled
                      ? 'text-[#006B35] dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {freeDeliveryEnabled ? 'চালু (Enabled)' : 'বন্ধ (Disabled)'}
                </span>
              </label>
            </div>

            <div className={!freeDeliveryEnabled ? 'opacity-60' : ''}>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                ফ্রি ডেলিভারির সর্বনিম্ন অর্ডার পরিমাণ — Minimum Order Amount (৳)
              </label>
              <input
                type="number"
                min="0"
                value={freeDeliveryThreshold}
                onChange={(e) => setFreeDeliveryThreshold(Number(e.target.value))}
                disabled={!freeDeliveryEnabled}
                className="w-full max-w-xs px-3 py-2 bg-white dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] text-slate-900 dark:text-slate-100 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#006B35] disabled:bg-slate-100 dark:disabled:bg-slate-800/50"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {freeDeliveryEnabled
                  ? `কার্টের উপমোট ${formatCurrency(freeDeliveryThreshold, adminLanguage)} বা তার বেশি হলে কাস্টমাররা ১০০% ফ্রি ডেলিভারি পাবেন।`
                  : 'বৈশ্বিক ফ্রি ডেলিভারি বর্তমানে বন্ধ আছে — শুধুমাত্র স্বতন্ত্র ফ্রি ডেলিভারি পণ্যেই ফ্রি ডেলিভারি প্রযোজ্য হবে।'}
              </p>
            </div>
          </div>
        </div>

        <FormFooter
          onClear={handleClearDeliveryAnnouncement}
          isDirty={isDeliveryAnnouncementDirty}
          saveText="ডেলিভারি ও অ্যানাউন্সমেন্ট সংরক্ষণ করুন (Save)"
          clearText="রিসেট করুন (Clear)"
        />
      </form>

      {/* 3. LIVE RATE SIMULATOR */}
      <div className="bg-gradient-to-br from-[#006B35] to-[#004723] text-white rounded-3xl p-5 sm:p-6 shadow-sm space-y-3">
        <div className="flex items-center justify-between border-b border-emerald-600/40 pb-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-300" />
            <h3 className="font-black text-sm">লাইভ কুরিয়ার ও জোন চার্জ ক্যালকুলেটর (Live Rate Simulator)</h3>
          </div>
          <span className="text-[11px] font-mono bg-white/10 px-2.5 py-0.5 rounded-full text-emerald-200 tabular-nums">
            থ্রেশহোল্ড: {websiteSettings.freeDeliveryEnabled !== false ? formatCurrency(websiteSettings.freeDeliveryThreshold, adminLanguage) : 'বন্ধ'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs pt-1">
          {/* Select Courier */}
          <div>
            <label className="font-bold text-emerald-100 block mb-1">কুরিয়ার নির্বাচন:</label>
            <select
              value={testCourierId}
              onChange={(e) => setTestCourierId(e.target.value)}
              className="w-full p-2 rounded-xl bg-white text-gray-900 font-bold focus:outline-hidden"
            >
              {couriers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameBn} {c.isActive ? '' : '(নিষ্ক্রিয়)'}
                </option>
              ))}
            </select>
          </div>

          {/* Select District (64 districts) */}
          <div>
            <label className="font-bold text-emerald-100 block mb-1">গন্তব্য জেলা (64 Districts):</label>
            <select
              value={testDistrict}
              onChange={(e) => setTestDistrict(e.target.value)}
              className="w-full p-2 rounded-xl bg-white text-gray-900 font-bold focus:outline-hidden"
            >
              {districtsList.map((d) => (
                <option key={d} value={d}>
                  {d} {isInsideDhaka(d) ? '(ঢাকার ভেতর)' : '(ঢাকার বাইরে)'}
                </option>
              ))}
            </select>
          </div>

          {/* Weight */}
          <div>
            <label className="font-bold text-emerald-100 block mb-1">পার্সেলের ওজন (কেজি):</label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={testWeight}
              onChange={(e) => setTestWeight(Number(e.target.value))}
              className="w-full p-2 rounded-xl bg-white text-gray-900 font-bold font-mono focus:outline-hidden"
            />
          </div>

          {/* Order Subtotal */}
          <div>
            <label className="font-bold text-emerald-100 block mb-1">টেস্ট অর্ডার উপমোট (৳):</label>
            <input
              type="number"
              min="0"
              step="50"
              value={testSubtotal}
              onChange={(e) => setTestSubtotal(Math.max(0, Number(e.target.value)))}
              className="w-full p-2 rounded-xl bg-white text-gray-900 font-bold font-mono focus:outline-hidden"
            />
          </div>

          {/* Live Calculated Delivery Charge Display */}
          <div className="bg-white/15 p-2.5 rounded-2xl border border-white/20 flex flex-col justify-center">
            <span className="text-[10px] text-emerald-200 font-semibold">
              প্রযোজ্য ডেলিভারি ফি ({simResult?.zoneLabelBn || 'জোন'}):
            </span>
            <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
              <span className="text-xl font-black text-yellow-300 font-mono">
                {simResult?.isFree
                  ? 'ফ্রি (৳০)'
                  : formatCurrency(simResult?.charge ?? 0, adminLanguage)}
              </span>
              <span className="text-[10px] text-emerald-100">
                (
                {adminLanguage === 'bn'
                  ? toBengaliDigits(simResult?.estimatedDays || '১২-২৪ ঘণ্টা')
                  : simResult?.estimatedDays || '12-24 hours'}
                )
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. COURIER SERVICES GRID CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {couriers.map((courier) => (
          <div
            key={courier.id}
            className={`p-5 rounded-3xl border transition-all space-y-4 bg-white dark:bg-[#141f17] shadow-xs ${
              courier.isActive
                ? 'border-[#E2E8F0] dark:border-[#27392c] hover:border-[#006B35] dark:hover:border-emerald-500'
                : 'border-gray-200 dark:border-[#27392c] opacity-65 bg-gray-50 dark:bg-[#111913]'
            }`}
          >
            {/* Card Header */}
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#27392c] pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#006B35] dark:text-emerald-400 shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-sm text-gray-900 dark:text-slate-100 truncate">
                    {courier.nameBn}
                  </h3>
                  <p className="text-[10px] text-gray-500 dark:text-slate-400 font-mono truncate">
                    {courier.name} ({courier.code})
                  </p>
                </div>
              </div>

              {/* Active Toggle Switch */}
              <button
                type="button"
                onClick={() => toggleCourierStatus(courier.id)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer shrink-0 ${
                  courier.isActive
                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                    : 'bg-gray-200 dark:bg-slate-800 text-gray-600 dark:text-slate-400'
                }`}
              >
                {courier.isActive ? 'সক্রিয় (Active)' : 'নিষ্ক্রিয়'}
              </button>
            </div>

            {/* Pricing Matrix */}
            <div className="grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div className="p-2.5 rounded-2xl bg-gray-50 dark:bg-[#1a271e] border border-gray-200/80 dark:border-[#27392c]">
                <span className="text-[10px] text-gray-500 dark:text-slate-400 block">ঢাকার ভেতর চার্জ:</span>
                <span className="text-base font-black text-[#006B35] dark:text-emerald-400 font-mono">
                  {formatCurrency(courier.insideDhakaRate, adminLanguage)}
                </span>
                <span className="text-[10px] text-gray-400 dark:text-slate-400 block mt-0.5">
                  সময়:{' '}
                  {adminLanguage === 'bn'
                    ? toBengaliDigits(courier.estimatedDaysInside)
                    : courier.estimatedDaysInside}
                </span>
              </div>

              <div className="p-2.5 rounded-2xl bg-gray-50 dark:bg-[#1a271e] border border-gray-200/80 dark:border-[#27392c]">
                <span className="text-[10px] text-gray-500 dark:text-slate-400 block">ঢাকার বাইরে চার্জ:</span>
                <span className="text-base font-black text-blue-700 dark:text-blue-400 font-mono">
                  {formatCurrency(courier.outsideDhakaRate, adminLanguage)}
                </span>
                <span className="text-[10px] text-gray-400 dark:text-slate-400 block mt-0.5">
                  সময়:{' '}
                  {adminLanguage === 'bn'
                    ? toBengaliDigits(courier.estimatedDaysOutside)
                    : courier.estimatedDaysOutside}
                </span>
              </div>

              <div className="p-2.5 rounded-2xl bg-gray-50 dark:bg-[#1a271e] border border-gray-200/80 dark:border-[#27392c]">
                <span className="text-[10px] text-gray-500 dark:text-slate-400 block">বেস ওজন সীমা:</span>
                <span className="text-xs font-bold text-gray-800 dark:text-slate-200 font-mono">
                  {formatLocalizedNumber(courier.baseWeightKg, adminLanguage)} কেজি
                </span>
              </div>

              <div className="p-2.5 rounded-2xl bg-gray-50 dark:bg-[#1a271e] border border-gray-200/80 dark:border-[#27392c]">
                <span className="text-[10px] text-gray-500 dark:text-slate-400 block">অতিরিক্ত কেজি প্রতি:</span>
                <span className="text-xs font-bold text-gray-800 dark:text-slate-200 font-mono">
                  +{formatCurrency(courier.additionalPerKg, adminLanguage)}/কেজি
                </span>
              </div>
            </div>

            {courier.notes && (
              <p className="text-[11px] text-gray-500 dark:text-slate-400 line-clamp-2">
                {courier.notes}
              </p>
            )}

            {/* COD, Edit & Delete */}
            <div className="flex items-center justify-between gap-2 text-xs pt-1 border-t border-gray-100 dark:border-[#27392c]">
              <span
                className={`flex items-center gap-1 font-semibold ${
                  courier.isCodAvailable
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {courier.isCodAvailable ? (
                  <>
                    <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>COD সমর্থিত</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>শুধু প্রিপেইড</span>
                  </>
                )}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingCourier({ ...courier })}
                  className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 text-[#006B35] dark:text-emerald-300 font-bold rounded-xl transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>রেট পরিবর্তন</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeletingCourierId(courier.id)}
                  className="p-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-600 dark:text-rose-400 rounded-xl transition-colors cursor-pointer"
                  title="কুরিয়ার মুছে ফেলুন"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 5. EDIT COURIER RATES MODAL */}
      {editingCourier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white dark:bg-[#141f17] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 dark:border-[#27392c] space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#27392c] pb-3">
              <h3 className="font-bold text-base text-gray-900 dark:text-slate-100">
                কুরিয়ার রেট ও তথ্য পরিবর্তন: {editingCourier.nameBn}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCourier(null)}
                className="p-1 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-[#1a271e] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">কুরিয়ারের নাম (বাংলা) *</label>
                <input
                  type="text"
                  value={editingCourier.nameBn}
                  onChange={(e) =>
                    setEditingCourier({ ...editingCourier, nameBn: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">কুরিয়ারের নাম (ইংরেজি) *</label>
                <input
                  type="text"
                  value={editingCourier.name}
                  onChange={(e) =>
                    setEditingCourier({ ...editingCourier, name: e.target.value })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">ঢাকার ভেতরে ডেলিভারি চার্জ (৳) *</label>
                <input
                  type="number"
                  min="0"
                  value={editingCourier.insideDhakaRate}
                  onChange={(e) =>
                    setEditingCourier({
                      ...editingCourier,
                      insideDhakaRate: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 font-mono text-sm"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">ঢাকার বাইরে ডেলিভারি চার্জ (৳) *</label>
                <input
                  type="number"
                  min="0"
                  value={editingCourier.outsideDhakaRate}
                  onChange={(e) =>
                    setEditingCourier({
                      ...editingCourier,
                      outsideDhakaRate: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 font-mono text-sm"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">বেস ওজন (কেজি)</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={editingCourier.baseWeightKg}
                  onChange={(e) =>
                    setEditingCourier({
                      ...editingCourier,
                      baseWeightKg: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">অতিরিক্ত প্রতি কেজি চার্জ (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={editingCourier.additionalPerKg}
                  onChange={(e) =>
                    setEditingCourier({
                      ...editingCourier,
                      additionalPerKg: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">ঢাকার ভেতরের সময়সীমা</label>
                <input
                  type="text"
                  value={editingCourier.estimatedDaysInside}
                  onChange={(e) =>
                    setEditingCourier({
                      ...editingCourier,
                      estimatedDaysInside: e.target.value,
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">ঢাকার বাইরের সময়সীমা</label>
                <input
                  type="text"
                  value={editingCourier.estimatedDaysOutside}
                  onChange={(e) =>
                    setEditingCourier({
                      ...editingCourier,
                      estimatedDaysOutside: e.target.value,
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1 col-span-2">
                <label className="font-bold text-gray-700 dark:text-slate-300">নোট / কভারেজ বিবরণ</label>
                <input
                  type="text"
                  value={editingCourier.notes || ''}
                  onChange={(e) =>
                    setEditingCourier({
                      ...editingCourier,
                      notes: e.target.value,
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-gray-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={editingCourier.isCodAvailable}
                onChange={(e) =>
                  setEditingCourier({
                    ...editingCourier,
                    isCodAvailable: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-[#006B35]"
              />
              <span>ক্যাশ অন ডেলিভারি (COD) সমর্থিত</span>
            </label>

            <div className="pt-3 border-t border-gray-100 dark:border-[#27392c] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCourier(null)}
                className="px-4 py-2 border border-gray-300 dark:border-[#27392c] text-gray-700 dark:text-slate-300 text-xs font-semibold rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#006B35] hover:bg-[#005229] text-white font-bold rounded-xl shadow-xs cursor-pointer"
              >
                রেট পরিবর্তন সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 6. ADD COURIER MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <form
            onSubmit={handleCreateCourier}
            className="bg-white dark:bg-[#141f17] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 dark:border-[#27392c] space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#27392c] pb-3">
              <h3 className="font-bold text-base text-gray-900 dark:text-slate-100">নতুন কুরিয়ার সার্ভিস সংযোগ</h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-[#1a271e] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">কুরিয়ারের নাম (বাংলা) *</label>
                <input
                  type="text"
                  value={newCourierForm.nameBn}
                  onChange={(e) => setNewCourierForm({ ...newCourierForm, nameBn: e.target.value })}
                  placeholder="যেমন: এস এ পরিবহন"
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">কুরিয়ারের নাম (ইংরেজি) *</label>
                <input
                  type="text"
                  value={newCourierForm.name}
                  onChange={(e) => setNewCourierForm({ ...newCourierForm, name: e.target.value })}
                  placeholder="e.g. SA Paribahan"
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">কুরিয়ার কোড (Code) *</label>
                <input
                  type="text"
                  value={newCourierForm.code}
                  onChange={(e) =>
                    setNewCourierForm({ ...newCourierForm, code: e.target.value.toUpperCase() })
                  }
                  placeholder="e.g. SAPR"
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 font-mono uppercase"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">ঢাকার ভেতরে চার্জ (৳) *</label>
                <input
                  type="number"
                  min="0"
                  value={newCourierForm.insideDhakaRate}
                  onChange={(e) =>
                    setNewCourierForm({
                      ...newCourierForm,
                      insideDhakaRate: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">ঢাকার বাইরে চার্জ (৳) *</label>
                <input
                  type="number"
                  min="0"
                  value={newCourierForm.outsideDhakaRate}
                  onChange={(e) =>
                    setNewCourierForm({
                      ...newCourierForm,
                      outsideDhakaRate: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-700 dark:text-slate-300">অতিরিক্ত প্রতি কেজি চার্জ (৳)</label>
                <input
                  type="number"
                  min="0"
                  value={newCourierForm.additionalPerKg}
                  onChange={(e) =>
                    setNewCourierForm({
                      ...newCourierForm,
                      additionalPerKg: Number(e.target.value),
                    })
                  }
                  className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-gray-100 dark:border-[#27392c] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 border border-gray-300 dark:border-[#27392c] text-gray-700 dark:text-slate-300 text-xs font-semibold rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#006B35] hover:bg-[#005229] text-white font-bold rounded-xl shadow-xs cursor-pointer"
              >
                কুরিয়ার যুক্ত করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 7. DELETE COURIER CONFIRMATION MODAL */}
      {deletingCourierId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setDeletingCourierId(null)}
        >
          <div
            className="bg-white dark:bg-[#141f17] rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-gray-200 dark:border-[#27392c] space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-base text-gray-900 dark:text-slate-100">
                কুরিয়ার সার্ভিস মুছে ফেলবেন?
              </h3>
            </div>
            <p className="text-gray-600 dark:text-slate-300 leading-relaxed">
              আপনি কি নিশ্চিত যে এই কুরিয়ার সার্ভিসটি সিস্টেম থেকে মুছে ফেলতে চান?
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeletingCourierId(null)}
                className="w-1/2 py-2.5 border border-gray-300 dark:border-[#27392c] text-gray-700 dark:text-slate-300 font-bold rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCourier(deletingCourierId);
                  setDeletingCourierId(null);
                }}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl cursor-pointer"
              >
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
