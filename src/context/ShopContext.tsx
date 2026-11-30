import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  PageId,
  AdminMenuTab,
  AdminRole,
  Product,
  CartItem,
  Order,
  OrderStatus,
  ReturnRequest,
  ProductReview,
  AppNotification,
  CustomerInfo,
  OfficialContactInfo,
  CourierService,
  Seller,
  Coupon,
  SupportTicket,
  ActivityLog,
  PaymentSettings,
  WebsiteSettings,
  AdminProfile,
} from '../types';
import {
  INITIAL_PRODUCTS,
  INITIAL_ORDERS,
  INITIAL_CUSTOMER,
  INITIAL_REVIEWS,
  INITIAL_NOTIFICATIONS,
  INITIAL_RETURNS,
  INITIAL_COURIERS,
  INITIAL_SELLERS,
  INITIAL_COUPONS,
  INITIAL_SUPPORT_TICKETS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_PAYMENT_SETTINGS,
  INITIAL_WEBSITE_SETTINGS,
  INITIAL_ADMIN_PROFILE,
  INITIAL_CUSTOMERS_LIST,
} from '../data/mockData';
import {
  calculateEffectivePrice,
  calculateCourierDeliveryCharge,
  formatCurrency,
  formatLocalizedNumber,
  isProductExpired,
} from '../utils/pricing';
import {
  sanitizeBengaliName,
  sanitizeEnglishName,
} from '../utils/productValidation';
import { generateOrderId, getOrderCancellationStatus } from '../utils/order';
import {
  OwnerActiveSession,
  OWNER_SESSION_STORAGE_KEY,
  OWNER_SESSION_CHANNEL,
  verifyAdminCredentials,
  createOwnerSession,
  checkSessionConflict,
  isSessionActiveAndValid,
  MASTER_ADMIN_PASSWORD,
} from '../utils/session';
import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  setDoc,
  deleteDoc,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError, sanitizeForFirestore } from '../lib/firebase';
import { safeStorage } from '../utils/safeStorage';
import {
  collectOrphanProductUrls,
  collectOrphanUrlsOnProductUpdate,
  deleteMediaAssetsForUrls,
  purgeProductReviews,
  purgeProductActivityLogs,
  getCustomerUploadedMediaUrls,
  recordCustomerUploadedMediaUrl,
  clearCustomerUploadedMediaUrls,
} from '../utils/mediaCleanup';
import {
  StoredCustomerInfo,
  normalizeCustomerPhone,
  isRealCustomerId,
  doesCustomerMatch,
  upsertCustomerProfile,
  mergeRemoteCustomersWithLocal,
  reconcileCustomersWithServer,
  filterOrdersForCustomer,
  filterTicketsForCustomer,
} from '../utils/customerSync';


export const DEFAULT_OFFICIAL_CONTACT: OfficialContactInfo = {
  hotline: '+880 1604-050631',
  phone: '+880 1604-050631',
  email: 'official@haatbazar.com',
  gmail: 'haatbazar.official@gmail.com',
  supportHours: 'সকাল ৮:০০টা - রাত ১১:০০টা (প্রতিদিন)',
  officeAddress: 'বাড়ি #৪২, রোড #০৭, সেক্টর #৩, উত্তরা মডেল টাউন, ঢাকা-১২৩০, বাংলাদেশ।',
  tradeLicense: 'TRAD/DNCC/029182/2024',
  ecabNo: 'e-CAB/M-4921',
};

const LEGACY_BANNER_PATH = '/assets/aistudio/Bangladeshi_Marketplace_Grocery_Banner_af4d101b.png';
const LEGACY_DEMO_ORDER_IDS = new Set(['HB-2026-92841', 'HB-2026-88124']);
const LEGACY_DEMO_CUSTOMER_IDS = new Set(['CUST-001', 'CUST-002', 'CUST-003', 'CUST-004', 'CUST-005']);
const LEGACY_DEMO_SELLER_IDS = new Set(['seller-01', 'seller-02', 'seller-03', 'seller-04', 'seller-05']);
const LEGACY_DEMO_TICKET_IDS = new Set(['TCK-2026-001', 'TCK-2026-002', 'TCK-2026-003']);
const LEGACY_DEMO_LOG_IDS = new Set(['LOG-1088', 'LOG-1089', 'LOG-1090', 'LOG-1091', 'LOG-1092']);
const LEGACY_DEMO_RETURN_IDS = new Set(['RET-8921']);
const LEGACY_DEMO_REVIEW_IDS = new Set(['rev-1', 'rev-2', 'rev-3', 'rev-4']);

function sanitizeOfficialContact(raw: Partial<OfficialContactInfo> | undefined): OfficialContactInfo {
  const merged = { ...DEFAULT_OFFICIAL_CONTACT, ...(raw || {}) };
  return {
    ...merged,
    hotline:
      !merged.hotline || merged.hotline === '+880 1700-123456' || merged.hotline === '01700-123456'
        ? DEFAULT_OFFICIAL_CONTACT.hotline
        : merged.hotline,
    phone:
      !merged.phone || merged.phone === '+880 1700-123456' || merged.phone === '01700-123456'
        ? DEFAULT_OFFICIAL_CONTACT.phone
        : merged.phone,
  };
}

function sanitizeWebsiteSettings(raw: Partial<WebsiteSettings> | undefined): WebsiteSettings {
  const merged = { ...INITIAL_WEBSITE_SETTINGS, ...(raw || {}) };
  return {
    ...merged,
    logoUrl:
      !merged.logoUrl || merged.logoUrl === LEGACY_BANNER_PATH
        ? INITIAL_WEBSITE_SETTINGS.logoUrl
        : merged.logoUrl,
    heroBannerUrl:
      !merged.heroBannerUrl || merged.heroBannerUrl === LEGACY_BANNER_PATH
        ? INITIAL_WEBSITE_SETTINGS.heroBannerUrl
        : merged.heroBannerUrl,
    freeDeliveryEnabled:
      raw?.freeDeliveryEnabled !== undefined
        ? Boolean(raw.freeDeliveryEnabled)
        : INITIAL_WEBSITE_SETTINGS.freeDeliveryEnabled,
    orderCancellationHours:
      typeof raw?.orderCancellationHours === 'number' && Number.isFinite(raw.orderCancellationHours)
        ? raw.orderCancellationHours
        : INITIAL_WEBSITE_SETTINGS.orderCancellationHours,
  };
}

function sanitizePaymentSettings(raw: Partial<PaymentSettings> | undefined): PaymentSettings {
  const merged = { ...INITIAL_PAYMENT_SETTINGS, ...(raw || {}) };
  const isLegacyBkash = merged.bKashNumber === '01700-123456';
  const isLegacyNagad = merged.nagadNumber === '01700-123456';
  return {
    ...merged,
    bKashNumber: isLegacyBkash ? INITIAL_PAYMENT_SETTINGS.bKashNumber : merged.bKashNumber,
    bKashType: isLegacyBkash ? INITIAL_PAYMENT_SETTINGS.bKashType : merged.bKashType,
    bKashInstructions: isLegacyBkash
      ? INITIAL_PAYMENT_SETTINGS.bKashInstructions
      : merged.bKashInstructions,
    nagadNumber: isLegacyNagad ? INITIAL_PAYMENT_SETTINGS.nagadNumber : merged.nagadNumber,
    nagadType: isLegacyNagad ? INITIAL_PAYMENT_SETTINGS.nagadType : merged.nagadType,
    nagadInstructions: isLegacyNagad
      ? INITIAL_PAYMENT_SETTINGS.nagadInstructions
      : merged.nagadInstructions,
    rocketNumber: merged.rocketNumber === '01700-123456-7' ? '' : merged.rocketNumber,
  };
}

const INITIAL_PRODUCT_BY_ID = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
function isLegacyUnsplashDemoProduct(product: Product): boolean {
  return (
    INITIAL_PRODUCT_BY_ID.has(product.id) &&
    typeof product.image === 'string' &&
    product.image.includes('images.unsplash.com')
  );
}

interface CartTotalsType {
  subtotal: number;
  deliveryCharge: number;
  couponDiscount: number;
  total: number;
  qualifiesForFreeDelivery: boolean;
  freeDeliveryEnabled: boolean;
  freeDeliveryThreshold: number;
  allItemsFreeDelivery: boolean;
  hasProductFreeDelivery: boolean;
  selectedCourierName: string;
  shippingZoneLabelBn: string;
  shippingZoneLabelEn: string;
}

interface ShopContextType {
  currentPage: PageId;
  pageParams: Record<string, any>;
  navigateTo: (page: PageId, params?: Record<string, any>) => void;
  language: 'bn' | 'en';
  setLanguage: (lang: 'bn' | 'en') => void;
  toggleLanguage: () => void;
  customerLanguage: 'bn' | 'en';
  setCustomerLanguage: (lang: 'bn' | 'en') => void;
  toggleCustomerLanguage: () => void;
  adminLanguage: 'bn' | 'en';
  setAdminLanguage: (lang: 'bn' | 'en') => void;
  toggleAdminLanguage: () => void;

  // Theme: Bright Mode / Dark Mode (independent per surface)
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  customerTheme: 'light' | 'dark';
  setCustomerTheme: (theme: 'light' | 'dark') => void;
  toggleCustomerTheme: () => void;
  adminTheme: 'light' | 'dark';
  setAdminTheme: (theme: 'light' | 'dark') => void;
  toggleAdminTheme: () => void;

  // Products
  products: Product[];
  updateProduct: (updated: Product) => void;
  addProduct: (product: Product) => void;
  deleteProduct: (productId: string) => void;

  // Cart
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  cartTotals: CartTotalsType;

  // Couriers & Delivery Selection
  couriers: CourierService[];
  selectedCourierId: string;
  setSelectedCourierId: (id: string) => void;
  updateCourier: (updated: CourierService) => void;
  addCourier: (courier: CourierService) => void;
  deleteCourier: (id: string) => void;
  toggleCourierStatus: (id: string) => void;

  // Saved Items
  savedItems: string[];
  toggleSavedItem: (productId: string) => void;
  isInSavedItems: (productId: string) => boolean;
  moveToCartFromSavedItems: (productId: string) => void;
  moveAllToCartFromSavedItems: (productIds?: string[]) => void;

