import { Order } from '../types';
import { isInsideDhaka } from './location';
import { validateBangladeshPhoneNumber } from './phoneValidation';

export type OrderNotificationEvent =
  | 'placed'
  | 'confirmed'
  | 'shipped'
  | 'cancelled'
  | 'rejected';

export interface OrderDispatchAlert {
  id: string;
  orderId: string;
  event: OrderNotificationEvent;
  deliveredVia: 'whatsapp' | 'in_app_fallback';
  customerPhone: string;
  officialWhatsapp: string;
  estimatedDeliveryBn: string;
  estimatedDeliveryEn: string;
  totalAmount: number;
  itemsSummary: string;
  reasonBn?: string;
  reasonEn?: string;
  fullMessage: string;
  whatsappDeepLink?: string;
  timestamp: string;
}

export function normalizeBangladeshWhatsappNumber(phone: string): string | null {
  const check = validateBangladeshPhoneNumber(phone || '');
  if (!check.isValid || !check.normalizedNumber) return null;
  // check.normalizedNumber is 11-digit local format like 01712345678
  return `88${check.normalizedNumber}`;
}

export function computeEstimatedDeliveryWindow(order: Order): {
  bn: string;
  en: string;
} {
  if (isInsideDhaka(order.customer?.district || '')) {
    return {
      bn: '১–২ কার্যদিবসের মধ্যে',
      en: 'within 1–2 business days',
    };
  }
  return {
    bn: '২–৩ কার্যদিবসের মধ্যে',
    en: 'within 2–3 business days',
  };
}

export function buildOrderWhatsappMessage(params: {
  order: Order;
  event: OrderNotificationEvent;
  officialWhatsapp: string;
  reason?: string;
}): string {
  const { order, event, officialWhatsapp, reason } = params;
  const eta = computeEstimatedDeliveryWindow(order);
  const itemsText = order.items
    .map((item) => `• ${item.nameBn || item.name} × ${item.quantity} = ৳${item.price * item.quantity}`)
    .join('\n');

  let statusHeadline = '';
  if (event === 'placed') {
    statusHeadline = `✅ আপনার অর্ডারটি আমাদের কাছে সংরক্ষিত হয়েছে! কনফার্ম হওয়ার পর ${eta.bn} আপনার ঠিকানায় পৌঁছে যাবে।`;
  } else if (event === 'confirmed') {
    statusHeadline = `🎉 আপনার অর্ডারটি কনফার্ম হয়েছে! অনুমোদিত ডেলিভারি সময়: ${eta.bn} আপনার কাছে পৌঁছে যাবে।`;
  } else if (event === 'shipped') {
    statusHeadline = `🚚 আপনার অর্ডারটি কুরিয়ারে (${order.assignedCourierName || 'কুরিয়ার'}) শিপ করা হয়েছে। ${eta.bn} ডেলিভারি পাবেন।`;
  } else if (event === 'cancelled') {
    statusHeadline = `❌ দুঃখিত, আপনার অর্ডারটি বাতিল (Cancel) করা হয়েছে।${reason ? ` কারণ: ${reason}` : ''}`;
  } else {
    statusHeadline = `⚠️ কিছু সমস্যার কারণে আপনার অর্ডারটি এই মুহূর্তে গ্রহণ করা যাচ্ছে না।${reason ? ` কারণ: ${reason}` : ''}`;
  }

  return [
    `🛒 Haat Bazar.com — অর্ডার আপডেট`,
    statusHeadline,
    ``,
    `অর্ডার আইডি: ${order.id}`,
    `গ্রাহক: ${order.customer.name} (${order.customer.phone})`,
    `ঠিকানা: ${order.customer.addressDetails}, ${order.customer.district}`,
    ``,
    `পণ্য তালিকা:`,
    itemsText,
    ``,
    `মোট মূল্য: ৳${order.totalAmount.toLocaleString()} (${order.paymentMethod})`,
    `ট্র্যাকিং কোড: ${order.courierTrackingCode || order.id}`,
    `অফিশিয়াল হোয়াটসঅ্যাপ: ${officialWhatsapp}`,
  ].join('\n');
}

export function buildWhatsappDeepLink(officialWhatsapp: string, message: string): string {
  const digits = (officialWhatsapp || '').replace(/\D/g, '');
  const intl = digits.startsWith('01') ? `88${digits}` : digits || '8801700123456';
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}
