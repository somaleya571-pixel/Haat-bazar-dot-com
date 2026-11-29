import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Store,
  Truck,
  TicketPercent,
  BarChart3,
  Star,
  Headphones,
  History,
  Settings,
  Globe,
  UserCheck,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Clock,
  ChevronLeft,
  Sun,
  Moon,
  ArrowLeft,
  Home,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { AdminMenuTab } from '../../types';
import { BrandLogo } from '../../components/BrandLogo';
import { BrandingBanner } from '../../components/BrandingBanner';
import { formatLocalizedNumber, toBengaliDigits } from '../../utils/pricing';

interface AdminLayoutProps {
  children: React.ReactNode;
}

interface MenuItemConfig {
  id: AdminMenuTab | 'logout';
  labelBn: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: () => string | number | null;
  badgeColor?: string;
  section: 'core' | 'commerce' | 'growth' | 'system';
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const {
    adminTab,
    setAdminTab,
    adminProfile,
    updateAdminProfile,
    orders,
    products,
    couriers,
    tickets,
    navigateTo,
    adminLanguage,
    toggleAdminLanguage,
    logoutAdmin,
    showToast,
    adminTheme,
    toggleAdminTheme,
  } = useShop();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [currentTimeStr, setCurrentTimeStr] = useState('');

