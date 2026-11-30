import React, { useState, useEffect } from 'react';
import {
  User,
  Phone,
  Mail,
  MapPin,
  Package,
  Heart,
  Settings,
  ShieldCheck,
  Edit2,
  Lock,
  CheckCircle,
  X,
  Camera,
  ArrowRight,
  Headphones,
  PhoneCall,
  Sparkles,
  Clock,
  Building,
  Truck,
  RotateCcw,
  Sun,
  Moon,
  KeyRound,
  BellRing,
  Send,
  ArrowLeft,
  LogOut,
  AlertTriangle,
  Loader2,
  Trash2,
  Ban,
  XCircle,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { CloudinaryImageUploader } from '../components/CloudinaryImageUploader';
import { FormFooter } from '../components/FormFooter';
import { isRealCustomerId } from '../utils/customerSync';
import { safeStorage } from '../utils/safeStorage';
import { formatLocalizedNumber, toBengaliDigits } from '../utils/pricing';

type ProfileMenuTab = 'overview' | 'settings' | 'contact' | 'services';

export const CustomerProfilePage: React.FC = () => {
  const {
    customer,
    updateCustomerProfile,
    createTicket,
    orders,
    savedItems,
    navigateTo,
    language,
    showToast,
    theme,
    toggleTheme,
    officialContact,
    logout,
  } = useShop();

  // Active Profile Menu Tab
  const [activeTab, setActiveTab] = useState<ProfileMenuTab>('overview');

  // Avatar Modal State for Cloudinary
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [avatarImgError, setAvatarImgError] = useState(false);

  useEffect(() => {
    setAvatarImgError(false);
  }, [customer.avatar]);

  const customerInitials = React.useMemo(() => {
    const clean = (customer.name || '').trim();
    if (!clean) return 'HB';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }, [customer.name]);

  // Customer Logout / Permanent Delete Account Modal State
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      setShowLogoutModal(false);
    } finally {
      setIsLoggingOut(false);
    }
  };

  // Edit Profile States - Name, Phone, Gmail, and Delivery Address
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(customer.name || '');
  const [phone, setPhone] = useState(customer.phone || '');
  const [email, setEmail] = useState(customer.email || '');
  const [division, setDivision] = useState(customer.division || '');
  const [district, setDistrict] = useState(customer.district || '');
  const [upazila, setUpazila] = useState(customer.upazila || '');
  const [thana, setThana] = useState(customer.thana || '');
  const [village, setVillage] = useState(customer.village || '');
  const [addressDetails, setAddressDetails] = useState(customer.addressDetails || '');

  // Synchronize when customer updates
  useEffect(() => {
    setName(customer.name || '');
    setPhone(customer.phone || '');
    setEmail(customer.email || '');
    setDivision(customer.division || '');
    setDistrict(customer.district || '');
    setUpazila(customer.upazila || '');
    setThana(customer.thana || '');
    setVillage(customer.village || '');
    setAddressDetails(customer.addressDetails || '');
  }, [customer]);

  // Password / PIN Change Form State (persisted safely in browser storage)
  const [storedPin, setStoredPin] = useState<string>(() => safeStorage.getItem('hb_customer_pin') || '');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinSuccess, setPinSuccess] = useState(false);

  // Contact Official Message Form -> creates real support ticket synced to Admin Helpdesk
  const [contactSubject, setContactSubject] = useState('সাধারণ অনুসন্ধান');
  const [contactPhone, setContactPhone] = useState(customer.phone || '');
  const [contactMessage, setContactMessage] = useState('');
  const [isMessageSent, setIsMessageSent] = useState(false);

  useEffect(() => {
    if (customer.phone && !contactPhone) {
      setContactPhone(customer.phone);
    }
  }, [customer.phone]);

  // Settings Notifications toggles (persisted)
  const [smsAlerts, setSmsAlerts] = useState<boolean>(() => {
    const saved = safeStorage.getJSON<{ smsAlerts?: boolean; emailInvoices?: boolean }>('hb_customer_prefs', {});
    return saved.smsAlerts !== false;
  });
  const [emailInvoices, setEmailInvoices] = useState<boolean>(() => {
    const saved = safeStorage.getJSON<{ smsAlerts?: boolean; emailInvoices?: boolean }>('hb_customer_prefs', {});
    return saved.emailInvoices !== false;
  });

  useEffect(() => {
    safeStorage.setJSON('hb_customer_prefs', { smsAlerts, emailInvoices });
  }, [smsAlerts, emailInvoices]);

  // Direct profile save without blocking OTP hurdles
  const handleStartSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCustomerProfile({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      division: division.trim(),
      district: district.trim(),
      upazila: upazila.trim(),
      thana: thana.trim(),
      village: village.trim(),
      addressDetails: addressDetails.trim(),
    });
    setIsEditing(false);
    showToast(
      language === 'bn'
        ? 'প্রোফাইল তথ্য সফলভাবে সংরক্ষিত হয়েছে এবং অ্যাডমিন প্যানেলে আপডেট হয়েছে!'
        : 'Profile information saved and synced to Admin Panel!'
    );
  };

  const handlePinUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (storedPin && currentPin !== storedPin) {
      showToast(language === 'bn' ? 'বর্তমান পিনটি সঠিক নয়' : 'Current PIN does not match');
      return;
    }
    if (!newPin || newPin.length < 4 || newPin !== confirmPin) {
      showToast(
        language === 'bn'
          ? 'নতুন পিন কমপক্ষে ৪ অক্ষরের হতে হবে এবং মিলতে হবে'
          : 'New PIN must be at least 4 characters and match'
      );
      return;
    }
    safeStorage.setItem('hb_customer_pin', newPin);
    setStoredPin(newPin);
    setPinSuccess(true);
    showToast(language === 'bn' ? 'নিরাপত্তা পিন সফলভাবে সংরক্ষিত হয়েছে' : 'Security PIN saved successfully');
    setTimeout(() => {
      setPinSuccess(false);
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    }, 2500);
  };

  const handleSendOfficialMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactMessage.trim()) return;
    createTicket({
      customerName: customer.name || (language === 'bn' ? 'গ্রাহক' : 'Customer'),
      customerPhone: contactPhone.trim() || customer.phone || 'N/A',
      customerEmail: customer.email || '',
      category: 'General',
      priority: 'Medium',
      status: 'Open',
      subject: contactSubject,
      message: contactMessage.trim(),
    });
    setIsMessageSent(true);
    showToast(
      language === 'bn'
        ? 'আপনার বার্তা হাটবাজার অফিশিয়াল সাপোর্ট ডেস্কে পাঠানো হয়েছে।'
        : 'Message sent to Haatbazar Official support desk.'
    );
    setTimeout(() => {
      setIsMessageSent(false);
      setContactMessage('');
    }, 3000);
  };

  const menuItems: Array<{
    id: ProfileMenuTab;
    labelBn: string;
    labelEn: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      id: 'overview',
      labelBn: 'প্রোফাইল সারসংক্ষেপ',
      labelEn: 'Overview',
      icon: <User className="w-4 h-4" />,
    },
    {
      id: 'settings',
      labelBn: 'প্রোফাইল সেটিংস',
      labelEn: 'Profile Settings',
      icon: <Settings className="w-4 h-4" />,
    },
    {
      id: 'contact',
      labelBn: 'অফিশিয়াল যোগাযোগ',
      labelEn: 'Contact Official',
      icon: <PhoneCall className="w-4 h-4" />,
      badge: '২৪/৭',
    },
    {
      id: 'services',
      labelBn: 'সেবা সমূহ',
      labelEn: 'Services',
      icon: <Sparkles className="w-4 h-4" />,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-32 sm:pb-16 viewport-padding-safe">
      {/* Page Back Navigation Header */}
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#141f17] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-[#007A3D] text-gray-700 dark:text-gray-200 text-xs font-bold transition-colors cursor-pointer"
            title={language === 'bn' ? 'হোম পেজে ফিরে যান' : 'Back to Home'}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{language === 'bn' ? 'হোমে ফিরুন' : 'Back to Home'}</span>
          </button>
          <div>
            <h2 className="text-base sm:text-xl font-black text-gray-900 dark:text-gray-100">
              {language === 'bn' ? 'আমার প্রোফাইল ও অ্যাকাউন্ট' : 'My Profile & Account'}
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              {language === 'bn'
                ? 'তথ্য ও ছবি আপলোড করলে আপনার আইডি তৈরি হবে'
                : 'Upload your photo and info to create your customer ID'}
            </p>
          </div>
        </div>
      </div>

      {/* Account Status Alert Banner when Disabled or Cancelled by Admin */}
      {(customer.status === 'Suspended' || customer.status === 'Cancelled') && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/70 flex items-start gap-3 text-rose-800 dark:text-rose-200 text-xs shadow-xs">
          {customer.status === 'Cancelled' ? (
            <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          ) : (
            <Ban className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <p className="font-bold text-sm">
              {customer.status === 'Cancelled'
                ? language === 'bn'
                  ? 'আপনার অ্যাকাউন্টটি ক্যানসেল (Cancelled) করা হয়েছে'
                  : 'Your Account Has Been Cancelled'
                : language === 'bn'
                  ? 'আপনার অ্যাকাউন্টটি ডিজেবল (Disabled) করা রয়েছে'
                  : 'Your Account Is Currently Disabled'}
            </p>
            <p>
              {language === 'bn'
                ? 'অ্যাডমিন প্যানেল থেকে আপনার অ্যাকাউন্ট স্থগিত/ক্যানসেল করা হয়েছে। বর্তমানে নতুন অর্ডার প্লেস করা যাবে না। সহায়তার জন্য অফিশিয়াল সাপোর্টে যোগাযোগ করুন।'
                : 'Your account has been restricted by the administrator and cannot place new orders. Please contact official support for assistance.'}
            </p>
          </div>
        </div>
      )}

      {/* 1. TOP PROFILE HERO CARD */}
      <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 sm:p-7 border border-gray-200/90 dark:border-gray-800 shadow-xs relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          {/* Avatar with Cloudinary direct upload modal trigger */}
          <div className="relative group cursor-pointer" onClick={() => setIsAvatarModalOpen(true)}>
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-4 border-emerald-100 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/60 shadow-md flex items-center justify-center">
              {customer.avatar && !avatarImgError ? (
                <img
                  src={customer.avatar}
                  alt={customer.name || 'গ্রাহক'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarImgError(true)}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
              ) : (
                <span className="text-xl sm:text-2xl font-black text-[#007A3D] dark:text-emerald-300 select-none">
                  {customerInitials}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsAvatarModalOpen(true);
              }}
              className="absolute bottom-0 right-0 p-1.5 sm:p-2 bg-[#007A3D] text-white rounded-full shadow-md hover:bg-[#006030] transition-colors cursor-pointer"
              title="ছবি আপলোড করুন"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-gray-100">
                {customer.name || 'সম্মানিত গ্রাহক'}
              </h1>
              <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1">
                <CheckCircle className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                গ্রাহক প্রোফাইল
              </span>
              {isRealCustomerId(customer.id) && (
                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-[#007A3D] dark:text-emerald-300 px-2.5 py-0.5 rounded-full font-mono font-bold border border-emerald-200 dark:border-emerald-800/60">
                  ID: {customer.id}
                </span>
              )}
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400 font-mono mt-0.5">
              {customer.phone || 'ফোন নম্বর যুক্ত নেই'}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {customer.email || 'ইমেইল ঠিকানা যুক্ত নেই'}
            </p>
            {(customer.village || customer.thana || customer.district || customer.division) && (
              <p className="text-xs text-gray-400 mt-1 flex items-center justify-center sm:justify-start gap-1">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">
                  {[customer.village, customer.thana, customer.upazila, customer.district, customer.division]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </p>
            )}
          </div>

          {/* Quick Actions in Hero */}
          <div className="flex flex-wrap sm:flex-col gap-2 shrink-0 justify-center">
            <button
              type="button"
              onClick={() => {
                setActiveTab('settings');
                setIsEditing(true);
              }}
              className="px-4 py-2 border border-emerald-600/30 bg-emerald-50 dark:bg-emerald-950/40 text-[#007A3D] dark:text-emerald-300 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>{language === 'bn' ? 'তথ্য পরিবর্তন' : 'Edit Info'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLogoutModal(true)}
              className="px-4 py-2 border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-900/50"
              title={
                language === 'bn'
                  ? 'লগআউট করলে আপনার অ্যাকাউন্ট পার্মানেন্টলি ডিলিট হয়ে যাবে'
                  : 'Logout permanently deletes your account'
              }
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{language === 'bn' ? 'লগআউট' : 'Logout'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLogoutModal(true)}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              title={
                language === 'bn'
                  ? 'সকল সার্ভার ও ডাটাবেজ থেকে অ্যাকাউন্ট স্থায়ীভাবে ডিলিট করুন'
                  : 'Permanently delete account from all servers'
              }
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{language === 'bn' ? 'ডিলিট অ্যাকাউন্ট' : 'Delete Account'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. DEDICATED PROFILE MENU NAVIGATION BAR */}
      <div className="bg-white dark:bg-[#141f17] rounded-2xl p-1.5 border border-gray-200 dark:border-gray-800 shadow-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {menuItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-[#007A3D] text-white shadow-xs'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40 hover:text-[#007A3D]'
                }`}
              >
                <span className={isActive ? 'text-white' : 'text-gray-500'}>{item.icon}</span>
                <span className="truncate">{language === 'bn' ? item.labelBn : item.labelEn}</span>
                {item.badge && (
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. MENU CONTENT: 1) OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Clean Profile Greeting & Quick Status Card */}
          <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-white dark:from-emerald-950/40 dark:via-teal-950/20 dark:to-emerald-900/10 rounded-3xl p-5 border border-emerald-200/80 dark:border-emerald-800/40 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#007A3D] text-white flex items-center justify-center shadow-xs shrink-0">
                <User className="w-5 h-5 text-emerald-100" />
              </div>
              <div>
                <h4 className="font-black text-sm text-gray-900 dark:text-gray-100">
                  {customer.name ? `${customer.name}-এর প্রোফাইল` : 'সম্মানিত গ্রাহক প্রোফাইল'}
                </h4>
                <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                  আপনার নাম, মোবাইল নম্বর, জিমেইল ও ডেলিভারি ঠিকানা যেকোনো সময় পরিবর্তন করতে পারেন। কোনো পণ্য অর্ডার করলে তথ্যগুলো অটোমেটিকলি এখানে আপডেট হয়ে যাবে।
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('settings')}
              className="px-4 py-2.5 bg-[#007A3D] hover:bg-[#005a2d] text-white text-xs font-bold rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer"
            >
              তথ্য পরিবর্তন ও সম্পাদন
            </button>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              onClick={() => navigateTo('my-orders')}
              className="bg-white dark:bg-[#141f17] p-4 rounded-2xl border border-gray-200 dark:border-[#27392c] hover:border-[#007A3D] transition-all text-left group shadow-2xs cursor-pointer"
            >
              <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 w-fit mb-2">
                <Package className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs text-gray-900 dark:text-slate-100 group-hover:text-[#007A3D]">আমার অর্ডার</h4>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {formatLocalizedNumber(orders.length, language)} {language === 'bn' ? 'টি অর্ডার রেকর্ড' : 'order records'}
              </p>
            </button>

            <button
              onClick={() => navigateTo('saved-items')}
              className="bg-white dark:bg-[#141f17] p-4 rounded-2xl border border-gray-200 dark:border-[#27392c] hover:border-[#007A3D] transition-all text-left group shadow-2xs cursor-pointer"
            >
              <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 w-fit mb-2">
                <Heart className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs text-gray-900 dark:text-slate-100 group-hover:text-[#007A3D]">
                {language === 'bn' ? 'সংরক্ষিত পণ্য' : 'Saved Items'}
              </h4>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {formatLocalizedNumber(savedItems.length, language)} {language === 'bn' ? 'টি সংরক্ষিত পণ্য' : 'saved items'}
              </p>
            </button>

            <button
              onClick={() => navigateTo('delivery-address')}
              className="bg-white dark:bg-[#141f17] p-4 rounded-2xl border border-gray-200 dark:border-[#27392c] hover:border-[#007A3D] transition-all text-left group shadow-2xs cursor-pointer"
            >
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400 w-fit mb-2">
                <MapPin className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs text-gray-900 dark:text-slate-100 group-hover:text-[#007A3D]">সংরক্ষিত ঠিকানা</h4>
              <p className="text-[11px] text-gray-400 dark:text-slate-400 mt-0.5">ডিফল্ট ঠিকানা দেখুন</p>
            </button>

            <button
              onClick={() => setActiveTab('contact')}
              className="bg-white dark:bg-[#141f17] p-4 rounded-2xl border border-gray-200 dark:border-[#27392c] hover:border-[#007A3D] transition-all text-left group shadow-2xs cursor-pointer"
            >
              <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 w-fit mb-2">
                <Headphones className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs text-gray-900 dark:text-slate-100 group-hover:text-[#007A3D]">অফিশিয়াল সাপোর্ট</h4>
              <p className="text-[11px] text-gray-400 dark:text-slate-400 mt-0.5 tabular-nums">
                {language === 'bn' ? toBengaliDigits(officialContact.supportHours) : officialContact.supportHours}
              </p>
            </button>
          </div>

          {/* Primary Address Preview */}
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-5 sm:p-6 border border-gray-200 dark:border-gray-800 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-2.5">
              <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600" />
                <span>সংরক্ষিত মূল ঠিকানা (Saved Primary Address)</span>
              </h3>
              <button
                onClick={() => navigateTo('delivery-address')}
                className="text-xs font-bold text-[#007A3D] hover:underline"
              >
                সম্পাদনা করুন →
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-850 border border-gray-200 dark:border-gray-800 text-xs text-gray-700 dark:text-gray-300 space-y-1">
              <p className="font-bold text-gray-900 dark:text-gray-100">
                {customer.addressDetails || customer.manualAddress || 'বিস্তারিত ঠিকানা এখনও পূরণ করা হয়নি (অর্ডার করার সময় অথবা সেটিংসে গিয়ে ঠিকানা যোগ করুন)'}
              </p>
              {(customer.village || customer.thana || customer.upazila || customer.district || customer.division) ? (
                <>
                  <p>গ্রাম/এলাকা: {customer.village || '-'}, থানা: {customer.thana || '-'}</p>
                  <p>উপজেলা: {customer.upazila || '-'}, জেলা: {customer.district || '-'}{customer.division ? `, বিভাগ: ${customer.division}` : ''}</p>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* 4. MENU CONTENT: 2) PROFILE SETTINGS */}
      {activeTab === 'settings' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Personal Info Edit Card */}
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-[#27392c]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-slate-100">ব্যক্তিগত তথ্য সেটিংস</h3>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400">নাম, মোবাইল নম্বর ও যোগাযোগ ইমেইল পরিবর্তন</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditing(!isEditing)}
                className="px-3 py-1.5 border border-gray-300 dark:border-[#27392c] hover:border-[#007A3D] text-xs font-bold text-gray-700 dark:text-slate-200 hover:text-[#007A3D] rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>{isEditing ? 'বাতিল' : 'তথ্য পরিবর্তন'}</span>
              </button>
            </div>

            {isEditing ? (
              <form onSubmit={handleStartSave} className="space-y-4 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700 dark:text-gray-200">পূর্ণ নাম</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="আপনার সম্পূর্ণ নাম লিখুন"
                      className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-gray-700 dark:text-gray-200">মোবাইল নম্বর</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] font-mono outline-hidden"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-gray-700 dark:text-gray-200">জিমেইল / ইমেইল ঠিকানা</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="example@gmail.com"
                      className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-3">
                  <h4 className="font-bold text-xs text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                    <span>ডেলিভারি ঠিকানা সেটিংস</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="font-semibold text-gray-600 dark:text-gray-300">বিভাগ (Division)</label>
                      <input
                        type="text"
                        value={division}
                        onChange={(e) => setDivision(e.target.value)}
                        placeholder="যেমন: ঢাকা"
                        className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-gray-600 dark:text-gray-300">জেলা (District)</label>
                      <input
                        type="text"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        placeholder="যেমন: ঢাকা / চট্টগ্রাম"
                        className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-gray-600 dark:text-gray-300">উপজেলা (Upazila)</label>
                      <input
                        type="text"
                        value={upazila}
                        onChange={(e) => setUpazila(e.target.value)}
                        placeholder="যেমন: ধানমন্ডি / উত্তরা"
                        className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-gray-600 dark:text-gray-300">থানা (Thana)</label>
                      <input
                        type="text"
                        value={thana}
                        onChange={(e) => setThana(e.target.value)}
                        placeholder="যেমন: ধানমন্ডি থানা"
                        className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-semibold text-gray-600 dark:text-gray-300">গ্রাম / এলাকা / রোড</label>
                      <input
                        type="text"
                        value={village}
                        onChange={(e) => setVillage(e.target.value)}
                        placeholder="যেমন: রোড ৮/এ, সেক্টর ৩"
                        className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 text-xs">
                    <label className="font-semibold text-gray-600 dark:text-gray-300">বাড়ি ও ফ্ল্যাট নম্বরসহ বিস্তারিত ঠিকানা</label>
                    <input
                      type="text"
                      value={addressDetails}
                      onChange={(e) => setAddressDetails(e.target.value)}
                      placeholder="বাড়ি নং, ফ্ল্যাট নং, ল্যান্ডমার্ক ইত্যাদি"
                      className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-gray-600 focus:border-[#007A3D] outline-hidden"
                    />
                  </div>
                </div>

                {/* Dynamic Form Footer with distinct Save and Clear buttons */}
                <FormFooter
                  onClear={() => {
                    setName(customer.name || '');
                    setPhone(customer.phone || '');
                    setEmail(customer.email || '');
                    setDivision(customer.division || '');
                    setDistrict(customer.district || '');
                    setUpazila(customer.upazila || '');
                    setThana(customer.thana || '');
                    setVillage(customer.village || '');
                    setAddressDetails(customer.addressDetails || '');
                    setIsEditing(false);
                  }}
                  isDirty={
                    name !== (customer.name || '') ||
                    phone !== (customer.phone || '') ||
                    email !== (customer.email || '') ||
                    division !== (customer.division || '') ||
                    district !== (customer.district || '') ||
                    upazila !== (customer.upazila || '') ||
                    thana !== (customer.thana || '') ||
                    village !== (customer.village || '') ||
                    addressDetails !== (customer.addressDetails || '')
                  }
                  saveText="তথ্য সংরক্ষণ করুন (Save Profile)"
                  clearText="বাতিল করুন (Cancel)"
                />
              </form>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                    <span className="text-gray-400 block text-[11px]">পূর্ণ নাম:</span>
                    <span className="font-bold text-gray-800 dark:text-gray-100">{customer.name || 'উল্লেখ নেই'}</span>
                  </div>
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                    <span className="text-gray-400 block text-[11px]">মোবাইল নম্বর:</span>
                    <span className="font-mono font-bold text-gray-800 dark:text-gray-100">{customer.phone || 'সংযুক্ত নেই'}</span>
                  </div>
                  <div className="p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                    <span className="text-gray-400 block text-[11px]">জিমেইল / ইমেইল:</span>
                    <span className="font-bold text-gray-800 dark:text-gray-100">{customer.email || 'সংযুক্ত নেই'}</span>
                  </div>
                </div>

                <div className="p-3.5 bg-gray-50 dark:bg-gray-800/50 rounded-xl text-xs space-y-1">
                  <span className="text-gray-400 block text-[11px] font-bold">সংরক্ষিত ডেলিভারি ঠিকানা:</span>
                  <p className="font-bold text-gray-800 dark:text-gray-100">{customer.addressDetails || customer.manualAddress || 'বিস্তারিত ঠিকানা পূরণ করা হয়নি'}</p>
                  <p className="text-gray-600 dark:text-gray-300">
                    গ্রাম/রোড: {customer.village || '-'}, থানা: {customer.thana || '-'}, উপজেলা: {customer.upazila || '-'}, জেলা: {customer.district || '-'}{customer.division ? `, বিভাগ: ${customer.division}` : ''}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Password / PIN Security */}
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-[#27392c]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-slate-100">পাসওয়ার্ড ও নিরাপত্তা পিন</h3>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400">
                    {storedPin
                      ? 'আপনার একাউন্টের সংরক্ষিত নিরাপত্তা পিন পরিবর্তন করুন'
                      : 'আপনার একাউন্টের জন্য ৪ বা ৬ ডিজিটের নিরাপত্তা পিন সেট করুন'}
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handlePinUpdate} className="space-y-3">
              <div className={`grid grid-cols-1 ${storedPin ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3 text-xs`}>
                {storedPin && (
                  <div className="space-y-1">
                    <label className="font-bold text-gray-700 dark:text-slate-300">বর্তমান পাসওয়ার্ড / পিন</label>
                    <input
                      type="password"
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value)}
                      placeholder="বর্তমান পিন লিখুন"
                      className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 focus:border-[#007A3D] outline-hidden"
                      required
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <label className="font-bold text-gray-700 dark:text-slate-300">নতুন পাসওয়ার্ড / পিন</label>
                  <input
                    type="password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="নতুন পিন দিন (কমপক্ষে ৪ অক্ষর)"
                    className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 focus:border-[#007A3D] outline-hidden"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-gray-700 dark:text-slate-300">নতুন পিন নিশ্চিত করুন</label>
                  <input
                    type="password"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    placeholder="পুনরায় লিখুন"
                    className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 focus:border-[#007A3D] outline-hidden"
                    required
                  />
                </div>
              </div>

              {pinSuccess && (
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-medium flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>পাসওয়ার্ড / পিন সফলভাবে সংরক্ষিত হয়েছে!</span>
                </div>
              )}

              {/* Dynamic Form Footer with distinct Save and Clear buttons */}
              <FormFooter
                onClear={() => {
                  setCurrentPin('');
                  setNewPin('');
                  setConfirmPin('');
                }}
                isDirty={Boolean(currentPin || newPin || confirmPin)}
                saveText="পিন আপডেট করুন (Save PIN)"
                clearText="মুছে ফেলুন (Clear)"
              />
            </form>
          </div>

          {/* Notification Preferences */}
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100 dark:border-[#27392c]">
              <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400">
                <BellRing className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-slate-100">বিজ্ঞপ্তি ও এলার্ট সেটিংস</h3>
                <p className="text-[11px] text-gray-500 dark:text-slate-400">অর্ডার ট্র্যাকিং ও ডিসকাউন্ট অফারের নোটিফিকেশন নিয়ন্ত্রণ</p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-[#1a271e] hover:bg-gray-100/70 dark:hover:bg-[#223227] cursor-pointer">
                <div>
                  <span className="font-bold text-gray-800 dark:text-slate-100 block">মোবাইল এসএমএস এলার্ট</span>
                  <span className="text-[11px] text-gray-500 dark:text-slate-400">অর্ডার কনফার্মেশন ও ডেলিভারি রাইডারের এসএমএস</span>
                </div>
                <input
                  type="checkbox"
                  checked={smsAlerts}
                  onChange={(e) => setSmsAlerts(e.target.checked)}
                  className="w-4 h-4 accent-[#007A3D]"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-[#1a271e] hover:bg-gray-100/70 dark:hover:bg-[#223227] cursor-pointer">
                <div>
                  <span className="font-bold text-gray-800 dark:text-slate-100 block">ইমেইল ইনভয়েস ও মেমো</span>
                  <span className="text-[11px] text-gray-500 dark:text-slate-400">প্রতিটি অর্ডারের ডিজিটাল ক্যাশমেমো ইমেইলে প্রেরণ</span>
                </div>
                <input
                  type="checkbox"
                  checked={emailInvoices}
                  onChange={(e) => setEmailInvoices(e.target.checked)}
                  className="w-4 h-4 accent-[#007A3D]"
                />
              </label>
            </div>
          </div>

          {/* Privacy Center & Data Rights Link */}
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-6 border border-gray-200 dark:border-[#27392c] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-slate-100">
                  {language === 'bn' ? 'প্রাইভেসি সেটিংস ও ডাটা সুরক্ষা কেন্দ্র' : 'Privacy Settings & Data Rights'}
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                  {language === 'bn'
                    ? 'কুকি নিয়ন্ত্রণ, ডাটা ডাউনলোড, সার্চ ইতিহাস মুছে ফেলা এবং নিরাপত্তা নীতিমালা পরিচালনা করুন'
                    : 'Manage cookie consents, export your data, clear browsing history, and review policies'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('privacy-terms')}
              className="px-4 py-2.5 bg-[#007A3D] hover:bg-[#006030] text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <span>{language === 'bn' ? 'প্রাইভেসি সেন্টার খুলুন' : 'Open Privacy Center'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Customer Logout & Permanent Account Deletion Card */}
          <div className="bg-rose-50/70 dark:bg-rose-950/20 rounded-3xl p-6 border border-rose-200 dark:border-rose-900/50 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                  {language === 'bn'
                    ? 'লগআউট ও অ্যাকাউন্ট পার্মানেন্ট ডিলিট'
                    : 'Logout & Permanent Account Deletion'}
                </h3>
                <p className="text-xs text-rose-700/90 dark:text-rose-300/80 mt-0.5">
                  {language === 'bn'
                    ? 'লগআউট বা ডিলিট অ্যাকাউন্টে ক্লিক করলে আপনার আপলোড করা ছবি, নাম, ঠিকানা, অর্ডার ও সম্পূর্ণ অ্যাকাউন্ট আমাদের প্রতিটি সার্ভার, ডাটাবেজ ও অ্যাডমিন প্যানেল থেকে স্থায়ীভাবে মুছে যাবে।'
                    : 'Logging out or deleting your account permanently removes your photo, personal details, orders, and account from every server, database, and the admin panel.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setShowLogoutModal(true)}
                className="px-4 py-2.5 border border-rose-300 dark:border-rose-800 bg-white dark:bg-rose-950/50 hover:bg-rose-100 text-rose-600 dark:text-rose-300 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'লগআউট' : 'Logout'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLogoutModal(true)}
                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'ডিলিট অ্যাকাউন্ট' : 'Delete Account'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MENU CONTENT: 3) CONTACT HAATBAZAR OFFICIAL */}
      {activeTab === 'contact' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Official Hotline & Channels */}
          <div className="bg-gradient-to-br from-[#007A3D] to-[#004e27] text-white rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-emerald-200 text-xs font-bold uppercase tracking-wider">
                  হাটবাজার ডট কম অফিশিয়াল কাস্টমার সাপোর্ট
                </span>
                <h2 className="text-xl sm:text-2xl font-black mt-1">যোগাযোগ করুন সরাসরি আমাদের সাথে</h2>
                <p className="text-xs text-emerald-100 mt-1 max-w-md">
                  যে কোনো প্রশ্ন, অভিযোগ, পাইকারি ক্রয় বা ডেলিভারি সহায়তায় আমাদের হটলাইন ও অফিশিয়াল জিমেইল সার্বক্ষণিক উন্মুক্ত।
                </p>
              </div>

              <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                <a
                  href={`tel:${officialContact.hotline.replace(/\s+/g, '')}`}
                  className="px-4 py-2.5 bg-white text-[#007A3D] hover:bg-emerald-50 rounded-2xl text-xs font-black shadow-md flex items-center justify-center gap-2 shrink-0 transition-transform hover:scale-102"
                >
                  <Phone className="w-4 h-4 text-emerald-700" />
                  <span className="tabular-nums">
                    {language === 'bn' ? toBengaliDigits(officialContact.hotline) : officialContact.hotline}
                  </span>
                </a>
                <a
                  href={`mailto:${officialContact.gmail}`}
                  className="px-4 py-2.5 bg-emerald-700/80 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold shadow-md flex items-center justify-center gap-2 shrink-0 transition-transform hover:scale-102 border border-emerald-400/40"
                >
                  <Mail className="w-4 h-4 text-yellow-300" />
                  <span className="font-mono text-[11px] sm:text-xs">{officialContact.gmail}</span>
                </a>
              </div>
            </div>

            {/* Quick Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-emerald-600/50 text-xs">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-300" />
                <span className="tabular-nums">
                  {language === 'bn' ? toBengaliDigits(officialContact.supportHours) : officialContact.supportHours}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>দ্রুত সমাধান গ্যারান্টি</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-300" />
                <span>লাইভ ডেলিভারি হেল্প</span>
              </div>
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-emerald-300" />
                <span>সহজ রিটার্ন সাপোর্ট</span>
              </div>
            </div>
          </div>

          {/* Contact Methods Grid (3 Authentic Official Channels) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Phone Hotline Card */}
            <div className="bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-gray-200 dark:border-[#27392c] shadow-2xs space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400 flex items-center justify-center">
                <PhoneCall className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs text-gray-900 dark:text-slate-100">অফিশিয়াল ফোন হটলাইন</h4>
              <p className="text-xs font-mono font-bold text-[#007A3D] dark:text-emerald-400 tabular-nums">
                {language === 'bn' ? toBengaliDigits(officialContact.hotline) : officialContact.hotline}
              </p>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 tabular-nums">
                টোল-ফ্রি ও সরাসরি কল সার্ভিস ({language === 'bn' ? toBengaliDigits(officialContact.supportHours) : officialContact.supportHours})
              </p>
              <a
                href={`tel:${officialContact.hotline.replace(/\s+/g, '')}`}
                className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#007A3D] dark:text-emerald-400 hover:underline"
              >
                সরাসরি কল দিন →
              </a>
            </div>

            {/* Official Gmail Address Card */}
            <div className="bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-gray-200 dark:border-[#27392c] shadow-2xs space-y-2">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <Mail className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs text-gray-900 dark:text-slate-100">হাটবাজার জিমেইল অ্যাড্রেস</h4>
              <p className="text-[11px] font-mono font-bold text-rose-600 dark:text-rose-400 break-all">{officialContact.gmail}</p>
              <p className="text-[11px] text-gray-500 dark:text-slate-400">জরুরি যোগাযোগ ও যে কোনো প্রশ্ন সরাসরি জিমেইলে পাঠান</p>
              <a
                href={`mailto:${officialContact.gmail}`}
                className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
              >
                জিমেইলে লিখুন →
              </a>
            </div>

            {/* Corporate Email Card */}
            <div className="bg-white dark:bg-[#141f17] p-5 rounded-2xl border border-gray-200 dark:border-[#27392c] shadow-2xs space-y-2">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Building className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-xs text-gray-900 dark:text-slate-100">কর্পোরেট ইমেইল</h4>
              <p className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400">{officialContact.email}</p>
              <p className="text-[11px] text-gray-500 dark:text-slate-400">বড় প্রাতিষ্ঠানিক ও বাল্ক অর্ডারের অফিশিয়াল চিঠি</p>
              <a
                href={`mailto:${officialContact.email}`}
                className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-blue-700 dark:text-blue-400 hover:underline"
              >
                ইমেইল লিখুন →
              </a>
            </div>
          </div>

          {/* Corporate Office Address & Instant Message Form */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Corporate Office */}
            <div className="bg-white dark:bg-[#141f17] p-6 rounded-3xl border border-gray-200 dark:border-[#27392c] shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <Building className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-gray-900 dark:text-slate-100">প্রধান করপোরেট হেডকোয়ার্টার</h3>
              </div>
              <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                <strong>হাটবাজার ডট কম লিমিটেড (Haatbazar.com)</strong><br />
                {officialContact.officeAddress}
              </p>
              <div className="p-3 bg-gray-50 dark:bg-[#1a271e] rounded-xl text-xs space-y-1 text-gray-600 dark:text-slate-300">
                <p><strong>ট্রেড লাইসেন্স নং:</strong> {officialContact.tradeLicense}</p>
                <p><strong>ই-কমার্স এসোসিয়েশন সদস্য নং:</strong> {officialContact.ecabNo}</p>
              </div>
            </div>

            {/* Direct Official Query Form */}
            <div className="bg-white dark:bg-[#141f17] p-6 rounded-3xl border border-gray-200 dark:border-[#27392c] shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-[#007A3D] dark:text-emerald-400" />
                <h3 className="text-sm font-bold text-gray-900 dark:text-slate-100">অফিশিয়াল মতামত / মেসেজ বক্স</h3>
              </div>

              {isMessageSent ? (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 rounded-2xl text-xs font-medium space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>মেসেজ সফলভাবে সাপোর্ট ডেস্কে পৌঁছেছে!</span>
                  </div>
                  <p>আমাদের সাপোর্ট টিম দ্রুত আপনার সাথে যোগাযোগ করবে।</p>
                </div>
              ) : (
                <form onSubmit={handleSendOfficialMessage} className="space-y-3 text-xs">
                  <div>
                    <label className="font-bold text-gray-700 dark:text-slate-300 block mb-1">বিষয় নির্বাচন করুন</label>
                    <select
                      value={contactSubject}
                      onChange={(e) => setContactSubject(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] focus:border-[#007A3D] outline-hidden bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100"
                    >
                      <option value="সাধারণ অনুসন্ধান">সাধারণ অনুসন্ধান (General Inquiry)</option>
                      <option value="অর্ডার ও ডেলিভারি সংক্রান্ত">অর্ডার ও ডেলিভারি সংক্রান্ত (Order Delivery)</option>
                      <option value="পণ্য ফেরতের আবেদন">পণ্য ফেরতের আবেদন (Return / Refund)</option>
                      <option value="পাইকারি বাজার ও কর্পোরেট">পাইকারি বাজার ও কর্পোরেট সাপ্লাই (Bulk Supply)</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-gray-700 dark:text-slate-300 block mb-1">আপনার মোবাইল নম্বর</label>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 font-mono focus:border-[#007A3D] outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-gray-700 dark:text-slate-300 block mb-1">আপনার বক্তব্য লিখুন</label>
                    <textarea
                      rows={3}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="এখানে আপনার মেসেজ বা প্রশ্ন বিস্তারিত লিখুন..."
                      className="w-full p-2.5 rounded-xl border border-gray-300 dark:border-[#27392c] bg-white dark:bg-[#1a271e] text-gray-900 dark:text-slate-100 focus:border-[#007A3D] outline-hidden"
                      required
                    />
                  </div>

                  {/* Dynamic Form Footer */}
                  <FormFooter
                    onClear={() => {
                      setContactMessage('');
                      setContactSubject('সাধারণ অনুসন্ধান');
                    }}
                    isDirty={Boolean(contactMessage.trim())}
                    saveText="মেসেজ পাঠান (Send Message)"
                    clearText="মুছে ফেলুন (Clear)"
                  />
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. MENU CONTENT: 4) SERVICES */}
      {activeTab === 'services' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#141f17] rounded-3xl p-6 border border-gray-200 dark:border-[#27392c] shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100 dark:border-[#27392c]">
              <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#007A3D] dark:text-emerald-400">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900 dark:text-slate-100">হাটবাজার ডট কম-এর বিশেষ সেবাসমূহ</h2>
                <p className="text-xs text-gray-500 dark:text-slate-400">বিশ্বস্ত দেশীয় পণ্যের নিরাপদ ডেলিভারি ও প্রিমিয়াম গ্রাহক সেবা</p>
              </div>
            </div>

            {/* Services Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Service 1 */}
              <div className="p-4 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/30 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-[#007A3D] text-white flex items-center justify-center font-bold text-xs">
                  ১
                </div>
                <h3 className="font-bold text-xs text-gray-900 dark:text-slate-100">শতভাগ খাঁটি ও খামারজাত গ্রোসারি</h3>
                <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                  দেশের সেরা খামার ও বিশ্বস্ত কৃষকদের থেকে সরাসরি সংগৃহীত রাসায়নিকমুক্ত চাল, ডাল, সরিষার তেল, সুন্দরবনের মধু এবং ঘানিভাঙা খাঁটি মসলা।
                </p>
              </div>

              {/* Service 2 */}
              <div className="p-4 rounded-2xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/30 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                  ২
                </div>
                <h3 className="font-bold text-xs text-gray-900 dark:text-slate-100">এক্সপ্রেস হোম ডেলিভারি</h3>
                <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                  ঢাকা সিটিতে ৩ থেকে ৪ ঘণ্টার মধ্যে নিজস্ব রাইডারের মাধ্যমে দ্রুত ডেলিভারি এবং দেশের প্রতিটি জেলা ও উপজেলায় ৪৮ ঘণ্টার সুপারফাস্ট কুরিয়ার সেবা।
                </p>
              </div>

              {/* Service 3 */}
              <div className="p-4 rounded-2xl border border-amber-100 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/30 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold text-xs">
                  ৩
                </div>
                <h3 className="font-bold text-xs text-gray-900 dark:text-slate-100">ক্যাশ অন ডেলিভারি ও নিরাপদ পেমেন্ট</h3>
                <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                  পণ্য হাতে পেয়ে চেক করে মূল্য পরিশোধ করার সুবিধা (ক্যাশ অন ডেলিভারি)। এছাড়া বিকাশ, নগদ, রকেট ও ভিসা/মাস্টারকার্ডের নিরাপদ গেটওয়ে।
                </p>
              </div>

              {/* Service 4 */}
              <div className="p-4 rounded-2xl border border-rose-100 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/30 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center font-bold text-xs">
                  ৪
                </div>
                <h3 className="font-bold text-xs text-gray-900 dark:text-slate-100">৭ দিনের সহজ রিটার্ন পলিসি</h3>
                <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                  পণ্য কোনো কারণে অপছন্দ হলে বা মানে অসন্তোষ থাকলে ৭ দিনের মধ্যে কোনো ঝামেলা ছাড়াই রিটার্ন এবং শতভাগ রিফান্ডের পূর্ণ নিশ্চয়তা।
                </p>
              </div>

              {/* Service 5 */}
              <div className="p-4 rounded-2xl border border-purple-100 dark:border-purple-900/50 bg-purple-50/40 dark:bg-purple-950/30 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold text-xs">
                  ৫
                </div>
                <h3 className="font-bold text-xs text-gray-900 dark:text-slate-100">হোলসেল ও কর্পোরেট বাল্ক সাপ্লাই</h3>
                <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                  হোটেল, রেস্তোরাঁ, ক্যাটারিং ও অফিসের মাসিক বাজারের জন্য পাইকারি দামে বিশেষ ভ্যাট চালানসহ সরাসরি গোডাউন থেকে দ্রুত সাপ্লাই ব্যবস্থা।
                </p>
              </div>

              {/* Service 6 */}
              <div className="p-4 rounded-2xl border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/40 dark:bg-indigo-950/30 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                  ৬
                </div>
                <h3 className="font-bold text-xs text-gray-900 dark:text-slate-100">২৪/৭ ডেডিকেটেড গ্রাহক সহায়তা</h3>
                <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                  অর্ডার সংক্রান্ত যে কোনো তথ্যের জন্য হটলাইন, ইমেইল এবং সাপোর্ট টিকেট মাধ্যমে আমাদের প্রতিনিধিবৃন্দ সার্বক্ষণিক সেবা দিতে প্রস্তুত।
                </p>
              </div>
            </div>
          </div>
        </div>
      )}





      {/* Cloudinary Direct Avatar Upload Modal for Customer */}
      {isAvatarModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-gray-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
              <h3 className="font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#007A3D]" />
                <span>গ্রাহক প্রোফাইল ছবি আপলোড (Cloudinary)</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAvatarModalOpen(false)}
                className="p-1 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <CloudinaryImageUploader
              label="সরাসরি Cloudinary অ্যাকাউন্টে আপলোড"
              currentImageUrl={customer.avatar}
              onImageUploaded={(url) => {
                updateCustomerProfile({ avatar: url });
                showToast('ক্লাউডিনারি প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে!');
                setIsAvatarModalOpen(false);
              }}
              aspectRatio="square"
              helperText="ক্যামেরা থেকে সরাসরি ছবি তুলুন অথবা গ্যালারি থেকে আপলোড করুন।"
            />

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsAvatarModalOpen(false)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-700 text-xs font-bold rounded-xl text-gray-700 dark:text-gray-300 hover:bg-gray-50 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Logout & Permanent Account Deletion Confirmation Modal */}
      {showLogoutModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
          onClick={() => !isLoggingOut && setShowLogoutModal(false)}
        >
          <div
            className="bg-white dark:bg-[#141f17] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-800 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-base text-gray-900 dark:text-gray-100">
                  {language === 'bn'
                    ? 'লগআউট ও অ্যাকাউন্ট পার্মানেন্ট ডিলিট'
                    : 'Logout & Permanently Delete Account'}
                </h3>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {language === 'bn'
                    ? 'প্রতিটি সার্ভার, ডাটাবেজ ও অ্যাডমিন প্যানেল থেকে চিরতরে মুছে যাবে'
                    : 'Permanently erased from all servers, databases & admin panel'}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/50 text-xs text-rose-900 dark:text-rose-200 leading-relaxed space-y-1.5">
              <p className="font-bold">
                {language === 'bn'
                  ? 'আপনি কি নিশ্চিত যে অ্যাকাউন্ট ডিলিট / লগআউট করতে চান?'
                  : 'Are you sure you want to delete your account and log out?'}
              </p>
              <p className="text-[11px] text-rose-700 dark:text-rose-300">
                {language === 'bn'
                  ? 'লগআউট বা ডিলিট অ্যাকাউন্ট নিশ্চিত করলে আপনার অ্যাকাউন্ট আইডি, প্রোফাইল ছবি, নাম, ফোন, ঠিকানা, অর্ডার ও সমস্ত তথ্য প্রতিটি ডাটাবেজ ও সার্ভার থেকে অটোমেটিকলি ও স্থায়ীভাবে মুছে যাবে।'
                  : 'Confirming will permanently delete your account ID, profile picture, personal info, orders, and all uploaded data from every database and server automatically.'}
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => setShowLogoutModal(false)}
                className="w-1/2 py-2.5 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                {language === 'bn' ? 'বাতিল করুন' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleConfirmLogout}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-70"
              >
                {isLoggingOut ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{language === 'bn' ? 'মুছে ফেলা হচ্ছে...' : 'Deleting...'}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>{language === 'bn' ? 'হ্যাঁ, পার্মানেন্ট ডিলিট' : 'Yes, Delete Account'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
