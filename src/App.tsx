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
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { SavedItemsPage } from './pages/SavedItemsPage';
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
import { Phone, Mail } from 'lucide-react';
import { toBengaliDigits } from './utils/pricing';

const Footer: React.FC = () => {
  const { navigateTo, officialContact, websiteSettings, language } = useShop();
  const isBn = language === 'bn';

  return (
    <footer className="bg-white dark:bg-[#141f17] border-t border-gray-200 dark:border-[#27392c] mt-12 mb-16 text-xs text-gray-600 dark:text-gray-400 transition-colors">
      <div className="max-w-7xl mx-auto px-4 py-6 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Brand: Replaceable Logo Component */}
        <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
          <div className="cursor-pointer" onClick={() => navigateTo('home')}>
            <BrandLogo size="md" showSlogan={false} />
          </div>
          <div className="text-[11px] text-gray-500 dark:text-slate-400 space-y-0.5">
            <p>
              {isBn
                ? 'দেশীয় পণ্য গ্রহণ করুন, নিজের স্বাস্থ্য ও পরিবারকে সুস্থ রাখুন।'
                : 'Choose pure local groceries for a healthier family.'}
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-[#006B35] dark:text-emerald-400 font-bold">
              <a
                href={`tel:${officialContact.hotline.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1 hover:underline tabular-nums"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>
                  {isBn ? 'হটলাইন:' : 'Hotline:'}{' '}
                  {isBn ? toBengaliDigits(officialContact.hotline) : officialContact.hotline}
                </span>
              </a>
              <a
                href={`mailto:${officialContact.email}`}
                className="inline-flex items-center gap-1 hover:underline font-mono text-[11px]"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{officialContact.email}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Customer Links & Live Copyright Notice */}
        <div className="flex flex-col items-center md:items-end gap-2">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-gray-500 dark:text-slate-400 text-[11px]">
            <button onClick={() => navigateTo('order-tracking')} className="hover:text-[#006B35] dark:hover:text-emerald-400 cursor-pointer">
              {isBn ? 'অর্ডার ট্র্যাক' : 'Track Order'}
            </button>
            <span>•</span>
            <button onClick={() => navigateTo('returns')} className="hover:text-[#006B35] dark:hover:text-emerald-400 cursor-pointer">
              {isBn ? 'রিটার্ন ও রিফান্ড' : 'Returns'}
            </button>
            <span>•</span>
            <button onClick={() => navigateTo('help-center')} className="hover:text-[#006B35] dark:hover:text-emerald-400 cursor-pointer">
              {isBn ? 'সহায়তা কেন্দ্র' : 'Help Center'}
            </button>
            <span>•</span>
            <button onClick={() => navigateTo('customer-service')} className="hover:text-[#006B35] dark:hover:text-emerald-400 cursor-pointer">
              {isBn ? 'কাস্টমার সাপোর্ট' : 'Support'}
            </button>
            <span>•</span>
            <button onClick={() => navigateTo('privacy-terms')} className="hover:text-[#006B35] dark:hover:text-emerald-400 cursor-pointer">
              {isBn ? 'নীতিমালা ও শর্তাবলী' : 'Privacy & Terms'}
            </button>
          </div>
          <span className="text-gray-400 dark:text-slate-500 text-[11px] text-center md:text-right">
            {websiteSettings.footerNotice || '© 2026 Haat Bazar. All rights reserved.'}
          </span>
        </div>
      </div>
    </footer>
  );
};

const MainContent: React.FC = () => {
  const { currentPage, navigateTo, toastMessage } = useShop();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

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
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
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
      case 'product-details':
        return <ProductDetailsPage />;
      case 'saved-items':
        return <SavedItemsPage />;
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
        <BrandingBanner
          variant={currentPage === 'home' ? 'hero' : 'compact'}
          showBackButton={currentPage !== 'home'}
        />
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
