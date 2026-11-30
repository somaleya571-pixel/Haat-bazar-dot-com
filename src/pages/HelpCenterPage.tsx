import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Search,
  ChevronDown,
  ShoppingBag,
  CreditCard,
  Truck,
  RotateCcw,
  PhoneCall,
  FileQuestion,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatLocalizedNumber, toBengaliDigits } from '../utils/pricing';

type HelpTopic = 'all' | 'order' | 'payment' | 'delivery' | 'return' | 'privacy';

interface HelpFaqItem {
  topic: Exclude<HelpTopic, 'all'>;
  qBn: string;
  aBn: string;
  qEn: string;
  aEn: string;
}

const buildHelpFaqs = ({
  insideChargeBn,
  insideChargeEn,
  outsideChargeBn,
  outsideChargeEn,
  freeDeliveryEnabled,
  freeThresholdBn,
  freeThresholdEn,
  cancelHoursBn,
  cancelHoursEn,
}: {
  insideChargeBn: string;
  insideChargeEn: string;
  outsideChargeBn: string;
  outsideChargeEn: string;
  freeDeliveryEnabled: boolean;
  freeThresholdBn: string;
  freeThresholdEn: string;
  cancelHoursBn: string;
  cancelHoursEn: string;
}): HelpFaqItem[] => [
  {
    topic: 'order',
    qBn: 'হাট বাজার থেকে কিভাবে অর্ডার করবেন?',
    aBn: 'যেকোনো পণ্য পছন্দ করে "Add to Cart" বা "Buy Now" বাটনে ক্লিক করুন। শপিং কার্ট থেকে "Checkout"-এ গিয়ে আপনার নাম, মোবাইল নম্বর এবং জেলা, উপজেলা ও বিস্তারিত ঠিকানা লিখে পেমেন্ট মাধ্যম নির্বাচন করে অর্ডার সাবমিট করুন। কোনো বাধ্যতামূলক রেজিস্ট্রেশন ছাড়াই সরাসরি অর্ডার করা যায়।',
    qEn: 'How do I place an order on Haat Bazar?',
    aEn: 'Select any product and click "Add to Cart" or "Buy Now". Proceed to Checkout, enter your name, mobile number, and delivery address, select your payment method, and submit. No mandatory account registration is required.',
  },
  {
    topic: 'order',
    qBn: 'অর্ডার প্লেস করার পর কি বাতিল বা সংশোধন করা যাবে?',
    aBn: `হ্যাঁ, অর্ডার করার পর ${cancelHoursBn} ঘণ্টার মধ্যে এবং অর্ডারটি "Shipped" পর্যায়ে যাওয়ার আগ পর্যন্ত কোনো চার্জ ছাড়াই অর্ডার বাতিল বা ডিলিট করতে পারবেন। এর জন্য "My Orders" পেজ অথবা কাস্টমার সার্ভিসে যোগাযোগ করুন।`,
    qEn: 'Can I modify or cancel an order after placing it?',
    aEn: `Yes. Within ${cancelHoursEn} hours of placing your order and before it reaches the "Shipped" stage, you can cancel or delete it free of charge via My Orders or Customer Care.`,
  },
  {
    topic: 'payment',
    qBn: 'পেমেন্টের মাধ্যমগুলো কী কী এবং কিভাবে যাচাই হয়?',
    aBn: 'আমরা ৩টি নির্ভরযোগ্য পেমেন্ট মাধ্যম সাপোর্ট করি: ১) ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে মূল্য পরিশোধ), ২) বিকাশ (bKash), এবং ৩) নগদ (Nagad)। বিকাশ বা নগদ পেমেন্টের ক্ষেত্রে সঠিক ট্রানজেকশন আইডি (TrxID) যাচাইয়ের পরই অর্ডার কনফার্ম করা হয়।',
    qEn: 'What payment methods are accepted?',
    aEn: 'We accept Cash on Delivery (COD), bKash, and Nagad. Digital payments are verified using your Transaction ID before dispatch.',
  },
  {
    topic: 'payment',
    qBn: 'অনলাইন পেমেন্টে কখনো কি আমার পিন বা ওটিপি চাওয়া হয়?',
    aBn: 'না, কখনোই না। হাট বাজারের কোনো প্রতিনিধি বা ডেলিভারি রাইডার কখনোই আপনার বিকাশ/নগদ পিন, ওটিপি বা ব্যাংকের গোপন তথ্য চাইবে না।',
    qEn: 'Will Haat Bazar ever ask for my bKash/Nagad PIN or OTP?',
    aEn: 'Never. Haat Bazar staff and delivery riders will NEVER ask for your mobile banking PIN, OTP, or password.',
  },
  {
    topic: 'delivery',
    qBn: 'ডেলিভারি চার্জ কত এবং কত সময় লাগে?',
    aBn: freeDeliveryEnabled
      ? `ঢাকা সিটির ভেতর প্রারম্ভিক ডেলিভারি চার্জ ${insideChargeBn} (১–২ কার্যদিবস) এবং ঢাকার বাইরে সারাদেশে ${outsideChargeBn} (২–৩ কার্যদিবস)। ${freeThresholdBn} টাকার বেশি অর্ডারে এবং নির্দিষ্ট ফ্রি ডেলিভারি পণ্যে ফ্রি ডেলিভারি সুবিধা প্রযোজ্য।`
      : `ঢাকা সিটির ভেতর প্রারম্ভিক ডেলিভারি চার্জ ${insideChargeBn} (১–২ কার্যদিবস) এবং ঢাকার বাইরে সারাদেশে ${outsideChargeBn} (২–৩ কার্যদিবস)। তবে ফ্রি ডেলিভারি ট্যাগযুক্ত নির্দিষ্ট পণ্যে শূন্য ডেলিভারি চার্জ প্রযোজ্য।`,
    qEn: 'What are the delivery charges and timelines?',
    aEn: freeDeliveryEnabled
      ? `Standard delivery inside Dhaka starts from ${insideChargeEn} (1–2 business days) and outside Dhaka from ${outsideChargeEn} (2–3 business days). Orders over ${freeThresholdEn} or eligible free-delivery items qualify for free shipping.`
      : `Standard delivery inside Dhaka starts from ${insideChargeEn} (1–2 business days) and outside Dhaka from ${outsideChargeEn} (2–3 business days). Eligible free-delivery items ship at zero delivery fee.`,
  },
  {
    topic: 'delivery',
    qBn: 'আমার অর্ডারটি এখন কোথায় আছে কিভাবে দেখব?',
    aBn: 'হোম পেজ বা মেনু থেকে "Live Order Tracking" পেজে গিয়ে আপনার অর্ডার আইডি দিলে অর্ডারের বর্তমান অবস্থান এবং ৬টি ধাপের আপডেট দেখতে পারবেন।',
    qEn: 'How can I track my live delivery status?',
    aEn: 'Open "Live Order Tracking" from the navigation menu or quick links and enter your Order ID to view real-time status updates across all 6 stages.',
  },
  {
    topic: 'return',
    qBn: 'পণ্য পছন্দ না হলে বা নষ্ট পেলে ফেরত দেয়ার নিয়ম কী?',
    aBn: 'পণ্য ডেলিভারি পাওয়ার ৭ দিনের মধ্যে "Returns & Refunds" পেজ থেকে সরাসরি রিটার্ন আবেদন করতে পারবেন। মেয়াদোত্তীর্ণ, ক্ষতিগ্রস্ত বা ভুল পণ্য হলে বিনামূল্যে ফেরত নেয়া হয় এবং ২৪ ঘণ্টার মধ্যে বিকাশ/নগদে রিফান্ড করা হয়।',
    qEn: 'How do returns and refunds work?',
    aEn: 'Within 7 days of delivery, submit a request on the Returns & Refunds page. Expired, damaged, or wrong items are collected free of charge and refunded within 24 hours via bKash or Nagad.',
  },
  {
    topic: 'privacy',
    qBn: 'আমার ব্যক্তিগত তথ্য, কুকি ও ঠিকানা কিভাবে সুরক্ষিত রাখা হয়?',
    aBn: 'আপনার নাম, ফোন নম্বর ও ঠিকানা এনক্রিপ্টেড অবস্থায় সংরক্ষিত থাকে এবং শুধুমাত্র ডেলিভারির কাজে ব্যবহৃত হয়। আপনি "প্রাইভেসি সেটিংস" পেজ থেকে যেকোনো সময় কুকি ও বিজ্ঞপ্তি নিয়ন্ত্রণ, আপনার ডাটা ডাউনলোড কিংবা ডাটা ডিলিশনের আবেদন করতে পারেন।',
    qEn: 'How is my personal data protected and how can I manage privacy?',
    aEn: 'Your profile and address records are encrypted and never sold to third parties. Visit the Privacy & Terms center anytime to adjust cookie/consent switches, download your data, or request erasure.',
  },
];