  // Orders
  orders: Order[];
  placeOrder: (orderData: Omit<Order, 'id' | 'date' | 'status' | 'trackingHistory'>) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus, note?: string) => void;
  assignOrderCourier: (orderId: string, courierId: string, courierName: string, trackingCode?: string) => void;
  updateOrderPaymentStatus: (orderId: string, status: Order['paymentStatus']) => void;
  deleteOrder: (orderId: string) => void;
  deleteCancelledOrders: () => number;
  cancelCustomerOrder: (orderId: string, reason?: string) => boolean;
  deleteCustomerOrder: (orderId: string) => boolean;
  getOrderById: (orderId: string) => Order | undefined;

  // Customers
  customer: CustomerInfo;
  updateCustomerProfile: (updated: Partial<CustomerInfo>) => void;
  saveVerifiedCustomerProfile: (profileData: CustomerInfo) => { success: boolean; customer: CustomerInfo; message: string };
  customersList: CustomerInfo[];
  updateCustomerAccount: (customerId: string, updated: Partial<CustomerInfo>) => void;
  suspendCustomer: (customerId: string) => void;
  cancelCustomer: (customerId: string) => void;
  activateCustomer: (customerId: string) => void;
  deleteCustomer: (customerId: string) => Promise<void>;
  isLoggedIn: boolean;
  login: (phoneOrEmail?: string) => void;
  logout: () => Promise<void>;

  // Sellers
  sellers: Seller[];
  addSeller: (seller: Seller) => void;
  updateSeller: (updated: Seller) => void;
  deleteSeller: (id: string) => void;

  // Coupons & Offers
  coupons: Coupon[];
  activeCoupon: Coupon | null;
  applyCoupon: (code: string) => boolean;
  removeCoupon: () => void;
  addCoupon: (coupon: Coupon) => void;
  updateCoupon: (updated: Coupon) => void;
  deleteCoupon: (id: string) => void;

  // Support & Helpdesk Tickets
  tickets: SupportTicket[];
  createTicket: (ticketData: Omit<SupportTicket, 'id' | 'createdAt' | 'updatedAt' | 'replies'>) => SupportTicket;
  replyToTicket: (ticketId: string, message: string, sender: 'customer' | 'admin') => void;
  deleteTicketReply: (ticketId: string, replyId: string) => void;
  deleteTicket: (ticketId: string) => void;
  updateTicketStatus: (ticketId: string, status: SupportTicket['status']) => void;

  // Activity Logs
  activityLogs: ActivityLog[];
  logActivity: (action: string, module: string, details: string, recordId?: string) => void;

  // Settings & Syncing
  paymentSettings: PaymentSettings;
  updatePaymentSettings: (updated: Partial<PaymentSettings>) => void;
  websiteSettings: WebsiteSettings;
  updateWebsiteSettings: (updated: Partial<WebsiteSettings>) => void;

  // Official Contact Info
  officialContact: OfficialContactInfo;
  updateOfficialContact: (updated: Partial<OfficialContactInfo>) => void;

  // Admin Hub & Profile
  adminTab: AdminMenuTab;
  setAdminTab: (tab: AdminMenuTab) => void;
  adminProfile: AdminProfile;
  updateAdminProfile: (updated: Partial<AdminProfile>) => void;
  isAdminLoggedIn: boolean;
  ownerSession: OwnerActiveSession | null;
  sessionConflictReason: string | null;
  clearSessionConflict: () => void;
  loginAdmin: (email?: string, password?: string, role?: AdminRole) => { success: boolean; error?: string };
  logoutAdmin: () => void;
  validateOwnerSession: () => boolean;
  triggerSimulatedConcurrentSession: () => void;

  // Returns & Reviews
  returns: ReturnRequest[];
  submitReturnRequest: (data: Omit<ReturnRequest, 'id' | 'requestDate' | 'status'>) => void;
  updateReturnStatus: (returnId: string, status: ReturnRequest['status'], comments?: string) => void;
  reviews: ProductReview[];
  submitReview: (productId: string, rating: number, comment: string, reviewerName: string) => void;
  updateReviewStatus: (reviewId: string, status: 'Approved' | 'Pending' | 'Hidden', reply?: string) => void;

  // Notifications
  notifications: AppNotification[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Search, Global Filters & Pull-to-Refresh
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategoryFilter: string;
  setSelectedCategoryFilter: (category: string) => void;
  isRefreshingStore: boolean;
  refreshStoreData: () => Promise<void>;

  // Quick Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation
  const [currentPage, setCurrentPage] = useState<PageId>('home');
  const [pageParams, setPageParams] = useState<Record<string, any>>({});
  const [adminTab, setAdminTab] = useState<AdminMenuTab>('dashboard');
  const [customerLanguage, setCustomerLanguage] = useState<'bn' | 'en'>(() => {
    const saved = safeStorage.getItem('hb_customer_language');
    return saved === 'en' ? 'en' : 'bn';
  });
  const [adminLanguage, setAdminLanguage] = useState<'bn' | 'en'>(() => {
    const saved = safeStorage.getItem('hb_admin_language');
    return saved === 'en' ? 'en' : 'bn';
  });

  useEffect(() => {
    safeStorage.setItem('hb_customer_language', customerLanguage);
  }, [customerLanguage]);

  useEffect(() => {
    safeStorage.setItem('hb_admin_language', adminLanguage);
  }, [adminLanguage]);

  const toggleCustomerLanguage = () => {
    setCustomerLanguage((prev) => (prev === 'bn' ? 'en' : 'bn'));
  };

  const toggleAdminLanguage = () => {
    setAdminLanguage((prev) => (prev === 'bn' ? 'en' : 'bn'));
  };

  const isAdminSurface = currentPage === 'admin-dashboard';
  const language: 'bn' | 'en' = isAdminSurface ? adminLanguage : customerLanguage;
  const setLanguage = (lang: 'bn' | 'en') => {
    if (isAdminSurface) {
      setAdminLanguage(lang);
    } else {
      setCustomerLanguage(lang);
    }
  };
  const toggleLanguage = () => {
    if (isAdminSurface) {
      toggleAdminLanguage();
    } else {
      toggleCustomerLanguage();
    }
  };

  // Remove any obsolete webhook, sheet, or Facebook integration keys from browser storage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const obsoletePrefixes = ['hb_webhook', 'hb_owner_webhook', 'hb_sheet', 'hb_n8n', 'hb_facebook'];
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const key = window.localStorage.key(i);
        if (key && obsoletePrefixes.some((prefix) => key.startsWith(prefix))) {
          window.localStorage.removeItem(key);
        }
      }
    } catch {
      // Ignore storage access errors in restricted webviews
    }
  }, []);

  // Theme: Completely independent Customer Storefront theme vs Admin Dashboard theme
  const [customerTheme, setCustomerTheme] = useState<'light' | 'dark'>(() => {
    const saved = safeStorage.getItem('hb_customer_theme') || safeStorage.getItem('hb_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [adminTheme, setAdminTheme] = useState<'light' | 'dark'>(() => {
    const saved = safeStorage.getItem('hb_admin_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    safeStorage.setItem('hb_customer_theme', customerTheme);
  }, [customerTheme]);

  useEffect(() => {
    safeStorage.setItem('hb_admin_theme', adminTheme);
  }, [adminTheme]);

  const theme: 'light' | 'dark' = isAdminSurface ? adminTheme : customerTheme;

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    if (theme === 'dark') {
      root.classList.add('dark');
      body.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      body.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
  }, [theme]);

  const toggleCustomerTheme = () => {
    setCustomerTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const toggleAdminTheme = () => {
    setAdminTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const setTheme = (nextTheme: 'light' | 'dark') => {
    if (isAdminSurface) {
      setAdminTheme(nextTheme);
    } else {
      setCustomerTheme(nextTheme);
    }
  };

  const toggleTheme = () => {
    if (isAdminSurface) {
      toggleAdminTheme();
    } else {
      toggleCustomerTheme();
    }
  };

  // Search, Filter & Refresh
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [isRefreshingStore, setIsRefreshingStore] = useState<boolean>(false);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Customer Auth
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return safeStorage.getItem('hb_logged_in') !== 'false';
  });

  const login = (phoneOrEmail?: string) => {
    setIsLoggedIn(true);
    safeStorage.setItem('hb_logged_in', 'true');
    if (phoneOrEmail && phoneOrEmail.trim()) {
      setCustomer((prev) => ({
        ...prev,
        phone: phoneOrEmail.includes('@') ? prev.phone : phoneOrEmail,
        email: phoneOrEmail.includes('@') ? phoneOrEmail : prev.email,
        name: prev.name || 'সম্মানিত অতিথি (Guest)',
      }));
    } else {
      setCustomer((prev) => ({
        ...prev,
        name: prev.name || 'সম্মানিত অতিথি (Guest)',
      }));
    }
    showToast(language === 'bn' ? 'সফলভাবে লগইন সম্পন্ন হয়েছে! প্রোফাইল তথ্য পূরণ বা আপডেট করুন।' : 'Logged in successfully! You can now update your profile.');
  };

  // Admin Single-Session Authentication & Enforcement
  const [ownerSession, setOwnerSession] = useState<OwnerActiveSession | null>(() => {
    const saved = safeStorage.getItem(OWNER_SESSION_STORAGE_KEY);
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });

  const [sessionConflictReason, setSessionConflictReason] = useState<string | null>(null);

  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    const saved = safeStorage.getItem(OWNER_SESSION_STORAGE_KEY);
    return Boolean(saved);
  });

  // Cross-Tab & Multi-Device Single Session Enforcement via BroadcastChannel & Storage Event
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(OWNER_SESSION_CHANNEL);
        channel.onmessage = (event) => {
          const data = event.data;
          if (data && data.type === 'NEW_OWNER_SESSION') {
            // A new session has been initiated! If our local session doesn't match, invalidate immediately.
            setOwnerSession((currentLocalSession) => {
              if (currentLocalSession && currentLocalSession.sessionId !== data.sessionId) {
                setIsAdminLoggedIn(false);
                setSessionConflictReason(
                  'আপনার অ্যাকাউন্টে নতুন একটি ডিভাইস বা ব্রাউজার সেশন থেকে লগইন করা হয়েছে। একক-সেশন (Single Session) সুরক্ষা নীতির কারণে এই পূর্ববর্তী সেশনটি স্বয়ংক্রিয়ভাবে বাতিল করা হয়েছে।'
                );
                showToast('⚠️ অন্য উইন্ডো/ডিভাইসে নতুন সেশন শুরু হওয়ায় বর্তমান সেশনটি বাতিল করা হয়েছে!');
                return null;
              }
              return currentLocalSession;
            });
          }
        };
      }
    } catch {
      // BroadcastChannel fallback
    }

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === OWNER_SESSION_STORAGE_KEY) {
        if (!e.newValue) {
          setIsAdminLoggedIn(false);
          setOwnerSession(null);
        } else {
          try {
            const newStoredSession: OwnerActiveSession = JSON.parse(e.newValue);
            setOwnerSession((currentLocalSession) => {
              if (currentLocalSession && currentLocalSession.sessionId !== newStoredSession.sessionId) {
                setIsAdminLoggedIn(false);
                setSessionConflictReason(
                  'অন্য ব্রাউজার উইন্ডো বা ডিভাইস থেকে নতুন সেশন শুরু হয়েছে। একক-সেশন নীতি অনুসারে এই সেশনটি বাতিল করা হলো।'
                );
                showToast('⚠️ সেশন কনফ্লিক্ট: পূর্ববর্তী সেশন বাতিল করা হয়েছে।');
                return null;
              }
              return currentLocalSession;
            });
          } catch {
            // ignore JSON parse error
          }
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);

    // Heartbeat check every 2 seconds to ensure strict single-session validity
    const heartbeatInterval = setInterval(() => {
      setOwnerSession((currentLocalSession) => {
        if (!currentLocalSession) return null;
        const currentRaw = safeStorage.getItem(OWNER_SESSION_STORAGE_KEY);
        const currentStored: OwnerActiveSession | null = currentRaw ? JSON.parse(currentRaw) : null;
        const check = checkSessionConflict(currentLocalSession.sessionId, currentStored);
        if (check.isConflict) {
          setIsAdminLoggedIn(false);
          setSessionConflictReason(check.reason || 'সেশন টার্মিনেট হয়েছে।');
          return null;
        }
        return currentLocalSession;
      });
    }, 2000);

    return () => {
      if (channel) channel.close();
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(heartbeatInterval);
    };
  }, []);

  const loginAdmin = (
    email: string = 'tanzilahammed130@gmail.com',
    password: string = MASTER_ADMIN_PASSWORD,
    role: AdminRole = 'Super Admin'
  ): { success: boolean; error?: string } => {
    const verified = verifyAdminCredentials(email, password);
    if (!verified.success) {
      return { success: false, error: verified.error };
    }

    const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'Desktop Admin Terminal';
    const newSession = createOwnerSession(email, role, verified.name, userAgent);

    // Overwrite storage key with the sole active session
    safeStorage.setItem(OWNER_SESSION_STORAGE_KEY, JSON.stringify(newSession));
    safeStorage.setItem('hb_admin_logged_in', 'true');

    setOwnerSession(newSession);
    setIsAdminLoggedIn(true);
    setSessionConflictReason(null);

    setAdminProfile((prev) => ({
      ...prev,
      name: verified.name || prev.name,
      email: email,
      role: role,
      status: 'Online',
      lastLogin: new Date().toISOString(),
    }));

    // Broadcast invalidation signal to all other tabs/windows
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(OWNER_SESSION_CHANNEL);
        channel.postMessage({
          type: 'NEW_OWNER_SESSION',
          sessionId: newSession.sessionId,
          timestamp: newSession.loginTimestamp,
        });
        channel.close();
      }
    } catch {
      // fallback
    }

    logActivity(
      'Super Admin Login',
      'Security',
      `সুপার অ্যাডমিন একক-সেশন শুরু হয়েছে: ${newSession.sessionId} (${email})`
    );
    showToast(`স্বাগতম! আপনি সুপার অ্যাডমিন হিসেবে প্রবেশ করেছেন।`);

    // Keep URL in sync with /owner
    if (typeof window !== 'undefined' && window.location.pathname !== '/owner') {
      window.history.pushState(null, '', '/owner');
    }

    return { success: true };
  };

  const logoutAdmin = () => {
    setIsAdminLoggedIn(false);
    setOwnerSession(null);
    safeStorage.removeItem(OWNER_SESSION_STORAGE_KEY);
    safeStorage.setItem('hb_admin_logged_in', 'false');
    logActivity('Admin Logout', 'Security', 'সুপার অ্যাডমিন সেশন সমাপ্ত হয়েছে');
    showToast('অ্যাডমিন সেশন সমাপ্ত হয়েছে।');
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
    }
    navigateTo('home');
  };

  const clearSessionConflict = () => {
    setSessionConflictReason(null);
  };

  const validateOwnerSession = (): boolean => {
    const raw = safeStorage.getItem(OWNER_SESSION_STORAGE_KEY);
    if (!raw || !ownerSession) return false;
    try {
      const stored: OwnerActiveSession = JSON.parse(raw);
      return isSessionActiveAndValid(ownerSession.sessionId, stored);
    } catch {
      return false;
    }
  };

  const triggerSimulatedConcurrentSession = () => {
    // Simulates an administrative login initiated from another browser or device
    const foreignSession = createOwnerSession(
      'owner@haatbazar.com',
      'Super Admin',
      'Secondary Login (Device B)',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile'
    );
    safeStorage.setItem(OWNER_SESSION_STORAGE_KEY, JSON.stringify(foreignSession));

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(OWNER_SESSION_CHANNEL);
        channel.postMessage({
          type: 'NEW_OWNER_SESSION',
          sessionId: foreignSession.sessionId,
          timestamp: foreignSession.loginTimestamp,
        });
        channel.close();
      }
    } catch {}

    setIsAdminLoggedIn(false);
    setOwnerSession(null);
    setSessionConflictReason(
      'আপনার অ্যাকাউন্টে নতুন একটি ডিভাইস বা ব্রাউজার সেশন থেকে লগইন করা হয়েছে। একক-সেশন (Single Session) সুরক্ষা নীতির কারণে এই পূর্ববর্তী সেশনটি স্বয়ংক্রিয়ভাবে বাতিল করা হয়েছে।'
    );
    showToast('⚠️ নতুন সেশন শুরু হওয়ায় পূর্বের সেশন সাথে সাথে বাতিল করা হয়েছে!');
  };

  // Admin Profile
  const [adminProfile, setAdminProfile] = useState<AdminProfile>(() => {
    const saved = safeStorage.getJSON<AdminProfile>('hb_admin_profile', INITIAL_ADMIN_PROFILE);
    return {
      ...INITIAL_ADMIN_PROFILE,
      ...(saved || {}),
      phone:
        !saved?.phone || saved.phone === '+880 1700-123456'
          ? INITIAL_ADMIN_PROFILE.phone
          : saved.phone,
      avatar:
        saved?.avatar && saved.avatar.includes('images.unsplash.com')
          ? ''
          : saved?.avatar || '',
    };
  });

  useEffect(() => {
    safeStorage.setJSON('hb_admin_profile', adminProfile);
  }, [adminProfile]);

  const updateAdminProfile = (updated: Partial<AdminProfile>) => {
    setAdminProfile((prev) => ({ ...prev, ...updated }));
    logActivity('Profile Updated', 'Profile', 'Admin profile information was modified');
    showToast('অ্যাডমিন প্রোফাইল সফলভাবে সংরক্ষিত হয়েছে');
  };

  const INITIAL_PRODUCT_IDS = useRef<Set<string>>(new Set(INITIAL_PRODUCTS.map((p) => p.id)));

  // Tracks ONLY built-in starter catalog IDs if deleted before catalog_meta exists
  const [deletedProductIds, setDeletedProductIds] = useState<string[]>(() => {
    const saved = safeStorage.getJSON<string[]>('hb_deleted_product_ids', []);
    return saved.filter((id) => INITIAL_PRODUCT_IDS.current.has(id));
  });
  const deletedIdsRef = useRef<string[]>(deletedProductIds);
  useEffect(() => {
    deletedIdsRef.current = deletedProductIds;
  }, [deletedProductIds]);

  const PENDING_WRITES_STORAGE_KEY = 'hb_pending_product_writes';
  type StoredProduct = Product & { createdAt?: string; updatedAt?: string };

  const loadPendingProductWrites = (): Map<string, StoredProduct> => {
    const raw = safeStorage.getJSON<Record<string, StoredProduct>>(PENDING_WRITES_STORAGE_KEY, {});
    const map = new Map<string, StoredProduct>();
    if (raw && typeof raw === 'object') {
      for (const [id, prod] of Object.entries(raw)) {
        if (prod && prod.id) {
          map.set(id, prod);
        }
      }
    }
    return map;
  };

  // Tracks in-flight optimistic writes so an intermediate snapshot or quick reload never drops a newly added/updated product
  const pendingProductWritesRef = useRef<Map<string, StoredProduct>>(loadPendingProductWrites());
  const hasVerifiedServerProductsRef = useRef(false);
  const catalogSeededRef = useRef<boolean>(safeStorage.getItem('hb_catalog_seeded') === '1');
  const purgeProductDependenciesRef = useRef<(productId: string, names: string[]) => void>(() => {});

  const syncPendingWritesToStorage = () => {
    const serialized: Record<string, StoredProduct> = {};
    pendingProductWritesRef.current.forEach((prod, id) => {
      serialized[id] = prod;
    });
    if (Object.keys(serialized).length === 0) {
      safeStorage.removeItem(PENDING_WRITES_STORAGE_KEY);
    } else {
      safeStorage.setJSON(PENDING_WRITES_STORAGE_KEY, serialized);
    }
  };

  const persistProductsCache = (list: StoredProduct[]) => {
    if (safeStorage.setJSON('hb_products', list)) {
      return;
    }
    // Fallback if localStorage quota exceeded due to large inline base64 images:
    // keep newest/custom items intact and trim oversized duplicate gallery arrays from older items.
    const compactList = list.map((item, idx) => {
      const compactImages =
        idx < 15 && Array.isArray(item.images)
          ? item.images.slice(0, 2)
          : [];
      const compactPrimary =
        idx >= 25 && typeof item.image === 'string' && item.image.startsWith('data:image/') && item.image.length > 15000
          ? ''
          : item.image;
      return {
        ...item,
        image: compactPrimary,
        images: compactImages,
      };
    });
    safeStorage.setJSON('hb_products', compactList);
  };

  const sortProductsNewestFirst = (list: StoredProduct[]): Product[] => {
    const extractProdTimestamp = (p: StoredProduct): number => {
      const iso = p.createdAt || p.updatedAt;
      if (iso) {
        const ms = Date.parse(iso);
        if (!Number.isNaN(ms)) return ms;
      }
      const match = /^hb-prod-(\d{10,})$/.exec(p.id || '');
      if (match) return Number(match[1]);
      return 0;
    };
    return [...list].sort((a, b) => extractProdTimestamp(b) - extractProdTimestamp(a));
  };

  // Real-time synchronization of starter catalog deletion state (never stores custom product names or IDs)
  useEffect(() => {
    const deletedDocRef = doc(db, 'settings', 'deleted_products');
    const unsubscribe = onSnapshot(
      deletedDocRef,
      (snap) => {
        if (snap.exists()) {
          const remoteIds: string[] = Array.isArray(snap.data()?.ids)
            ? snap.data().ids.filter((id: string) => INITIAL_PRODUCT_IDS.current.has(id))
            : [];
          if (remoteIds.length > 0) {
            setDeletedProductIds((prev) => {
              const merged = Array.from(new Set([...prev, ...remoteIds])).filter(
                (id) => INITIAL_PRODUCT_IDS.current.has(id) && !pendingProductWritesRef.current.has(id)
              );
              deletedIdsRef.current = merged;
              safeStorage.setJSON('hb_deleted_product_ids', merged);
              return merged;
            });
            setProducts((prev) => {
              const filtered = prev.filter(
                (p) => !remoteIds.includes(p.id) || pendingProductWritesRef.current.has(p.id)
              );
              persistProductsCache(filtered);
              return filtered;
            });
          }
        }
      },
      () => {
        // Silently catch network/permission warnings
      }
    );
    return () => unsubscribe();
  }, []);

  // Products: Centralized Firestore Database Synchronization with Pending Write Recovery
  const [products, setProducts] = useState<Product[]>(() => {
    const deleted = safeStorage.getJSON<string[]>('hb_deleted_product_ids', []);
    const stored = safeStorage.getJSON<StoredProduct[]>('hb_products', INITIAL_PRODUCTS);
    const hasOnlyLegacyUnsplashDemo =
      stored.length > 0 && stored.every((p) => isLegacyUnsplashDemoProduct(p));
    const sourceProducts = hasOnlyLegacyUnsplashDemo ? INITIAL_PRODUCTS : stored;

    const byId = new Map<string, StoredProduct>();
    for (const p of sourceProducts) {
      if (p && p.id && !deleted.includes(p.id)) {
        if (isLegacyUnsplashDemoProduct(p)) {
          const replacement = INITIAL_PRODUCT_BY_ID.get(p.id);
          if (replacement) byId.set(p.id, replacement);
        } else {
          byId.set(p.id, p);
        }
      }
    }
    if (hasOnlyLegacyUnsplashDemo) {
      for (const p of INITIAL_PRODUCTS) {
        if (!deleted.includes(p.id) && !byId.has(p.id)) {
          byId.set(p.id, p);
        }
      }
    }
    // Re-apply any pending local writes that hadn't finished syncing before page reload
    pendingProductWritesRef.current.forEach((pendingProd, id) => {
      if (!deleted.includes(id)) {
        byId.set(id, pendingProd);
      }
    });
    return sortProductsNewestFirst(Array.from(byId.values()));
  });

  // Listen to Firestore products collection in real time + force server hydration on mount
  useEffect(() => {
    const productsColRef = collection(db, 'products');

    // Retry any unconfirmed local product writes left from an immediate page refresh
    pendingProductWritesRef.current.forEach((pendingProd, id) => {
      setDoc(doc(db, 'products', id), sanitizeForFirestore(pendingProd), { merge: true })
        .then(() => {
          pendingProductWritesRef.current.delete(id);
          syncPendingWritesToStorage();
        })
        .catch(() => {});
    });

    const mergeAndApplyDocs = (
      docsList: Array<{ id: string; data: StoredProduct; hasPendingWrites?: boolean }>,
      fromServer: boolean
    ) => {
      const storedDeleted = safeStorage.getJSON<string[]>('hb_deleted_product_ids', []);
      const deletedSet = new Set([...deletedIdsRef.current, ...storedDeleted]);

      const byId = new Map<string, StoredProduct>();
      const upgradedLegacyIds: StoredProduct[] = [];
      for (const entry of docsList) {
        const id = entry.data.id || entry.id;
        const prod = { ...entry.data, id };
        if (!deletedSet.has(id)) {
          if (isLegacyUnsplashDemoProduct(prod)) {
            const replacement = INITIAL_PRODUCT_BY_ID.get(id);
            if (replacement) {
              const upgraded: StoredProduct = {
                ...replacement,
                createdAt: prod.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              };
              byId.set(id, upgraded);
              upgradedLegacyIds.push(upgraded);
            }
          } else {
            byId.set(id, prod);
          }
          if (fromServer && !entry.hasPendingWrites) {
            const pending = pendingProductWritesRef.current.get(id);
            if (
              pending &&
              (!pending.updatedAt || !prod.updatedAt || prod.updatedAt >= pending.updatedAt)
            ) {
              pendingProductWritesRef.current.delete(id);
            }
          }
        }
      }

      if (fromServer && upgradedLegacyIds.length > 0) {
        // Ensure additional real production grocery items (hb-prod-13, hb-prod-14) also exist if all starter items were still untouched demo records
        if (upgradedLegacyIds.length === docsList.length) {
          for (const extraProd of INITIAL_PRODUCTS) {
            if (!byId.has(extraProd.id) && !deletedSet.has(extraProd.id)) {
              const seededExtra: StoredProduct = {
                ...extraProd,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              };
              byId.set(extraProd.id, seededExtra);
              upgradedLegacyIds.push(seededExtra);
            }
          }
        }
        upgradedLegacyIds.forEach((up) => {
          setDoc(doc(db, 'products', up.id), sanitizeForFirestore(up)).catch(() => {});
        });
      }

      // Preserve any optimistic writes that haven't settled on the server snapshot yet
      pendingProductWritesRef.current.forEach((pendingProd, id) => {
        if (!deletedSet.has(id)) {
          const existing = byId.get(id);
          if (
            !existing ||
            (pendingProd.updatedAt && (!existing.updatedAt || pendingProd.updatedAt > existing.updatedAt))
          ) {
            byId.set(id, pendingProd);
          }
        }
      });

      syncPendingWritesToStorage();
      const sorted = sortProductsNewestFirst(Array.from(byId.values()));
      setProducts(sorted);
      persistProductsCache(sorted);
    };

    const seedInitialProductsIfNeverSeeded = async () => {
      if (catalogSeededRef.current) {
        setProducts([]);
        persistProductsCache([]);
        return;
      }
      try {
        const metaSnap = await getDocFromServer(doc(db, 'settings', 'catalog_meta'));
        if (metaSnap.exists() && metaSnap.data()?.initialSeeded === true) {
          catalogSeededRef.current = true;
          safeStorage.setItem('hb_catalog_seeded', '1');
          setProducts([]);
          persistProductsCache([]);
          return;
        }
      } catch {
        // Proceed with seeding only if never seeded locally
      }

      catalogSeededRef.current = true;
      safeStorage.setItem('hb_catalog_seeded', '1');
      setDoc(
        doc(db, 'settings', 'catalog_meta'),
        { initialSeeded: true, updatedAt: new Date().toISOString() },
        { merge: true }
      ).catch(() => {});

      const storedDeleted = safeStorage.getJSON<string[]>('hb_deleted_product_ids', []);
      const deletedSet = new Set([...deletedIdsRef.current, ...storedDeleted]);
      const seedable = INITIAL_PRODUCTS.filter((p) => !deletedSet.has(p.id));
      seedable.forEach((p) => {
        const cleanSeed = sanitizeForFirestore({
          ...p,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        setDoc(doc(db, 'products', p.id), cleanSeed).catch(() => {});
      });
      setProducts(seedable);
      persistProductsCache(seedable);
    };

    // Immediate server fetch so brand-new customers or hard refreshes always get live server products
    getDocsFromServer(productsColRef)
      .then((serverSnap) => {
        hasVerifiedServerProductsRef.current = true;
        if (serverSnap.empty && pendingProductWritesRef.current.size === 0) {
          seedInitialProductsIfNeverSeeded().catch(() => {});
          return;
        }
        if (!serverSnap.empty && !catalogSeededRef.current) {
          catalogSeededRef.current = true;
          safeStorage.setItem('hb_catalog_seeded', '1');
          setDoc(
            doc(db, 'settings', 'catalog_meta'),
            { initialSeeded: true, updatedAt: new Date().toISOString() },
            { merge: true }
          ).catch(() => {});
        }
        const docsList: Array<{ id: string; data: StoredProduct }> = [];
        serverSnap.forEach((snapDoc) => {
          docsList.push({ id: snapDoc.id, data: snapDoc.data() as StoredProduct });
        });
        mergeAndApplyDocs(docsList, true);
      })
      .catch(() => {
        // Offline or network hiccup — real-time listener & local cache continue seamlessly
      });

    const unsubscribe = onSnapshot(
      productsColRef,
      { includeMetadataChanges: true },
      (snapshot) => {
        // Never overwrite catalog when an offline/initial local cache emits empty
        if (snapshot.empty) {
          if (snapshot.metadata.fromCache || pendingProductWritesRef.current.size > 0) {
            return;
          }
          if (!hasVerifiedServerProductsRef.current) {
            hasVerifiedServerProductsRef.current = true;
            seedInitialProductsIfNeverSeeded().catch(() => {});
          } else if (catalogSeededRef.current) {
            setProducts([]);
            persistProductsCache([]);
          }
          return;
        }

        if (!snapshot.metadata.fromCache) {
          hasVerifiedServerProductsRef.current = true;
        }

        const docsList: Array<{ id: string; data: StoredProduct; hasPendingWrites: boolean }> = [];
        snapshot.forEach((snapDoc) => {
          docsList.push({
            id: snapDoc.id,
            data: snapDoc.data() as StoredProduct,
            hasPendingWrites: snapDoc.metadata.hasPendingWrites,
          });
        });
        mergeAndApplyDocs(docsList, !snapshot.metadata.fromCache);
      },
      (error) => {
        console.warn('[Firestore Products Listener Warning]:', error?.message || error);
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    persistProductsCache(products);
  }, [products]);

  const prepareCleanProductForFirestore = (
    product: StoredProduct,
    isNew: boolean
  ): Product & { createdAt?: string; updatedAt: string } => {
    const nowIso = new Date().toISOString();
    const rawGallery = Array.isArray(product.images) ? product.images.filter(Boolean) : [];
    const dedupedGallery = Array.from(new Set(rawGallery));
    const candidateImages =
      dedupedGallery.length > 0
        ? dedupedGallery
        : product.image
          ? [product.image]
          : [];

    // Keep total inline Data URL payload safely under Firestore's 1 MiB document limit
    const MAX_GALLERY_BYTES = 750_000;
    let totalBytes = typeof product.image === 'string' ? product.image.length : 0;
    const finalImages: string[] = [];
    for (const imgUrl of candidateImages) {
      if (imgUrl === product.image && finalImages.length === 0) {
        finalImages.push(imgUrl);
        continue;
      }
      if (totalBytes + imgUrl.length <= MAX_GALLERY_BYTES) {
        finalImages.push(imgUrl);
        totalBytes += imgUrl.length;
      }
    }
    if (finalImages.length === 0 && product.image) {
      finalImages.push(product.image);
    }

    const cleanEnglishName = sanitizeEnglishName(product.name || '', true).value;
    const cleanBengaliName = sanitizeBengaliName(product.nameBn || '', true).value;

    return sanitizeForFirestore({
      ...product,
      name: cleanEnglishName || 'Product',
      nameBn: cleanBengaliName || 'পণ্য',
      images: finalImages,
      createdAt: isNew ? (product.createdAt || nowIso) : product.createdAt,
      updatedAt: nowIso,
    });
  };

  const updateProduct = (updated: Product) => {
    const previousProduct = products.find((p) => p.id === updated.id);
    const cleanProduct = prepareCleanProductForFirestore(updated, false);
    pendingProductWritesRef.current.set(cleanProduct.id, cleanProduct);
    syncPendingWritesToStorage();

    // Clean up any replaced/removed images from Cloudinary & local media store
    const orphanUrls = collectOrphanUrlsOnProductUpdate(previousProduct, cleanProduct, products);
    if (orphanUrls.length > 0) {
      deleteMediaAssetsForUrls(orphanUrls).catch(() => {});
    }

    setProducts((prev) => {
      const next = prev.map((p) => (p.id === cleanProduct.id ? cleanProduct : p));
      persistProductsCache(next);
      return next;
    });

    // Synchronize permanently to Firestore
    setDoc(doc(db, 'products', cleanProduct.id), cleanProduct, { merge: true })
      .then(() => {
        pendingProductWritesRef.current.delete(cleanProduct.id);
        syncPendingWritesToStorage();
      })
      .catch((err) => {
        console.error('[Firestore updateProduct Error]:', err);
        showToast(
          language === 'bn'
            ? 'সতর্কতা: ডাটাবেজে পণ্য আপডেট সংরক্ষণে সমস্যা হয়েছে (ছবির সাইজ বা নেটওয়ার্ক পরীক্ষা করুন)'
            : 'Warning: Failed to persist product update to database'
        );
      });

    logActivity('Product Updated', 'Products', `Updated product: ${cleanProduct.nameBn} (৳${cleanProduct.regularPrice})`, cleanProduct.id);
    showToast(language === 'bn' ? 'পণ্য সফলভাবে আপডেট করা হয়েছে' : 'Product updated successfully');
  };

  const addProduct = (product: Product) => {
    // If this product ID was previously in starter deleted list, clear it
    if (deletedIdsRef.current.includes(product.id)) {
      const nextDeleted = deletedIdsRef.current.filter((id) => id !== product.id);
      deletedIdsRef.current = nextDeleted;
      setDeletedProductIds(nextDeleted);
      safeStorage.setJSON('hb_deleted_product_ids', nextDeleted);
      setDoc(doc(db, 'settings', 'deleted_products'), { ids: nextDeleted }).catch(() => {});
    }

    const cleanProduct = prepareCleanProductForFirestore(product, true);
    pendingProductWritesRef.current.set(cleanProduct.id, cleanProduct);
    syncPendingWritesToStorage();

    setProducts((prev) => {
      const filtered = prev.filter((p) => p.id !== cleanProduct.id);
      const next = [cleanProduct, ...filtered];
      persistProductsCache(next);
      return next;
    });

    // Synchronize permanently to Firestore
    setDoc(doc(db, 'products', cleanProduct.id), cleanProduct)
      .then(() => {
        pendingProductWritesRef.current.delete(cleanProduct.id);
        syncPendingWritesToStorage();
      })
      .catch((err) => {
        console.error('[Firestore addProduct Error]:', err);
        showToast(
          language === 'bn'
            ? 'সতর্কতা: পণ্য ডাটাবেজে সেভ হয়নি। ছবির সাইজ ছোট করুন অথবা নেটওয়ার্ক পরীক্ষা করুন।'
            : 'Warning: Failed to save product to Firestore database.'
        );
      });

    logActivity('Product Added', 'Products', `Created new product: ${cleanProduct.nameBn}`, cleanProduct.id);
    showToast(language === 'bn' ? 'নতুন পণ্য স্থায়ীভাবে ডাটাবেজে যুক্ত করা হয়েছে' : 'New product permanently saved to database');
  };

  const deleteProduct = (productId: string) => {
    const prod = products.find((p) => p.id === productId);
    const remainingProducts = products.filter((p) => p.id !== productId);

    // 1. Cancel any pending optimistic write for this product
    pendingProductWritesRef.current.delete(productId);
    syncPendingWritesToStorage();

    // 2. Delete uploaded images from Cloudinary / media store if not used by other products
    const orphanImageUrls = collectOrphanProductUrls(prod, remainingProducts);
    if (orphanImageUrls.length > 0) {
      deleteMediaAssetsForUrls(orphanImageUrls).catch(() => {});
    }

    // 3. Remove product completely from React state and local storage cache
    setProducts(remainingProducts);
    persistProductsCache(remainingProducts);

    // 4. Purge from cart, saved items, reviews, and activity logs so ZERO name/image/details remain locally
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
    setSavedItems((prev) => prev.filter((id) => id !== productId));
    purgeProductDependenciesRef.current(
      productId,
      [prod?.nameBn || '', prod?.name || ''].filter(Boolean)
    );

    // 5. Directly delete product document (all details + embedded images) from Firestore
    deleteDoc(doc(db, 'products', productId)).catch((err) => {
      console.error('[Firestore deleteProduct Error]:', err);
      showToast(
        language === 'bn'
          ? 'সতর্কতা: ক্লাউড ডাটাবেজ থেকে পণ্যটি মুছতে সমস্যা হয়েছে'
          : 'Warning: Failed to delete product from cloud database'
      );
    });

    // 6. Keep ZERO trace of custom deleted products (name, image, or ID) in Firestore tombstones
    const starterOnlyIds = Array.from(
      new Set(
        [...deletedIdsRef.current, ...(INITIAL_PRODUCT_IDS.current.has(productId) ? [productId] : [])]
          .filter((id) => INITIAL_PRODUCT_IDS.current.has(id))
      )
    );
    deletedIdsRef.current = starterOnlyIds;
    setDeletedProductIds(starterOnlyIds);
    safeStorage.setJSON('hb_deleted_product_ids', starterOnlyIds);

    if (starterOnlyIds.length > 0) {
      setDoc(
        doc(db, 'settings', 'deleted_products'),
        sanitizeForFirestore({ ids: starterOnlyIds })
      ).catch(() => {});
    } else {
      deleteDoc(doc(db, 'settings', 'deleted_products')).catch(() => {});
    }

    // Mark catalog seeded so deleting all products never auto-reseeds starter items
    catalogSeededRef.current = true;
    safeStorage.setItem('hb_catalog_seeded', '1');
    setDoc(
      doc(db, 'settings', 'catalog_meta'),
      { initialSeeded: true, updatedAt: new Date().toISOString() },
      { merge: true }
    ).catch(() => {});

    showToast(
      language === 'bn'
        ? 'পণ্য ও এর সকল ছবি ও তথ্য সব ডাটাবেজ থেকে স্থায়ীভাবে মুছে ফেলা হয়েছে'
        : 'Product, images, and all details permanently deleted from all databases'
    );
  };

  // Couriers (Real-time Firestore Sync across Admin & Customer)
  const [couriers, setCouriers] = useState<CourierService[]>(() => {
    return safeStorage.getJSON('hb_couriers', INITIAL_COURIERS);
  });
  const couriersRef = useRef<CourierService[]>(couriers);
  const couriersSeededRef = useRef<boolean>(safeStorage.getItem('hb_couriers_seeded') === '1');

  useEffect(() => {
    couriersRef.current = couriers;
    safeStorage.setJSON('hb_couriers', couriers);
  }, [couriers]);

  useEffect(() => {
    const couriersColRef = collection(db, 'couriers');
    const couriersMetaRef = doc(db, 'settings', 'couriers_meta');

    const applyCouriers = (items: CourierService[]) => {
      couriersRef.current = items;
      setCouriers(items);
      safeStorage.setJSON('hb_couriers', items);
    };

    const seedCouriersIfNeeded = async () => {
      if (couriersSeededRef.current) return;
      try {
        const metaSnap = await getDocFromServer(couriersMetaRef);
        if (metaSnap.exists() && metaSnap.data()?.seeded === true) {
          couriersSeededRef.current = true;
          safeStorage.setItem('hb_couriers_seeded', '1');
          return;
        }
      } catch {}
      couriersSeededRef.current = true;
      safeStorage.setItem('hb_couriers_seeded', '1');
      await setDoc(couriersMetaRef, { seeded: true, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
      await Promise.all(
        INITIAL_COURIERS.map((cr) =>
          setDoc(doc(db, 'couriers', cr.id), sanitizeForFirestore(cr)).catch(() => {})
        )
      );
      applyCouriers(INITIAL_COURIERS);
    };

    getDocsFromServer(couriersColRef)
      .then((snap) => {
        if (snap.empty) {
          void seedCouriersIfNeeded();
          return;
        }
        couriersSeededRef.current = true;
        safeStorage.setItem('hb_couriers_seeded', '1');
        const list: CourierService[] = [];
        snap.forEach((d) => {
          const data = d.data() as CourierService;
          list.push({ ...data, id: data.id || d.id });
        });
        applyCouriers(list);
      })
      .catch(() => {});

    const unsubCouriers = onSnapshot(
      couriersColRef,
      (snap) => {
        if (snap.empty && !couriersSeededRef.current) return;
        const list: CourierService[] = [];
        snap.forEach((d) => {
          const data = d.data() as CourierService;
          list.push({ ...data, id: data.id || d.id });
        });
        if (list.length > 0 || couriersSeededRef.current) {
          applyCouriers(list);
        }
      },
      () => {}
    );

    return () => unsubCouriers();
  }, []);

  const [selectedCourierId, setSelectedCourierId] = useState<string>(() => {
    const saved = safeStorage.getItem('hb_selected_courier');
    return saved || 'redx';
  });

  useEffect(() => {
    safeStorage.setItem('hb_selected_courier', selectedCourierId);
  }, [selectedCourierId]);

  const updateCourier = (updated: CourierService) => {
    setCouriers((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      couriersRef.current = next;
      safeStorage.setJSON('hb_couriers', next);
      return next;
    });
    setDoc(doc(db, 'couriers', updated.id), sanitizeForFirestore(updated), { merge: true }).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, `couriers/${updated.id}`);
    });
    logActivity('Courier Rate Changed', 'Couriers', `Updated ${updated.name}: Inside ৳${updated.insideDhakaRate}, Outside ৳${updated.outsideDhakaRate}`, updated.id);
    showToast(`${updated.nameBn} কনফিগারেশন আপডেট হয়েছে`);
  };

  const addCourier = (courier: CourierService) => {
    couriersSeededRef.current = true;
    safeStorage.setItem('hb_couriers_seeded', '1');
    setCouriers((prev) => {
      const next = [...prev, courier];
      couriersRef.current = next;
      safeStorage.setJSON('hb_couriers', next);
      return next;
    });
    setDoc(doc(db, 'settings', 'couriers_meta'), { seeded: true, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
    setDoc(doc(db, 'couriers', courier.id), sanitizeForFirestore(courier)).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, `couriers/${courier.id}`);
    });
    logActivity('Courier Added', 'Couriers', `Added new courier service: ${courier.name}`, courier.id);
    showToast('নতুন কুরিয়ার সার্ভিস যুক্ত করা হয়েছে');
  };

  const deleteCourier = (id: string) => {
    couriersSeededRef.current = true;
    safeStorage.setItem('hb_couriers_seeded', '1');
    setCouriers((prev) => {
      const next = prev.filter((c) => c.id !== id);
      couriersRef.current = next;
      safeStorage.setJSON('hb_couriers', next);
      return next;
    });
    setDoc(doc(db, 'settings', 'couriers_meta'), { seeded: true, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
    deleteDoc(doc(db, 'couriers', id)).catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, `couriers/${id}`);
    });
    logActivity('Courier Deleted', 'Couriers', `Removed courier service ID ${id}`, id);
    showToast('কুরিয়ার সার্ভিস অপসারিত হয়েছে');
  };

  const toggleCourierStatus = (id: string) => {
    const cr = couriersRef.current.find((c) => c.id === id);
    const nextActive = !cr?.isActive;
    setCouriers((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, isActive: !c.isActive } : c));
      couriersRef.current = next;
      safeStorage.setJSON('hb_couriers', next);
      return next;
    });
    if (cr) {
      setDoc(doc(db, 'couriers', id), sanitizeForFirestore({ ...cr, isActive: nextActive }), { merge: true }).catch((err) => {
        handleFirestoreError(err, OperationType.WRITE, `couriers/${id}`);
      });
    }
    logActivity('Courier Status Toggled', 'Couriers', `Toggled ${cr?.name} active status to ${nextActive}`, id);
    showToast(`${cr?.nameBn} স্ট্যাটাস পরিবর্তন হয়েছে`);
  };

  // Sellers
  const [sellers, setSellers] = useState<Seller[]>(() => {
    const saved = safeStorage.getJSON<Seller[]>('hb_sellers', INITIAL_SELLERS);
    return Array.isArray(saved) ? saved.filter((s) => !LEGACY_DEMO_SELLER_IDS.has(s.id)) : [];
  });

  useEffect(() => {
    safeStorage.setJSON('hb_sellers', sellers);
  }, [sellers]);

  const addSeller = (seller: Seller) => {
    setSellers((prev) => [seller, ...prev]);
    logActivity('Seller Created', 'Sellers', `Created seller account for ${seller.name} (${seller.companyName})`, seller.id);
    showToast('সেলার একাউন্ট সফলভাবে তৈরি হয়েছে');
  };

  const updateSeller = (updated: Seller) => {
    setSellers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    logActivity('Seller Updated', 'Sellers', `Updated seller ${updated.name}`, updated.id);
    showToast('সেলার তথ্য হালনাগাদ হয়েছে');
  };

  const deleteSeller = (id: string) => {
    setSellers((prev) => prev.filter((s) => s.id !== id));
    logActivity('Seller Removed', 'Sellers', `Deleted seller account ID ${id}`, id);
    showToast('সেলার একাউন্ট সরানো হয়েছে');
  };

  // Coupons (Real-time Firestore Sync via settings/coupons)
  const [coupons, setCoupons] = useState<Coupon[]>(() => {
    return safeStorage.getJSON('hb_coupons', INITIAL_COUPONS);
  });
  const couponsRef = useRef<Coupon[]>(coupons);

  useEffect(() => {
    couponsRef.current = coupons;
    safeStorage.setJSON('hb_coupons', coupons);
  }, [coupons]);

  const persistCouponsToFirestore = (items: Coupon[]) => {
    setDoc(
      doc(db, 'settings', 'coupons'),
      sanitizeForFirestore({ items, seeded: true, updatedAt: new Date().toISOString() })
    ).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, 'settings/coupons');
    });
  };

  useEffect(() => {
    const couponsDocRef = doc(db, 'settings', 'coupons');
    const unsubCoupons = onSnapshot(
      couponsDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data?.items)) {
            const list = data.items as Coupon[];
            couponsRef.current = list;
            setCoupons(list);
            safeStorage.setJSON('hb_coupons', list);
          }
        } else {
          persistCouponsToFirestore(couponsRef.current);
        }
      },
      () => {}
    );
    return () => unsubCoupons();
  }, []);

  const [activeCoupon, setActiveCoupon] = useState<Coupon | null>(null);

  const applyCoupon = (code: string): boolean => {
    const cleanCode = code.trim().toUpperCase();
    const found = couponsRef.current.find((c) => c.code.toUpperCase() === cleanCode && c.isActive);
    if (!found) {
      showToast(language === 'bn' ? 'অকার্যকর কুপন কোড (Invalid coupon)' : 'Invalid coupon code');
      return false;
    }
    const now = new Date();
    if (found.expiryDate && new Date(found.expiryDate) < now) {
      showToast(language === 'bn' ? 'কুপনের মেয়াদ শেষ হয়ে গেছে (Coupon expired)' : 'Coupon has expired');
      return false;
    }
    if (found.usageLimit > 0 && found.usedCount >= found.usageLimit) {
      showToast(language === 'bn' ? 'এই কুপনের ব্যবহারের সীমা শেষ হয়েছে' : 'Coupon usage limit reached');
      return false;
    }
    const currentSubtotal = cart.reduce((acc, item) => {
      const priceCalc = calculateEffectivePrice(
        item.product.regularPrice,
        item.product.discountPercentage,
        item.product.discountStartDate,
        item.product.discountEndDate
      );
      return acc + priceCalc.effectivePrice * item.quantity;
    }, 0);
    if (found.minOrderValue > 0 && currentSubtotal < found.minOrderValue) {
      showToast(
        language === 'bn'
          ? `এই কুপন ব্যবহারের জন্য ন্যূনতম ${formatCurrency(found.minOrderValue, language)} টাকার অর্ডার প্রয়োজন`
          : `Minimum order of ${formatCurrency(found.minOrderValue, language)} required for this coupon`
      );
      return false;
    }
    setActiveCoupon(found);
    showToast(
      language === 'bn'
        ? `কুপন কোড ${found.code} সফলভাবে প্রয়োগ করা হয়েছে!`
        : `Coupon ${found.code} applied successfully!`
    );
    return true;
  };

  const removeCoupon = () => {
    setActiveCoupon(null);
    showToast(language === 'bn' ? 'কুপন বাতিল করা হয়েছে' : 'Coupon removed');
  };

  const addCoupon = (coupon: Coupon) => {
    setCoupons((prev) => {
      const next = [coupon, ...prev];
      couponsRef.current = next;
      safeStorage.setJSON('hb_coupons', next);
      persistCouponsToFirestore(next);
      return next;
    });
    logActivity('Coupon Created', 'Coupons', `Created coupon ${coupon.code} (${coupon.discountValue}${coupon.discountType === 'percentage' ? '%' : '৳'})`, coupon.id);
    showToast('নতুন কুপন সফলভাবে যোগ হয়েছে');
  };

  const updateCoupon = (updated: Coupon) => {
    setCoupons((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      couponsRef.current = next;
      safeStorage.setJSON('hb_coupons', next);
      persistCouponsToFirestore(next);
      return next;
    });
    logActivity('Coupon Updated', 'Coupons', `Updated coupon ${updated.code}`, updated.id);
    showToast('কুপন হালনাগাদ হয়েছে');
  };

  const deleteCoupon = (id: string) => {
    setCoupons((prev) => {
      const next = prev.filter((c) => c.id !== id);
      couponsRef.current = next;
      safeStorage.setJSON('hb_coupons', next);
      persistCouponsToFirestore(next);
      return next;
    });
    logActivity('Coupon Deleted', 'Coupons', `Deleted coupon ID ${id}`, id);
    showToast('কুপন অপসারিত হয়েছে');
  };

  // Support Tickets (Real-time Firestore Sync via settings/support_tickets)
  const [tickets, setTickets] = useState<SupportTicket[]>(() => {
    const saved = safeStorage.getJSON<SupportTicket[]>('hb_tickets', INITIAL_SUPPORT_TICKETS);
    return Array.isArray(saved) ? saved.filter((t) => !LEGACY_DEMO_TICKET_IDS.has(t.id)) : [];
  });
  const ticketsRef = useRef<SupportTicket[]>(tickets);

  useEffect(() => {
    ticketsRef.current = tickets;
    safeStorage.setJSON('hb_tickets', tickets);
  }, [tickets]);

  const persistTicketsToFirestore = (items: SupportTicket[]) => {
    setDoc(
      doc(db, 'settings', 'support_tickets'),
      sanitizeForFirestore({ items: items.slice(0, 200), updatedAt: new Date().toISOString() })
    ).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, 'settings/support_tickets');
    });
  };

  useEffect(() => {
    const ticketsDocRef = doc(db, 'settings', 'support_tickets');
    const unsubTickets = onSnapshot(
      ticketsDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data?.items)) {
            const cleaned = (data.items as SupportTicket[]).filter(
              (t) => !LEGACY_DEMO_TICKET_IDS.has(t.id)
            );
            ticketsRef.current = cleaned;
            setTickets(cleaned);
            safeStorage.setJSON('hb_tickets', cleaned);
          }
        } else if (ticketsRef.current.length > 0) {
          persistTicketsToFirestore(ticketsRef.current);
        }
      },
      () => {}
    );
    return () => unsubTickets();
  }, []);

  const createTicket = (ticketData: Omit<SupportTicket, 'id' | 'createdAt' | 'updatedAt' | 'replies'>) => {
    const newId = `TCK-${Date.now().toString().slice(-4)}`;
    const nowStr = new Date().toLocaleString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const newTicket: SupportTicket = {
      ...ticketData,
      id: newId,
      createdAt: nowStr,
      updatedAt: nowStr,
      replies: [
        {
          id: `rep-${Date.now()}`,
          sender: 'customer',
          senderName: ticketData.customerName,
          message: ticketData.message,
          timestamp: nowStr,
        },
      ],
    };
    setTickets((prev) => {
      const next = [newTicket, ...prev];
      ticketsRef.current = next;
      safeStorage.setJSON('hb_tickets', next);
      persistTicketsToFirestore(next);
      return next;
    });
    logActivity('Support Ticket Created', 'Support', `New ticket from ${ticketData.customerName}: ${ticketData.subject}`, newId);
    showToast('আপনার সাপোর্ট আবেদন গৃহীত হয়েছে');
    return newTicket;
  };

  const replyToTicket = (ticketId: string, message: string, sender: 'customer' | 'admin') => {
    const nowStr = new Date().toLocaleString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    setTickets((prev) => {
      const next = prev.map((t) => {
        if (t.id !== ticketId) return t;
        const newReply = {
          id: `rep-${Date.now()}`,
          sender,
          senderName: sender === 'admin' ? 'Haat Bazar Support Desk' : t.customerName,
          message,
          timestamp: nowStr,
        };
        return {
          ...t,
          updatedAt: nowStr,
          status: sender === 'admin' ? ('In Progress' as const) : t.status,
          replies: [...t.replies, newReply],
        };
      });
      ticketsRef.current = next;
      safeStorage.setJSON('hb_tickets', next);
      persistTicketsToFirestore(next);
      return next;
    });
    logActivity('Ticket Reply Sent', 'Support', `Reply sent for ticket ${ticketId}`, ticketId);
    showToast('বার্তা সফলভাবে পাঠানো হয়েছে');
  };

  const updateTicketStatus = (ticketId: string, status: SupportTicket['status']) => {
    setTickets((prev) => {
      const next = prev.map((t) => (t.id === ticketId ? { ...t, status, updatedAt: 'Just now' } : t));
      ticketsRef.current = next;
      safeStorage.setJSON('hb_tickets', next);
      persistTicketsToFirestore(next);
      return next;
    });
    logActivity('Ticket Status Updated', 'Support', `Ticket ${ticketId} status set to ${status}`, ticketId);
    showToast(`টিকিট স্ট্যাটাস হালনাগাদ: ${status}`);
  };

  const deleteTicketReply = (ticketId: string, replyId: string) => {
    setTickets((prev) => {
      const next = prev.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          replies: t.replies.filter((r) => r.id !== replyId),
        };
      });
      ticketsRef.current = next;
      safeStorage.setJSON('hb_tickets', next);
      persistTicketsToFirestore(next);
      return next;
    });
    logActivity('Ticket Reply Deleted', 'Support', `Deleted reply ${replyId} from ticket ${ticketId}`, ticketId);
    showToast('রিপ্লাই সফলভাবে মুছে ফেলা হয়েছে');
  };

  const deleteTicket = (ticketId: string) => {
    setTickets((prev) => {
      const next = prev.filter((t) => t.id !== ticketId);
      ticketsRef.current = next;
      safeStorage.setJSON('hb_tickets', next);
      persistTicketsToFirestore(next);
      return next;
    });
    logActivity('Ticket Deleted', 'Support', `Deleted ticket ${ticketId}`, ticketId);
    showToast('সাপোর্ট টিকেট সফলভাবে মোছা হয়েছে');
  };


  // Activity Logs
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    const saved = safeStorage.getJSON<ActivityLog[]>('hb_activity_logs', INITIAL_ACTIVITY_LOGS);
    return Array.isArray(saved) ? saved.filter((l) => !LEGACY_DEMO_LOG_IDS.has(l.id)) : [];
  });
  const activityLogsRef = useRef<ActivityLog[]>(activityLogs);

  useEffect(() => {
    activityLogsRef.current = activityLogs;
    safeStorage.setJSON('hb_activity_logs', activityLogs);
  }, [activityLogs]);

  const logActivity = (action: string, module: string, details: string, recordId?: string) => {
    const nowStr = new Date().toLocaleString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const newLog: ActivityLog = {
      id: `LOG-${Math.floor(1000 + Math.random() * 9000)}`,
      adminName: adminProfile?.name || 'Haatbazar Admin',
      adminRole: adminProfile?.role || 'Super Admin',
      action,
      module,
      recordId,
      details,
      timestamp: nowStr,
      ipAddress: 'Web Client',
    };
    setActivityLogs((prev) => [newLog, ...prev.slice(0, 199)]);
  };

  // Payment Settings
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(() => {
    const saved = safeStorage.getJSON<Partial<PaymentSettings>>('hb_payment_settings', INITIAL_PAYMENT_SETTINGS);
    return sanitizePaymentSettings(saved);
  });

  useEffect(() => {
    safeStorage.setJSON('hb_payment_settings', paymentSettings);
  }, [paymentSettings]);

  const updatePaymentSettings = (updated: Partial<PaymentSettings>) => {
    const merged = { ...paymentSettings, ...updated };
    setPaymentSettings(merged);
    safeStorage.setJSON('hb_payment_settings', merged);

    setDoc(doc(db, 'settings', 'general'), {
      paymentSettings: merged,
      updatedAt: new Date().toISOString(),
    }, { merge: true }).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, 'settings/general');
    });

    logActivity('Payment Settings Updated', 'Settings', 'Modified bKash, Nagad or COD parameters');
    showToast('পেমেন্ট ও সিওডি সেটিংস সফলভাবে সংরক্ষিত ও সিঙ্ক হয়েছে');
  };

  // Website Settings
  const [websiteSettings, setWebsiteSettings] = useState<WebsiteSettings>(() => {
    const saved = safeStorage.getJSON<Partial<WebsiteSettings>>('hb_website_settings', {});
    return sanitizeWebsiteSettings(saved);
  });

  useEffect(() => {
    safeStorage.setJSON('hb_website_settings', websiteSettings);
  }, [websiteSettings]);

  const updateWebsiteSettings = (updated: Partial<WebsiteSettings>) => {
    const merged: WebsiteSettings = { ...websiteSettings, ...updated };
    setWebsiteSettings(merged);
    safeStorage.setJSON('hb_website_settings', merged);

    // Sync to centralized Firestore settings document
    setDoc(doc(db, 'settings', 'general'), {
      websiteSettings: merged,
      logoUrl: merged.logoUrl,
      heroBannerUrl: merged.heroBannerUrl,
      announcementText: merged.announcementText,
      announcementActive: merged.announcementActive,
      freeDeliveryEnabled: merged.freeDeliveryEnabled,
      freeDeliveryThreshold: merged.freeDeliveryThreshold,
      orderCancellationHours: merged.orderCancellationHours,
      footerNotice: merged.footerNotice,
      termsContent: merged.termsContent,
      privacyContent: merged.privacyContent,
      updatedAt: new Date().toISOString(),
    }, { merge: true }).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, 'settings/general');
    });

    logActivity('Website Settings Updated', 'Website', 'Updated banner, delivery, cancellation limit, or policy settings');
    showToast('ওয়েবসাইট সেটিংস সফলভাবে হালনাগাদ ও সিঙ্ক হয়েছে');
  };

  // Official Contact Info
  const [officialContact, setOfficialContact] = useState<OfficialContactInfo>(() => {
    const saved = safeStorage.getJSON<Partial<OfficialContactInfo>>('hb_official_contact', DEFAULT_OFFICIAL_CONTACT);
    return sanitizeOfficialContact(saved);
  });

  useEffect(() => {
    safeStorage.setJSON('hb_official_contact', officialContact);
  }, [officialContact]);

  const updateOfficialContact = (updated: Partial<OfficialContactInfo>) => {
    const merged = { ...officialContact, ...updated };
    setOfficialContact(merged);
    safeStorage.setJSON('hb_official_contact', merged);

    // Sync to centralized Firestore settings document
    setDoc(doc(db, 'settings', 'general'), {
      officialContact: merged,
      hotline: merged.hotline,
      phone: merged.phone,
      email: merged.email,
      gmail: merged.gmail,
      supportHours: merged.supportHours,
      officeAddress: merged.officeAddress,
      updatedAt: new Date().toISOString(),
    }, { merge: true }).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, 'settings/general');
    });

    logActivity('Contact Information Updated', 'Settings', `Updated hotline to ${updated.hotline || officialContact.hotline}`);
    showToast(language === 'bn' ? 'অফিশিয়াল যোগাযোগ তথ্য সফলভাবে হালনাগাদ ও ডাটাবেজে সিঙ্ক হয়েছে' : 'Official contact info synced');
  };

  // Real-Time Centralized Settings Synchronization across ALL browsers
  useEffect(() => {
    const settingsDocRef = doc(db, 'settings', 'general');
    const unsubscribe = onSnapshot(
      settingsDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data) {
            // Synchronize Contact info
            if (data.officialContact || data.hotline) {
              const incomingContact: Partial<OfficialContactInfo> = {
                ...(data.officialContact || {}),
                ...(data.hotline ? { hotline: data.hotline } : {}),
                ...(data.phone ? { phone: data.phone } : {}),
                ...(data.email ? { email: data.email } : {}),
                ...(data.gmail ? { gmail: data.gmail } : {}),
                ...(data.supportHours ? { supportHours: data.supportHours } : {}),
                ...(data.officeAddress ? { officeAddress: data.officeAddress } : {}),
              };
              setOfficialContact((prev) => {
                const updated = sanitizeOfficialContact({ ...prev, ...incomingContact });
                safeStorage.setJSON('hb_official_contact', updated);
                return updated;
              });
            }

            // Synchronize Website settings
            if (
              data.websiteSettings ||
              data.logoUrl ||
              data.heroBannerUrl ||
              data.freeDeliveryEnabled !== undefined ||
              data.orderCancellationHours !== undefined
            ) {
              const incomingSettings: Partial<WebsiteSettings> = {
                ...(data.websiteSettings || {}),
                ...(data.logoUrl ? { logoUrl: data.logoUrl } : {}),
                ...(data.heroBannerUrl ? { heroBannerUrl: data.heroBannerUrl } : {}),
                ...(data.announcementText ? { announcementText: data.announcementText } : {}),
                ...(data.announcementActive !== undefined ? { announcementActive: data.announcementActive } : {}),
                ...(data.freeDeliveryEnabled !== undefined ? { freeDeliveryEnabled: data.freeDeliveryEnabled } : {}),
                ...(data.freeDeliveryThreshold !== undefined ? { freeDeliveryThreshold: data.freeDeliveryThreshold } : {}),
                ...(data.orderCancellationHours !== undefined ? { orderCancellationHours: data.orderCancellationHours } : {}),
                ...(data.footerNotice ? { footerNotice: data.footerNotice } : {}),
              };
              setWebsiteSettings((prev) => {
                const updated = sanitizeWebsiteSettings({ ...prev, ...incomingSettings });
                safeStorage.setJSON('hb_website_settings', updated);
                return updated;
              });
            }

            // Synchronize Payment settings
            if (data.paymentSettings) {
              setPaymentSettings((prev) => {
                const updated = sanitizePaymentSettings({ ...prev, ...data.paymentSettings });
                safeStorage.setJSON('hb_payment_settings', updated);
                return updated;
              });
            }
          }
        } else {
          // Initialize centralized settings in Firestore on first load
          setDoc(settingsDocRef, {
            id: 'general',
            officialContact: DEFAULT_OFFICIAL_CONTACT,
            websiteSettings: INITIAL_WEBSITE_SETTINGS,
            paymentSettings: INITIAL_PAYMENT_SETTINGS,
            hotline: DEFAULT_OFFICIAL_CONTACT.hotline,
            phone: DEFAULT_OFFICIAL_CONTACT.phone,
            email: DEFAULT_OFFICIAL_CONTACT.email,
            gmail: DEFAULT_OFFICIAL_CONTACT.gmail,
            supportHours: DEFAULT_OFFICIAL_CONTACT.supportHours,
            officeAddress: DEFAULT_OFFICIAL_CONTACT.officeAddress,
            logoUrl: INITIAL_WEBSITE_SETTINGS.logoUrl,
            heroBannerUrl: INITIAL_WEBSITE_SETTINGS.heroBannerUrl,
            announcementText: INITIAL_WEBSITE_SETTINGS.announcementText,
            announcementActive: INITIAL_WEBSITE_SETTINGS.announcementActive,
            freeDeliveryEnabled: INITIAL_WEBSITE_SETTINGS.freeDeliveryEnabled,
            freeDeliveryThreshold: INITIAL_WEBSITE_SETTINGS.freeDeliveryThreshold,
            orderCancellationHours: INITIAL_WEBSITE_SETTINGS.orderCancellationHours,
            footerNotice: INITIAL_WEBSITE_SETTINGS.footerNotice,
            termsContent: INITIAL_WEBSITE_SETTINGS.termsContent,
            privacyContent: INITIAL_WEBSITE_SETTINGS.privacyContent,
            updatedAt: new Date().toISOString(),
          }).catch(() => {});
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'settings/general');
      }
    );

    return () => unsubscribe();
  }, []);

  // Customer Directory & Real-Time Firestore Sync (Starter-only tombstones -> zero trace for deleted real customers)
  const INITIAL_CUSTOMER_IDS = useRef<Set<string>>(
    new Set(INITIAL_CUSTOMERS_LIST.map((c) => c.id).filter((id): id is string => Boolean(id)))
  );
  const CUSTOMER_SYNC_CHANNEL = 'hb_customer_sync';
  const pendingCustomerWritesRef = useRef<Map<string, StoredCustomerInfo>>(new Map());

  const deletedCustomerIdsRef = useRef<string[]>(
    safeStorage
      .getJSON<string[]>('hb_deleted_customer_ids', [])
      .filter((id) => INITIAL_CUSTOMER_IDS.current.has(id))
  );

  const [customersList, setCustomersList] = useState<CustomerInfo[]>(() => {
    const deleted = safeStorage
      .getJSON<string[]>('hb_deleted_customer_ids', [])
      .filter((id) => INITIAL_CUSTOMER_IDS.current.has(id));
    const stored = safeStorage.getJSON<StoredCustomerInfo[]>(
      'hb_customers_list',
      INITIAL_CUSTOMERS_LIST
    );
    return stored.filter(
      (c) => (!c.id || (!deleted.includes(c.id) && !LEGACY_DEMO_CUSTOMER_IDS.has(c.id)))
    );
  });
  const customersListRef = useRef<StoredCustomerInfo[]>(customersList);
  useEffect(() => {
    customersListRef.current = customersList;
    safeStorage.setJSON('hb_customers_list', customersList);
  }, [customersList]);

  // Customer Profile - Clean slate for user, fully editable post-login
  const [customer, setCustomer] = useState<CustomerInfo>(() => {
    const saved = safeStorage.getJSON<CustomerInfo>('hb_customer', INITIAL_CUSTOMER);
    if (saved?.name === 'Md. Sahabull Islam' || saved?.phone === '01712345678') {
      safeStorage.setJSON('hb_customer', INITIAL_CUSTOMER);
      return INITIAL_CUSTOMER;
    }
    return saved || INITIAL_CUSTOMER;
  });
  const customerRef = useRef<StoredCustomerInfo>(customer);
  useEffect(() => {
    customerRef.current = customer;
    safeStorage.setJSON('hb_customer', customer);
  }, [customer]);

  const clearActiveCustomerSessionState = () => {
    clearCustomerUploadedMediaUrls();
    safeStorage.removeItem('hb_my_return_ids');
    safeStorage.removeItem('hb_my_review_ids');

    const blankCustomer: CustomerInfo = { ...INITIAL_CUSTOMER };
    customerRef.current = blankCustomer;
    setCustomer(blankCustomer);
    safeStorage.setJSON('hb_customer', blankCustomer);

    setCart([]);
    safeStorage.setJSON('hb_cart', []);
    setSavedItems([]);
    safeStorage.setJSON('hb_saved_items', []);
    safeStorage.removeItem('hb_wishlist');
    setActiveCoupon(null);
    setNotifications([]);
    safeStorage.setJSON('hb_notifications', []);

    setIsLoggedIn(false);
    safeStorage.setItem('hb_logged_in', 'false');
  };

  const broadcastCustomerSyncEvent = (payload: Record<string, any>) => {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(CUSTOMER_SYNC_CHANNEL);
        ch.postMessage(payload);
        ch.close();
      }
    } catch {
      // BroadcastChannel unsupported fallback handled by storage & Firestore listeners
    }
  };

  // Sync Firestore customers collection in real time so profile edits & deletions reflect immediately everywhere
  useEffect(() => {
    const customersColRef = collection(db, 'customers');
    const deletedCustomersDocRef = doc(db, 'settings', 'deleted_customers');

    const unsubDeleted = onSnapshot(
      deletedCustomersDocRef,
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data()?.ids)) {
          const remoteStarterDeleted: string[] = snap
            .data()
            .ids.filter((id: string) => INITIAL_CUSTOMER_IDS.current.has(id));
          const mergedDeleted = Array.from(
            new Set([...deletedCustomerIdsRef.current, ...remoteStarterDeleted])
          ).filter((id) => INITIAL_CUSTOMER_IDS.current.has(id));
          deletedCustomerIdsRef.current = mergedDeleted;
          safeStorage.setJSON('hb_deleted_customer_ids', mergedDeleted);
          setCustomersList((prev) =>
            prev.filter((c) => !c.id || !mergedDeleted.includes(c.id))
          );
          if (customerRef.current.id && mergedDeleted.includes(customerRef.current.id)) {
            clearActiveCustomerSessionState();
          }
        }
      },
      () => {}
    );

    const applyRemoteCustomers = (
      remoteDocs: StoredCustomerInfo[],
      fromServer: boolean
    ) => {
      let mergedList: StoredCustomerInfo[];
      let removedIds: string[] = [];

      if (fromServer) {
        // Clear confirmed pending writes once server reflects equal/newer timestamp
        remoteDocs.forEach((docItem) => {
          if (docItem.id) {
            const pending = pendingCustomerWritesRef.current.get(docItem.id);
            if (
              pending &&
              (!pending.updatedAt || !docItem.updatedAt || docItem.updatedAt >= pending.updatedAt)
            ) {
              pendingCustomerWritesRef.current.delete(docItem.id);
            }
          }
        });

        const reconciled = reconcileCustomersWithServer(
          customersListRef.current,
          remoteDocs,
          {
            starterIds: INITIAL_CUSTOMER_IDS.current,
            deletedStarterIds: deletedCustomerIdsRef.current,
            pendingWrites: pendingCustomerWritesRef.current,
          }
        );
        mergedList = reconciled.nextList;
        removedIds = reconciled.removedIds;
      } else {
        if (remoteDocs.length === 0) return;
        mergedList = mergeRemoteCustomersWithLocal(
          customersListRef.current,
          remoteDocs,
          deletedCustomerIdsRef.current
        );
      }

      customersListRef.current = mergedList;
      setCustomersList(mergedList);
      safeStorage.setJSON('hb_customers_list', mergedList);

      // If the active logged-in customer was permanently deleted from the server by Admin or another session, wipe local session
      const active = customerRef.current;
      if (
        fromServer &&
        isRealCustomerId(active.id) &&
        !INITIAL_CUSTOMER_IDS.current.has(active.id) &&
        removedIds.includes(active.id)
      ) {
        clearActiveCustomerSessionState();
        return;
      }

      // Keep active customer synced if updated (including status Suspended/Cancelled/Active or new avatar)
      const matchingRemote = mergedList.find((c) => doesCustomerMatch(c, active));
      if (matchingRemote) {
        const remoteTs = matchingRemote.updatedAt ? Date.parse(matchingRemote.updatedAt) : 0;
        const localTs = active.updatedAt ? Date.parse(active.updatedAt) : 0;
        if (remoteTs > localTs || (matchingRemote.status && matchingRemote.status !== active.status)) {
          const updatedActive = { ...active, ...matchingRemote };
          customerRef.current = updatedActive;
          setCustomer(updatedActive);
          safeStorage.setJSON('hb_customer', updatedActive);
        }
      }
    };

    getDocsFromServer(customersColRef)
      .then((serverSnap) => {
        const remoteDocs: StoredCustomerInfo[] = [];
        serverSnap.forEach((snapDoc) => {
          const data = snapDoc.data() as StoredCustomerInfo;
          remoteDocs.push({ ...data, id: data.id || snapDoc.id });
        });
        applyRemoteCustomers(remoteDocs, true);
      })
      .catch(() => {});

    const unsubCustomers = onSnapshot(
      customersColRef,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromServer = !snapshot.metadata.fromCache;
        if (snapshot.empty && !fromServer) return;
        const remoteDocs: StoredCustomerInfo[] = [];
        snapshot.forEach((snapDoc) => {
          const data = snapDoc.data() as StoredCustomerInfo;
          remoteDocs.push({ ...data, id: data.id || snapDoc.id });
        });
        applyRemoteCustomers(remoteDocs, fromServer);
      },
      () => {}
    );

    let syncChannel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        syncChannel = new BroadcastChannel(CUSTOMER_SYNC_CHANNEL);
        syncChannel.onmessage = (event) => {
          const msg = event.data;
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'CUSTOMER_UPSERTED' && msg.record) {
            const incoming = msg.record as StoredCustomerInfo;
            const merged = mergeRemoteCustomersWithLocal(
              customersListRef.current,
              [incoming],
              deletedCustomerIdsRef.current
            );
            customersListRef.current = merged;
            setCustomersList(merged);
            safeStorage.setJSON('hb_customers_list', merged);
            if (doesCustomerMatch(customerRef.current, incoming)) {
              const nextActive = { ...customerRef.current, ...incoming };
              customerRef.current = nextActive;
              setCustomer(nextActive);
              safeStorage.setJSON('hb_customer', nextActive);
            }
          } else if (msg.type === 'CUSTOMER_PURGED') {
            const purgedIds = new Set<string>(Array.isArray(msg.customerIds) ? msg.customerIds : []);
            const purgedPhones = new Set<string>(Array.isArray(msg.phones) ? msg.phones : []);
            const purgedOrderIds = new Set<string>(Array.isArray(msg.orderIds) ? msg.orderIds : []);
            const purgedTicketIds = new Set<string>(Array.isArray(msg.ticketIds) ? msg.ticketIds : []);
            const purgedReturnIds = new Set<string>(Array.isArray(msg.returnIds) ? msg.returnIds : []);
            const purgedReviewIds = new Set<string>(Array.isArray(msg.reviewIds) ? msg.reviewIds : []);

            purgedIds.forEach((id) => pendingCustomerWritesRef.current.delete(id));

            setCustomersList((prev) => {
              const filtered = prev.filter((c) => {
                if (c.id && purgedIds.has(c.id)) return false;
                const p = normalizeCustomerPhone(c.phone);
                if (p && purgedPhones.has(p)) return false;
                return true;
              });
              customersListRef.current = filtered;
              safeStorage.setJSON('hb_customers_list', filtered);
              return filtered;
            });

            if (purgedOrderIds.size > 0) {
              setOrders((prev) => {
                const filtered = prev.filter((o) => !purgedOrderIds.has(o.id));
                ordersRef.current = filtered;
                safeStorage.setJSON('hb_orders', filtered);
                return filtered;
              });
            }
            if (purgedTicketIds.size > 0) {
              setTickets((prev) => {
                const filtered = prev.filter((t) => !purgedTicketIds.has(t.id));
                ticketsRef.current = filtered;
                safeStorage.setJSON('hb_tickets', filtered);
                return filtered;
              });
            }
            if (purgedReturnIds.size > 0) {
              setReturns((prev) => {
                const filtered = prev.filter((r) => !purgedReturnIds.has(r.id));
                returnsRef.current = filtered;
                safeStorage.setJSON('hb_returns', filtered);
                return filtered;
              });
            }
            if (purgedReviewIds.size > 0) {
              setReviews((prev) => {
                const filtered = prev.filter((rev) => !purgedReviewIds.has(rev.id));
                reviewsRef.current = filtered;
                safeStorage.setJSON('hb_reviews', filtered);
                return filtered;
              });
            }

            const active = customerRef.current;
            const activePhone = normalizeCustomerPhone(active.phone);
            if (
              (isRealCustomerId(active.id) && purgedIds.has(active.id)) ||
              (activePhone && purgedPhones.has(activePhone))
            ) {
              clearActiveCustomerSessionState();
            }
          }
        };
      }
    } catch {
      // ignore BroadcastChannel failures
    }

    // Also listen for localStorage updates across tabs in the same browser
    const handleCrossTabStorage = (e: StorageEvent) => {
      if (e.key === 'hb_customers_list' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as StoredCustomerInfo[];
          if (Array.isArray(parsed)) {
            customersListRef.current = parsed;
            setCustomersList(parsed);
          }
        } catch {}
      }
      if (e.key === 'hb_customer' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as StoredCustomerInfo;
          if (parsed) {
            customerRef.current = parsed;
            setCustomer(parsed);
          }
        } catch {}
      }
      if (e.key === 'hb_orders' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as Order[];
          if (Array.isArray(parsed)) {
            ordersRef.current = parsed;
            setOrders(parsed);
          }
        } catch {}
      }
      if (e.key === 'hb_tickets' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as SupportTicket[];
          if (Array.isArray(parsed)) {
            ticketsRef.current = parsed;
            setTickets(parsed);
          }
        } catch {}
      }
      if (e.key === 'hb_returns' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as ReturnRequest[];
          if (Array.isArray(parsed)) {
            returnsRef.current = parsed;
            setReturns(parsed);
          }
        } catch {}
      }
      if (e.key === 'hb_reviews' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as ProductReview[];
          if (Array.isArray(parsed)) {
            reviewsRef.current = parsed;
            setReviews(parsed);
          }
        } catch {}
      }
      if (e.key === 'hb_activity_logs' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as ActivityLog[];
          if (Array.isArray(parsed)) {
            activityLogsRef.current = parsed;
            setActivityLogs(parsed);
          }
        } catch {}
      }
    };
    window.addEventListener('storage', handleCrossTabStorage);

    return () => {
      unsubDeleted();
      unsubCustomers();
      if (syncChannel) syncChannel.close();
      window.removeEventListener('storage', handleCrossTabStorage);
    };
  }, []);

  const persistCustomerToFirestore = (record: StoredCustomerInfo) => {
    if (!isRealCustomerId(record.id)) return;
    try {
      const cleanCust = sanitizeForFirestore({
        ...record,
        updatedAt: record.updatedAt || new Date().toISOString(),
      });
      pendingCustomerWritesRef.current.set(record.id, cleanCust);
      broadcastCustomerSyncEvent({ type: 'CUSTOMER_UPSERTED', record: cleanCust });
      setDoc(doc(db, 'customers', record.id), cleanCust, { merge: true })
        .then(() => {
          pendingCustomerWritesRef.current.delete(record.id!);
        })
        .catch(() => {});
    } catch (err) {
      console.warn('Customer Firestore sync skipped:', err);
    }
  };

  const updateCustomerAccount = (customerId: string, updated: Partial<CustomerInfo>) => {
    const nowIso = new Date().toISOString();
    let updatedRecord: StoredCustomerInfo | undefined;
    const nextList = customersListRef.current.map((c) => {
      if (c.id === customerId) {
        updatedRecord = { ...c, ...updated, updatedAt: nowIso };
        return updatedRecord;
      }
      return c;
    });
    customersListRef.current = nextList;
    setCustomersList(nextList);
    safeStorage.setJSON('hb_customers_list', nextList);

    if (updatedRecord) {
      persistCustomerToFirestore(updatedRecord);
      if (doesCustomerMatch(customerRef.current, updatedRecord)) {
        const nextActive = { ...customerRef.current, ...updatedRecord };
        customerRef.current = nextActive;
        setCustomer(nextActive);
        safeStorage.setJSON('hb_customer', nextActive);
      }
    }

    logActivity('Customer Account Modified', 'Customers', `Updated customer ${customerId} (Status: ${updated.status || 'Active'})`, customerId);
    showToast('গ্রাহক অ্যাকাউন্ট সফলভাবে আপডেট হয়েছে');
  };

  const setCustomerAccountStatus = (
    customerId: string,
    nextStatus: 'Active' | 'Suspended' | 'Cancelled'
  ) => {
    const nowIso = new Date().toISOString();
    const target = customersListRef.current.find((c) => c.id === customerId);
    const nextList = customersListRef.current.map((c) =>
      c.id === customerId ? { ...c, status: nextStatus, updatedAt: nowIso } : c
    );
    customersListRef.current = nextList;
    setCustomersList(nextList);
    safeStorage.setJSON('hb_customers_list', nextList);

    const updatedTarget = nextList.find((c) => c.id === customerId);
    if (updatedTarget) persistCustomerToFirestore(updatedTarget);

    if (
      customerRef.current.id === customerId ||
      (normalizeCustomerPhone(customerRef.current.phone) &&
        normalizeCustomerPhone(customerRef.current.phone) === normalizeCustomerPhone(target?.phone))
    ) {
      const nextActive = { ...customerRef.current, status: nextStatus, updatedAt: nowIso };
      customerRef.current = nextActive;
      setCustomer(nextActive);
      safeStorage.setJSON('hb_customer', nextActive);
    }

    const notifCopy =
      nextStatus === 'Suspended'
        ? {
            title: 'অ্যাকাউন্ট ডিজেবল নোটিফিকেশন',
            message: 'প্রিয় গ্রাহক, আপনার অ্যাকাউন্টটি অ্যাডমিন কর্তৃক সাময়িকভাবে ডিজেবল (Disabled) করা হয়েছে।',
            action: 'Customer Disabled',
            toast: 'গ্রাহক অ্যাকাউন্ট ডিজেবল (Suspended) করা হয়েছে',
          }
        : nextStatus === 'Cancelled'
          ? {
              title: 'অ্যাকাউন্ট ক্যানসেল নোটিফিকেশন',
              message: 'প্রিয় গ্রাহক, আপনার অ্যাকাউন্টটি অ্যাডমিন কর্তৃক ক্যানসেল (Cancelled) করা হয়েছে।',
              action: 'Customer Cancelled',
              toast: 'গ্রাহক অ্যাকাউন্ট ক্যানসেল (Cancelled) করা হয়েছে',
            }
          : {
              title: 'অ্যাকাউন্ট সক্রিয়করণ নোটিফিকেশন',
              message: 'প্রিয় গ্রাহক, আপনার অ্যাকাউন্টটি পুনরায় সক্রিয় করা হয়েছে।',
              action: 'Customer Activated',
              toast: 'গ্রাহক অ্যাকাউন্ট সক্রিয় করা হয়েছে',
            };

    const statusNotif: AppNotification = {
      id: `notif-${Date.now()}`,
      type: 'account',
      title: notifCopy.title,
      message: notifCopy.message,
      timestamp: 'এইমাত্র',
      isRead: false,
      linkPage: 'profile',
    };
    setNotifications((prev) => [statusNotif, ...prev]);

    logActivity(
      notifCopy.action,
      'Customers',
      `${notifCopy.action} ${customerId} (${target?.name || ''})`,
      customerId
    );
    showToast(notifCopy.toast);
  };

  const suspendCustomer = (customerId: string) => {
    setCustomerAccountStatus(customerId, 'Suspended');
  };

  const cancelCustomer = (customerId: string) => {
    setCustomerAccountStatus(customerId, 'Cancelled');
  };

  const activateCustomer = (customerId: string) => {
    setCustomerAccountStatus(customerId, 'Active');
  };

  const purgeCustomerRecords = async (options: {
    targetCustomers: StoredCustomerInfo[];
    explicitCustomerIds?: string[];
    extraMediaUrls?: string[];
    wipeActiveSession?: boolean;
  }) => {
    const {
      targetCustomers,
      explicitCustomerIds = [],
      extraMediaUrls = [],
      wipeActiveSession = false,
    } = options;

    const customerIdsToDelete = Array.from(
      new Set(
        [...explicitCustomerIds, ...targetCustomers.map((c) => c.id)].filter(isRealCustomerId)
      )
    );
    const idSet = new Set(customerIdsToDelete);
    const phonesSet = new Set(
      targetCustomers
        .map((c) => normalizeCustomerPhone(c.phone))
        .filter((p): p is string => Boolean(p))
    );
    const emailsSet = new Set(
      targetCustomers
        .map((c) => (c.email || '').trim().toLowerCase())
        .filter(Boolean)
    );

    const activeMatchesTarget =
      wipeActiveSession ||
      (isRealCustomerId(customerRef.current.id) && idSet.has(customerRef.current.id)) ||
      (normalizeCustomerPhone(customerRef.current.phone) &&
        phonesSet.has(normalizeCustomerPhone(customerRef.current.phone))) ||
      targetCustomers.some((tc) => doesCustomerMatch(tc, customerRef.current));

    customerIdsToDelete.forEach((cid) => pendingCustomerWritesRef.current.delete(cid));

    // 1. Delete ALL uploaded photos/avatars from Cloudinary & local media store
    const mediaUrlsToDelete = Array.from(
      new Set(
        [
          ...extraMediaUrls,
          ...targetCustomers.map((c) => c.avatar),
          ...(activeMatchesTarget ? [customerRef.current.avatar, ...getCustomerUploadedMediaUrls()] : []),
        ].filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
      )
    );
    if (mediaUrlsToDelete.length > 0) {
      await deleteMediaAssetsForUrls(mediaUrlsToDelete).catch(() => {});
    }

    // 2. Remove matching customers from Admin Panel list, localStorage, and Firestore
    const remainingCustomers = customersListRef.current.filter((c) => {
      if (c.id && idSet.has(c.id)) return false;
      const phone = normalizeCustomerPhone(c.phone);
      if (phone && phonesSet.has(phone)) return false;
      if (targetCustomers.some((tc) => doesCustomerMatch(c, tc))) return false;
      return true;
    });
    customersListRef.current = remainingCustomers;
    setCustomersList(remainingCustomers);
    safeStorage.setJSON('hb_customers_list', remainingCustomers);

    // Track ONLY starter IDs in Firestore tombstones so real deleted customers leave ZERO trace
    const starterCustDeletes = customerIdsToDelete.filter((id) =>
      INITIAL_CUSTOMER_IDS.current.has(id)
    );
    if (starterCustDeletes.length > 0) {
      const nextStarterDeleted = Array.from(
        new Set([...deletedCustomerIdsRef.current, ...starterCustDeletes])
      ).filter((id) => INITIAL_CUSTOMER_IDS.current.has(id));
      deletedCustomerIdsRef.current = nextStarterDeleted;
      safeStorage.setJSON('hb_deleted_customer_ids', nextStarterDeleted);
      await setDoc(doc(db, 'settings', 'deleted_customers'), {
        ids: nextStarterDeleted,
      }).catch(() => {});
    }

    if (customerIdsToDelete.length > 0) {
      await Promise.all(
        customerIdsToDelete.map((cid) =>
          deleteDoc(doc(db, 'customers', cid)).catch((err) => {
            console.warn('[Firestore customer delete warning]:', err);
          })
        )
      );
    }

    // 3. Delete ALL orders placed by the customer(s) from Firestore & localStorage
    const matchingOrderIds = ordersRef.current
      .filter((ord) => {
        const ordCustId = ord.customer?.id;
        if (ordCustId && idSet.has(ordCustId)) return true;
        return targetCustomers.some((tc) => filterOrdersForCustomer([ord], tc).length > 0);
      })
      .map((o) => o.id);

    if (matchingOrderIds.length > 0) {
      const ordSet = new Set(matchingOrderIds);
      const remainingOrders = ordersRef.current.filter((o) => !ordSet.has(o.id));
      ordersRef.current = remainingOrders;
      setOrders(remainingOrders);
      safeStorage.setJSON('hb_orders', remainingOrders);
      matchingOrderIds.forEach((oid) => pendingOrderWritesRef.current.delete(oid));

      const starterOrdDeletes = matchingOrderIds.filter((oid) =>
        INITIAL_ORDER_IDS.current.has(oid)
      );
      if (starterOrdDeletes.length > 0) {
        const nextStarterOrdDeleted = Array.from(
          new Set([...deletedOrderIdsRef.current, ...starterOrdDeletes])
        ).filter((id) => INITIAL_ORDER_IDS.current.has(id));
        deletedOrderIdsRef.current = nextStarterOrdDeleted;
        safeStorage.setJSON('hb_deleted_order_ids', nextStarterOrdDeleted);
        await setDoc(doc(db, 'settings', 'deleted_orders'), {
          ids: nextStarterOrdDeleted,
        }).catch(() => {});
      }

      await Promise.all(
        matchingOrderIds.map((oid) =>
          deleteDoc(doc(db, 'orders', oid)).catch((err) => {
            console.warn('[Firestore order delete warning]:', err);
          })
        )
      );
    }

    // 4. Remove support tickets, returns, and reviews belonging to the customer
    const deletedTicketIds = ticketsRef.current
      .filter((t) => targetCustomers.some((tc) => filterTicketsForCustomer([t], tc).length > 0))
      .map((t) => t.id);
    if (deletedTicketIds.length > 0) {
      const tSet = new Set(deletedTicketIds);
      const remainingTickets = ticketsRef.current.filter((t) => !tSet.has(t.id));
      ticketsRef.current = remainingTickets;
      setTickets(remainingTickets);
      safeStorage.setJSON('hb_tickets', remainingTickets);
      persistTicketsToFirestore(remainingTickets);
    }

    const myReturnIds = activeMatchesTarget
      ? safeStorage.getJSON<string[]>('hb_my_return_ids', [])
      : [];
    const deletedReturnIds = returnsRef.current
      .filter(
        (r) =>
          myReturnIds.includes(r.id) ||
          matchingOrderIds.includes(r.orderId) ||
          (r.customerId && idSet.has(r.customerId))
      )
      .map((r) => r.id);
    if (deletedReturnIds.length > 0) {
      const rSet = new Set(deletedReturnIds);
      const remainingReturns = returnsRef.current.filter((r) => !rSet.has(r.id));
      returnsRef.current = remainingReturns;
      setReturns(remainingReturns);
      safeStorage.setJSON('hb_returns', remainingReturns);
      persistReturnsToFirestore(remainingReturns);
    }

    const myReviewIds = activeMatchesTarget
      ? safeStorage.getJSON<string[]>('hb_my_review_ids', [])
      : [];
    const deletedReviewIds = reviewsRef.current
      .filter(
        (rev) =>
          myReviewIds.includes(rev.id) ||
          (rev.customerId && idSet.has(rev.customerId))
      )
      .map((rev) => rev.id);
    if (deletedReviewIds.length > 0) {
      const revSet = new Set(deletedReviewIds);
      const remainingReviews = reviewsRef.current.filter((rev) => !revSet.has(rev.id));
      reviewsRef.current = remainingReviews;
      setReviews(remainingReviews);
      safeStorage.setJSON('hb_reviews', remainingReviews);
      persistReviewsToFirestore(remainingReviews);
    }

    // 5. Purge personal traces from Admin Activity Logs
    const recordIdsToPurge = new Set([
      ...customerIdsToDelete,
      ...matchingOrderIds,
      ...deletedTicketIds,
      ...deletedReturnIds,
    ]);
    const namesSet = targetCustomers
      .map((c) => (c.name || '').trim())
      .filter((n) => n.length >= 3);

    const remainingLogs = activityLogsRef.current.filter((log) => {
      if (log.recordId && recordIdsToPurge.has(log.recordId)) return false;
      if (log.details) {
        for (const cid of customerIdsToDelete) {
          if (log.details.includes(cid)) return false;
        }
        for (const oid of matchingOrderIds) {
          if (log.details.includes(oid)) return false;
        }
        for (const ph of phonesSet) {
          if (ph && log.details.includes(ph)) return false;
        }
        for (const em of emailsSet) {
          if (em && log.details.toLowerCase().includes(em)) return false;
        }
        if (
          namesSet.some(
            (nm) =>
              log.details.includes(nm) &&
              (log.module === 'Customers' ||
                log.module === 'Orders' ||
                log.module === 'Support' ||
                log.module === 'Returns')
          )
        ) {
          return false;
        }
      }
      return true;
    });
    if (remainingLogs.length !== activityLogsRef.current.length) {
      activityLogsRef.current = remainingLogs;
      setActivityLogs(remainingLogs);
      safeStorage.setJSON('hb_activity_logs', remainingLogs);
    }

    // 6. Broadcast permanent deletion to all other open tabs
    broadcastCustomerSyncEvent({
      type: 'CUSTOMER_PURGED',
      customerIds: customerIdsToDelete,
      phones: Array.from(phonesSet),
      orderIds: matchingOrderIds,
      ticketIds: deletedTicketIds,
      returnIds: deletedReturnIds,
      reviewIds: deletedReviewIds,
    });

    // 7. Wipe local session if the active customer was deleted
    if (activeMatchesTarget) {
      clearActiveCustomerSessionState();
    }
  };

  const deleteCustomer = async (customerId: string) => {
    const target = customersListRef.current.find((c) => c.id === customerId);
    const matchingTargets = target
      ? customersListRef.current.filter((c) => doesCustomerMatch(c, target))
      : [];
    const allTargets = matchingTargets.length > 0 ? matchingTargets : target ? [target] : [];

    await purgeCustomerRecords({
      targetCustomers: allTargets,
      explicitCustomerIds: [customerId],
    });

    showToast(
      language === 'bn'
        ? 'গ্রাহক অ্যাকাউন্ট ও সকল তথ্য সব ডাটাবেজ থেকে স্থায়ীভাবে মুছে ফেলা হয়েছে'
        : 'Customer account and all associated data permanently deleted from all databases'
    );
  };


  // Cart
  const [cart, setCart] = useState<CartItem[]>(() => {
    return safeStorage.getJSON('hb_cart', []);
  });

  useEffect(() => {
    safeStorage.setJSON('hb_cart', cart);
  }, [cart]);

  // Saved Items - Clean slate with one-time migration from legacy key
  const [savedItems, setSavedItems] = useState<string[]>(() => {
    const saved = safeStorage.getJSON<string[]>('hb_saved_items', []);
    if (Array.isArray(saved) && saved.length > 0) {
      return saved;
    }
    const legacy = safeStorage.getJSON<string[]>('hb_wishlist', []);
    if (Array.isArray(legacy) && legacy.length > 0) {
      if (
        legacy.length === 2 &&
        legacy.includes('hb-prod-1') &&
        legacy.includes('hb-prod-5')
      ) {
        safeStorage.removeItem('hb_wishlist');
        safeStorage.setJSON('hb_saved_items', []);
        return [];
      }
      safeStorage.setJSON('hb_saved_items', legacy);
      safeStorage.removeItem('hb_wishlist');
      return legacy;
    }
    safeStorage.removeItem('hb_wishlist');
    return [];
  });

  useEffect(() => {
    safeStorage.setJSON('hb_saved_items', savedItems);
  }, [savedItems]);

  // Orders: Centralized Firestore Database Synchronization (Starter-only tombstones -> zero trace for deleted real orders)
  const INITIAL_ORDER_IDS = useRef<Set<string>>(new Set(INITIAL_ORDERS.map((o) => o.id)));
  const pendingOrderWritesRef = useRef<Map<string, Order>>(new Map());

  const deletedOrderIdsRef = useRef<string[]>(
    safeStorage
      .getJSON<string[]>('hb_deleted_order_ids', [])
      .filter((id) => INITIAL_ORDER_IDS.current.has(id))
  );

  const [orders, setOrders] = useState<Order[]>(() => {
    const deleted = safeStorage
      .getJSON<string[]>('hb_deleted_order_ids', [])
      .filter((id) => INITIAL_ORDER_IDS.current.has(id));
    const stored = safeStorage.getJSON<Order[]>('hb_orders', INITIAL_ORDERS);
    return Array.isArray(stored)
      ? stored.filter((o) => !deleted.includes(o.id) && !LEGACY_DEMO_ORDER_IDS.has(o.id))
      : [];
  });
  const ordersRef = useRef<Order[]>(orders);

  useEffect(() => {
    ordersRef.current = orders;
    safeStorage.setJSON('hb_orders', orders);
  }, [orders]);

  // Listen to Firestore orders collection & starter deleted_orders tombstone in real time
  useEffect(() => {
    const ordersColRef = collection(db, 'orders');
    const deletedOrdersDocRef = doc(db, 'settings', 'deleted_orders');

    const unsubDeletedOrders = onSnapshot(
      deletedOrdersDocRef,
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data()?.ids)) {
          const remoteStarterDeleted: string[] = snap
            .data()
            .ids.filter((id: string) => INITIAL_ORDER_IDS.current.has(id));
          const mergedDeleted = Array.from(
            new Set([...deletedOrderIdsRef.current, ...remoteStarterDeleted])
          ).filter((id) => INITIAL_ORDER_IDS.current.has(id));
          deletedOrderIdsRef.current = mergedDeleted;
          safeStorage.setJSON('hb_deleted_order_ids', mergedDeleted);
          setOrders((prev) => prev.filter((o) => !mergedDeleted.includes(o.id)));
        }
      },
      () => {}
    );

    const unsubscribe = onSnapshot(
      ordersColRef,
      { includeMetadataChanges: true },
      (snapshot) => {
        const fromServer = !snapshot.metadata.fromCache;
        if (snapshot.empty && !fromServer) return;

        const deletedStarterSet = new Set(deletedOrderIdsRef.current);
        const byId = new Map<string, Order>();

        if (!fromServer) {
          ordersRef.current.forEach((o) => {
            if (!deletedStarterSet.has(o.id)) {
              byId.set(o.id, o);
            }
          });
        } else {
          // Preserve starter orders unless explicitly deleted
          ordersRef.current.forEach((o) => {
            if (INITIAL_ORDER_IDS.current.has(o.id) && !deletedStarterSet.has(o.id)) {
              byId.set(o.id, o);
            }
          });
        }

        snapshot.forEach((snapDoc) => {
          const ord = snapDoc.data() as Order;
          const ordId = ord?.id || snapDoc.id;
          if (ord && !deletedStarterSet.has(ordId)) {
            byId.set(ordId, { ...ord, id: ordId });
            if (fromServer && !snapDoc.metadata.hasPendingWrites) {
              pendingOrderWritesRef.current.delete(ordId);
            }
          }
        });

        pendingOrderWritesRef.current.forEach((pendingOrd, id) => {
          if (!deletedStarterSet.has(id)) {
            byId.set(id, pendingOrd);
          }
        });

        const nextOrders = Array.from(byId.values());
        ordersRef.current = nextOrders;
        setOrders(nextOrders);
        safeStorage.setJSON('hb_orders', nextOrders);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'orders');
      }
    );

    return () => {
      unsubDeletedOrders();
      unsubscribe();
    };
  }, []);

  // Customer state is initialized above alongside customersList for real-time sync

  // Returns (Real-time Firestore Sync via settings/returns)
  const [returns, setReturns] = useState<ReturnRequest[]>(() => {
    const saved = safeStorage.getJSON<ReturnRequest[]>('hb_returns', INITIAL_RETURNS);
    return Array.isArray(saved) ? saved.filter((r) => !LEGACY_DEMO_RETURN_IDS.has(r.id)) : [];
  });
  const returnsRef = useRef<ReturnRequest[]>(returns);

  useEffect(() => {
    returnsRef.current = returns;
    safeStorage.setJSON('hb_returns', returns);
  }, [returns]);

  const persistReturnsToFirestore = (items: ReturnRequest[]) => {
    setDoc(
      doc(db, 'settings', 'returns'),
      sanitizeForFirestore({ items: items.slice(0, 200), updatedAt: new Date().toISOString() })
    ).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, 'settings/returns');
    });
  };

  useEffect(() => {
    const returnsDocRef = doc(db, 'settings', 'returns');
    const unsubReturns = onSnapshot(
      returnsDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data?.items)) {
            const cleaned = (data.items as ReturnRequest[]).filter(
              (r) => !LEGACY_DEMO_RETURN_IDS.has(r.id)
            );
            returnsRef.current = cleaned;
            setReturns(cleaned);
            safeStorage.setJSON('hb_returns', cleaned);
          }
        } else if (returnsRef.current.length > 0) {
          persistReturnsToFirestore(returnsRef.current);
        }
      },
      () => {}
    );
    return () => unsubReturns();
  }, []);

  const updateReturnStatus = (returnId: string, status: ReturnRequest['status'], comments?: string) => {
    setReturns((prev) => {
      const next = prev.map((r) =>
        r.id === returnId ? { ...r, status, comments: comments || r.comments } : r
      );
      returnsRef.current = next;
      safeStorage.setJSON('hb_returns', next);
      persistReturnsToFirestore(next);
      return next;
    });
    logActivity('Return Request Updated', 'Orders', `Return request ${returnId} marked as ${status}`, returnId);
    showToast(`রিটার্ন আবেদন স্ট্যাটাস: ${status}`);
  };

  // Reviews (Real-time Firestore Sync via settings/reviews)
  const [reviews, setReviews] = useState<ProductReview[]>(() => {
    const saved = safeStorage.getJSON<ProductReview[]>('hb_reviews', INITIAL_REVIEWS);
    return Array.isArray(saved) ? saved.filter((r) => !LEGACY_DEMO_REVIEW_IDS.has(r.id)) : [];
  });
  const reviewsRef = useRef<ProductReview[]>(reviews);

  useEffect(() => {
    reviewsRef.current = reviews;
    safeStorage.setJSON('hb_reviews', reviews);
  }, [reviews]);

  const persistReviewsToFirestore = (items: ProductReview[]) => {
    setDoc(
      doc(db, 'settings', 'reviews'),
      sanitizeForFirestore({ items: items.slice(0, 300), updatedAt: new Date().toISOString() })
    ).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, 'settings/reviews');
    });
  };

  useEffect(() => {
    const reviewsDocRef = doc(db, 'settings', 'reviews');
    const unsubReviews = onSnapshot(
      reviewsDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data?.items)) {
            const cleaned = (data.items as ProductReview[]).filter(
              (r) => !LEGACY_DEMO_REVIEW_IDS.has(r.id)
            );
            reviewsRef.current = cleaned;
            setReviews(cleaned);
            safeStorage.setJSON('hb_reviews', cleaned);
          }
        } else if (reviewsRef.current.length > 0) {
          persistReviewsToFirestore(reviewsRef.current);
        }
      },
      () => {}
    );
    return () => unsubReviews();
  }, []);

  purgeProductDependenciesRef.current = (productId: string, names: string[]) => {
    setReviews((prev) => {
      const next = purgeProductReviews(prev, productId);
      reviewsRef.current = next;
      safeStorage.setJSON('hb_reviews', next);
      persistReviewsToFirestore(next);
      return next;
    });
    setActivityLogs((prev) => {
      const next = purgeProductActivityLogs(prev, productId, names);
      safeStorage.setJSON('hb_activity_logs', next);
      return next;
    });
  };

  const updateReviewStatus = (reviewId: string, status: 'Approved' | 'Pending' | 'Hidden', reply?: string) => {
    setReviews((prev) => {
      const next = prev.map((r) =>
        r.id === reviewId ? { ...r, status, adminReply: reply !== undefined ? reply : r.adminReply } : r
      );
      reviewsRef.current = next;
      safeStorage.setJSON('hb_reviews', next);
      persistReviewsToFirestore(next);
      return next;
    });
    logActivity('Review Moderated', 'Reviews', `Review ${reviewId} set to ${status}`, reviewId);
    showToast('রিভিউ স্ট্যাটাস হালনাগাদ হয়েছে');
  };

  // Notifications - Clean slate without dummy samples
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    const saved = safeStorage.getJSON<AppNotification[]>('hb_notifications', []);
    if (Array.isArray(saved) && saved.some((n) => n.id?.startsWith('notif-1') || n.id?.startsWith('notif-2'))) {
      safeStorage.setJSON('hb_notifications', []);
      return [];
    }
    return Array.isArray(saved) ? saved : [];
  });

  useEffect(() => {
    safeStorage.setJSON('hb_notifications', notifications);
  }, [notifications]);

  // Navigation
  const navigateTo = (page: PageId, params: Record<string, any> = {}) => {
    setCurrentPage(page);
    setPageParams(params);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (typeof window !== 'undefined') {
      if (page === 'admin-dashboard') {
        if (window.location.pathname !== '/owner') {
          window.history.pushState(null, '', '/owner');
        }
      } else {
        if (window.location.pathname === '/owner') {
          window.history.pushState(null, '', '/');
        }
      }
    }
  };

  // Cart operations with real-time stock and expiry guard
  const addToCart = (product: Product, quantity = 1) => {
    if (product.stock <= 0 || isProductExpired(product.expiryDate)) {
      showToast(
        language === 'bn'
          ? 'দুঃখিত, পণ্যটির স্টক বর্তমানে শেষ বা মেয়াদোত্তীর্ণ'
          : 'Sorry, this product is currently out of stock or expired'
      );
      return;
    }

    const existing = cart.find((item) => item.productId === product.id);
    const currentQty = existing?.quantity || 0;
    const targetQty = Math.min(product.stock, currentQty + quantity);

    if (currentQty >= product.stock) {
      showToast(
        language === 'bn'
          ? `সর্বোচ্চ ${formatLocalizedNumber(product.stock, language)} টি স্টকে উপলব্ধ`
          : `Maximum ${formatLocalizedNumber(product.stock, language)} available in stock`
      );
      return;
    }

    setCart((prev) => {
      const found = prev.find((item) => item.productId === product.id);
      if (found) {
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: targetQty, product }
            : item
        );
      }
      return [...prev, { productId: product.id, quantity: targetQty, product }];
    });

    showToast(language === 'bn' ? `${product.nameBn} কার্টে যোগ করা হয়েছে` : `${product.name} added to cart`);
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    showToast(language === 'bn' ? 'পণ্য কার্ট থেকে অপসারিত হয়েছে' : 'Item removed from cart');
  };

  const updateCartQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    const liveProduct = products.find((p) => p.id === productId);
    const maxStock = liveProduct?.stock;
    if (typeof maxStock === 'number' && maxStock > 0 && quantity > maxStock) {
      showToast(
        language === 'bn'
          ? `সর্বোচ্চ ${formatLocalizedNumber(maxStock, language)} টি স্টকে উপলব্ধ`
          : `Maximum ${formatLocalizedNumber(maxStock, language)} available in stock`
      );
      setCart((prev) =>
        prev.map((item) => (item.productId === productId ? { ...item, quantity: maxStock } : item))
      );
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, quantity } : item))
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  // Calculate cart totals dynamically with selected courier, Daraz-style zone, free delivery rules, and coupons
  const calculateTotals = (): CartTotalsType => {
    const subtotal = cart.reduce((acc, item) => {
      const priceCalc = calculateEffectivePrice(
        item.product.regularPrice,
        item.product.discountPercentage,
        item.product.discountStartDate,
        item.product.discountEndDate
      );
      return acc + priceCalc.effectivePrice * item.quantity;
    }, 0);

    const activeCourier =
      couriers.find((c) => c.id === selectedCourierId && c.isActive) ||
      couriers.find((c) => c.isActive) ||
      couriers[0];

    const freeDeliveryEnabled = websiteSettings.freeDeliveryEnabled !== false;
    const freeThreshold = Number(websiteSettings.freeDeliveryThreshold ?? 1000);
    const allItemsFreeDelivery =
      cart.length > 0 && cart.every((item) => Boolean(item.product.isFreeDelivery));
    const hasProductFreeDelivery = cart.some((item) => Boolean(item.product.isFreeDelivery));
    const chargeableWeightKg = Math.max(
      0.5,
      cart.reduce(
        (sum, item) => sum + (item.product.isFreeDelivery ? 0 : item.quantity * 0.5),
        0
      ) + 0.5
    );

    let deliveryCharge = 0;
    let isFreeResult = false;
    let shippingZoneLabelBn = 'ঢাকা মেট্রো জোন';
    let shippingZoneLabelEn = 'Dhaka Metro';

    if (cart.length > 0 && activeCourier) {
      const deliveryRes = calculateCourierDeliveryCharge({
        courier: activeCourier,
        district: customer.district || 'Dhaka',
        upazila: customer.upazila || '',
        thana: customer.thana || '',
        weightKg: chargeableWeightKg,
        subtotal,
        freeDeliveryThreshold: freeThreshold,
        freeDeliveryEnabled,
        allItemsFreeDelivery,
      });
      deliveryCharge = deliveryRes.charge;
      isFreeResult = deliveryRes.isFree;
      shippingZoneLabelBn = deliveryRes.zoneLabelBn;
      shippingZoneLabelEn = deliveryRes.zoneLabelEn;
    }

    // Coupon discount calculation
    let couponDiscount = 0;
    if (activeCoupon && subtotal >= activeCoupon.minOrderValue) {
      if (activeCoupon.discountType === 'percentage') {
        const calculated = Math.round((subtotal * activeCoupon.discountValue) / 100);
        couponDiscount = activeCoupon.maxDiscount
          ? Math.min(activeCoupon.maxDiscount, calculated)
          : calculated;
      } else {
        couponDiscount = Math.min(subtotal, activeCoupon.discountValue);
      }
    }

    const total = Math.max(0, subtotal - couponDiscount + deliveryCharge);

    return {
      subtotal,
      deliveryCharge,
      couponDiscount,
      total,
      qualifiesForFreeDelivery:
        allItemsFreeDelivery ||
        isFreeResult ||
        (freeDeliveryEnabled && freeThreshold > 0 && subtotal >= freeThreshold && subtotal > 0),
      freeDeliveryEnabled,
      freeDeliveryThreshold: freeThreshold,
      allItemsFreeDelivery,
      hasProductFreeDelivery,
      selectedCourierName: activeCourier?.nameBn || activeCourier?.name || 'স্ট্যান্ডার্ড কুরিয়ার',
      shippingZoneLabelBn,
      shippingZoneLabelEn,
    };
  };

  const cartTotals = calculateTotals();

  // Saved Items
  const toggleSavedItem = (productId: string) => {
    setSavedItems((prev) => {
      const exists = prev.includes(productId);
      if (exists) {
        showToast(
          language === 'bn'
            ? 'সংরক্ষিত পণ্যের তালিকা থেকে সরানো হয়েছে'
            : 'Removed from Saved Items'
        );
        return prev.filter((id) => id !== productId);
      } else {
        showToast(
          language === 'bn'
            ? 'সংরক্ষিত পণ্যের তালিকায় যুক্ত করা হয়েছে'
            : 'Added to Saved Items'
        );
        return [...prev, productId];
      }
    });
  };

  const isInSavedItems = (productId: string) => savedItems.includes(productId);

  const moveToCartFromSavedItems = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (product) {
      addToCart(product, 1);
      setSavedItems((prev) => prev.filter((id) => id !== productId));
    }
  };

  const moveAllToCartFromSavedItems = (productIds?: string[]) => {
    const targetIds = productIds && productIds.length > 0 ? productIds : savedItems;
    const toMove = products.filter((p) => targetIds.includes(p.id));
    if (toMove.length === 0) return;

    setCart((prev) => {
      const next = [...prev];
      for (const product of toMove) {
        const idx = next.findIndex((item) => item.productId === product.id);
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        } else {
          next.push({ productId: product.id, quantity: 1, product });
        }
      }
      return next;
    });
    const movedSet = new Set(toMove.map((p) => p.id));
    setSavedItems((prev) => prev.filter((id) => !movedSet.has(id)));
    showToast(
      language === 'bn'
        ? `${toMove.length} টি সংরক্ষিত পণ্য কার্টে যোগ করা হয়েছে`
        : `Moved ${toMove.length} Saved Items to cart`
    );
  };

  // Customer Profile Update Function (automatically syncs active customer, Admin customersList, Settings, and Firestore)
  const updateCustomerProfile = (updated: Partial<CustomerInfo>) => {
    const previousAvatar = customerRef.current.avatar;
    if (updated.avatar !== undefined && updated.avatar && updated.avatar !== previousAvatar) {
      recordCustomerUploadedMediaUrl(updated.avatar);
      if (previousAvatar) {
        deleteMediaAssetsForUrls([previousAvatar]).catch(() => {});
      }
    }

    const { nextCustomer, nextList } = upsertCustomerProfile(
      customersListRef.current,
      customerRef.current,
      updated
    );

    if (
      nextCustomer.id &&
      deletedCustomerIdsRef.current.includes(nextCustomer.id)
    ) {
      const restoredDeleted = deletedCustomerIdsRef.current.filter(
        (id) => id !== nextCustomer.id
      );
      deletedCustomerIdsRef.current = restoredDeleted;
      safeStorage.setJSON('hb_deleted_customer_ids', restoredDeleted);
      if (restoredDeleted.length > 0) {
        setDoc(doc(db, 'settings', 'deleted_customers'), {
          ids: restoredDeleted,
        }).catch(() => {});
      } else {
        deleteDoc(doc(db, 'settings', 'deleted_customers')).catch(() => {});
      }
    }

    customerRef.current = nextCustomer;
    setCustomer(nextCustomer);
    safeStorage.setJSON('hb_customer', nextCustomer);
    setIsLoggedIn(true);
    safeStorage.setItem('hb_logged_in', 'true');

    customersListRef.current = nextList;
    setCustomersList(nextList);
    safeStorage.setJSON('hb_customers_list', nextList);

    persistCustomerToFirestore(nextCustomer);
  };

  // Customer Panel Logout / Delete Account: Permanently purges ALL customer info, uploaded photos, orders, tickets, reviews, returns, and admin traces from all servers & databases
  const logout = async () => {
    const activeCustomer = customerRef.current;
    const hasIdentity =
      isRealCustomerId(activeCustomer.id) ||
      Boolean(normalizeCustomerPhone(activeCustomer.phone)) ||
      Boolean(activeCustomer.email?.trim()) ||
      Boolean(activeCustomer.name?.trim()) ||
      Boolean(activeCustomer.avatar?.trim());

    const matchedCustomers = hasIdentity
      ? customersListRef.current.filter(
          (c) =>
            (isRealCustomerId(activeCustomer.id) && c.id === activeCustomer.id) ||
            doesCustomerMatch(c, activeCustomer)
        )
      : [];

    await purgeCustomerRecords({
      targetCustomers: hasIdentity ? [activeCustomer, ...matchedCustomers] : matchedCustomers,
      explicitCustomerIds: isRealCustomerId(activeCustomer.id) ? [activeCustomer.id] : [],
      extraMediaUrls: getCustomerUploadedMediaUrls(),
      wipeActiveSession: true,
    });

    navigateTo('home');
    showToast(
      language === 'bn'
        ? 'লগআউট ও অ্যাকাউন্ট ডিলিট সম্পন্ন! আপনার ছবি ও সকল তথ্য সার্ভার ও অ্যাডমিন প্যানেল থেকে স্থায়ীভাবে মুছে ফেলা হয়েছে।'
        : 'Account deleted & logged out! All uploaded photos and personal data have been permanently removed from all servers and databases.'
    );
  };

  // Orders
  const placeOrder = (orderData: Omit<Order, 'id' | 'date' | 'status' | 'trackingHistory'>): Order => {
    const newOrderId = generateOrderId();
    const nowIso = new Date().toISOString();
    const nowStr = new Date().toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const activeCourier = couriersRef.current.find(
      (c) => c.id === (orderData.assignedCourierId || selectedCourierId)
    );

    const newOrder: Order = {
      ...orderData,
      id: newOrderId,
      date: nowStr,
      createdAt: nowIso,
      status: 'Pending',
      assignedCourierId: orderData.assignedCourierId || activeCourier?.id || 'redx',
      assignedCourierName: orderData.assignedCourierName || activeCourier?.nameBn || 'রেডএক্স ডেলিভারি',
      courierTrackingCode: `HB-${Math.floor(100000 + Math.random() * 900000)}`,
      trackingHistory: [
        {
          stage: 'Order Placed',
          stageBn: 'অর্ডার গ্রহণ করা হয়েছে',
          timestamp: nowStr,
          note: `অর্ডার নিশ্চিত হয়েছে (${orderData.paymentMethod})`,
          completed: true,
        },
        {
          stage: 'Order Confirmed',
          stageBn: 'অর্ডার কনফার্মড',
          timestamp: 'অপেক্ষমাণ',
          note: 'হাট বাজার অ্যাডমিন টিম তথ্য ও পেমেন্ট যাচাই করবে',
          completed: false,
        },
        {
          stage: 'Processing',
          stageBn: 'পণ্য প্রস্তুত হচ্ছে',
          timestamp: 'অপেক্ষমাণ',
          note: 'পণ্য বাছাই ও ওয়্যারহাউসে নিরাপদ প্যাকিং',
          completed: false,
        },
        {
          stage: 'Ready for Shipment',
          stageBn: 'শিপমেন্টের জন্য প্রস্তুত',
          timestamp: 'অপেক্ষমাণ',
          note: 'পার্সেল রেডি এবং কুরিয়ারে হস্তান্তরের অপেক্ষায়',
          completed: false,
        },
        {
          stage: 'Shipped',
          stageBn: 'শিপমেন্ট সম্পন্ন',
          timestamp: 'অপেক্ষমাণ',
          note: `${orderData.assignedCourierName || activeCourier?.nameBn || 'কুরিয়ারে'} হস্তান্তর করা হয়েছে`,
          completed: false,
        },
        {
          stage: 'Out for Delivery',
          stageBn: 'ডেলিভারির জন্য পাঠানো হয়েছে',
          timestamp: 'অপেক্ষমাণ',
          note: 'রাইডার আপনার ঠিকানায় ডেলিভারি দিতে বের হয়েছে',
          completed: false,
        },
        {
          stage: 'Delivered',
          stageBn: 'সফলভাবে ডেলিভার্ড',
          timestamp: 'অপেক্ষমাণ',
          note: 'পণ্য সফলভাবে গ্রাহকের হাতে পৌঁছে দেওয়া হয়েছে',
          completed: false,
        },
      ],
    };

    setOrders((prev) => [newOrder, ...prev]);
    safeStorage.setJSON('hb_orders', [newOrder, ...orders]);

    // Decrement purchased inventory stock and persist to Firestore
    if (orderData.items.length > 0) {
      const qtyByProductId = new Map<string, number>();
      orderData.items.forEach((it) => {
        qtyByProductId.set(it.productId, (qtyByProductId.get(it.productId) || 0) + it.quantity);
      });
      setProducts((prev) => {
        const nextProducts = prev.map((prod) => {
          const orderedQty = qtyByProductId.get(prod.id);
          if (!orderedQty) return prod;
          const nextStock = Math.max(0, (prod.stock || 0) - orderedQty);
          const updatedProd: StoredProduct = {
            ...prod,
            stock: nextStock,
            updatedAt: nowIso,
          };
          pendingProductWritesRef.current.set(prod.id, updatedProd);
          setDoc(doc(db, 'products', prod.id), sanitizeForFirestore({ stock: nextStock, updatedAt: nowIso }), { merge: true })
            .then(() => {
              pendingProductWritesRef.current.delete(prod.id);
              syncPendingWritesToStorage();
            })
            .catch(() => {});
          return updatedProd;
        });
        persistProductsCache(nextProducts);
        return nextProducts;
      });
    }

    // Increment usedCount if a coupon was applied
    if (activeCoupon) {
      const appliedId = activeCoupon.id;
      setCoupons((prev) => {
        const next = prev.map((c) =>
          c.id === appliedId ? { ...c, usedCount: (c.usedCount || 0) + 1 } : c
        );
        couponsRef.current = next;
        safeStorage.setJSON('hb_coupons', next);
        persistCouponsToFirestore(next);
        return next;
      });
      setActiveCoupon(null);
    }

    // Automatically update customer profile & directory with details entered during order
    if (orderData.customer) {
      const existingMatch = customersListRef.current.find((c) =>
        doesCustomerMatch(c, orderData.customer)
      );
      updateCustomerProfile({
        name: orderData.customer.name,
        phone: orderData.customer.phone,
        email: orderData.customer.email,
        division: orderData.customer.division,
        district: orderData.customer.district,
        upazila: orderData.customer.upazila,
        thana: orderData.customer.thana,
        village: orderData.customer.village,
        addressDetails: orderData.customer.addressDetails,
        isManualAddress: orderData.customer.isManualAddress,
        manualAddress: orderData.customer.manualAddress,
        totalOrders: (existingMatch?.totalOrders ?? customerRef.current.totalOrders ?? 0) + 1,
        totalSpent:
          (existingMatch?.totalSpent ?? customerRef.current.totalSpent ?? 0) +
          newOrder.totalAmount,
        lastOrderDate: nowStr,
      });
    }

    // Synchronize to Firestore
    try {
      const cleanOrder = sanitizeForFirestore(newOrder);
      pendingOrderWritesRef.current.set(newOrder.id, cleanOrder);
      setDoc(doc(db, 'orders', newOrder.id), cleanOrder)
        .then(() => {
          pendingOrderWritesRef.current.delete(newOrder.id);
        })
        .catch((err) => {
          console.warn('Firestore order sync offline:', err);
        });
    } catch (err) {
      console.warn('Firestore sync skipped for order:', err);
    }

    clearCart();

    // Log admin activity
    logActivity('New Customer Order', 'Orders', `New order ${newOrderId} placed by ${orderData.customer.name} (৳${newOrder.totalAmount})`, newOrderId);

    // Add notification
    const orderNotif: AppNotification = {
      id: `notif-${Date.now()}`,
      type: 'order',
      title: `অর্ডার নিশ্চিতকরণ (${newOrderId})`,
      message: `আপনার ৳${newOrder.totalAmount} টাকার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে।`,
      timestamp: 'এইমাত্র',
      isRead: false,
      linkPage: 'order-tracking',
    };
    setNotifications((prev) => [orderNotif, ...prev]);

    return newOrder;
  };

  const updateOrderStatus = (orderId: string, status: OrderStatus, note?: string) => {
    const targetOrder = orders.find((o) => o.id === orderId);

    // Automated cancellation notifications with specific Bengali templates
    if (status === 'Cancelled' && targetOrder) {
      const isCod = targetOrder.paymentMethod === 'Cash on Delivery';
      const cancelMessage = isCod
        ? 'প্রিয় গ্রাহক, অনিবার্য কারণে আপনার অর্ডারটি বাতিল করা হয়েছে। অসুবিধার জন্য আমরা আন্তরিকভাবে দুঃখিত।'
        : 'প্রিয় গ্রাহক, অনিবার্য কারণে আপনার অর্ডারটি বাতিল করা হয়েছে। আপনার রিফান্ড প্রসেস করা হয়েছে এবং নির্দিষ্ট সময়ের মধ্যে অ্যাকাউন্টে পৌঁছে যাবে।';

      const cancelNotif: AppNotification = {
        id: `notif-${Date.now()}`,
        type: 'order',
        title: `অর্ডার বাতিল সংক্রান্ত বিজ্ঞপ্তি (${orderId})`,
        message: cancelMessage,
        timestamp: 'এইমাত্র',
        isRead: false,
        linkPage: 'order-tracking',
      };
      setNotifications((prev) => [cancelNotif, ...prev]);
    }

    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;

        const stages: OrderStatus[] = [
          'New Order',
          'Pending',
          'Confirmed',
          'Processing',
          'Ready for Shipment',
          'Shipped',
          'Delivered',
        ];
        const currentIdx = stages.indexOf(status);

        const updatedHistory = order.trackingHistory.map((step, idx) => {
          if (idx <= currentIdx) {
            return {
              ...step,
              completed: true,
              timestamp: step.completed ? step.timestamp : 'Just now',
              note: idx === currentIdx && note ? note : step.note,
            };
          }
          return { ...step, completed: false };
        });

        const targetUpdated = {
          ...order,
          status,
          trackingHistory: updatedHistory,
        };

        // Synchronize updated order to Firestore
        setDoc(doc(db, 'orders', orderId), sanitizeForFirestore(targetUpdated), { merge: true }).catch((err) => {
          console.warn('Firestore order status update warning:', err);
        });

        return targetUpdated;
      })
    );
    logActivity('Order Status Changed', 'Orders', `Order ${orderId} changed to ${status}${note ? ` (${note})` : ''}`, orderId);
    showToast(`অর্ডার স্ট্যাটাস হালনাগাদ: ${status}`);
  };

  const assignOrderCourier = (orderId: string, courierId: string, courierName: string, trackingCode?: string) => {
    setOrders((prev) => {
      const updated = prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              assignedCourierId: courierId,
              assignedCourierName: courierName,
              courierTrackingCode: trackingCode || o.courierTrackingCode || `HB-${Math.floor(100000 + Math.random() * 900000)}`,
            }
          : o
      );
      safeStorage.setJSON('hb_orders', updated);
      const target = updated.find((o) => o.id === orderId);
      if (target) {
        setDoc(doc(db, 'orders', orderId), sanitizeForFirestore(target), { merge: true }).catch((err) => {
          console.warn('Firestore courier assign warning:', err);
        });
      }
      return updated;
    });
    logActivity('Courier Assigned', 'Orders', `Order ${orderId} assigned to ${courierName}`, orderId);
    showToast(`অর্ডারে ${courierName} এসাইন করা হয়েছে`);
  };

  const updateOrderPaymentStatus = (orderId: string, status: Order['paymentStatus']) => {
    setOrders((prev) => {
      const updated = prev.map((o) => (o.id === orderId ? { ...o, paymentStatus: status } : o));
      safeStorage.setJSON('hb_orders', updated);
      const target = updated.find((o) => o.id === orderId);
      if (target) {
        setDoc(doc(db, 'orders', orderId), sanitizeForFirestore(target), { merge: true }).catch((err) => {
          console.warn('Firestore payment status update warning:', err);
        });
      }
      return updated;
    });
    logActivity('Payment Status Verified', 'Orders', `Order ${orderId} payment status set to ${status}`, orderId);
    showToast(`পেমেন্ট স্ট্যাটাস আপডেট: ${status}`);
  };

  const deleteOrder = (orderId: string) => {
    pendingOrderWritesRef.current.delete(orderId);
    setOrders((prev) => {
      const updated = prev.filter((o) => o.id !== orderId);
      ordersRef.current = updated;
      safeStorage.setJSON('hb_orders', updated);
      return updated;
    });
    if (INITIAL_ORDER_IDS.current.has(orderId)) {
      const nextDeleted = Array.from(new Set([...deletedOrderIdsRef.current, orderId])).filter((id) =>
        INITIAL_ORDER_IDS.current.has(id)
      );
      deletedOrderIdsRef.current = nextDeleted;
      safeStorage.setJSON('hb_deleted_order_ids', nextDeleted);
      setDoc(doc(db, 'settings', 'deleted_orders'), { ids: nextDeleted }).catch(() => {});
    }
    deleteDoc(doc(db, 'orders', orderId)).catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
    });
    logActivity('Order Deleted', 'Orders', `Permanently deleted order ID ${orderId}`, orderId);
    showToast('অর্ডার স্থায়ীভাবে মোছা হয়েছে');
  };

  const deleteCancelledOrders = (): number => {
    const cancelledOrders = orders.filter((o) => o.status === 'Cancelled');
    const count = cancelledOrders.length;
    if (count === 0) {
      showToast('কোনো বাতিল অর্ডার নেই');
      return 0;
    }
    setOrders((prev) => {
      const remaining = prev.filter((o) => o.status !== 'Cancelled');
      ordersRef.current = remaining;
      safeStorage.setJSON('hb_orders', remaining);
      return remaining;
    });
    const starterCancelledIds = cancelledOrders
      .map((o) => o.id)
      .filter((id) => INITIAL_ORDER_IDS.current.has(id));
    if (starterCancelledIds.length > 0) {
      const nextDeleted = Array.from(
        new Set([...deletedOrderIdsRef.current, ...starterCancelledIds])
      ).filter((id) => INITIAL_ORDER_IDS.current.has(id));
      deletedOrderIdsRef.current = nextDeleted;
      safeStorage.setJSON('hb_deleted_order_ids', nextDeleted);
      setDoc(doc(db, 'settings', 'deleted_orders'), { ids: nextDeleted }).catch(() => {});
    }
    cancelledOrders.forEach((o) => {
      pendingOrderWritesRef.current.delete(o.id);
      deleteDoc(doc(db, 'orders', o.id)).catch(() => {});
    });
    logActivity('Cancelled Orders Purged', 'Orders', `Permanently deleted ${count} cancelled orders`);
    showToast(`${count}টি বাতিল অর্ডার স্থায়ীভাবে মুছে ফেলা হয়েছে`);
    return count;
  };

  const cancelCustomerOrder = (orderId: string, reason?: string): boolean => {
    const targetOrder = ordersRef.current.find((o) => o.id === orderId);
    if (!targetOrder) return false;

    const cancellationStatus = getOrderCancellationStatus(
      targetOrder,
      websiteSettings.orderCancellationHours ?? 12
    );

    if (!cancellationStatus.canCancel) {
      showToast(
        language === 'bn'
          ? cancellationStatus.isTerminalStatus
            ? 'ডেলিভার্ড বা সম্পন্ন অর্ডার বাতিল করা যাবে না'
            : `অর্ডার বাতিল করার নির্ধারিত সময়সীমা (${cancellationStatus.limitHours} ঘণ্টা) শেষ হয়ে গেছে`
          : cancellationStatus.isTerminalStatus
            ? 'Completed order cannot be cancelled'
            : `Order cancellation window (${cancellationStatus.limitHours} hours) has expired`
      );
      return false;
    }

    const cancelReasonNote = reason ? `গ্রাহক কর্তৃক বাতিল: ${reason}` : 'গ্রাহক কর্তৃক অর্ডার বাতিল করা হয়েছে';
    updateOrderStatus(orderId, 'Cancelled', cancelReasonNote);
    logActivity('Customer Order Cancelled', 'Orders', `Customer cancelled order ${orderId} (${targetOrder.status}). Reason: ${reason || 'N/A'}`, orderId);
    showToast(language === 'bn' ? 'অর্ডারটি সফলভাবে বাতিল করা হয়েছে' : 'Order cancelled successfully');
    return true;
  };

  const deleteCustomerOrder = (orderId: string): boolean => {
    const targetOrder = ordersRef.current.find((o) => o.id === orderId);
    if (!targetOrder) return false;

    const cancellationStatus = getOrderCancellationStatus(
      targetOrder,
      websiteSettings.orderCancellationHours ?? 12
    );

    if (!cancellationStatus.canDelete) {
      showToast(
        language === 'bn'
          ? cancellationStatus.isTerminalStatus
            ? 'ডেলিভার্ড বা সম্পন্ন অর্ডার ডিলিট করা যাবে না'
            : `অর্ডার ডিলিট করার নির্ধারিত সময়সীমা (${cancellationStatus.limitHours} ঘণ্টা) শেষ হয়ে গেছে`
          : cancellationStatus.isTerminalStatus
            ? 'Completed order cannot be deleted'
            : `Order deletion window (${cancellationStatus.limitHours} hours) has expired`
      );
      return false;
    }

    deleteOrder(orderId);
    logActivity('Customer Order Deleted', 'Orders', `Customer deleted order ${orderId} within ${cancellationStatus.limitHours}h window`, orderId);
    showToast(language === 'bn' ? 'অর্ডারটি স্থায়ীভাবে ডিলিট করা হয়েছে' : 'Order deleted permanently');
    return true;
  };

  const getOrderById = (orderId: string) => {
    return orders.find((o) => o.id === orderId);
  };

  const saveVerifiedCustomerProfile = (profileData: CustomerInfo): { success: boolean; customer: CustomerInfo; message: string } => {
    const { nextCustomer, nextList, resolvedId } = upsertCustomerProfile(
      customersListRef.current,
      customerRef.current,
      {
        ...profileData,
        status: profileData.status || 'Active',
      }
    );

    if (nextCustomer.avatar) {
      recordCustomerUploadedMediaUrl(nextCustomer.avatar);
    }

    customersListRef.current = nextList;
    setCustomersList(nextList);
    safeStorage.setJSON('hb_customers_list', nextList);

    customerRef.current = nextCustomer;
    setCustomer(nextCustomer);
    safeStorage.setJSON('hb_customer', nextCustomer);
    setIsLoggedIn(true);
    safeStorage.setItem('hb_logged_in', 'true');

    persistCustomerToFirestore(nextCustomer);

    logActivity('Customer Profile Saved', 'Customers', `Verified profile saved: ${nextCustomer.name} (${nextCustomer.phone})`, resolvedId);
    showToast(language === 'bn' ? 'গ্রাহক তথ্য সফলভাবে সংরক্ষিত ও ডাটাবেজে যুক্ত হয়েছে!' : 'Customer profile saved and verified!');

    return {
      success: true,
      customer: nextCustomer,
      message: 'Profile verified and saved successfully',
    };
  };

  // Returns
  const submitReturnRequest = (data: Omit<ReturnRequest, 'id' | 'requestDate' | 'status'>) => {
    const returnId = `RET-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const newReq: ReturnRequest = {
      ...data,
      id: returnId,
      requestDate: nowStr,
      status: 'Pending Review',
      customerId: isRealCustomerId(customerRef.current.id) ? customerRef.current.id : undefined,
    };
    setReturns((prev) => {
      const next = [newReq, ...prev];
      returnsRef.current = next;
      safeStorage.setJSON('hb_returns', next);
      persistReturnsToFirestore(next);
      return next;
    });
    const myRetIds = safeStorage.getJSON<string[]>('hb_my_return_ids', []);
    safeStorage.setJSON('hb_my_return_ids', [...myRetIds, returnId]);
    logActivity('Return Requested', 'Returns', `Return requested for order ${data.orderId} (৳${data.amount})`, returnId);
    showToast(language === 'bn' ? 'রিটার্ন আবেদন সফলভাবে দাখিল হয়েছে' : 'Return request submitted');
  };

  // Reviews
  const submitReview = (productId: string, rating: number, comment: string, reviewerName: string) => {
    const revId = `rev-${Date.now()}`;
    const hasDeliveredPurchase = ordersRef.current.some(
      (o) => o.status === 'Delivered' && o.items.some((i) => i.productId === productId)
    );
    const newReview: ProductReview = {
      id: revId,
      productId,
      customerName: reviewerName,
      rating,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      comment,
      isVerifiedPurchase: hasDeliveredPurchase,
      status: 'Approved',
      customerId: isRealCustomerId(customerRef.current.id) ? customerRef.current.id : undefined,
    };
    setReviews((prev) => {
      const next = [newReview, ...prev];
      reviewsRef.current = next;
      safeStorage.setJSON('hb_reviews', next);
      persistReviewsToFirestore(next);
      return next;
    });

    // Update product rating & reviewCount cleanly
    const nowIso = new Date().toISOString();
    setProducts((prev) => {
      const next = prev.map((prod) => {
        if (prod.id !== productId) return prod;
        const oldCount = Math.max(0, prod.reviewCount || 0);
        const oldAvg = prod.rating || 5;
        const nextCount = oldCount + 1;
        const nextAvg = Math.round(((oldAvg * oldCount + rating) / nextCount) * 10) / 10;
        const updatedProd: StoredProduct = {
          ...prod,
          rating: nextAvg,
          reviewCount: nextCount,
          updatedAt: nowIso,
        };
        pendingProductWritesRef.current.set(prod.id, updatedProd);
        setDoc(doc(db, 'products', prod.id), sanitizeForFirestore({ rating: nextAvg, reviewCount: nextCount, updatedAt: nowIso }), { merge: true })
          .then(() => {
            pendingProductWritesRef.current.delete(prod.id);
            syncPendingWritesToStorage();
          })
          .catch(() => {});
        return updatedProd;
      });
      persistProductsCache(next);
      return next;
    });

    const myRevIds = safeStorage.getJSON<string[]>('hb_my_review_ids', []);
    safeStorage.setJSON('hb_my_review_ids', [...myRevIds, revId]);
    showToast(language === 'bn' ? 'রিভিউ প্রদানের জন্য ধন্যবাদ!' : 'Thank you for your verified review!');
  };

  // Notifications
  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    showToast(language === 'bn' ? 'সকল নোটিফিকেশন পড়া হিসেবে চিহ্নিত' : 'All notifications marked as read');
  };

  // Dynamic Pull-to-Refresh: forces fresh server fetch for catalog, settings, orders, couriers, coupons, reviews, returns, and support
  const refreshStoreData = async () => {
    if (isRefreshingStore) return;
    setIsRefreshingStore(true);
    try {
      const [
        productsResult,
        settingsResult,
        ordersResult,
        couriersResult,
        couponsResult,
        returnsResult,
        reviewsResult,
        ticketsResult,
      ] = await Promise.allSettled([
        getDocsFromServer(collection(db, 'products')),
        getDocFromServer(doc(db, 'settings', 'general')),
        getDocsFromServer(collection(db, 'orders')),
        getDocsFromServer(collection(db, 'couriers')),
        getDocFromServer(doc(db, 'settings', 'coupons')),
        getDocFromServer(doc(db, 'settings', 'returns')),
        getDocFromServer(doc(db, 'settings', 'reviews')),
        getDocFromServer(doc(db, 'settings', 'support_tickets')),
      ]);

      if (productsResult.status === 'fulfilled') {
        const serverSnap = productsResult.value;
        if (!serverSnap.empty || (catalogSeededRef.current && pendingProductWritesRef.current.size === 0)) {
          const storedDeleted = safeStorage.getJSON<string[]>('hb_deleted_product_ids', []);
          const deletedSet = new Set([...deletedIdsRef.current, ...storedDeleted]);
          const byId = new Map<string, StoredProduct>();

          serverSnap.forEach((snapDoc) => {
            const data = snapDoc.data() as StoredProduct;
            const id = data.id || snapDoc.id;
            if (!deletedSet.has(id)) {
              byId.set(id, { ...data, id });
            }
          });

          pendingProductWritesRef.current.forEach((pendingProd, id) => {
            if (!deletedSet.has(id)) {
              const existing = byId.get(id);
              if (
                !existing ||
                (pendingProd.updatedAt && (!existing.updatedAt || pendingProd.updatedAt > existing.updatedAt))
              ) {
                byId.set(id, pendingProd);
              }
            }
          });

          const sorted = sortProductsNewestFirst(Array.from(byId.values()));
          setProducts(sorted);
          persistProductsCache(sorted);
        }
      }

      if (settingsResult.status === 'fulfilled' && settingsResult.value.exists()) {
        const data = settingsResult.value.data();
        if (data?.officialContact || data?.hotline) {
          setOfficialContact((prev) => {
            const updated = sanitizeOfficialContact({
              ...prev,
              ...(data.officialContact || {}),
              ...(data.hotline ? { hotline: data.hotline } : {}),
              ...(data.phone ? { phone: data.phone } : {}),
              ...(data.email ? { email: data.email } : {}),
              ...(data.gmail ? { gmail: data.gmail } : {}),
              ...(data.supportHours ? { supportHours: data.supportHours } : {}),
              ...(data.officeAddress ? { officeAddress: data.officeAddress } : {}),
            });
            safeStorage.setJSON('hb_official_contact', updated);
            return updated;
          });
        }
        if (data?.websiteSettings || data?.heroBannerUrl || data?.freeDeliveryEnabled !== undefined) {
          setWebsiteSettings((prev) => {
            const updated = sanitizeWebsiteSettings({
              ...prev,
              ...(data.websiteSettings || {}),
              ...(data.logoUrl ? { logoUrl: data.logoUrl } : {}),
              ...(data.heroBannerUrl ? { heroBannerUrl: data.heroBannerUrl } : {}),
              ...(data.announcementText ? { announcementText: data.announcementText } : {}),
              ...(data.announcementActive !== undefined ? { announcementActive: data.announcementActive } : {}),
              ...(data.freeDeliveryEnabled !== undefined ? { freeDeliveryEnabled: data.freeDeliveryEnabled } : {}),
              ...(data.freeDeliveryThreshold !== undefined ? { freeDeliveryThreshold: data.freeDeliveryThreshold } : {}),
              ...(data.orderCancellationHours !== undefined ? { orderCancellationHours: data.orderCancellationHours } : {}),
              ...(data.footerNotice ? { footerNotice: data.footerNotice } : {}),
            });
            safeStorage.setJSON('hb_website_settings', updated);
            return updated;
          });
        }
        if (data?.paymentSettings) {
          setPaymentSettings((prev) => {
            const updated = sanitizePaymentSettings({ ...prev, ...data.paymentSettings });
            safeStorage.setJSON('hb_payment_settings', updated);
            return updated;
          });
        }
      }

      if (ordersResult.status === 'fulfilled') {
        const snap = ordersResult.value;
        const deletedStarterSet = new Set(deletedOrderIdsRef.current);
        const byId = new Map<string, Order>();

        ordersRef.current.forEach((o) => {
          if (INITIAL_ORDER_IDS.current.has(o.id) && !deletedStarterSet.has(o.id)) {
            byId.set(o.id, o);
          }
        });
        snap.forEach((snapDoc) => {
          const ord = snapDoc.data() as Order;
          const ordId = ord?.id || snapDoc.id;
          if (ord && !deletedStarterSet.has(ordId)) {
            byId.set(ordId, { ...ord, id: ordId });
          }
        });
        pendingOrderWritesRef.current.forEach((pendingOrd, id) => {
          if (!deletedStarterSet.has(id)) {
            byId.set(id, pendingOrd);
          }
        });
        if (!snap.empty || byId.size > 0) {
          const nextOrders = Array.from(byId.values());
          ordersRef.current = nextOrders;
          setOrders(nextOrders);
          safeStorage.setJSON('hb_orders', nextOrders);
        }
      }

      if (couriersResult.status === 'fulfilled' && !couriersResult.value.empty) {
        const list: CourierService[] = [];
        couriersResult.value.forEach((d) => {
          const data = d.data() as CourierService;
          list.push({ ...data, id: data.id || d.id });
        });
        couriersRef.current = list;
        setCouriers(list);
        safeStorage.setJSON('hb_couriers', list);
      }

      if (couponsResult.status === 'fulfilled' && couponsResult.value.exists()) {
        const items = couponsResult.value.data()?.items;
        if (Array.isArray(items)) {
          couponsRef.current = items;
          setCoupons(items);
          safeStorage.setJSON('hb_coupons', items);
        }
      }

      if (returnsResult.status === 'fulfilled' && returnsResult.value.exists()) {
        const items = returnsResult.value.data()?.items;
        if (Array.isArray(items)) {
          const cleaned = (items as ReturnRequest[]).filter((r) => !LEGACY_DEMO_RETURN_IDS.has(r.id));
          returnsRef.current = cleaned;
          setReturns(cleaned);
          safeStorage.setJSON('hb_returns', cleaned);
        }
      }

      if (reviewsResult.status === 'fulfilled' && reviewsResult.value.exists()) {
        const items = reviewsResult.value.data()?.items;
        if (Array.isArray(items)) {
          const cleaned = (items as ProductReview[]).filter((r) => !LEGACY_DEMO_REVIEW_IDS.has(r.id));
          reviewsRef.current = cleaned;
          setReviews(cleaned);
          safeStorage.setJSON('hb_reviews', cleaned);
        }
      }

      if (ticketsResult.status === 'fulfilled' && ticketsResult.value.exists()) {
        const items = ticketsResult.value.data()?.items;
        if (Array.isArray(items)) {
          const cleaned = (items as SupportTicket[]).filter((t) => !LEGACY_DEMO_TICKET_IDS.has(t.id));
          ticketsRef.current = cleaned;
          setTickets(cleaned);
          safeStorage.setJSON('hb_tickets', cleaned);
        }
      }
    } finally {
      setIsRefreshingStore(false);
    }
  };

  return (
    <ShopContext.Provider
      value={{
        currentPage,
        pageParams,
        navigateTo,
        language,
        setLanguage,
        toggleLanguage,
        customerLanguage,
        setCustomerLanguage,
        toggleCustomerLanguage,
        adminLanguage,
        setAdminLanguage,
        toggleAdminLanguage,
        theme,
        setTheme,
        toggleTheme,
        customerTheme,
        setCustomerTheme,
        toggleCustomerTheme,
        adminTheme,
        setAdminTheme,
        toggleAdminTheme,
        products,
        updateProduct,
        addProduct,
        deleteProduct,
        cart,
        addToCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        cartTotals,
        couriers,
        selectedCourierId,
        setSelectedCourierId,
        updateCourier,
        addCourier,
        deleteCourier,
        toggleCourierStatus,
        savedItems,
        toggleSavedItem,
        isInSavedItems,
        moveToCartFromSavedItems,
        moveAllToCartFromSavedItems,
        orders,
        placeOrder,
        updateOrderStatus,
        assignOrderCourier,
        updateOrderPaymentStatus,
        deleteOrder,
        deleteCancelledOrders,
        cancelCustomerOrder,
        deleteCustomerOrder,
        getOrderById,
        customer,
        updateCustomerProfile,
        saveVerifiedCustomerProfile,
        customersList,
        updateCustomerAccount,
        suspendCustomer,
        cancelCustomer,
        activateCustomer,
        deleteCustomer,
        isLoggedIn,
        login,
        logout,
        sellers,
        addSeller,
        updateSeller,
        deleteSeller,
        coupons,
        activeCoupon,
        applyCoupon,
        removeCoupon,
        addCoupon,
        updateCoupon,
        deleteCoupon,
        tickets,
        createTicket,
        replyToTicket,
        deleteTicketReply,
        deleteTicket,
        updateTicketStatus,
        activityLogs,
        logActivity,
        paymentSettings,
        updatePaymentSettings,
        websiteSettings,
        updateWebsiteSettings,
        officialContact,
        updateOfficialContact,
        adminTab,
        setAdminTab,
        adminProfile,
        updateAdminProfile,
        isAdminLoggedIn,
        ownerSession,
        sessionConflictReason,
        clearSessionConflict,
        loginAdmin,
        logoutAdmin,
        validateOwnerSession,
        triggerSimulatedConcurrentSession,
        returns,
        submitReturnRequest,
        updateReturnStatus,
        reviews,
        submitReview,
        updateReviewStatus,
        notifications,
        markNotificationRead,
        markAllNotificationsRead,
        searchQuery,
        setSearchQuery,
        selectedCategoryFilter,
        setSelectedCategoryFilter,
        isRefreshingStore,
        refreshStoreData,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
};

export const useShop = () => {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error('useShop must be used within a ShopProvider');
  }
  return context;
};
