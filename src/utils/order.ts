/**
 * Order Status and Tracking Utilities
 * 6-Stage Tracking: Order Placed → Order Confirmed → Processing → Shipped → Out for Delivery → Delivered
 */

export const ORDER_TRACKING_STAGES = [
  'Order Placed',
  'Order Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
] as const;

export type OrderTrackingStage = (typeof ORDER_TRACKING_STAGES)[number];

export const ORDER_TRACKING_STAGES_BN: Record<OrderTrackingStage, string> = {
  'Order Placed': 'অর্ডার গ্রহণ করা হয়েছে',
  'Order Confirmed': 'অর্ডার কনফার্মড',
  'Processing': 'পণ্য প্রস্তুত হচ্ছে',
  'Shipped': 'শিপমেন্ট সম্পন্ন',
  'Out for Delivery': 'ডেলিভারির জন্য পাঠানো হয়েছে',
  'Delivered': 'সফলভাবে ডেলিভার্ড',
};

export function getTrackingStageIndex(stage: string): number {
  return ORDER_TRACKING_STAGES.indexOf(stage as OrderTrackingStage);
}

export function isOrderDelivered(stage: string): boolean {
  return stage === 'Delivered';
}

export function isReturnEligible(
  deliveredDateStr?: string,
  windowDays: number = 7,
  now: Date = new Date()
): { eligible: boolean; daysRemaining: number } {
  if (!deliveredDateStr) return { eligible: false, daysRemaining: 0 };
  const delivered = new Date(deliveredDateStr).getTime();
  if (isNaN(delivered)) return { eligible: false, daysRemaining: 0 };

  const diffMs = now.getTime() - delivered;
  const daysPassed = diffMs / (1000 * 60 * 60 * 24);
  const daysRemaining = Math.max(0, Math.ceil(windowDays - daysPassed));

  return {
    eligible: daysPassed <= windowDays && daysPassed >= 0,
    daysRemaining,
  };
}

export function generateOrderId(): string {
  const year = new Date().getFullYear();
  const randomNum = Math.floor(10000 + Math.random() * 90000);
  return `HB-${year}-${randomNum}`;
}

export interface OrderCancellationStatus {
  canCancel: boolean;
  canDelete: boolean;
  isExpired: boolean;
  isTerminalStatus: boolean;
  remainingMs: number;
  limitHours: number;
  remainingLabelBn: string;
  remainingLabelEn: string;
  deadlineIso: string | null;
}

const TERMINAL_NON_CANCELLABLE_STATUSES = new Set([
  'Delivered',
  'Refunded',
  'Return Requested',
]);

export function parseOrderTimestamp(order: {
  createdAt?: string;
  date?: string;
  trackingHistory?: Array<{ timestamp?: string }>;
}): number | null {
  const candidates = [
    order.createdAt,
    order.date,
    order.trackingHistory?.[0]?.timestamp,
  ];

  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'অপেক্ষমাণ' || trimmed === 'Just now') continue;

    // Handle "YYYY-MM-DD HH:mm" cleanly across JS runtimes
    const normalized =
      /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed)
        ? trimmed.replace(' ', 'T')
        : trimmed;
    const ms = Date.parse(normalized);
    if (!Number.isNaN(ms)) {
      return ms;
    }
  }
  return null;
}

export function formatRemainingTime(remainingMs: number, lang: 'bn' | 'en' = 'bn'): string {
  if (remainingMs <= 0) {
    return lang === 'bn' ? 'সময়সীমা শেষ' : 'Expired';
  }
  const totalMinutes = Math.max(1, Math.floor(remainingMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (lang === 'bn') {
    const toBn = (n: number) =>
      String(n).replace(/\d/g, (d) => ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'][Number(d)]);
    if (hours > 0 && minutes > 0) return `${toBn(hours)} ঘণ্টা ${toBn(minutes)} মিনিট বাকি`;
    if (hours > 0) return `${toBn(hours)} ঘণ্টা বাকি`;
    return `${toBn(minutes)} মিনিট বাকি`;
  }

  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m left`;
  if (hours > 0) return `${hours}h left`;
  return `${minutes}m left`;
}

export function getOrderCancellationStatus(
  order: {
    status: string;
    date?: string;
    createdAt?: string;
    trackingHistory?: Array<{ timestamp?: string }>;
  },
  cancellationHours: number = 12,
  now: Date = new Date()
): OrderCancellationStatus {
  const safeHours =
    typeof cancellationHours === 'number' && Number.isFinite(cancellationHours) && cancellationHours >= 0
      ? cancellationHours
      : 12;
  const limitMs = safeHours * 60 * 60 * 1000;
  const isTerminalStatus = TERMINAL_NON_CANCELLABLE_STATUSES.has(order.status);

  if (isTerminalStatus) {
    return {
      canCancel: false,
      canDelete: false,
      isExpired: false,
      isTerminalStatus: true,
      remainingMs: 0,
      limitHours: safeHours,
      remainingLabelBn: 'অর্ডার ডেলিভার্ড/সম্পন্ন হওয়ায় বাতিলযোগ্য নয়',
      remainingLabelEn: 'Completed order cannot be cancelled or deleted',
      deadlineIso: null,
    };
  }

  const placedMs = parseOrderTimestamp(order);
  if (placedMs === null || limitMs === 0) {
    return {
      canCancel: false,
      canDelete: false,
      isExpired: true,
      isTerminalStatus: false,
      remainingMs: 0,
      limitHours: safeHours,
      remainingLabelBn: 'বাতিল ও ডিলিট করার সময়সীমা শেষ',
      remainingLabelEn: 'Cancellation & deletion window expired',
      deadlineIso: null,
    };
  }

  const deadlineMs = placedMs + limitMs;
  const elapsedMs = now.getTime() - placedMs;
  const remainingMs = Math.max(0, deadlineMs - now.getTime());
  const isExpired = elapsedMs > limitMs;
  const isAlreadyCancelled = order.status === 'Cancelled';

  return {
    canCancel: !isExpired && !isAlreadyCancelled,
    canDelete: !isExpired,
    isExpired,
    isTerminalStatus: false,
    remainingMs,
    limitHours: safeHours,
    remainingLabelBn: isExpired
      ? 'বাতিল ও ডিলিট করার সময়সীমা শেষ'
      : formatRemainingTime(remainingMs, 'bn'),
    remainingLabelEn: isExpired
      ? 'Cancellation & deletion window expired'
      : formatRemainingTime(remainingMs, 'en'),
    deadlineIso: new Date(deadlineMs).toISOString(),
  };
}
