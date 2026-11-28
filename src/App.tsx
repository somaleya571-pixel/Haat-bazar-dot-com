import React, { useState, useEffect } from 'react';
import { ShopProvider, useShop } from './context/ShopContext';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { NavigationDrawer } from './components/NavigationDrawer';
import { BrandLogo } from './components/BrandLogo';
import { BrandingBanner } from './components/BrandingBanner';

// Customer Pages
import { HomePage } from './pages/HomePage';
import { CategoriesPage } from './pages/CategoriesPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { WishlistPage } from './pages/WishlistPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { DeliveryAddressPage } from './pages/DeliveryAddressPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { MyOrdersPage } from './pages/MyOrdersPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { CustomerProfilePage } from './pages/CustomerProfilePage';
import { ReturnsRefundsPage } from './pages/ReturnsRefundsPage';
import { ProductReviewsPage } from './pages/ProductReviewsPage';
import { CustomerServicePage } from './pages/CustomerServicePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { HelpCenterPage } from './pages/HelpCenterPage';
import { PrivacyPolicyTermsPage } from './pages/PrivacyPolicyTermsPage';
import { WelcomeRegisterPage } from './pages/WelcomeRegisterPage';

// Admin Panel
import { AdminDashboardPage } from './pages/AdminDashboardPage';

