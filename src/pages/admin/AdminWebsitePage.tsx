import React, { useState, useEffect, useRef } from 'react';
import { useShop } from '../../context/ShopContext';
import { BrandLogo } from '../../components/BrandLogo';
import {
  Globe,
  Image as ImageIcon,
  FileText,
  CheckCircle,
  Clock,
} from 'lucide-react';
import { CloudinaryImageUploader } from '../../components/CloudinaryImageUploader';
import { FormFooter } from '../../components/FormFooter';
import { formatLocalizedNumber } from '../../utils/pricing';

export const AdminWebsitePage: React.FC = () => {
  const { websiteSettings, updateWebsiteSettings, adminLanguage, showToast } = useShop();

  const [activeTab, setActiveTab] = useState<'branding' | 'banners' | 'policies'>('branding');

  // Branding
  const [logoUrl, setLogoUrl] = useState(websiteSettings.logoUrl);
  const [footerNotice, setFooterNotice] = useState(websiteSettings.footerNotice);
  const isBrandingDirty =
    logoUrl !== websiteSettings.logoUrl || footerNotice !== websiteSettings.footerNotice;
  const handleClearBranding = () => {
    setLogoUrl(websiteSettings.logoUrl);
    setFooterNotice(websiteSettings.footerNotice);
    showToast('ব্র্যান্ডিং সেটিংস রিসেট করা হয়েছে');
  };

  // Banners
  const [heroBannerUrl, setHeroBannerUrl] = useState(websiteSettings.heroBannerUrl);
  const isBannerDirty = heroBannerUrl !== websiteSettings.heroBannerUrl;
  const handleClearBanner = () => {
    setHeroBannerUrl(websiteSettings.heroBannerUrl);
    showToast('ব্যানার সেটিংস রিসেট করা হয়েছে');
  };

  // Policies & Order Cancellation Rules
  const [termsContent, setTermsContent] = useState(websiteSettings.termsContent);
  const [privacyContent, setPrivacyContent] = useState(websiteSettings.privacyContent);
  const [orderCancellationHours, setOrderCancellationHours] = useState(
    websiteSettings.orderCancellationHours ?? 12
  );
  const isPoliciesDirty =
    termsContent !== websiteSettings.termsContent ||
    privacyContent !== websiteSettings.privacyContent ||
    Number(orderCancellationHours) !== Number(websiteSettings.orderCancellationHours ?? 12);

  const handleClearPolicies = () => {
    setTermsContent(websiteSettings.termsContent);
    setPrivacyContent(websiteSettings.privacyContent);
    setOrderCancellationHours(websiteSettings.orderCancellationHours ?? 12);
    showToast('পলিসি ও অর্ডার নীতিমালা রিসেট করা হয়েছে');
  };

  // Keep form fields aligned when websiteSettings syncs from Firestore
  const lastSyncedSettingsRef = useRef(websiteSettings);
  useEffect(() => {
    const prev = lastSyncedSettingsRef.current;
    if (logoUrl === prev.logoUrl) setLogoUrl(websiteSettings.logoUrl);
    if (footerNotice === prev.footerNotice) setFooterNotice(websiteSettings.footerNotice);
    if (Number(orderCancellationHours) === Number(prev.orderCancellationHours ?? 12)) {
      setOrderCancellationHours(websiteSettings.orderCancellationHours ?? 12);
    }
    if (heroBannerUrl === prev.heroBannerUrl) setHeroBannerUrl(websiteSettings.heroBannerUrl);
    if (termsContent === prev.termsContent) setTermsContent(websiteSettings.termsContent);
    if (privacyContent === prev.privacyContent) setPrivacyContent(websiteSettings.privacyContent);
    lastSyncedSettingsRef.current = websiteSettings;
  }, [websiteSettings]);

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    updateWebsiteSettings({
      logoUrl: logoUrl.trim() || '/assets/haat_bazar_official_logo.png',
      footerNotice,
    });
    showToast('ব্র্যান্ড ও লোগো সেটিংস সংরক্ষণ করা হয়েছে!');
  };

  const handleSaveBanners = (e: React.FormEvent) => {
    e.preventDefault();
    updateWebsiteSettings({
      heroBannerUrl: heroBannerUrl.trim() || '/assets/haat_bazar_banner.png',
    });
    showToast('হোমপেজ ব্যানার আপডেট করা হয়েছে!');
  };

  const handleSavePolicies = (e: React.FormEvent) => {
    e.preventDefault();
    const safeCancelHours = Math.max(0, Number(orderCancellationHours) || 0);
    updateWebsiteSettings({
      termsContent,
      privacyContent,
      orderCancellationHours: safeCancelHours,
    });
    showToast('লিগ্যাল নীতিমালা ও অর্ডার বাতিল সময়সীমা সংরক্ষণ করা হয়েছে!');
  };

  return (
    <div className="space-y-6 viewport-padding-safe pb-28 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#17231B] dark:text-slate-100 flex items-center gap-2">
            <Globe className="w-6 h-6 text-[#006B35] dark:text-emerald-400" />
            <span>ওয়েবসাইট ও ব্র্যান্ডিং ব্যবস্থাপনা (Website & Content)</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            অফিশিয়াল লোগো, হোমপেজ ব্যানার, এবং লিগ্যাল ও অর্ডার নীতিমালা নিয়ন্ত্রণ করুন (অ্যানাউন্সমেন্ট ও ফ্রি ডেলিভারি সেটিংস কুরিয়ার ও ডেলিভারি সেকশনে)।
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-[#27392c] pb-2 flex-wrap">
        <button
          type="button"
          onClick={() => setActiveTab('branding')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'branding'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white dark:bg-[#141f17] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>লোগো ও ব্র্যান্ডিং (Logo & Branding)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('banners')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'banners'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white dark:bg-[#141f17] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>হোমপেজ ব্যানার (Hero Banner)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('policies')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'policies'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white dark:bg-[#141f17] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1a271e] border border-slate-200 dark:border-[#27392c]'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>শর্তাবলী ও অর্ডার নীতিমালা (Policies & Rules)</span>
        </button>
      </div>

      {/* Tab 1: Branding & Replaceable Logo */}
      {activeTab === 'branding' && (
        <form onSubmit={handleSaveBranding} className="space-y-6">
          <div className="bg-white dark:bg-[#141f17] p-6 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm space-y-6">
            <div>
              <h2 className="font-bold text-[#17231B] dark:text-slate-100 text-base">
                অফিশিয়াল লোগো ও ব্র্যান্ড পরিচয় (Haatbazar.com Identity)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                আপডেট করা লোগো কাস্টমার হেডার, নেভিগেশন মেনু, অ্যাডমিন ড্যাশবোর্ড ও অর্ডার ইনভয়েসে তাৎক্ষণিকভাবে প্রদর্শিত হবে।
              </p>
            </div>

            {/* Live Preview Box */}
            <div className="p-6 bg-slate-50 dark:bg-[#1a271e] rounded-2xl border border-slate-200 dark:border-[#27392c] flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-2">
                  লাইভ লোগো প্রিভিউ (Header & Navigation):
                </span>
                <div className="bg-white dark:bg-[#141f17] p-4 rounded-xl border border-slate-200 dark:border-[#27392c] inline-block shadow-xs">
                  <BrandLogo size="lg" showSlogan={true} />
                </div>
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 max-w-sm">
                <div className="flex items-center gap-1.5 font-bold text-[#006B35] dark:text-emerald-400">
                  <CheckCircle className="w-4 h-4" /> Synchronized Across All Pages
                </div>
                <p>
                  যে কোনো পরিবর্তন করলে সম্পূর্ণ প্ল্যাটফর্মের লোগো ও ব্র্যান্ড নোটিশ রিয়েল-টাইমে হালনাগাদ হয়ে যাবে।
                </p>
              </div>
            </div>

            {/* Cloudinary Direct Logo Uploader */}
            <div className="pt-2">
              <CloudinaryImageUploader
                label="অফিশিয়াল লোগো আপলোড (Cloudinary Direct Upload)"
                currentImageUrl={logoUrl}
                onImageUploaded={(url) => setLogoUrl(url)}
                aspectRatio="square"
                helperText="সরাসরি Cloudinary ক্লাউডে হাট বাজারের নতুন লোগো আপলোড করুন।"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Logo Asset URL / Path
                </label>
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="/assets/haat_bazar_official_logo.png"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-white rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#006B35]"
                />
                <div className="flex gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setLogoUrl('/assets/haat_bazar_official_logo.png')}
                    className="text-[11px] text-[#006B35] dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                  >
                    অফিশিয়াল লোগো রিসেট
                  </button>
                  <span className="text-slate-300">•</span>
                  <button
                    type="button"
                    onClick={() => setLogoUrl('/assets/haat_bazar_logo.png')}
                    className="text-[11px] text-[#006B35] dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                  >
                    ব্যাকআপ স্টোর লোগো ব্যবহার করুন
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Footer Brand Notice
                </label>
                <input
                  type="text"
                  value={footerNotice}
                  onChange={(e) => setFooterNotice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
                />
              </div>
            </div>

            <FormFooter
              onClear={handleClearBranding}
              isDirty={isBrandingDirty}
              saveText="ব্র্যান্ড ও লোগো সংরক্ষণ করুন (Save)"
              clearText="রিসেট করুন (Clear)"
            />
          </div>
        </form>
      )}

      {/* Tab 2: Banners */}
      {activeTab === 'banners' && (
        <form
          onSubmit={handleSaveBanners}
          className="bg-white dark:bg-[#141f17] p-6 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm space-y-6"
        >
          <div>
            <h2 className="font-bold text-[#17231B] dark:text-white text-base">
              হোমপেজ ও অ্যাডমিন হিরো ব্যানার (Official Haatbazar.com Banner)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              স্টোরফ্রন্ট ও অ্যাডমিন প্যানেলের উপরের ব্যানার ছবি পরিবর্তন বা রিসেট করুন।
            </p>
          </div>

          <div className="pt-1">
            <CloudinaryImageUploader
              label="হিরো ব্যানার আপলোড (Cloudinary Direct Banner Upload)"
              currentImageUrl={heroBannerUrl}
              onImageUploaded={(url) => setHeroBannerUrl(url)}
              aspectRatio="banner"
              helperText="সরাসরি Cloudinary ক্লাউডে হাটবাজারের প্রশস্ত হিরো ব্যানার আপলোড করুন।"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              Hero Banner Image URL
            </label>
            <input
              type="text"
              value={heroBannerUrl}
              onChange={(e) => setHeroBannerUrl(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-white rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
            <button
              type="button"
              onClick={() => setHeroBannerUrl('/assets/haat_bazar_banner.png')}
              className="text-[11px] text-[#006B35] dark:text-emerald-400 font-semibold hover:underline cursor-pointer mt-2"
            >
              অফিশিয়াল ব্যানারে ফিরিয়ে নিন (/assets/haat_bazar_banner.png)
            </button>
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-[#27392c] shadow-2xs">
            <img src={heroBannerUrl} alt="Hero Banner" className="w-full h-48 sm:h-64 object-cover" />
          </div>

          <FormFooter
            onClear={handleClearBanner}
            isDirty={isBannerDirty}
            saveText="ব্যানার আপডেট করুন (Save Banner)"
            clearText="রিসেট করুন (Clear)"
          />
        </form>
      )}

      {/* Tab 3: Policies & Order Cancellation Rules */}
      {activeTab === 'policies' && (
        <form
          onSubmit={handleSavePolicies}
          className="bg-white dark:bg-[#141f17] p-6 rounded-2xl border border-slate-200 dark:border-[#27392c] shadow-sm space-y-6"
        >
          <div>
            <h2 className="font-bold text-[#17231B] dark:text-white text-base">
              ব্যবহারের শর্তাবলী, গোপনীয়তা ও অর্ডার বাতিল নীতিমালা
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              লিগ্যাল পলিসি টেক্সট ও কাস্টমারের অর্ডার বাতিল/ডিলিট সময়সীমা নির্ধারণ করুন।
            </p>
          </div>

          {/* Configurable Order Cancellation & Deletion Time Limit */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-[#27392c] bg-slate-50/70 dark:bg-[#1a271e] space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[#17231B] dark:text-slate-100">
                  কাস্টমার অর্ডার বাতিল ও ডিলিট সময়সীমা (Order Cancellation Window)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  অর্ডার কনফার্ম করার পর কাস্টমার কত ঘণ্টার মধ্যে অর্ডার বাতিল বা স্থায়ীভাবে ডিলিট করতে পারবেন তা নির্ধারণ করুন (ডিফল্ট: ১২ ঘণ্টা)।
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  max="168"
                  step="1"
                  value={orderCancellationHours}
                  onChange={(e) => setOrderCancellationHours(Math.max(0, Number(e.target.value)))}
                  className="w-28 px-3 py-2 bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] text-slate-900 dark:text-slate-100 rounded-lg text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#006B35]"
                />
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">ঘণ্টা (Hours)</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[3, 4, 6, 10, 12, 24].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setOrderCancellationHours(hrs)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      Number(orderCancellationHours) === hrs
                        ? 'bg-[#006B35] text-white border-[#006B35]'
                        : 'bg-white dark:bg-[#141f17] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#27392c] hover:border-[#006B35]'
                    }`}
                  >
                    {formatLocalizedNumber(hrs, adminLanguage)} ঘণ্টা
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              বর্তমান সেটিং: অর্ডার প্লেস করার পরবর্তী{' '}
              <strong>{formatLocalizedNumber(orderCancellationHours, adminLanguage)} ঘণ্টা</strong> পর্যন্ত কাস্টমার অর্ডার বাতিল/ডিলিট করতে পারবেন।
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              Terms & Conditions Content
            </label>
            <textarea
              rows={5}
              value={termsContent}
              onChange={(e) => setTermsContent(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
              Privacy Policy Notice Content
            </label>
            <textarea
              rows={5}
              value={privacyContent}
              onChange={(e) => setPrivacyContent(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
          </div>

          <FormFooter
            onClear={handleClearPolicies}
            isDirty={isPoliciesDirty}
            saveText="পলিসি সংরক্ষণ করুন (Save Policies)"
            clearText="রিসেট করুন (Clear)"
          />
        </form>
      )}
    </div>
  );
};