  const isBn = adminLanguage === 'bn';

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTimeStr(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'New Order'
  ).length;
  const openTicketsCount = tickets.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress'
  ).length;

  const menuItems: MenuItemConfig[] = [
    {
      id: 'dashboard',
      labelBn: 'ড্যাশবোর্ড ওভারভিউ',
      labelEn: 'Dashboard Home',
      icon: LayoutDashboard,
      section: 'core',
    },
    {
      id: 'products',
      labelBn: 'পণ্য ব্যবস্থাপনা',
      labelEn: 'Product Management',
      icon: Package,
      badge: () => products.length,
      badgeColor: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300',
      section: 'core',
    },
    {
      id: 'orders',
      labelBn: 'অর্ডার ব্যবস্থাপনা',
      labelEn: 'Order Management',
      icon: ShoppingCart,
      badge: () => (pendingOrdersCount > 0 ? pendingOrdersCount : null),
      badgeColor: 'bg-rose-500 text-white',
      section: 'core',
    },
    {
      id: 'customers',
      labelBn: 'গ্রাহক ব্যবস্থাপনা',
      labelEn: 'Customer Management',
      icon: Users,
      section: 'core',
    },
    {
      id: 'sellers',
      labelBn: 'সেলার / ভেন্ডর হাব',
      labelEn: 'Seller Management',
      icon: Store,
      section: 'commerce',
    },
    {
      id: 'couriers',
      labelBn: 'কুরিয়ার ও ডেলিভারি',
      labelEn: 'Courier & Delivery',
      icon: Truck,
      badge: () => couriers.filter((c) => c.isActive).length,
      badgeColor: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
      section: 'commerce',
    },
    {
      id: 'coupons',
      labelBn: 'কুপন ও অফারসমূহ',
      labelEn: 'Coupons & Offers',
      icon: TicketPercent,
      section: 'commerce',
    },
    {
      id: 'settings',
      labelBn: 'পেমেন্ট ও সিওডি সেটিংস',
      labelEn: 'Payment & COD Settings',
      icon: Settings,
      section: 'commerce',
    },
    {
      id: 'reports',
      labelBn: 'রিপোর্ট ও অ্যানালিটিক্স',
      labelEn: 'Reports & Analytics',
      icon: BarChart3,
      section: 'growth',
    },
    {
      id: 'reviews',
      labelBn: 'রিভিউ ও রেটিং মডারেশন',
      labelEn: 'Reviews & Ratings',
      icon: Star,
      section: 'growth',
    },
    {
      id: 'website',
      labelBn: 'ওয়েবসাইট ও ব্যানার',
      labelEn: 'Website Management',
      icon: Globe,
      section: 'growth',
    },
    {
      id: 'support',
      labelBn: 'হেল্পডেস্ক ও অভিযোগ',
      labelEn: 'Support & Helpdesk',
      icon: Headphones,
      badge: () => (openTicketsCount > 0 ? openTicketsCount : null),
      badgeColor: 'bg-amber-500 text-white',
      section: 'system',
    },
    {
      id: 'activity-logs',
      labelBn: 'অ্যাক্টিভিটি লগস',
      labelEn: 'Activity Logs',
      icon: History,
      section: 'system',
    },
    {
      id: 'profile',
      labelBn: 'অ্যাডমিন প্রোফাইল',
      labelEn: 'Admin Profile',
      icon: UserCheck,
      section: 'system',
    },
    {
      id: 'logout',
      labelBn: 'নিরাপদ লগআউট',
      labelEn: 'Logout',
      icon: LogOut,
      section: 'system',
    },
  ];

  const handleMenuClick = (item: MenuItemConfig) => {
    if (item.id === 'logout') {
      setShowLogoutModal(true);
    } else {
      setAdminTab(item.id);
      setIsMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const toggleStatus = () => {
    const nextStatus = adminProfile.status === 'Online' ? 'Offline' : 'Online';
    updateAdminProfile({ status: nextStatus });
    showToast(
      isBn
        ? `স্ট্যাটাস পরিবর্তিত হয়েছে: ${nextStatus}`
        : `Status updated: ${nextStatus}`
    );
  };

  return (
    <div className="min-h-screen bg-[#F4F7F5] dark:bg-[#0c140f] flex flex-col font-sans text-slate-900 dark:text-slate-100 selection:bg-[#006B35] selection:text-white transition-colors">
      {/* 1. TOP ADMIN HEADER BAR */}
      <header className="sticky top-0 z-40 bg-white dark:bg-[#141f17] border-b border-slate-200 dark:border-[#27392c] shadow-xs transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Mobile menu toggle & Logo */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1a271e] transition-colors cursor-pointer shrink-0"
              aria-label="Toggle Mobile Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <BrandLogo
              variant="admin"
              size="md"
              onClick={() => setAdminTab('dashboard')}
            />

            <div className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-[#006B35] dark:text-emerald-300 text-xs font-semibold border border-emerald-200/80 dark:border-emerald-800/60 whitespace-nowrap shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400" />
              <span>{isBn ? 'অ্যাডমিন কন্ট্রোল প্যানেল' : 'Admin Control Panel'}</span>
            </div>
          </div>

          {/* Right: Clock, Online Status, Theme Toggle, Language Switcher, Customer View, Avatar */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Live BST Clock */}
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
              <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{isBn ? toBengaliDigits(currentTimeStr) : currentTimeStr}</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500">BST</span>
            </div>

            {/* Online / Offline status */}
            <button
              type="button"
              onClick={toggleStatus}
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                adminProfile.status === 'Online'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-800/70'
                  : 'bg-slate-100 dark:bg-[#1a271e] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#27392c]'
              }`}
              title={isBn ? 'অনলাইন/অফলাইন স্ট্যাটাস পরিবর্তন করুন' : 'Toggle Online/Offline status'}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  adminProfile.status === 'Online' ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              <span>{adminProfile.status}</span>
            </button>

            {/* Theme Toggle Button (Independent Admin Light/Dark Mode) */}
            <button
              type="button"
              onClick={toggleAdminTheme}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border border-slate-300 dark:border-emerald-800/70 hover:border-[#007A3D] dark:hover:border-emerald-500 text-slate-800 dark:text-slate-100 transition-colors bg-white dark:bg-[#1a271e] shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
              title={
                adminTheme === 'dark'
                  ? isBn ? 'লাইট মোড করুন' : 'Switch to Light Mode'
                  : isBn ? 'ডার্ক মোড করুন' : 'Switch to Dark Mode'
              }
              aria-label={adminTheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {adminTheme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="font-bold text-amber-400">{isBn ? 'লাইট' : 'Light'}</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="font-bold text-slate-700">{isBn ? 'ডার্ক' : 'Dark'}</span>
                </>
              )}
            </button>

            {/* Language Switcher Button (Independent Admin Language) */}
            <button
              type="button"
              onClick={toggleAdminLanguage}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border border-[#007A3D]/40 dark:border-emerald-700/60 text-slate-800 dark:text-slate-100 hover:border-[#007A3D] hover:text-[#007A3D] dark:hover:text-emerald-400 transition-colors bg-white dark:bg-[#1a271e] shadow-2xs cursor-pointer whitespace-nowrap shrink-0"
              title={isBn ? 'ভাষা পরিবর্তন করুন (English)' : 'Switch Language (বাংলা)'}
              aria-label="Toggle Admin Language"
            >
              <Globe className="w-3.5 h-3.5 text-[#007A3D] dark:text-emerald-400" />
              <span className="font-bold">{isBn ? 'বাংলা' : 'English'}</span>
            </button>

            {/* Switch to Customer Storefront button */}
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.history.pushState(null, '', '/');
                }
                navigateTo('home');
              }}
              className="px-2.5 sm:px-3.5 py-1.5 bg-[#006B35] hover:bg-[#005229] text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title={isBn ? 'গ্রাহক মার্কেটপ্লেসে ফিরুন' : 'Return to Customer Marketplace'}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isBn ? 'কাস্টমার ভিউ' : 'Storefront'}
              </span>
            </button>

            {/* Admin Avatar */}
            <button
              type="button"
              onClick={() => setAdminTab('profile')}
              className="flex items-center gap-2 pl-1.5 sm:pl-2 border-l border-slate-200 dark:border-[#27392c] cursor-pointer group shrink-0 text-left"
              title={isBn ? 'অ্যাডমিন প্রোফাইল' : 'Admin Profile'}
            >
              <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-emerald-500 shadow-xs bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center">
                {adminProfile.avatar ? (
                  <img
                    src={adminProfile.avatar}
                    alt={adminProfile.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span className="text-xs font-bold text-[#006B35] dark:text-emerald-300">
                    {(adminProfile.name || 'A').charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="hidden xl:block">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#006B35] dark:group-hover:text-emerald-400 transition-colors leading-tight">
                  {adminProfile.name}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                  {adminProfile.role}
                </p>
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN ADMIN BODY WITH SIDEBAR & CONTENT */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 flex gap-6">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] rounded-2xl p-3 shadow-xs transition-all duration-200 self-start sticky top-20 ${
            isSidebarCollapsed ? 'w-20' : 'w-64'
          }`}
        >
          {/* Sidebar Collapse Toggle */}
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100 dark:border-[#27392c] px-2">
            {!isSidebarCollapsed && (
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {isBn ? 'নেভিগেশন মেনু' : 'Navigation'}
              </span>
            )}
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1a271e] transition-colors cursor-pointer ml-auto"
              title={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {isSidebarCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Navigation Items */}
          <nav className="space-y-1 overflow-y-auto max-h-[calc(100vh-160px)] pr-1">
            {menuItems.map((item) => {
              const isActive = adminTab === item.id;
              const Icon = item.icon;
              const badgeVal = item.badge ? item.badge() : null;
              const primaryLabel = isBn ? item.labelBn : item.labelEn;
              const secondaryLabel = isBn ? item.labelEn : item.labelBn;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMenuClick(item)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-xs font-bold transition-colors text-left group cursor-pointer ${
                    isActive
                      ? 'bg-[#006B35] text-white shadow-xs'
                      : item.id === 'logout'
                      ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-[#1a271e] hover:text-[#006B35] dark:hover:text-emerald-400'
                  } ${isSidebarCollapsed ? 'justify-center px-2' : ''}`}
                  title={`${item.labelBn} (${item.labelEn})`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? 'text-white'
                        : item.id === 'logout'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-500 dark:text-slate-400 group-hover:text-[#006B35] dark:group-hover:text-emerald-400'
                    }`}
                  />
                  {!isSidebarCollapsed && (
                    <>
                      <div className="flex-1 min-w-0">
                        <span className="block truncate">{primaryLabel}</span>
                        <span
                          className={`block text-[10px] font-normal truncate ${
                            isActive
                              ? 'text-emerald-100'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {secondaryLabel}
                        </span>
                      </div>
                      {badgeVal !== null && (
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-md font-bold tabular-nums shrink-0 ${
                            isActive
                              ? 'bg-white text-[#006B35]'
                              : item.badgeColor || 'bg-slate-100 dark:bg-[#1a271e] text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {typeof badgeVal === 'number' ? formatLocalizedNumber(badgeVal, adminLanguage) : badgeVal}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Dynamic Admin Page Container */}
        <main className="flex-1 min-w-0 pb-32 sm:pb-12 viewport-padding-safe space-y-6">
          <BrandingBanner variant="compact" />

          {/* Back Navigation Bar present on every Admin Dashboard page */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#27392c] rounded-2xl px-3.5 py-2.5 shadow-2xs">
            {adminTab !== 'dashboard' ? (
              <button
                type="button"
                onClick={() => {
                  setAdminTab('dashboard');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1a271e] hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-slate-700 dark:text-slate-200 hover:text-[#006B35] dark:hover:text-emerald-300 border border-slate-200 dark:border-[#27392c] text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isBn ? 'ড্যাশবোর্ড হোমে ফিরে যান' : 'Back to Dashboard Home'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', '/');
                  }
                  navigateTo('home');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-[#006B35] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-bold transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isBn ? 'কাস্টমার হোম পেজে ফিরুন' : 'Back to Storefront Home'}</span>
              </button>
            )}

            {adminTab !== 'dashboard' && (
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', '/');
                  }
                  navigateTo('home');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-[#006B35] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-bold transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>{isBn ? 'কাস্টমার হোম পেজ' : 'Storefront Home'}</span>
              </button>
            )}
          </div>

          {children}
        </main>
      </div>

      {/* 3. MOBILE SLIDE-OUT DRAWER */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileMenuOpen(false)}
          />

          <div className="fixed inset-y-0 left-0 max-w-xs w-full bg-white dark:bg-[#141f17] shadow-2xl flex flex-col z-50 border-r border-slate-200 dark:border-[#27392c]">
            <div className="p-4 bg-[#006B35] text-white flex items-center justify-between">
              <BrandLogo
                variant="admin"
                size="sm"
                onClick={() => {
                  setAdminTab('dashboard');
                  setIsMobileMenuOpen(false);
                }}
              />
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close Menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-100 dark:border-[#27392c] flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                {adminProfile.name} ({adminProfile.role})
              </span>
              <button
                type="button"
                onClick={toggleStatus}
                className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold shrink-0"
              >
                {adminProfile.status}
              </button>
            </div>

            {/* Quick Theme & Language Row inside Mobile Drawer as well */}
            <div className="px-3 py-2 border-b border-slate-100 dark:border-[#27392c] flex items-center gap-2">
              <button
                type="button"
                onClick={toggleAdminTheme}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-[#27392c] bg-slate-50 dark:bg-[#1a271e] text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                {adminTheme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isBn ? 'লাইট মোড' : 'Light Mode'}</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-indigo-600" />
                    <span>{isBn ? 'ডার্ক মোড' : 'Dark Mode'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={toggleAdminLanguage}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-[#27392c] bg-slate-50 dark:bg-[#1a271e] text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-[#006B35] dark:text-emerald-400" />
                <span>{isBn ? 'English' : 'বাংলা'}</span>
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {menuItems.map((item) => {
                const isActive = adminTab === item.id;
                const Icon = item.icon;
                const badgeVal = item.badge ? item.badge() : null;
                const primaryLabel = isBn ? item.labelBn : item.labelEn;
                const secondaryLabel = isBn ? item.labelEn : item.labelBn;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleMenuClick(item)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl text-xs font-bold text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#006B35] text-white shadow-xs'
                        : item.id === 'logout'
                        ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-[#1a271e]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <div className="truncate">
                        <span className="block truncate">{primaryLabel}</span>
                        <span
                          className={`block text-[10px] font-normal truncate ${
                            isActive ? 'text-emerald-100' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {secondaryLabel}
                        </span>
                      </div>
                    </div>
                    {badgeVal !== null && (
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-md font-bold tabular-nums ml-2 ${
                          isActive
                            ? 'bg-white text-[#006B35]'
                            : item.badgeColor || 'bg-slate-100 dark:bg-[#1a271e] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {typeof badgeVal === 'number' ? formatLocalizedNumber(badgeVal, adminLanguage) : badgeVal}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-slate-100 dark:border-[#27392c]">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.history.pushState(null, '', '/');
                  }
                  navigateTo('home');
                  setIsMobileMenuOpen(false);
                }}
                className="w-full py-2.5 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-[#006B35] dark:text-emerald-300 text-xs font-bold rounded-xl transition-colors border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center gap-2 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{isBn ? 'গ্রাহক প্যানেলে ফিরে যান' : 'Return to Storefront'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. FIXED BOTTOM NAVIGATION BAR FOR MOBILE */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#141f17] border-t border-slate-200 dark:border-[#27392c] py-2 px-3 shadow-lg flex items-center justify-around transition-colors">
        <button
          type="button"
          onClick={() => setAdminTab('dashboard')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold transition-colors cursor-pointer ${
            adminTab === 'dashboard'
              ? 'text-[#006B35] dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>{isBn ? 'ড্যাশবোর্ড' : 'Home'}</span>
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('products')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold transition-colors cursor-pointer ${
            adminTab === 'products'
              ? 'text-[#006B35] dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Package className="w-5 h-5" />
          <span>{isBn ? 'পণ্য' : 'Products'}</span>
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('orders')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold transition-colors relative cursor-pointer ${
            adminTab === 'orders'
              ? 'text-[#006B35] dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <ShoppingCart className="w-5 h-5" />
          <span>{isBn ? 'অর্ডার' : 'Orders'}</span>
          {pendingOrdersCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[9px] min-w-[1rem] h-4 px-1 rounded-full flex items-center justify-center font-bold tabular-nums">
              {formatLocalizedNumber(pendingOrdersCount, adminLanguage)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('customers')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold transition-colors cursor-pointer ${
            adminTab === 'customers'
              ? 'text-[#006B35] dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Users className="w-5 h-5" />
          <span>{isBn ? 'গ্রাহক' : 'Customers'}</span>
        </button>

        <button
          type="button"
          onClick={() => setAdminTab('profile')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold transition-colors cursor-pointer ${
            adminTab === 'profile'
              ? 'text-[#006B35] dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <UserCheck className="w-5 h-5" />
          <span>{isBn ? 'প্রোফাইল' : 'Profile'}</span>
        </button>
      </nav>

      {/* 5. LOGOUT CONFIRMATION MODAL */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-[#141f17] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 dark:border-[#27392c] space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60">
                <LogOut className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                  {isBn ? 'অ্যাডমিন লগআউট' : 'Admin Logout'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isBn ? 'সুরক্ষিত সেশন সমাপ্ত করুন' : 'End secure admin session'}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isBn
                ? 'আপনি কি নিশ্চিত যে অ্যাডমিন কন্ট্রোল প্যানেল থেকে লগআউট করতে চান? পুনরায় প্রবেশ করতে বৈধ অ্যাডমিন প্রমাণপত্র লাগবে।'
                : 'Are you sure you want to log out from the admin control panel? Valid credentials will be required to sign back in.'}
            </p>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutModal(false)}
                className="w-1/2 py-2.5 border border-slate-300 dark:border-[#2e4334] text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-[#1a271e] transition-colors cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowLogoutModal(false);
                  logoutAdmin();
                }}
                className="w-1/2 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                {isBn ? 'হ্যাঁ, লগআউট' : 'Yes, Logout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