export const HelpCenterPage: React.FC = () => {
  const { navigateTo, language, officialContact, websiteSettings, couriers } = useShop();
  const isBn = language === 'bn';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<HelpTopic>('all');
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const primaryCourier = couriers.find((c) => c.isActive) || couriers[0];
  const insideRate = primaryCourier?.insideDhakaRate ?? 60;
  const outsideRate = primaryCourier?.outsideDhakaRate ?? 120;
  const freeDeliveryEnabled = websiteSettings.freeDeliveryEnabled !== false;
  const freeThreshold = websiteSettings.freeDeliveryThreshold ?? 1000;
  const cancelHours = websiteSettings.orderCancellationHours ?? 12;

  const faqs = useMemo(
    () =>
      buildHelpFaqs({
        insideChargeBn: formatCurrency(insideRate, 'bn'),
        insideChargeEn: formatCurrency(insideRate, 'en'),
        outsideChargeBn: formatCurrency(outsideRate, 'bn'),
        outsideChargeEn: formatCurrency(outsideRate, 'en'),
        freeDeliveryEnabled,
        freeThresholdBn: formatLocalizedNumber(freeThreshold, 'bn'),
        freeThresholdEn: formatCurrency(freeThreshold, 'en'),
        cancelHoursBn: formatLocalizedNumber(cancelHours, 'bn'),
        cancelHoursEn: String(cancelHours),
      }),
    [insideRate, outsideRate, freeDeliveryEnabled, freeThreshold, cancelHours]
  );

  const quickTopics: Array<{
    id: Exclude<HelpTopic, 'all'>;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    iconClasses: string;
  }> = [
    {
      id: 'order',
      title: isBn ? 'অর্ডার ও ট্র্যাকিং' : 'Orders & Tracking',
      subtitle: isBn ? 'সহজ অর্ডার ও বাতিল নিয়ম' : 'Placing & cancelling orders',
      icon: <ShoppingBag className="w-4 h-4" />,
      iconClasses: 'bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400',
    },
    {
      id: 'payment',
      title: isBn ? 'পেমেন্ট ও নিরাপত্তা' : 'Payments & Safety',
      subtitle: isBn ? 'COD, বিকাশ, নগদ ও পিন সুরক্ষা' : 'COD, bKash, Nagad & safety',
      icon: <CreditCard className="w-4 h-4" />,
      iconClasses: 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400',
    },
    {
      id: 'delivery',
      title: isBn ? 'ডেলিভারি চার্জ ও সময়' : 'Delivery & Rates',
      subtitle: isBn
        ? `ঢাকা ${formatCurrency(insideRate, 'bn')}, বাইরে ${formatCurrency(outsideRate, 'bn')}`
        : `Dhaka ${formatCurrency(insideRate, 'en')}, Outside ${formatCurrency(outsideRate, 'en')}`,
      icon: <Truck className="w-4 h-4" />,
      iconClasses: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
    },
    {
      id: 'return',
      title: isBn ? '৭ দিনের রিটার্ন ও রিফান্ড' : '7-Day Returns',
      subtitle: isBn ? 'সহজ ফেরত ও ২৪ ঘণ্টায় রিফান্ড' : 'Free return & 24h refund',
      icon: <RotateCcw className="w-4 h-4" />,
      iconClasses: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
    },
    {
      id: 'privacy',
      title: isBn ? 'প্রাইভেসি ও ডাটা অধিকার' : 'Privacy & Data Rights',
      subtitle: isBn ? 'কুকি, ডাটা ডাউনলোড ও ডিলিশন' : 'Cookies, export & deletion',
      icon: <ShieldCheck className="w-4 h-4" />,
      iconClasses: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400',
    },
  ];

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqs.filter((item) => {
      if (selectedTopic !== 'all' && item.topic !== selectedTopic) {
        return false;
      }
      if (!q) return true;
      return (
        item.qBn.toLowerCase().includes(q) ||
        item.aBn.toLowerCase().includes(q) ||
        item.qEn.toLowerCase().includes(q) ||
        item.aEn.toLowerCase().includes(q)
      );
    });
  }, [faqs, searchQuery, selectedTopic]);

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
              {isBn ? 'হেল্প সেন্টার ও গ্রাহক সহায়তা গাইড' : 'Help Center & Self-Service Guide'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isBn
                ? 'অর্ডার, পেমেন্ট, ডেলিভারি, রিটার্ন এবং প্রাইভেসি সংক্রান্ত সকল প্রশ্নের সমাধান'
                : 'Answers on ordering, payments, delivery charges, returns, and privacy controls'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigateTo('privacy-terms')}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#27392c] bg-white dark:bg-[#141f17] text-xs font-bold text-[#007A3D] dark:text-emerald-400 hover:border-[#007A3D] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>{isBn ? 'প্রাইভেসি ও শর্তাবলী' : 'Privacy Settings'}</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            isBn
              ? 'আপনার জিজ্ঞাসা খুঁজুন (যেমন: ডেলিভারি চার্জ, বিকাশ, রিটার্ন, প্রাইভেসি...)'
              : 'Search help topics (e.g., delivery charge, bKash, returns, privacy...)'
          }
          className="w-full pl-10 pr-10 py-3 rounded-2xl border border-slate-300 dark:border-[#2e4334] text-xs sm:text-sm bg-white dark:bg-[#141f17] text-slate-900 dark:text-slate-100 focus:border-[#007A3D] outline-hidden shadow-xs"
        />
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Clear Search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Interactive Topic Filter Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {quickTopics.map((topic) => {
          const isSelected = selectedTopic === topic.id;
          return (
            <button
              key={topic.id}
              type="button"
              onClick={() => {
                setSelectedTopic(isSelected ? 'all' : topic.id);
                setOpenIndex(0);
              }}
              className={`text-left p-4 rounded-2xl border shadow-xs transition-colors cursor-pointer space-y-2 ${
                isSelected
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-[#007A3D] dark:border-emerald-500'
                  : 'bg-white dark:bg-[#141f17] border-slate-200 dark:border-[#27392c] hover:border-[#007A3D] dark:hover:border-emerald-500'
              }`}
            >
              <div className={`p-2 rounded-xl w-fit ${topic.iconClasses}`}>
                {topic.icon}
              </div>
              <div>
                <h4 className="font-bold text-xs text-slate-900 dark:text-slate-100">
                  {topic.title}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {topic.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Self-Service Shortcut Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => navigateTo('order-tracking')}
          className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#007A3D] text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        >
          {isBn ? 'লাইভ অর্ডার ট্র্যাক করুন' : 'Track My Order'}
        </button>
        <button
          type="button"
          onClick={() => navigateTo('returns')}
          className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#007A3D] text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        >
          {isBn ? 'রিটার্ন ও রিফান্ড আবেদন' : 'Request Return'}
        </button>
        <button
          type="button"
          onClick={() => navigateTo('privacy-terms')}
          className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#007A3D] text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        >
          {isBn ? 'প্রাইভেসি ও ডাটা সেটিংস' : 'Privacy & Data'}
        </button>
        <button
          type="button"
          onClick={() => navigateTo('customer-service')}
          className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] hover:border-[#007A3D] text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        >
          {isBn ? 'অভিযোগ ও সাপোর্ট টিকেট' : 'Support Ticket'}
        </button>
      </div>

      {/* FAQs Accordion */}
      <div className="bg-white dark:bg-[#141f17] rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-[#27392c] shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-[#27392c] pb-3">
          <div className="flex items-center gap-2">
            <FileQuestion className="w-5 h-5 text-[#007A3D] dark:text-emerald-400" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {isBn ? 'প্রায়শই জিজ্ঞাসিত প্রশ্নাবলী (FAQ)' : 'Frequently Asked Questions'}
            </h3>
          </div>
          {selectedTopic !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedTopic('all')}
              className="text-xs font-bold text-[#007A3D] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {isBn ? 'সব প্রশ্ন দেখুন' : 'Show All Topics'}
            </button>
          )}
        </div>

        {filteredFaqs.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {isBn ? 'কোনো মিল খুঁজে পাওয়া যায়নি' : 'No matching questions found'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isBn
                ? 'অন্য কোনো শব্দ দিয়ে খুঁজুন অথবা সরাসরি কাস্টমার কেয়ারে যোগাযোগ করুন।'
                : 'Try a different keyword or reach out directly to Customer Care.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#27392c]">
            {filteredFaqs.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={idx} className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between text-left text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 hover:text-[#007A3D] dark:hover:text-emerald-400 transition-colors py-1 cursor-pointer"
                  >
                    <span>{isBn ? faq.qBn : faq.qEn}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ml-2 ${
                        isOpen ? 'rotate-180 text-[#007A3D] dark:text-emerald-400' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-[#1a271e] p-3.5 rounded-xl border border-slate-100 dark:border-[#27392c]">
                      {isBn ? faq.aBn : faq.aEn}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Still Need Help Banner */}
      <div className="bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl p-5 border border-emerald-200 dark:border-emerald-800/70 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-left">
          <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
            {isBn ? 'আপনার সমস্যার সমাধান পাননি?' : 'Still need assistance?'}
          </h4>
          <p className="text-xs text-emerald-800 dark:text-emerald-300 tabular-nums">
            {isBn
              ? `হটলাইন (${toBengaliDigits(officialContact.hotline)}) অথবা কাস্টমার কেয়ারের সাথে সরাসরি কথা বলুন।`
              : `Contact our Customer Care hotline (${officialContact.hotline}) or open a support ticket.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('customer-service')}
            className="px-4 py-2.5 bg-[#007A3D] hover:bg-[#006030] text-white rounded-xl text-xs font-bold transition-colors shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>{isBn ? 'কাস্টমার কেয়ারে যোগাযোগ' : 'Contact Support'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
