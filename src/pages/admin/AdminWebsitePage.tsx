import React, { useState, useEffect, useRef } from 'react';
import { useShop } from '../../context/ShopContext';
import { BrandLogo } from '../../components/BrandLogo';
import { 
  Globe, 
  Image as ImageIcon, 
  Megaphone, 
  FileText, 
  CheckCircle,
  Truck,
  Clock
} from 'lucide-react';
import { CloudinaryImageUploader } from '../../components/CloudinaryImageUploader';
import { FormFooter } from '../../components/FormFooter';
import { formatCurrency, formatLocalizedNumber } from '../../utils/pricing';

export const AdminWebsitePage: React.FC = () => {
  const { websiteSettings, updateWebsiteSettings, adminLanguage, showToast } = useShop();

  const [activeTab, setActiveTab] = useState<'branding' | 'announcement' | 'banners' | 'policies'>('branding');

  // Branding
  const [logoUrl, setLogoUrl] = useState(websiteSettings.logoUrl);
  const [footerNotice, setFooterNotice] = useState(websiteSettings.footerNotice);
  const isBrandingDirty = logoUrl !== websiteSettings.logoUrl || footerNotice !== websiteSettings.footerNotice;
  const handleClearBranding = () => {
    setLogoUrl(websiteSettings.logoUrl);
    setFooterNotice(websiteSettings.footerNotice);
    showToast('ব্র্যান্ডিং সেটিংস রিসেট করা হয়েছে');
  };

  // Announcement, Free Delivery & Order Cancellation Rules
  const [announcementActive, setAnnouncementActive] = useState(websiteSettings.announcementActive);
  const [announcementText, setAnnouncementText] = useState(websiteSettings.announcementText);
  const [freeDeliveryEnabled, setFreeDeliveryEnabled] = useState(websiteSettings.freeDeliveryEnabled !== false);
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState(websiteSettings.freeDeliveryThreshold);
  const [orderCancellationHours, setOrderCancellationHours] = useState(websiteSettings.orderCancellationHours ?? 12);

  const isAnnouncementDirty =
    announcementActive !== websiteSettings.announcementActive ||
    announcementText !== websiteSettings.announcementText ||
    freeDeliveryEnabled !== (websiteSettings.freeDeliveryEnabled !== false) ||
    Number(freeDeliveryThreshold) !== Number(websiteSettings.freeDeliveryThreshold) ||
    Number(orderCancellationHours) !== Number(websiteSettings.orderCancellationHours ?? 12);

  const handleClearAnnouncement = () => {
    setAnnouncementActive(websiteSettings.announcementActive);
    setAnnouncementText(websiteSettings.announcementText);
    setFreeDeliveryEnabled(websiteSettings.freeDeliveryEnabled !== false);
    setFreeDeliveryThreshold(websiteSettings.freeDeliveryThreshold);
    setOrderCancellationHours(websiteSettings.orderCancellationHours ?? 12);
    showToast('ডেলিভারি ও অর্ডার সেটিংস রিসেট করা হয়েছে');
  };

  // Banners
  const [heroBannerUrl, setHeroBannerUrl] = useState(websiteSettings.heroBannerUrl);
  const isBannerDirty = heroBannerUrl !== websiteSettings.heroBannerUrl;
  const handleClearBanner = () => {
    setHeroBannerUrl(websiteSettings.heroBannerUrl);
    showToast('ব্যানার সেটিংস রিসেট করা হয়েছে');
  };

  // Policies
  const [termsContent, setTermsContent] = useState(websiteSettings.termsContent);
  const [privacyContent, setPrivacyContent] = useState(websiteSettings.privacyContent);
  const isPoliciesDirty =
    termsContent !== websiteSettings.termsContent ||
    privacyContent !== websiteSettings.privacyContent;
  const handleClearPolicies = () => {
    setTermsContent(websiteSettings.termsContent);
    setPrivacyContent(websiteSettings.privacyContent);
    showToast('পলিসি সেটিংস রিসেট করা হয়েছে');
  };

  // Keep form fields aligned when websiteSettings syncs from Firestore
  const lastSyncedSettingsRef = useRef(websiteSettings);
  useEffect(() => {
    const prev = lastSyncedSettingsRef.current;
    if (logoUrl === prev.logoUrl) setLogoUrl(websiteSettings.logoUrl);
    if (footerNotice === prev.footerNotice) setFooterNotice(websiteSettings.footerNotice);
    if (announcementActive === prev.announcementActive) setAnnouncementActive(websiteSettings.announcementActive);
    if (announcementText === prev.announcementText) setAnnouncementText(websiteSettings.announcementText);
    if (freeDeliveryEnabled === (prev.freeDeliveryEnabled !== false)) {
      setFreeDeliveryEnabled(websiteSettings.freeDeliveryEnabled !== false);
    }
    if (Number(freeDeliveryThreshold) === Number(prev.freeDeliveryThreshold)) {
      setFreeDeliveryThreshold(websiteSettings.freeDeliveryThreshold);
    }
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
      logoUrl,
      footerNotice
    });
    showToast('Branding and logo settings saved! Customer panel updated.');
  };

  const handleSaveAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    const safeThreshold = Math.max(0, Number(freeDeliveryThreshold) || 0);
    const safeCancelHours = Math.max(0, Number(orderCancellationHours) || 0);
    updateWebsiteSettings({
      announcementActive,
      announcementText,
      freeDeliveryEnabled,
      freeDeliveryThreshold: safeThreshold,
      orderCancellationHours: safeCancelHours,
    });
    showToast('অ্যানাউন্সমেন্ট, ফ্রি ডেলিভারি ও অর্ডার বাতিল নীতিমালা সংরক্ষণ করা হয়েছে!');
  };

  const handleSaveBanners = (e: React.FormEvent) => {
    e.preventDefault();
    updateWebsiteSettings({ heroBannerUrl });
    showToast('Hero banner updated!');
  };

  const handleSavePolicies = (e: React.FormEvent) => {
    e.preventDefault();
    updateWebsiteSettings({
      termsContent,
      privacyContent
    });
    showToast('Legal terms & privacy guidelines saved!');
  };

  return (
    <div className="space-y-6 viewport-padding-safe pb-28 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-[#17231B] flex items-center gap-2">
            <Globe className="w-6 h-6 text-[#006B35]" />
            Website & Content Management
          </h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Manage your official replaceable logo, homepage hero banners, live announcement bar, and policies.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2 flex-wrap">
        <button
          onClick={() => setActiveTab('branding')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2 ${
            activeTab === 'branding'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          Logo & Branding Identity
        </button>
        <button
          onClick={() => setActiveTab('announcement')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2 ${
            activeTab === 'announcement'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          Announcement, Free Delivery & Order Rules
        </button>
        <button
          onClick={() => setActiveTab('banners')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2 ${
            activeTab === 'banners'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Globe className="w-4 h-4" />
          Homepage Hero Banner
        </button>
        <button
          onClick={() => setActiveTab('policies')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2 ${
            activeTab === 'policies'
              ? 'bg-[#006B35] text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          Returns & Legal Policies
        </button>
      </div>

      {/* Tab 1: Branding & Replaceable Logo */}
      {activeTab === 'branding' && (
        <form onSubmit={handleSaveBranding} className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div>
              <h2 className="font-bold text-[#17231B] text-base">Replaceable Logo Component</h2>
              <p className="text-xs text-slate-500 mt-1">
                The logo component is fully decoupled and dynamic. Enter any uploaded image URL or keep default official Haat Bazar identity.
              </p>
            </div>

            {/* Live Preview Box */}
            <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">
                  Live Logo Preview (Header & Navigation):
                </span>
                <div className="bg-white p-4 rounded-xl border border-slate-200 inline-block shadow-xs">
                  <BrandLogo size="lg" showSlogan={true} />
                </div>
              </div>

              <div className="text-xs text-slate-500 space-y-1 max-w-sm">
                <div className="flex items-center gap-1.5 font-bold text-[#006B35]">
                  <CheckCircle className="w-4 h-4" /> Synchronized Across All Pages
                </div>
                <p>
                  Any updates here immediately take effect on the customer storefront header, navigation drawer, admin panel sidebar, and invoice printouts.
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
                <label className="block text-xs font-bold text-slate-700 dark:text-gray-200 mb-1">
                  Logo Asset URL / Path
                </label>
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="/assets/official_haat_bazar_logo.png"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#006B35]"
                />
                <div className="flex gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setLogoUrl('/assets/haat_bazar_official_logo.png')}
                    className="text-[11px] text-[#006B35] font-semibold hover:underline cursor-pointer"
                  >
                    Reset to Official Logo
                  </button>
                  <span className="text-slate-300">•</span>
                  <button
                    type="button"
                    onClick={() => setLogoUrl('/assets/aistudio/Bangladeshi_Marketplace_Grocery_Banner_af4d101b.png')}
                    className="text-[11px] text-[#006B35] font-semibold hover:underline cursor-pointer"
                  >
                    Use Full Banner Header
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-gray-200 mb-1">
                  Footer Brand Notice
                </label>
                <input
                  type="text"
                  value={footerNotice}
                  onChange={(e) => setFooterNotice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
                />
              </div>
            </div>

            {/* Dynamic Form Footer */}
            <FormFooter
              onClear={handleClearBranding}
              isDirty={isBrandingDirty}
              saveText="ব্র্যান্ড ও লোগো সংরক্ষণ করুন (Save)"
              clearText="রিসেট করুন (Clear)"
            />
          </div>
        </form>
      )}

      {/* Tab 2: Announcement, Free Delivery & Order Rules */}
      {activeTab === 'announcement' && (
        <form onSubmit={handleSaveAnnouncement} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-bold text-[#17231B] text-base">Top Announcement Bar</h2>
              <p className="text-xs text-slate-500">
                Display promo ticker at the very top of the customer storefront.
              </p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-xs font-semibold text-slate-600">
                {announcementActive ? 'Active' : 'Hidden'}
              </span>
              <input
                type="checkbox"
                checked={announcementActive}
                onChange={(e) => setAnnouncementActive(e.target.checked)}
                className="w-5 h-5 accent-[#006B35] rounded cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Announcement Text (Bengali / English)
              </label>
              <input
                type="text"
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
              />
            </div>

            {/* Global Free Delivery Settings Card */}
            <div className="p-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-100 text-[#006B35] shrink-0">
                    <Truck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#17231B]">
                      বৈশ্বিক ফ্রি ডেলিভারি (Global Free Delivery Toggle)
                    </h3>
                    <p className="text-xs text-slate-500">
                      চালু থাকলে নির্ধারিত সর্বনিম্ন অর্ডার পরিমাণের ওপর সারাদেশে ফ্রি ডেলিভারি কার্যকর হবে। বন্ধ থাকলে শুধুমাত্র স্বতন্ত্র ফ্রি-ডেলিভারি পণ্য ছাড়া বাকি পণ্যে ডেলিভারি চার্জ প্রযোজ্য হবে।
                    </p>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={freeDeliveryEnabled}
                    onChange={(e) => setFreeDeliveryEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#006B35] rounded cursor-pointer"
                  />
                  <span className={`text-xs font-bold ${freeDeliveryEnabled ? 'text-[#006B35]' : 'text-slate-500'}`}>
                    {freeDeliveryEnabled ? 'চালু (Enabled)' : 'বন্ধ (Disabled)'}
                  </span>
                </label>
              </div>

              <div className={!freeDeliveryEnabled ? 'opacity-60' : ''}>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ফ্রি ডেলিভারির সর্বনিম্ন অর্ডার পরিমাণ — Minimum Order Amount (৳)
                </label>
                <input
                  type="number"
                  min="0"
                  value={freeDeliveryThreshold}
                  onChange={(e) => setFreeDeliveryThreshold(Number(e.target.value))}
                  disabled={!freeDeliveryEnabled}
                  className="w-full max-w-xs px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#006B35] disabled:bg-slate-100"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {freeDeliveryEnabled
                    ? `কার্টের উপমোট ${formatCurrency(freeDeliveryThreshold, adminLanguage)} বা তার বেশি হলে কাস্টমাররা ১০০% ফ্রি ডেলিভারি পাবেন।`
                    : 'বৈশ্বিক ফ্রি ডেলিভারি বর্তমানে বন্ধ আছে — শুধুমাত্র স্বতন্ত্র ফ্রি ডেলিভারি পণ্যেই ফ্রি ডেলিভারি প্রযোজ্য হবে।'}
                </p>
              </div>
            </div>

            {/* Configurable Order Cancellation & Deletion Time Limit */}
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#17231B]">
                    কাস্টমার অর্ডার বাতিল ও ডিলিট সময়সীমা (Order Cancellation Window)
                  </h3>
                  <p className="text-xs text-slate-500">
                    অর্ডার কনফার্ম করার পরও কাস্টমার কত ঘণ্টার মধ্যে অর্ডার বাতিল বা স্থায়ীভাবে ডিলিট করতে পারবেন তা নির্ধারণ করুন (ডিফল্ট: ১২ ঘণ্টা)।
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
                    className="w-28 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#006B35]"
                  />
                  <span className="text-xs font-bold text-slate-600">ঘণ্টা (Hours)</span>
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
                          : 'bg-white text-slate-600 border-slate-200 hover:border-[#006B35]'
                      }`}
                    >
                      {formatLocalizedNumber(hrs, adminLanguage)} ঘণ্টা
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                বর্তমান সেটিং: অর্ডার প্লেস করার পরবর্তী{' '}
                <strong>{formatLocalizedNumber(orderCancellationHours, adminLanguage)} ঘণ্টা</strong> পর্যন্ত কাস্টমার অর্ডার বাতিল/ডিলিট করতে পারবেন। সময়সীমা পার হলে বা ডেলিভার্ড হলে বাতিল/ডিলিট বন্ধ হয়ে যাবে।
              </p>
            </div>
          </div>

          {/* Dynamic Form Footer */}
          <FormFooter
            onClear={handleClearAnnouncement}
            isDirty={isAnnouncementDirty}
            saveText="সেটিংস সংরক্ষণ করুন (Save)"
            clearText="রিসেট করুন (Clear)"
          />
        </form>
      )}

      {/* Tab 3: Banners */}
      {activeTab === 'banners' && (
        <form onSubmit={handleSaveBanners} className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-slate-200 dark:border-gray-800 shadow-sm space-y-6">
          <div>
            <h2 className="font-bold text-[#17231B] dark:text-white text-base">Homepage Hero Banner</h2>
            <p className="text-xs text-slate-500 dark:text-gray-400">
              Control the main hero banner displayed on the customer landing page.
            </p>
          </div>

          {/* Cloudinary Direct Banner Upload */}
          <div className="pt-1">
            <CloudinaryImageUploader
              label="হিরো ব্যানার আপলোড (Cloudinary Direct Banner Upload)"
              currentImageUrl={heroBannerUrl}
              onImageUploaded={(url) => setHeroBannerUrl(url)}
              aspectRatio="banner"
              helperText="সরাসরি Cloudinary ক্লাউডে হোমপেজের প্রশস্ত হিরো ব্যানার আপলোড করুন।"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-gray-200 mb-1">Hero Banner Image URL</label>
            <input
              type="text"
              value={heroBannerUrl}
              onChange={(e) => setHeroBannerUrl(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
          </div>

          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-gray-700 shadow-2xs">
            <img src={heroBannerUrl} alt="Hero Banner" className="w-full h-48 sm:h-64 object-cover" />
          </div>

          {/* Dynamic Form Footer */}
          <FormFooter
            onClear={handleClearBanner}
            isDirty={isBannerDirty}
            saveText="ব্যানার আপডেট করুন (Save Banner)"
            clearText="রিসেট করুন (Clear)"
          />
        </form>
      )}

      {/* Tab 4: Policies */}
      {activeTab === 'policies' && (
        <form onSubmit={handleSavePolicies} className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-slate-200 dark:border-gray-800 shadow-sm space-y-6">
          <div>
            <h2 className="font-bold text-[#17231B] dark:text-white text-base">Legal Policies & Terms of Service</h2>
            <p className="text-xs text-slate-500 dark:text-gray-400">
              Define customer satisfaction policies, terms of service, and privacy notices.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-gray-200 mb-1">Terms & Conditions Content</label>
            <textarea
              rows={5}
              value={termsContent}
              onChange={(e) => setTermsContent(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-gray-200 mb-1">Privacy Policy Notice Content</label>
            <textarea
              rows={5}
              value={privacyContent}
              onChange={(e) => setPrivacyContent(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
          </div>

          {/* Dynamic Form Footer */}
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
