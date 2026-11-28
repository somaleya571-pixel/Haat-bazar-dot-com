import React, { useState } from 'react';
import {
  ArrowLeft,
  Shield,
  Lock,
  FileText,
  CheckCircle2,
  SlidersHorizontal,
  Download,
  Trash2,
  Cookie,
  Bell,
  MapPin,
  AlertTriangle,
  ExternalLink,
  UserCheck,
  PhoneCall,
  Mail,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  CustomerPrivacyPreferences,
  loadPrivacyPreferences,
  savePrivacyPreferences,
  buildCustomerDataExportPayload,
} from '../utils/privacyPreferences';

type PrivacyTabId = 'settings' | 'privacy' | 'terms' | 'security';

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  badgeText?: string;
  onChange?: (next: boolean) => void;
}

const PrivacyToggleRow: React.FC<ToggleRowProps> = ({
  title,
  description,
  checked,
  disabled = false,
  badgeText,
  onChange,
}) => (
  <label
    className={`flex items-start justify-between gap-4 p-4 rounded-xl border transition-colors ${
      disabled
        ? 'bg-slate-50 dark:bg-[#1a271e]/70 border-slate-200 dark:border-[#27392c] cursor-default'
        : 'bg-slate-50/70 dark:bg-[#1a271e] border-slate-200 dark:border-[#27392c] hover:border-[#007A3D] dark:hover:border-emerald-600 cursor-pointer'
    }`}
  >
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
          {title}
        </span>
        {badgeText && (
          <span className="text-[11px] font-semibold text-[#007A3D] dark:text-emerald-400">
            · {badgeText}
          </span>
        )}
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        {description}
      </p>
    </div>

    <div className="shrink-0 pt-0.5">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange && onChange(e.target.checked)}
        className="w-4 h-4 accent-[#007A3D] rounded cursor-pointer disabled:cursor-not-allowed"
      />
    </div>
  </label>
);

