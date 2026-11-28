import { CustomerAddress, CustomerInfo, Order } from '../types';
import { safeStorage } from './safeStorage';

export const PRIVACY_PREFERENCES_STORAGE_KEY = 'hb_customer_privacy_prefs';

export interface CustomerPrivacyPreferences {
  essentialCookies: boolean; // Always true for cart/checkout/session
  analyticsCookies: boolean;
  personalizedRecommendations: boolean;
  marketingCookies: boolean;
  orderSmsAlerts: boolean;
  orderWhatsappAlerts: boolean;
  promotionalEmails: boolean;
  whatsappPromos: boolean;
  saveLocationHistory: boolean;
  saveSearchHistory: boolean;
  updatedAt: string;
}

export const DEFAULT_PRIVACY_PREFERENCES: CustomerPrivacyPreferences = {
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
};

export function loadPrivacyPreferences(): CustomerPrivacyPreferences {
  const saved = safeStorage.getJSON<Partial<CustomerPrivacyPreferences>>(
    PRIVACY_PREFERENCES_STORAGE_KEY,
    {}
  );
  return {
    ...DEFAULT_PRIVACY_PREFERENCES,
    ...saved,
    essentialCookies: true, // Essential cookies cannot be disabled for core checkout
  };
}

export function savePrivacyPreferences(
  prefs: CustomerPrivacyPreferences
): CustomerPrivacyPreferences {
  const normalized: CustomerPrivacyPreferences = {
    ...DEFAULT_PRIVACY_PREFERENCES,
    ...prefs,
    essentialCookies: true,
    updatedAt: new Date().toISOString(),
  };
  safeStorage.setJSON(PRIVACY_PREFERENCES_STORAGE_KEY, normalized);
  return normalized;
}

export function buildCustomerDataExportPayload(input: {
  customer: CustomerInfo;
  savedAddresses: CustomerAddress[];
  orders: Order[];
  wishlistIds: string[];
  preferences: CustomerPrivacyPreferences;
}) {
  return {
    exportedAt: new Date().toISOString(),
    platform: 'Haat Bazar.com',
    accountProfile: {
      name: input.customer.name,
      phone: input.customer.phone,
      email: input.customer.email,
      district: input.customer.district,
      upazila: input.customer.upazila,
      thana: input.customer.thana,
      village: input.customer.village,
      addressDetails: input.customer.addressDetails,
    },
    savedAddresses: input.savedAddresses,
    ordersCount: input.orders.length,
    orders: input.orders.map((o) => ({
      id: o.id,
      date: o.date,
      status: o.status,
      paymentMethod: o.paymentMethod,
      totalAmount: o.totalAmount,
      items: o.items.map((item) => ({
        name: item.name,
        nameBn: item.nameBn,
        quantity: item.quantity,
        price: item.price,
      })),
    })),
    wishlistProductIds: input.wishlistIds,
    privacyPreferences: input.preferences,
  };
}
