import React from 'react';
import {
  ShieldCheck,
  Truck,
  Phone,
  ArrowRight,
  ShoppingBag,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { toBengaliDigits } from '../utils/pricing';

interface BrandingBannerProps {
  variant?: 'full' | 'compact' | 'hero';
  showActions?: boolean;
}

export const BrandingBanner: React.FC<BrandingBannerProps> = ({
  showActions = true,
}) => {
  const { navigateTo, officialContact, websiteSettings, language } = useShop();

  const bannerImgSrc = websiteSettings?.heroBannerUrl || '/assets/haat_bazar_banner.png';
  const fallbackImgSrc = '/assets/aistudio/Bangladeshi_Marketplace_Grocery_Banner_af4d101b.png';

  return (
    <section className="w-full bg-white dark:bg-[#141f17] rounded-2xl sm:rounded-3xl border border-emerald-500/25 dark:border-[#27392c] shadow-xs overflow-hidden mb-6 transition-all">
      {/* 100% Full Uncropped Banner Image - Exactly as designed by user */}
      <div
        className="w-full cursor-pointer overflow-hidden block bg-[#FEFDF7] dark:bg-[#0f1912] group"
        onClick={() => navigateTo('categories')}
        title={
          language === 'bn'
            ? 'হাট বাজার ডট কম - বিভিন্ন পণ্যের বিশ্বস্ত ঠিকানা (পণ্য দেখতে ক্লিক করুন)'
            : 'Haat Bazar.com - Click to browse products'
        }
      >
        <img
          src={bannerImgSrc}
          alt="হাট বাজার ডট কম - Haat Bazar.com - বিভিন্ন পণ্যের বিশ্বস্ত ঠিকানা - আপনার বিশ্বাস, আমাদের অঙ্গীকার"
          className="w-full h-auto block transition-transform duration-300 group-hover:scale-[1.005]"
          loading="eager"
          onError={(e) => {
            (e.target as HTMLImageElement).src = fallbackImgSrc;
          }}
        />
      </div>

      {/* Trust Badges & Quick Action Ribbon */}
      {showActions && (
        <div className="bg-gradient-to-r from-emerald-50/80 via-white to-emerald-50/80 dark:from-[#141f17] dark:via-[#16231a] dark:to-[#141f17] px-3.5 sm:px-5 py-2.5 sm:py-3 border-t border-emerald-100 dark:border-[#27392c] flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Trust credentials matching the banner's promise */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 text-xs font-semibold text-gray-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 text-[#006B35] dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{language === 'bn' ? '১০০% খাঁটি ও বিশ্বস্ত পণ্য' : '100% Authentic & Trusted'}</span>
            </span>
            <span className="hidden sm:inline text-gray-300 dark:text-slate-600">•</span>
            <span className="inline-flex items-center gap-1.5 text-gray-700 dark:text-slate-300">
              <Truck className="w-4 h-4 text-[#006B35] dark:text-emerald-400" />
              <span>{language === 'bn' ? 'দ্রুত ডেলিভারি' : 'Fast Delivery'}</span>
            </span>
            <span className="hidden md:inline text-gray-300 dark:text-slate-600">•</span>
            <span className="hidden md:inline-flex items-center gap-1.5 text-gray-700 dark:text-slate-300">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{language === 'bn' ? 'সাশ্রয়ী দাম' : 'Fair Pricing'}</span>
            </span>
          </div>

          {/* Interactive Fast Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigateTo('categories')}
              className="px-3.5 py-1.5 bg-[#006B35] hover:bg-[#005228] text-white rounded-xl font-bold text-xs shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{language === 'bn' ? 'পণ্য কেনা' : 'Shop Now'}</span>
              <ArrowRight className="w-3 h-3 hidden sm:inline" />
            </button>

            <button
              onClick={() => navigateTo('order-tracking')}
              className="px-3 py-1.5 bg-white dark:bg-[#1a271e] hover:bg-gray-50 dark:hover:bg-[#223227] text-gray-800 dark:text-slate-100 rounded-xl font-semibold text-xs border border-gray-200 dark:border-[#2e4334] shadow-2xs transition-transform active:scale-95 cursor-pointer hidden sm:flex items-center gap-1"
            >
              <Clock className="w-3 h-3 text-[#006B35] dark:text-emerald-400" />
              <span>{language === 'bn' ? 'ট্র্যাকিং' : 'Track Order'}</span>
            </button>

            <a
              href={`tel:${officialContact.hotline.replace(/\s+/g, '')}`}
              className="px-3.5 py-1.5 bg-yellow-400 hover:bg-yellow-300 text-gray-900 rounded-xl font-bold text-xs shadow-xs transition-transform active:scale-95 flex items-center gap-1.5"
              title={language === 'bn' ? 'হটলাইনে সরাসরি যোগাযোগ' : 'Call Hotline'}
            >
              <Phone className="w-3.5 h-3.5 text-gray-900" />
              <span className="hidden sm:inline">{language === 'bn' ? 'হটলাইন:' : 'Hotline:'}</span>
              <span className="font-mono tabular-nums">
                {language === 'bn' ? toBengaliDigits(officialContact.hotline) : officialContact.hotline}
              </span>
            </a>
          </div>
        </div>
      )}
    </section>
  );
};