export const PrivacyPolicyTermsPage: React.FC = () => {
  const {
    navigateTo,
    language,
    customer,
    orders,
    wishlist,
    officialContact,
    websiteSettings,
    setSearchQuery,
    createTicket,
    showToast,
  } = useShop();

  const isBn = language === 'bn';

  const [activeTab, setActiveTab] = useState<PrivacyTabId>('settings');
  const [prefs, setPrefs] = useState<CustomerPrivacyPreferences>(() =>
    loadPrivacyPreferences()
  );
  const [showErasureModal, setShowErasureModal] = useState(false);
  const [erasureReason, setErasureReason] = useState('');
  const [erasureSubmitted, setErasureSubmitted] = useState(false);

  const handleTogglePref = (
    key: keyof Omit<CustomerPrivacyPreferences, 'essentialCookies' | 'updatedAt'>,
    value: boolean
  ) => {
    const updated = savePrivacyPreferences({
      ...prefs,
      [key]: value,
    });
    setPrefs(updated);
    showToast(
      isBn
        ? 'প্রাইভেসি পছন্দ সংরক্ষিত হয়েছে'
        : 'Privacy preference saved'
    );
  };

  const handlePreset = (mode: 'recommended' | 'essential') => {
    const next: CustomerPrivacyPreferences =
      mode === 'recommended'
        ? {
            essentialCookies: true,
            analyticsCookies: true,
            personalizedRecommendations: true,
            marketingCookies: false,
            orderSmsAlerts: true,
            orderWhatsappAlerts: true,
            promotionalEmails: true,
            whatsappPromos: false,
            saveLocationHistory: true,
            saveSearchHistory: true,
            updatedAt: new Date().toISOString(),
          }
        : {
            essentialCookies: true,
            analyticsCookies: false,
            personalizedRecommendations: false,
            marketingCookies: false,
            orderSmsAlerts: true,
            orderWhatsappAlerts: false,
            promotionalEmails: false,
            whatsappPromos: false,
            saveLocationHistory: false,
            saveSearchHistory: false,
            updatedAt: new Date().toISOString(),
          };

    const saved = savePrivacyPreferences(next);
    setPrefs(saved);
    showToast(
      mode === 'recommended'
        ? isBn
          ? 'প্রস্তাবিত প্রাইভেসি সেটিংস প্রয়োগ করা হয়েছে'
          : 'Recommended privacy preferences applied'
        : isBn
        ? 'শুধুমাত্র অপরিহার্য কুকি ও অ্যালার্ট সক্রিয় রাখা হয়েছে'
        : 'Essential-only privacy preferences applied'
    );
  };

  const handleSaveAll = () => {
    const saved = savePrivacyPreferences(prefs);
    setPrefs(saved);
    showToast(
      isBn
        ? 'আপনার সকল প্রাইভেসি ও কুকি সেটিংস সংরক্ষিত হয়েছে'
        : 'All privacy and cookie preferences saved'
    );
  };

  const handleDownloadMyData = () => {
    const derivedAddresses = customer.district
      ? [
          {
            id: 'default',
            label: 'Primary',
            district: customer.district,
            upazila: customer.upazila,
            thana: customer.thana,
            village: customer.village,
            addressDetails: customer.addressDetails,
            isDefault: true,
          },
        ]
      : [];

    const payload = buildCustomerDataExportPayload({
      customer,
      savedAddresses: derivedAddresses,
      orders,
      wishlistIds: wishlist,
      preferences: prefs,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `haatbazar-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(
      isBn
        ? 'আপনার ব্যক্তিগত তথ্যের কপি (JSON) ডাউনলোড হয়েছে'
        : 'Personal data export downloaded'
    );
  };

  const handleClearSearchHistory = () => {
    setSearchQuery('');
    const updated = savePrivacyPreferences({
      ...prefs,
      saveSearchHistory: false,
    });
    setPrefs(updated);
    showToast(
      isBn
        ? 'সার্চ ও ব্রাউজিং ইতিহাস মুছে ফেলা হয়েছে'
        : 'Search and browsing history cleared'
    );
  };

  const handleConfirmErasureRequest = (e: React.FormEvent) => {
    e.preventDefault();
    createTicket({
      customerName: customer.name || 'Customer',
      customerPhone: customer.phone || officialContact.hotline,
      customerEmail: customer.email || 'customer@haatbazar.com',
      category: 'General',
      priority: 'High',
      status: 'Open',
      subject: isBn
        ? 'ব্যক্তিগত ডাটা ও অ্যাকাউন্ট মুছে ফেলার অনুরোধ (Privacy Erasure)'
        : 'Personal Data Deletion Request (Privacy Erasure)',
      message:
        erasureReason.trim() ||
        (isBn
          ? 'গ্রাহক তার ব্যক্তিগত তথ্য ও অর্ডার-বহির্ভূত সংরক্ষিত ডাটা স্থায়ীভাবে মুছে ফেলার অনুরোধ করেছেন।'
          : 'Customer requested permanent deletion of stored personal data.'),
    });
    setErasureSubmitted(true);
    setShowErasureModal(false);
    setErasureReason('');
    showToast(
      isBn
        ? 'ডাটা ডিলিশন অনুরোধ গৃহীত হয়েছে — সাপোর্ট টিম দ্রুত ব্যবস্থা নেবে'
        : 'Data deletion request submitted to support team'
    );
  };

  const tabs: Array<{ id: PrivacyTabId; label: string; icon: React.ReactNode }> = [
    {
      id: 'settings',
      label: isBn ? 'প্রাইভেসি সেটিংস' : 'Privacy Settings',
      icon: <SlidersHorizontal className="w-3.5 h-3.5" />,
    },
    {
      id: 'privacy',
      label: isBn ? 'গোপনীয়তা নীতি' : 'Privacy Policy',
      icon: <Shield className="w-3.5 h-3.5" />,
    },
    {
      id: 'terms',
      label: isBn ? 'ব্যবহারের শর্তাবলী' : 'Terms & Conditions',
      icon: <FileText className="w-3.5 h-3.5" />,
    },
    {
      id: 'security',
      label: isBn ? 'নিরাপত্তা ও ভোক্তা অধিকার' : 'Security & Rights',
      icon: <Lock className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24 viewport-padding-safe">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-[#27392c] pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="p-2 rounded-full border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#141f17] hover:bg-slate-100 dark:hover:bg-[#1a271e] text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              {isBn
                ? 'প্রাইভেসি সেটিংস, নিরাপত্তা ও ব্যবহারের নীতিমালা'
                : 'Privacy Settings, Security & Legal Policies'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isBn
                ? 'কুকি ও ডাটা নিয়ন্ত্রণ, গোপনীয়তা নীতি, শর্তাবলী এবং গ্রাহক তথ্য সুরক্ষা অধিকার'
                : 'Manage cookie consents, personal data rights, privacy notice, and terms of use'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigateTo('help-center')}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#141f17] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#007A3D] dark:hover:border-emerald-500 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
        >
          <span>{isBn ? 'হেল্প সেন্টার' : 'Help Center'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-[#27392c] pb-3">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#007A3D] text-white shadow-xs'
                  : 'bg-white dark:bg-[#141f17] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#27392c] hover:border-[#007A3D] dark:hover:border-emerald-500'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: INTERACTIVE PRIVACY SETTINGS (Amazon / Daraz / Ghorey Bazar Style) */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          {/* Quick Consent Action Bar */}
          <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                {isBn
                  ? 'আপনার গোপনীয়তা ও সম্মতি নিয়ন্ত্রণ কেন্দ্র'
                  : 'Your Privacy & Consent Control Center'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isBn
                  ? 'কোন তথ্য কীভাবে ব্যবহৃত হবে তা আপনি যেকোনো সময় পরিবর্তন বা নিয়ন্ত্রণ করতে পারবেন।'
                  : 'Choose how your cookies, notifications, and browsing preferences are used at any time.'}
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                {isBn ? 'সর্বশেষ হালনাগাদ:' : 'Last updated:'}{' '}
                {new Date(prefs.updatedAt).toLocaleDateString(isBn ? 'bn-BD' : 'en-US')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handlePreset('essential')}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#2e4334] bg-white dark:bg-[#1a271e] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#223227] transition-colors cursor-pointer whitespace-nowrap"
              >
                {isBn ? 'শুধু প্রয়োজনীয়' : 'Essential Only'}
              </button>
              <button
                type="button"
                onClick={() => handlePreset('recommended')}
                className="px-3.5 py-2 rounded-xl bg-[#007A3D] hover:bg-[#006030] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                {isBn ? 'প্রস্তাবিত সেটিংস' : 'Accept Recommended'}
              </button>
            </div>
          </div>

          {/* Section A: Cookie & Tracking Preferences */}
          <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-[#27392c] pb-3">
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400">
                <Cookie className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isBn ? 'কুকি ও ট্র্যাকিং পছন্দসমূহ' : 'Cookie & Tracking Preferences'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isBn
                    ? 'শপিং কার্ট, অর্ডার ট্র্যাকিং ও পার্সোনালাইজেশনের কুকি নিয়ন্ত্রণ'
                    : 'Manage strict session storage, analytics, and personalized shopping cookies'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <PrivacyToggleRow
                title={isBn ? 'অপরিহার্য ও নিরাপত্তা কুকি' : 'Strictly Necessary Cookies'}
                badgeText={isBn ? 'সর্বদা সক্রিয়' : 'Always Active'}
                description={
                  isBn
                    ? 'শপিং কার্ট, উইশলিস্ট, চেকআউট, ডার্ক/লাইট থিম এবং নিরাপদ অর্ডার সেশন চালু রাখতে অপরিহার্য।'
                    : 'Required for shopping cart, wishlist, checkout, theme mode, and secure order sessions.'
                }
                checked={true}
                disabled={true}
              />

              <PrivacyToggleRow
                title={isBn ? 'পারফরম্যান্স ও অ্যানালিটিক্স কুকি' : 'Performance & Analytics Cookies'}
                description={
                  isBn
                    ? 'ওয়েবসাইটের গতি, পেজ লোডিং সমস্যা এবং কোন ক্যাটাগরি বেশি জনপ্রিয় তা বিশ্লেষণ করতে সাহায্য করে।'
                    : 'Helps measure site performance, page speed, and popular product categories.'
                }
                checked={prefs.analyticsCookies}
                onChange={(val) => handleTogglePref('analyticsCookies', val)}
              />

              <PrivacyToggleRow
                title={isBn ? 'পার্সোনালাইজড পণ্য সাজেশন' : 'Personalized Recommendations'}
                description={
                  isBn
                    ? 'আপনার পছন্দের ক্যাটাগরি ও পূর্বের অর্ডার অনুযায়ী প্রাসঙ্গিক দেশীয় পণ্য ও ডিসকাউন্ট দেখায়।'
                    : 'Tailors homepage offers and product suggestions based on your shopping interests.'
                }
                checked={prefs.personalizedRecommendations}
                onChange={(val) => handleTogglePref('personalizedRecommendations', val)}
              />

              <PrivacyToggleRow
                title={isBn ? 'মার্কেটিং ও বিজ্ঞাপন কুকি' : 'Marketing & Advertising Cookies'}
                description={
                  isBn
                    ? 'উৎসবের অফার বা বিশেষ ক্যাম্পেইনের প্রাসঙ্গিক বিজ্ঞাপন দেখানোর জন্য ব্যবহৃত হয় (তৃতীয় পক্ষের কাছে বিক্রি নয়)।'
                    : 'Used to show relevant seasonal campaign offers without selling your data.'
                }
                checked={prefs.marketingCookies}
                onChange={(val) => handleTogglePref('marketingCookies', val)}
              />
            </div>
          </div>

          {/* Section B: Communication & Notification Consent */}
          <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-[#27392c] pb-3">
              <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isBn ? 'যোগাযোগ ও বিজ্ঞপ্তি সম্মতি' : 'Communication & Marketing Consent'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isBn
                    ? 'এসএমএস, ইমেইল রিসিট ও প্রমোশনাল অফার গ্রহণের অনুমতি'
                    : 'Control how Haat Bazar contacts you for deliveries and promotions'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <PrivacyToggleRow
                title={isBn ? 'অর্ডার ও ডেলিভারি এসএমএস/কল আপডেট' : 'Order & Delivery Alerts'}
                description={
                  isBn
                    ? 'অর্ডার কনফার্মেশন, কুরিয়ার ট্র্যাকিং ও রাইডার ডেলিভারি আপডেটের জন্য জরুরি যোগাযোগ।'
                    : 'Receive SMS or phone updates on order confirmation, shipment, and rider arrival.'
                }
                checked={prefs.orderSmsAlerts}
                onChange={(val) => handleTogglePref('orderSmsAlerts', val)}
              />

              <PrivacyToggleRow
                title={
                  isBn
                    ? 'স্বয়ংক্রিয় হোয়াটসঅ্যাপ অর্ডার নোটিফিকেশন'
                    : 'Automatic WhatsApp Order Updates'
                }
                badgeText={
                  prefs.orderWhatsappAlerts
                    ? isBn ? 'হোয়াটসঅ্যাপ + স্ক্রিন ব্যাকআপ' : 'WhatsApp + Screen Fallback'
                    : isBn ? 'শুধু স্ক্রিন নোটিফিকেশন' : 'Screen Only'
                }
                description={
                  isBn
                    ? `অর্ডার কনফার্ম, শিপ বা বাতিল হলে আমাদের অফিশিয়াল হোয়াটসঅ্যাপ (${officialContact.whatsapp}) থেকে আপনার নম্বরে ডেলিভারির সময়সহ বিস্তারিত পাঠানো হবে। নম্বরে হোয়াটসঅ্যাপ না থাকলে বা এটি বন্ধ রাখলে সরাসরি অ্যাপ স্ক্রিনে নোটিফিকেশন দেখাবে।`
                    : `Automatically sends order confirmation, delivery ETA, and status updates from official WhatsApp (${officialContact.whatsapp}). Falls back to an on-screen alert if WhatsApp is unavailable or turned off.`
                }
                checked={prefs.orderWhatsappAlerts}
                onChange={(val) => handleTogglePref('orderWhatsappAlerts', val)}
              />

              <PrivacyToggleRow
                title={isBn ? 'অফার, কুপন ও ডিজিটাল ইনভয়েস ইমেইল' : 'Promotional Offers & Email Receipts'}
                description={
                  isBn
                    ? 'বিশেষ ডিসকাউন্ট কুপন, মৌসুমী পণ্যের আপডেট এবং অর্ডারের ডিজিটাল রিসিট ইমেইলে পেতে চাইলে চালু রাখুন।'
                    : 'Receive discount coupons, seasonal harvest updates, and digital order invoices.'
                }
                checked={prefs.promotionalEmails}
                onChange={(val) => handleTogglePref('promotionalEmails', val)}
              />

              <PrivacyToggleRow
                title={isBn ? 'হোয়াটসঅ্যাপ ও পুশ নোটিফিকেশন' : 'WhatsApp & Push Notifications'}
                description={
                  isBn
                    ? 'হোয়াটসঅ্যাপ বা ব্রাউজার নোটিফিকেশনের মাধ্যমে ফ্ল্যাশ সেল ও স্টক ফেরার খবর পেতে।'
                    : 'Get notified via WhatsApp or browser push when flash deals or restocks go live.'
                }
                checked={prefs.whatsappPromos}
                onChange={(val) => handleTogglePref('whatsappPromos', val)}
              />
            </div>
          </div>

          {/* Section C: Location & Browsing History Controls */}
          <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-[#27392c] pb-3">
              <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isBn ? 'লোকেশন ও সার্চ ইতিহাস নিয়ন্ত্রণ' : 'Location & Browsing Privacy'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isBn
                    ? 'সংরক্ষিত ডেলিভারি ঠিকানা এবং পণ্য খোঁজার ইতিহাস পরিচালনা করুন'
                    : 'Manage saved delivery address memory and product search history'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <PrivacyToggleRow
                title={isBn ? 'দ্রুত চেকআউটের জন্য ঠিকানা সংরক্ষণ' : 'Remember Delivery Addresses'}
                description={
                  isBn
                    ? 'পরবর্তী অর্ডারে জেলা, উপজেলা, থানা ও বাসার ঠিকানা স্বয়ংক্রিয়ভাবে পূরণ করার সুবিধা।'
                    : 'Saves your district, upazila, and delivery address locally for faster checkout.'
                }
                checked={prefs.saveLocationHistory}
                onChange={(val) => handleTogglePref('saveLocationHistory', val)}
              />

              <PrivacyToggleRow
                title={isBn ? 'সার্চ ও দেখা পণ্যের ইতিহাস সংরক্ষণ' : 'Save Search & Browsing History'}
                description={
                  isBn
                    ? 'আপনি আগে কী পণ্য খুঁজেছেন তা মনে রাখে যেন দ্রুত পুনরায় কিনতে পারেন।'
                    : 'Remembers your recent product searches so you can revisit items easily.'
                }
                checked={prefs.saveSearchHistory}
                onChange={(val) => handleTogglePref('saveSearchHistory', val)}
              />
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleClearSearchHistory}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-[#2e4334] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1a271e] transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                <span>{isBn ? 'সার্চ ও ব্রাউজিং ইতিহাস মুছুন' : 'Clear Search History'}</span>
              </button>

              <button
                type="button"
                onClick={handleSaveAll}
                className="px-5 py-2 rounded-xl bg-[#007A3D] hover:bg-[#006030] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                {isBn ? 'সকল সেটিংস সংরক্ষণ করুন' : 'Save All Preferences'}
              </button>
            </div>
          </div>

          {/* Section D: Your Data Rights (Amazon & Daraz DSAR Controls) */}
          <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-[#27392c] pb-3">
              <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {isBn
                    ? 'আপনার ব্যক্তিগত ডাটা অধিকার (Access, Export & Deletion)'
                    : 'Your Personal Data Rights (Access, Export & Deletion)'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isBn
                    ? 'যেকোনো সময় আপনার সংরক্ষিত তথ্য ডাউনলোড, সংশোধন বা স্থায়ীভাবে মুছে ফেলার আবেদন করুন'
                    : 'Download a copy of your account data, update profile details, or request permanent erasure'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={handleDownloadMyData}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#27392c] bg-slate-50/70 dark:bg-[#1a271e] hover:border-[#007A3D] dark:hover:border-emerald-500 text-left transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center gap-2 text-[#007A3D] dark:text-emerald-400 font-bold text-xs">
                  <Download className="w-4 h-4" />
                  <span>{isBn ? 'আমার ডাটা ডাউনলোড করুন' : 'Download My Data'}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isBn
                    ? 'প্রোফাইল, ঠিকানা, অর্ডার ও প্রাইভেসি সেটিংসের JSON কপি নিন।'
                    : 'Export your profile, addresses, orders, and preferences as JSON.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => navigateTo('profile')}
                className="p-4 rounded-xl border border-slate-200 dark:border-[#27392c] bg-slate-50/70 dark:bg-[#1a271e] hover:border-[#007A3D] dark:hover:border-emerald-500 text-left transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold text-xs">
                  <UserCheck className="w-4 h-4" />
                  <span>{isBn ? 'তথ্য সংশোধন ও আপডেট' : 'Update Personal Info'}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isBn
                    ? 'প্রোফাইল থেকে নাম, ফোন নম্বর, ইমেইল ও ঠিকানা পরিবর্তন করুন।'
                    : 'Edit your saved name, phone, email, and delivery addresses.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setShowErasureModal(true)}
                className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 hover:border-rose-400 text-left transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-xs">
                  <Trash2 className="w-4 h-4" />
                  <span>{isBn ? 'ডাটা ডিলিশনের আবেদন' : 'Request Data Deletion'}</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isBn
                    ? 'আপনার ব্যক্তিগত ডাটা স্থায়ীভাবে মুছে ফেলার অনুরোধ জমা দিন।'
                    : 'Submit an official request to permanently erase your stored data.'}
                </p>
              </button>
            </div>

            {erasureSubmitted && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  {isBn
                    ? 'আপনার ডাটা মুছে ফেলার অনুরোধ সাপোর্ট টিকেটের মাধ্যমে জমা হয়েছে। কাস্টমার সার্ভিস পেজ থেকে সর্বশেষ অবস্থা দেখতে পারবেন।'
                    : 'Your data deletion request has been logged as a support ticket. You can track progress in Customer Service.'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COMPREHENSIVE PRIVACY POLICY */}
      {activeTab === 'privacy' && (
        <div className="bg-white dark:bg-[#141f17] rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-6 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#27392c] pb-3">
            <div className="flex items-center gap-2 text-[#007A3D] dark:text-emerald-400 font-bold text-base">
              <Shield className="w-5 h-5" />
              <span>
                {isBn
                  ? 'হাট বাজার গোপনীয়তা নীতিমালা (Privacy Policy)'
                  : 'Haat Bazar Privacy Policy'}
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              {isBn ? 'কার্যকর: ২০২৬' : 'Effective: 2026'}
            </span>
          </div>

          {websiteSettings.privacyContent && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] text-xs text-slate-700 dark:text-slate-300">
              {websiteSettings.privacyContent}
            </div>
          )}

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '১. আমরা কী কী তথ্য সংগ্রহ করি' : '1. Personal Information We Collect'}
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <li>
                {isBn
                  ? 'পরিচয় ও যোগাযোগের তথ্য: পূর্ণ নাম, সচল মোবাইল নম্বর, ইমেইল/জিমেইল ঠিকানা।'
                  : 'Identity & Contact Data: Full name, active phone number, and email address.'}
              </li>
              <li>
                {isBn
                  ? 'ডেলিভারি ঠিকানা: বিভাগ, জেলা, উপজেলা, থানা, গ্রাম/রোড ও বাসার বিস্তারিত ঠিকানা।'
                  : 'Delivery Location Data: Division, district, upazila, thana, street/village, and landmark details.'}
              </li>
              <li>
                {isBn
                  ? 'অর্ডার ও পেমেন্ট মেটাডাটা: ক্রয়কৃত পণ্যের তালিকা, পেমেন্ট মাধ্যম (COD/bKash/Nagad), ট্রানজেকশন আইডি (আমরা কখনো মোবাইল ব্যাংকিং পিন বা ওটিপি সংগ্রহ করি না)।'
                  : 'Order & Payment Metadata: Ordered items, selected payment method (COD/bKash/Nagad), and Transaction IDs (we never collect PINs or OTPs).'}
              </li>
              <li>
                {isBn
                  ? 'টেকনিক্যাল ও পছন্দ তথ্য: ডিভাইস টাইপ, ভাষা ও থিম পছন্দ, কার্ট/উইশলিস্ট এবং কুকি সম্মতি স্ট্যাটাস।'
                  : 'Technical & Preference Data: Device type, language/theme choice, cart/wishlist items, and cookie consent settings.'}
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '২. তথ্য ব্যবহারের উদ্দেশ্য' : '2. How We Use Your Information'}
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <li>
                {isBn
                  ? 'অর্ডার গ্রহণ, প্যাকিং, কুরিয়ার হ্যান্ডওভার এবং সঠিক ঠিকানায় ডেলিভারি নিশ্চিত করা।'
                  : 'Processing, packing, dispatching, and delivering orders to your exact address.'}
              </li>
              <li>
                {isBn
                  ? 'অর্ডার ট্র্যাকিং, ডেলিভারি আপডেট, রিটার্ন ও রিফান্ড সেবা পরিচালনা করা।'
                  : 'Providing live order tracking, delivery updates, returns, and 24-hour refund processing.'}
              </li>
              <li>
                {isBn
                  ? 'ভুয়া পেমেন্ট বা প্রতারণামূলক অর্ডার শনাক্ত করে ক্রেতা ও প্ল্যাটফর্মকে নিরাপদ রাখা।'
                  : 'Preventing fraudulent transactions and keeping customer accounts secure.'}
              </li>
              <li>
                {isBn
                  ? 'আপনার সম্মতি সাপেক্ষে (প্রাইভেসি সেটিংস অনুযায়ী) ডিসকাউন্ট, কুপন ও প্রাসঙ্গিক পণ্যের সাজেশন প্রদান।'
                  : 'Delivering personalized recommendations and promotional deals strictly per your consent preferences.'}
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '৩. তৃতীয় পক্ষের সাথে তথ্য শেয়ারিং নীতি' : '3. Third-Party Data Sharing Policy'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isBn
                ? 'হাট বাজার কখনোই কোনো বিজ্ঞাপন সংস্থা বা তৃতীয় পক্ষের কাছে গ্রাহকের ব্যক্তিগত তথ্য বিক্রি বা ভাড়া দেয় না। শুধুমাত্র পণ্য পৌঁছে দেয়ার জন্য অনুমোদিত কুরিয়ার পার্টনার (যেমন: RedX, Steadfast, Pathao) এবং পেমেন্ট যাচাইয়ের জন্য সংশ্লিষ্ট পেমেন্ট গেটওয়ের সাথে প্রয়োজনীয় ন্যূনতম তথ্য শেয়ার করা হয়।'
                : 'Haat Bazar never sells or rents customer data to third parties. Only minimal required delivery details are shared with authorized logistics partners (such as RedX, Steadfast, Pathao) strictly to fulfill your orders.'}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '৪. তথ্য সংরক্ষণের মেয়াদ ও গ্রাহক অধিকার' : '4. Data Retention & Your Legal Rights'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isBn
                ? 'অর্ডার, ওয়ারেন্টি, রিফান্ড ও হিসাবরক্ষণ সংক্রান্ত আইনি বাধ্যবাধকতা পূরণের জন্য প্রয়োজনীয় সময় পর্যন্ত অর্ডার রেকর্ড সংরক্ষণ করা হয়। আপনি যেকোনো সময় "প্রাইভেসি সেটিংস" ট্যাব থেকে আপনার ডাটা ডাউনলোড, সংশোধন, মার্কেটিং সম্মতি প্রত্যাহার কিংবা ডাটা ডিলিশনের আবেদন করতে পারবেন।'
                : 'Order records are retained only as long as necessary to fulfill deliveries, refunds, and statutory accounting duties. At any time, you may export, correct, restrict marketing use, or request deletion of your personal data from the Privacy Settings tab.'}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '৫. শিশুদের গোপনীয়তা (Children’s Privacy)' : '5. Children’s Privacy'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isBn
                ? 'আমাদের সেবা ১৮ বছর বা তদূর্ধ্ব ব্যবহারকারীদের জন্য প্রযোজ্য। ১৮ বছরের কম বয়সী কেউ অভিভাবকের তত্ত্বাবধান ছাড়া অর্ডার করলে অভিভাবকের অনুরোধে সংশ্লিষ্ট তথ্য অপসারণ করা হবে।'
                : 'Our services are intended for users aged 18 and older. Minors may only shop under parent or guardian supervision.'}
            </p>
          </section>

          {/* Data Protection Contact Box */}
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 space-y-2 text-xs">
            <h4 className="font-bold text-[#007A3D] dark:text-emerald-300">
              {isBn
                ? 'ডাটা সুরক্ষা ও অভিযোগ কর্মকর্তা (Privacy Officer Contact)'
                : 'Data Protection & Grievance Officer'}
            </h4>
            <p className="text-slate-700 dark:text-slate-300">
              {officialContact.officeAddress}
            </p>
            <div className="flex flex-wrap items-center gap-4 font-semibold text-slate-800 dark:text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#007A3D] dark:text-emerald-400" />
                <span>{officialContact.email}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono">
                <PhoneCall className="w-3.5 h-3.5 text-[#007A3D] dark:text-emerald-400" />
                <span>{officialContact.hotline}</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COMPREHENSIVE TERMS & CONDITIONS */}
      {activeTab === 'terms' && (
        <div className="bg-white dark:bg-[#141f17] rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-6 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#27392c] pb-3">
            <div className="flex items-center gap-2 text-[#007A3D] dark:text-emerald-400 font-bold text-base">
              <FileText className="w-5 h-5" />
              <span>
                {isBn
                  ? 'ব্যবহারের সাধারণ শর্তাবলী (Terms & Conditions)'
                  : 'Terms & Conditions of Use'}
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">Haat Bazar.com</span>
          </div>

          {websiteSettings.termsContent && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] text-xs text-slate-700 dark:text-slate-300">
              {websiteSettings.termsContent}
            </div>
          )}

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '১. অর্ডার যোগ্যতা ও সম্মতি' : '1. Eligibility & Platform Acceptance'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isBn
                ? 'হাট বাজার ডট কম ব্যবহার বা অর্ডার প্লেস করার মাধ্যমে আপনি এই ব্যবহারের শর্তাবলী, ডেলিভারি নীতি এবং ৭ দিনের রিটার্ন নীতির সাথে সম্মত হচ্ছেন। বাধ্যতামূলক রেজিস্ট্রেশন ছাড়াই গেস্ট হিসেবে সঠিক ফোন নম্বর ও ঠিকানা দিয়ে অর্ডার করা যাবে।'
                : 'By browsing or placing an order on Haat Bazar.com, you agree to these Terms of Service, delivery guidelines, and return rules. Guest checkout is supported with a valid phone number and delivery address.'}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '২. মূল্য নির্ধারণ, ডিসকাউন্ট ও স্টক প্রাপ্যতা' : '2. Pricing, Discounts & Availability'}
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <li>
                {isBn
                  ? 'সকল পণ্যের মূল্য বাংলাদেশী টাকায় (৳ BDT) প্রদর্শিত। চলমান ডিসকাউন্ট অফার নির্ধারিত মেয়াদ শেষ হলে স্বয়ংক্রিয়ভাবে নিয়মিত মূল্যে ফিরে আসে।'
                  : 'All prices are displayed in BDT (৳). Promotional discounts remain active until their scheduled end date.'}
              </li>
              <li>
                {isBn
                  ? 'অর্ডার কনফার্ম করার সময় কোনো পণ্য হঠাৎ স্টক-আউট হলে কাস্টমারকে ফোনে জানিয়ে বিকল্প পণ্য অথবা শতভাগ অর্থ রিফান্ড করা হবে।'
                  : 'If an item unexpectedly becomes out of stock after checkout, we notify you promptly for replacement or a 100% refund.'}
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '৩. অর্ডার যাচাই, পেমেন্ট ও বাতিলকরণ' : '3. Order Verification, Payment & Cancellation'}
            </h3>
            <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <li>
                {isBn
                  ? 'ক্যাশ অন ডেলিভারি (COD): রাইডারের সামনে পণ্যের প্যাকেট ও গুণমান যাচাই করে মূল্য পরিশোধ করতে পারবেন।'
                  : 'Cash on Delivery (COD): Inspect your package upon delivery before completing payment.'}
              </li>
              <li>
                {isBn
                  ? 'ডিজিটাল পেমেন্ট (বিকাশ/নগদ): সঠিক ট্রানজেকশন আইডি (TrxID) যাচাইয়ের পর অর্ডার কনফার্ম করা হয়।'
                  : 'Digital Payments (bKash/Nagad): Orders are confirmed once the provided Transaction ID is verified.'}
              </li>
              <li>
                {isBn
                  ? 'বাতিলকরণ: অর্ডার ‘Shipped’ হওয়ার আগে পর্যন্ত কাস্টমার কোনো চার্জ ছাড়াই অর্ডার বাতিল করতে পারেন।'
                  : 'Cancellations: Customers may cancel any order free of charge before it reaches the Shipped stage.'}
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '৪. ডেলিভারি, রিটার্ন ও ২৪ ঘণ্টার রিফান্ড' : '4. Delivery, 7-Day Returns & 24h Refunds'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isBn
                ? 'ঢাকা সিটিতে ডেলিভারি চার্জ ৬০ টাকা (১–২ দিন) এবং ঢাকার বাইরে ১২০ টাকা (২–৩ দিন)। ৳১,০০০+ অর্ডারে ফ্রি ডেলিভারি প্রযোজ্য হতে পারে। ক্ষতিগ্রস্ত, মেয়াদোত্তীর্ণ বা ভুল পণ্য পেলে ডেলিভারির ৭ দিনের মধ্যে ফ্রি রিটার্ন এবং ২৪ ঘণ্টার মধ্যে বিকাশ/নগদ রিফান্ড করা হয়।'
                : 'Inside Dhaka delivery is ৳60 (1–2 days) and outside Dhaka is ৳120 (2–3 days). Damaged, expired, or incorrect items are eligible for free 7-day return and 24-hour refund via bKash or Nagad.'}
            </p>
          </section>

          <section className="space-y-2">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {isBn ? '৫. প্রযোজ্য আইন ও বিরোধ নিষ্পত্তি' : '5. Governing Law & Dispute Resolution'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {isBn
                ? 'এই শর্তাবলী গণপ্রজাতন্ত্রী বাংলাদেশের প্রচলিত আইন, ডিজিটাল কমার্স পরিচালনা নির্দেশিকা ও ভোক্তা অধিকার সংরক্ষণ আইন ২০০৯ অনুযায়ী পরিচালিত হবে।'
                : 'These terms are governed by the laws of Bangladesh, including Digital Commerce Guidelines and the Consumer Rights Protection Act 2009.'}
            </p>
          </section>
        </div>
      )}

      {/* TAB 4: SECURITY, ANTI-PHISHING & COMPLIANCE */}
      {activeTab === 'security' && (
        <div className="bg-white dark:bg-[#141f17] rounded-2xl p-6 sm:p-8 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-6 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <div className="flex items-center gap-2 text-[#007A3D] dark:text-emerald-400 font-bold text-base border-b border-slate-100 dark:border-[#27392c] pb-3">
            <Lock className="w-5 h-5" />
            <span>
              {isBn
                ? 'তথ্য সুরক্ষা, প্রতারণা প্রতিরোধ ও ভোক্তা অধিকার'
                : 'Security, Anti-Phishing & Consumer Protection'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#27392c] bg-slate-50/70 dark:bg-[#1a271e] space-y-2">
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                {isBn ? 'TLS/SSL এনক্রিপশন সুরক্ষা' : 'TLS/SSL Encrypted Transport'}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isBn
                  ? 'আপনার ব্রাউজার থেকে আমাদের ক্লাউড ডাটাবেজে প্রেরিত প্রতিটি অর্ডার, ঠিকানা ও প্রোফাইল তথ্য আধুনিক HTTPS এনক্রিপশনের মাধ্যমে সুরক্ষিত থাকে।'
                  : 'All profile, checkout, and order requests transmitted between your browser and our cloud backend are encrypted via HTTPS/TLS.'}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#27392c] bg-slate-50/70 dark:bg-[#1a271e] space-y-2">
              <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm">
                {isBn ? 'অ্যান্টি-ফিশিং ও পিন নিরাপত্তা সতর্কতা' : 'Anti-Phishing & PIN Safety'}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isBn
                  ? 'হাট বাজারের কোনো প্রতিনিধি কখনোই আপনার বিকাশ/নগদ পিন, ওটিপি কোড বা ব্যাংকের গোপন তথ্য ফোনে চাইবে না। এমন কল পেলে সাথে সাথে আমাদের হটলাইনে জানান।'
                  : 'Haat Bazar staff will NEVER ask for your bKash/Nagad PIN, OTP, or password. Report any suspicious call immediately to our hotline.'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-bold text-emerald-900 dark:text-emerald-200">
                  {isBn
                    ? 'বাণিজ্যিক নিবন্ধন ও ভোক্তা অধিকার কমপ্লায়েন্স'
                    : 'Registered Commerce & Consumer Compliance'}
                </p>
                <p className="text-emerald-800 dark:text-emerald-300">
                  {isBn
                    ? `ট্রেড লাইসেন্স: ${officialContact.tradeLicense} · e-CAB সদস্য: ${officialContact.ecabNo}`
                    : `Trade License: ${officialContact.tradeLicense} · e-CAB ID: ${officialContact.ecabNo}`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigateTo('customer-service')}
              className="px-4 py-2 rounded-xl bg-[#007A3D] hover:bg-[#006030] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isBn ? 'নিরাপত্তা অভিযোগ জানান' : 'Report Security Issue'}
            </button>
          </div>
        </div>
      )}

      {/* DATA ERASURE REQUEST MODAL */}
      {showErasureModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#141f17] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-[#27392c] space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {isBn
                    ? 'ব্যক্তিগত ডাটা মুছে ফেলার আবেদন'
                    : 'Request Personal Data Deletion'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isBn
                    ? 'আইনি হিসাবরক্ষণ ব্যতীত আপনার প্রোফাইল, ঠিকানা ও পছন্দ সংক্রান্ত ডাটা স্থায়ীভাবে মুছে ফেলার আবেদন জমা দিন।'
                    : 'Submit a request to permanently erase your stored profile, addresses, and preferences.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleConfirmErasureRequest} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isBn ? 'কারণ বা অতিরিক্ত মন্তব্য (ঐচ্ছিক)' : 'Reason or notes (optional)'}
                </label>
                <textarea
                  rows={3}
                  value={erasureReason}
                  onChange={(e) => setErasureReason(e.target.value)}
                  placeholder={
                    isBn
                      ? 'উদাহরণ: আমার ফোন নম্বর ও ঠিকানা ডাটাবেজ থেকে মুছে ফেলতে চাই'
                      : 'Example: Please remove my saved phone and address records'
                  }
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-[#2e4334] bg-slate-50 dark:bg-[#1a271e] text-xs text-slate-900 dark:text-slate-100 focus:border-[#007A3D] outline-hidden"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowErasureModal(false)}
                  className="w-1/2 py-2.5 rounded-xl border border-slate-300 dark:border-[#2e4334] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1a271e] cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  {isBn ? 'আবেদন জমা দিন' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