// Footer component for Customer Storefront
import {
  Phone,
  BellRing,
  CheckCircle2,
  MessageCircle,
  Truck,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const Footer: React.FC = () => {
  const { navigateTo, officialContact } = useShop();

  return (
    <footer className="bg-white dark:bg-[#141f17] border-t border-gray-200 dark:border-gray-800 mt-12 mb-16 text-xs text-gray-600 dark:text-gray-400">
      <div className="max-w-7xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Brand: Replaceable Logo Component */}
        <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
          <div className="cursor-pointer" onClick={() => navigateTo('home')}>
            <BrandLogo size="md" showSlogan={false} />
          </div>
          <div className="text-[11px] text-gray-500">
            <p>দেশীয় পণ্য গ্রহণ করুন, নিজের স্বাস্থ্য ও পরিবারকে সুস্থ রাখুন।</p>
            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-[#006B35] font-bold mt-0.5">
              <Phone className="w-3.5 h-3.5" />
              <a href={`tel:${officialContact.hotline.replace(/\s+/g, '')}`} className="hover:underline">
                হটলাইন: {officialContact.hotline}
              </a>
            </div>
          </div>
        </div>

        {/* Legal & Policy links */}
        <div className="flex flex-wrap items-center justify-center gap-4 text-gray-500 text-[11px]">
          <button onClick={() => navigateTo('privacy-terms')} className="hover:text-[#006B35]">
            গোপনীয়তা নীতি (Privacy Policy)
          </button>
          <span>•</span>
          <button onClick={() => navigateTo('privacy-terms')} className="hover:text-[#006B35]">
            শর্তাবলী (Terms & Conditions)
          </button>
          <span>•</span>
          <span className="text-gray-400">© 2026 Haat Bazar. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
};

const MainContent: React.FC = () => {
  const {
    currentPage,
    navigateTo,
    toastMessage,
    customerLanguage,
    orderDispatchAlert,
    dismissOrderDispatchAlert,
  } = useShop();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDispatchAlertExpanded, setIsDispatchAlertExpanded] = useState(true);

  // Sync /owner path with admin page
  useEffect(() => {
    const handleLocationChange = () => {
      const pathname = window.location.pathname;
      const hash = window.location.hash;
      const isOwnerPath = pathname === '/owner' || pathname.startsWith('/owner/') || hash === '#/owner';
      if (isOwnerPath && currentPage !== 'admin-dashboard') {
        navigateTo('admin-dashboard');
      } else if (!isOwnerPath && currentPage === 'admin-dashboard') {
        navigateTo('home');
      }
    };

    handleLocationChange();
    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, [currentPage, navigateTo]);

  // When viewing Admin / Owner Portal, render full screen Admin Panel
  if (currentPage === 'admin-dashboard') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0c140f] text-[#17231B] dark:text-slate-100 transition-colors">
        <AdminDashboardPage />
        {/* Interactive Toast Notifications */}
        {toastMessage && (
          <div className="fixed top-14 left-1/2 -translate-y-1/2 -translate-x-1/2 z-50 bg-[#17231B] dark:bg-emerald-950 border border-emerald-800/60 text-white px-4 py-2.5 rounded-2xl shadow-xl text-xs font-semibold flex items-center gap-2 backdrop-blur-xs animate-in fade-in slide-in-from-top-2 duration-200">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    );
  }

  // Router for Storefront Pages
  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'home':
        return <HomePage />;
      case 'categories':
        return <CategoriesPage />;
      case 'search':
        return <SearchResultsPage />;
      case 'product-details':
        return <ProductDetailsPage />;
      case 'wishlist':
        return <WishlistPage />;
      case 'cart':
        return <CartPage />;
      case 'checkout':
        return <CheckoutPage />;
      case 'delivery-address':
        return <DeliveryAddressPage />;
      case 'order-confirmation':
        return <OrderConfirmationPage />;
      case 'my-orders':
        return <MyOrdersPage />;
      case 'order-tracking':
        return <OrderTrackingPage />;
      case 'profile':
        return <CustomerProfilePage />;
      case 'returns':
        return <ReturnsRefundsPage />;
      case 'reviews':
        return <ProductReviewsPage />;
      case 'customer-service':
        return <CustomerServicePage />;
      case 'notifications':
        return <NotificationsPage />;
      case 'help-center':
        return <HelpCenterPage />;
      case 'privacy-terms':
        return <PrivacyPolicyTermsPage />;
      case 'welcome-register':
        return <CustomerProfilePage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf8] dark:bg-[#0c140f] text-gray-900 dark:text-gray-100 transition-colors">
      {/* Header with Hotline, Logo, Search, Menu */}
      <Header onOpenDrawer={() => setIsDrawerOpen(true)} />

      {/* Main Page Content with Mobile Viewport Safety & Professional Branding Banner across all main pages */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-28 sm:pb-12 viewport-padding-safe">
        <BrandingBanner variant={currentPage === 'home' ? 'hero' : 'compact'} />
        {renderCurrentPage()}
      </main>

      {/* Footer */}
      <Footer />

      {/* Fixed 5-Item Bottom Navigation */}
      <BottomNav />

      {/* 18-Page Navigation Drawer */}
      <NavigationDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />

      {/* Interactive Toggleable On-Screen Order Notification Banner (WhatsApp + Fallback) */}
      {orderDispatchAlert && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 sm:bottom-5 right-3 sm:right-5 left-3 sm:left-auto sm:w-[420px] z-50 bg-white dark:bg-[#141f17] border border-slate-200 dark:border-[#2e4334] rounded-2xl shadow-2xl overflow-hidden"
        >
          <div className="px-4 py-3 bg-[#007A3D] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {orderDispatchAlert.deliveredVia === 'whatsapp' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-200" />
              ) : (
                <BellRing className="w-4 h-4 shrink-0 text-amber-200" />
              )}
              <span className="text-xs font-bold truncate">
                {orderDispatchAlert.deliveredVia === 'whatsapp'
                  ? customerLanguage === 'bn'
                    ? `হোয়াটসঅ্যাপে অর্ডার আপডেট পাঠানো হয়েছে (${orderDispatchAlert.orderId})`
                    : `WhatsApp Order Update Sent (${orderDispatchAlert.orderId})`
                  : customerLanguage === 'bn'
                  ? `অর্ডার নোটিফিকেশন (${orderDispatchAlert.orderId})`
                  : `Order Notification (${orderDispatchAlert.orderId})`}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsDispatchAlertExpanded((prev) => !prev)}
                className="p-1 rounded-lg hover:bg-white/20 text-white cursor-pointer"
                aria-label={isDispatchAlertExpanded ? 'Collapse notification' : 'Expand notification'}
              >
                {isDispatchAlertExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={dismissOrderDispatchAlert}
                className="p-1 rounded-lg hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {isDispatchAlertExpanded && (
            <div className="p-4 space-y-3 text-xs">
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                {customerLanguage === 'bn'
                  ? orderDispatchAlert.reasonBn
                  : orderDispatchAlert.reasonEn}
              </p>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#1a271e] border border-slate-200 dark:border-[#27392c] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">
                    {customerLanguage === 'bn' ? 'সম্ভাব্য ডেলিভারি:' : 'Estimated Delivery:'}
                  </span>
                  <span className="font-bold text-[#007A3D] dark:text-emerald-400">
                    {customerLanguage === 'bn'
                      ? orderDispatchAlert.estimatedDeliveryBn
                      : orderDispatchAlert.estimatedDeliveryEn}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">
                    {customerLanguage === 'bn' ? 'মোট মূল্য:' : 'Total Amount:'}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    ৳{orderDispatchAlert.totalAmount.toLocaleString()}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/70 dark:border-[#27392c] line-clamp-2">
                  {orderDispatchAlert.itemsSummary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigateTo('order-tracking', { orderId: orderDispatchAlert.orderId });
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#007A3D] hover:bg-[#006030] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>{customerLanguage === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Order'}</span>
                </button>

                {orderDispatchAlert.whatsappDeepLink && (
                  <a
                    href={orderDispatchAlert.whatsappDeepLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-3 rounded-xl border border-emerald-600/40 dark:border-emerald-700 text-[#007A3D] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{customerLanguage === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Interactive Toast Notifications */}
      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-[#17231B] text-white px-4 py-2.5 rounded-2xl shadow-xl text-xs font-semibold flex items-center gap-2 backdrop-blur-xs animate-in fade-in slide-in-from-top-2 duration-200">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ShopProvider>
      <MainContent />
    </ShopProvider>
  );
}
