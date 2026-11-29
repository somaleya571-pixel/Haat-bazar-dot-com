/**
 * Pricing, Discount, and Expiry Utilities for Haat Bazar
 */

export interface PriceCalculationResult {
  effectivePrice: number;
  regularPrice: number;
  discountPercentage: number;
  isDiscountActive: boolean;
  savings: number;
}

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const UTC_MIDNIGHT_ISO_REGEX = /^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z$/;

export function parseDiscountBoundary(
  dateStr: string | undefined,
  boundary: 'start' | 'end'
): number {
  const fallback = boundary === 'start' ? -Infinity : Infinity;
  if (!dateStr || !dateStr.trim()) return fallback;
  const trimmed = dateStr.trim();

  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const localDate =
      boundary === 'start'
        ? new Date(year, month - 1, day, 0, 0, 0, 0)
        : new Date(year, month - 1, day, 23, 59, 59, 999);
    const ms = localDate.getTime();
    return Number.isNaN(ms) ? fallback : ms;
  }

  const parsedMs = new Date(trimmed).getTime();
  if (Number.isNaN(parsedMs)) return fallback;

  if (boundary === 'end' && UTC_MIDNIGHT_ISO_REGEX.test(trimmed)) {
    return parsedMs + 86_399_999;
  }

  return parsedMs;
}

export function calculateEffectivePrice(
  regularPrice: number,
  discountPercentage: number = 0,
  discountStartDate?: string,
  discountEndDate?: string,
  now: Date = new Date()
): PriceCalculationResult {
  const safeRegular = Math.max(0, Number(regularPrice) || 0);
  const safeDiscount = Math.max(0, Math.min(100, Number(discountPercentage) || 0));

  let isDiscountActive = false;

  if (safeDiscount > 0) {
    const startTrimmed = discountStartDate?.trim();
    const endTrimmed = discountEndDate?.trim();

    if (!startTrimmed && !endTrimmed) {
      isDiscountActive = true;
    } else {
      const currentTime = now.getTime();
      const start = parseDiscountBoundary(startTrimmed, 'start');
      const end = parseDiscountBoundary(endTrimmed, 'end');

      if (currentTime >= start && currentTime <= end) {
        isDiscountActive = true;
      }
    }
  }

  const effectivePrice = isDiscountActive
    ? Math.round(safeRegular * (1 - safeDiscount / 100))
    : safeRegular;
  const savings = safeRegular - effectivePrice;

  return {
    effectivePrice,
    regularPrice: safeRegular,
    discountPercentage: isDiscountActive ? safeDiscount : 0,
    isDiscountActive,
    savings,
  };
}

export type ShippingZoneType =
  | 'dhaka_metro'
  | 'dhaka_suburban'
  | 'metro_adjacent'
  | 'city_hub'
  | 'standard_district'
  | 'upazila_remote';

export interface ShippingZoneInfo {
  zone: ShippingZoneType;
  labelBn: string;
  labelEn: string;
  estimatedDaysBn: string;
  estimatedDaysEn: string;
  surchargeFromInside: number;
  surchargeFromOutside: number;
}

const DHAKA_SUBURBAN_AREAS = new Set([
  'savar',
  'keraniganj',
  'dhamrai',
  'nawabganj',
  'dohar',
  'ashulia',
]);

const DHAKA_ADJACENT_DISTRICTS = new Set([
  'gazipur',
  'narayanganj',
  'munshiganj',
  'manikganj',
  'narsingdi',
]);

const MAJOR_CITY_DISTRICTS = new Set([
  'chittagong',
  'chattogram',
  'sylhet',
  'rajshahi',
  'khulna',
  'barishal',
  'rangpur',
  'mymensingh',
  'cumilla',
]);

const REMOTE_DISTRICTS = new Set([
  'bandarban',
  'khagrachhari',
  'rangamati',
  'coxsbazar',
  'bhola',
  'patuakhali',
  'barguna',
  'sunamganj',
  'kurigram',
  'panchagarh',
]);

const REMOTE_AREA_KEYWORDS = [
  'teknaf',
  'ukhia',
  'moheshkhali',
  'kutubdia',
  'thanchi',
  'ruma',
  'rowangchhari',
  'alikadam',
  'sajek',
  'baghaichhari',
  'barkal',
  'belaichhari',
  'juraichhari',
  'hatiya',
  'sandwip',
  'monpura',
  'charfashion',
  'tetulia',
];

const CITY_UPAZILA_KEYWORDS = [
  'sadar',
  'metro',
  'city',
  'kotwali',
  'panchlaish',
  'boalia',
  'motihar',
  'rajpara',
  'shahmokhdum',
  'sonadanga',
  'khalishpur',
  'daulatpur',
  'khanjahanali',
  'bandor',
  'doublemooring',
  'pahartali',
  'halishahar',
  'patenga',
  'tongi',
  'joydebpur',
];

export function classifyShippingZone(
  district: string = 'Dhaka',
  upazila: string = '',
  thana: string = ''
): ShippingZoneInfo {
  const normDist = district.trim().toLowerCase().replace(/[^a-z]/g, '');
  const normUpazila = upazila.trim().toLowerCase().replace(/[^a-z]/g, '');
  const normThana = thana.trim().toLowerCase().replace(/[^a-z]/g, '');
  const areaBlob = `${normUpazila} ${normThana}`;

  if (!normDist || normDist === 'dhaka') {
    const isSuburban = Array.from(DHAKA_SUBURBAN_AREAS).some(
      (kw) => normUpazila.includes(kw) || normThana.includes(kw)
    );
    if (isSuburban) {
      return {
        zone: 'dhaka_suburban',
        labelBn: 'ঢাকা সাব-আরবান (সাভার/কেরানীগঞ্জ/ধামরাই)',
        labelEn: 'Dhaka Suburban',
        estimatedDaysBn: '২৪-৩৬ ঘণ্টা',
        estimatedDaysEn: '24-36 hrs',
        surchargeFromInside: 20,
        surchargeFromOutside: 0,
      };
    }
    return {
      zone: 'dhaka_metro',
      labelBn: 'ঢাকা মেট্রো জোন',
      labelEn: 'Dhaka Metro',
      estimatedDaysBn: '১২-২৪ ঘণ্টা',
      estimatedDaysEn: '12-24 hrs',
      surchargeFromInside: 0,
      surchargeFromOutside: 0,
    };
  }

  if (
    REMOTE_DISTRICTS.has(normDist) ||
    REMOTE_AREA_KEYWORDS.some((kw) => areaBlob.includes(kw))
  ) {
    return {
      zone: 'upazila_remote',
      labelBn: 'দূরবর্তী / পার্বত্য / উপকূলীয় জোন',
      labelEn: 'Remote / Hill / Coastal Zone',
      estimatedDaysBn: '৭২-৯৬ ঘণ্টা',
      estimatedDaysEn: '72-96 hrs',
      surchargeFromInside: 0,
      surchargeFromOutside: 30,
    };
  }

  if (DHAKA_ADJACENT_DISTRICTS.has(normDist)) {
    const isCityCore = CITY_UPAZILA_KEYWORDS.some((kw) => areaBlob.includes(kw));
    return {
      zone: 'metro_adjacent',
      labelBn: isCityCore ? 'ঢাকা সংলগ্ন সিটি জোন' : 'ঢাকা সংলগ্ন জেলা ও উপজেলা জোন',
      labelEn: isCityCore ? 'Dhaka Adjacent Metro' : 'Dhaka Adjacent District',
      estimatedDaysBn: '২৪-৪৮ ঘণ্টা',
      estimatedDaysEn: '24-48 hrs',
      surchargeFromInside: isCityCore ? 30 : 40,
      surchargeFromOutside: isCityCore ? -30 : -20,
    };
  }

  const isCityHub =
    MAJOR_CITY_DISTRICTS.has(normDist) &&
    (!normUpazila || CITY_UPAZILA_KEYWORDS.some((kw) => areaBlob.includes(kw)));

  if (isCityHub) {
    return {
      zone: 'city_hub',
      labelBn: 'বিভাগীয় / মেট্রো শহর হাব',
      labelEn: 'Divisional City Hub',
      estimatedDaysBn: '৪৮ ঘণ্টা',
      estimatedDaysEn: '48 hrs',
      surchargeFromInside: 0,
      surchargeFromOutside: 0,
    };
  }

  const isDistrictSadar = normUpazila.includes('sadar') || normThana.includes('sadar');
  if (isDistrictSadar || !normUpazila) {
    return {
      zone: 'standard_district',
      labelBn: 'জেলা সদর ডেলিভারি জোন',
      labelEn: 'District Sadar Zone',
      estimatedDaysBn: '৪৮-৭২ ঘণ্টা',
      estimatedDaysEn: '48-72 hrs',
      surchargeFromInside: 0,
      surchargeFromOutside: 0,
    };
  }

  return {
    zone: 'upazila_remote',
    labelBn: 'উপজেলা / থানা আঞ্চলিক জোন',
    labelEn: 'Upazila / Thana Regional Zone',
    estimatedDaysBn: '৪৮-৭২ ঘণ্টা',
    estimatedDaysEn: '48-72 hrs',
    surchargeFromInside: 0,
    surchargeFromOutside: 15,
  };
}

export interface CartCalculationResult {
  subtotal: number;
  deliveryCharge: number;
  total: number;
  qualifiesForFreeDelivery: boolean;
  freeDeliveryThreshold: number;
}

export interface DeliveryCalculationParams {
  courier: {
    insideDhakaRate: number;
    outsideDhakaRate: number;
    baseWeightKg?: number;
    additionalPerKg?: number;
    estimatedDaysInside?: string;
    estimatedDaysOutside?: string;
    restrictedDistricts?: string[];
    districtOverrides?: Record<string, number>;
    isActive: boolean;
  };
  district: string;
  upazila?: string;
  thana?: string;
  weightKg?: number;
  subtotal?: number;
  freeDeliveryThreshold?: number;
  freeDeliveryEnabled?: boolean;
  allItemsFreeDelivery?: boolean;
}

export function calculateCourierDeliveryCharge({
  courier,
  district,
  upazila = '',
  thana = '',
  weightKg = 1,
  subtotal = 0,
  freeDeliveryThreshold = 1000,
  freeDeliveryEnabled = true,
  allItemsFreeDelivery = false,
}: DeliveryCalculationParams): {
  charge: number;
  isAvailable: boolean;
  isFree: boolean;
  isFreeByThreshold: boolean;
  isFreeByProduct: boolean;
  estimatedDays: string;
  baseCharge: number;
  extraWeightCharge: number;
  zone: ShippingZoneType;
  zoneLabelBn: string;
  zoneLabelEn: string;
} {
  const zoneInfo = classifyShippingZone(district, upazila, thana);
  const isDhaka = !district || district.trim().toLowerCase() === 'dhaka';

  // Check if courier is active and covers this district
  if (!courier.isActive) {
    return {
      charge: 0,
      isAvailable: false,
      isFree: false,
      isFreeByThreshold: false,
      isFreeByProduct: false,
      estimatedDays: 'N/A',
      baseCharge: 0,
      extraWeightCharge: 0,
      zone: zoneInfo.zone,
      zoneLabelBn: zoneInfo.labelBn,
      zoneLabelEn: zoneInfo.labelEn,
    };
  }

  if (courier.restrictedDistricts && courier.restrictedDistricts.includes(district)) {
    return {
      charge: 0,
      isAvailable: false,
      isFree: false,
      isFreeByThreshold: false,
      isFreeByProduct: false,
      estimatedDays: 'সার্ভিস প্রযোজ্য নয় (Not Available)',
      baseCharge: 0,
      extraWeightCharge: 0,
      zone: zoneInfo.zone,
      zoneLabelBn: zoneInfo.labelBn,
      zoneLabelEn: zoneInfo.labelEn,
    };
  }

  // Base rate (district override takes priority, otherwise Daraz-style zone tier from courier inside/outside rates)
  let baseCharge = isDhaka
    ? courier.insideDhakaRate + zoneInfo.surchargeFromInside
    : zoneInfo.zone === 'metro_adjacent'
      ? Math.max(courier.insideDhakaRate + 20, courier.outsideDhakaRate + zoneInfo.surchargeFromOutside)
      : courier.outsideDhakaRate + zoneInfo.surchargeFromOutside;

  if (courier.districtOverrides && courier.districtOverrides[district] !== undefined) {
    baseCharge = courier.districtOverrides[district] + (zoneInfo.surchargeFromOutside > 0 ? zoneInfo.surchargeFromOutside : 0);
  }
  baseCharge = Math.max(0, Math.round(baseCharge));

  // Weight calculation
  const baseWeight = courier.baseWeightKg || 1;
  const additionalRate = courier.additionalPerKg || 0;
  const extraKg = Math.max(0, weightKg - baseWeight);
  const extraWeightCharge = Math.ceil(extraKg) * additionalRate;

  const totalCalculated = baseCharge + extraWeightCharge;
  const isFreeByProduct = Boolean(allItemsFreeDelivery);
  const isFreeByThreshold =
    Boolean(freeDeliveryEnabled) && freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold && subtotal > 0;
  const isFree = isFreeByProduct || isFreeByThreshold;
  const finalCharge = isFree ? 0 : totalCalculated;

  const estimatedDays = isDhaka
    ? zoneInfo.zone === 'dhaka_suburban'
      ? zoneInfo.estimatedDaysBn
      : courier.estimatedDaysInside || zoneInfo.estimatedDaysBn
    : zoneInfo.zone === 'metro_adjacent'
      ? zoneInfo.estimatedDaysBn
      : courier.estimatedDaysOutside || zoneInfo.estimatedDaysBn;

  return {
    charge: finalCharge,
    isAvailable: true,
    isFree,
    isFreeByThreshold,
    isFreeByProduct,
    estimatedDays,
    baseCharge,
    extraWeightCharge,
    zone: zoneInfo.zone,
    zoneLabelBn: zoneInfo.labelBn,
    zoneLabelEn: zoneInfo.labelEn,
  };
}

export function calculateCartTotals(
  items: Array<{ price: number; quantity: number; isFreeDelivery?: boolean }>,
  deliveryZone: 'inside_dhaka' | 'outside_dhaka' = 'inside_dhaka',
  freeDeliveryThreshold: number = 1000,
  options?: {
    freeDeliveryEnabled?: boolean;
    district?: string;
    upazila?: string;
    thana?: string;
  }
): CartCalculationResult {
  const subtotal = items.reduce((acc, item) => {
    return acc + Math.max(0, item.price) * Math.max(0, item.quantity);
  }, 0);

  const freeDeliveryEnabled = options?.freeDeliveryEnabled ?? true;
  const allItemsFreeDelivery = items.length > 0 && items.every((item) => Boolean(item.isFreeDelivery));

  let baseDelivery = deliveryZone === 'inside_dhaka' ? 60 : 120;
  if (options?.district) {
    const zoneInfo = classifyShippingZone(options.district, options.upazila, options.thana);
    baseDelivery =
      options.district.trim().toLowerCase() === 'dhaka'
        ? 60 + zoneInfo.surchargeFromInside
        : zoneInfo.zone === 'metro_adjacent'
          ? 120 + zoneInfo.surchargeFromOutside
          : 120 + zoneInfo.surchargeFromOutside;
  }

  const qualifiesByThreshold =
    freeDeliveryEnabled && freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold && subtotal > 0;
  const qualifiesForFreeDelivery = allItemsFreeDelivery || qualifiesByThreshold;
  const deliveryCharge = items.length === 0 ? 0 : qualifiesForFreeDelivery ? 0 : baseDelivery;
  const total = subtotal + deliveryCharge;

  return {
    subtotal,
    deliveryCharge,
    total,
    qualifiesForFreeDelivery,
    freeDeliveryThreshold,
  };
}

export function isProductExpired(expiryDateStr: string, now: Date = new Date()): boolean {
  if (!expiryDateStr) return false;
  const expiry = new Date(expiryDateStr).getTime();
  if (isNaN(expiry)) return false;
  return now.getTime() > expiry;
}

export function getDaysUntilExpiry(expiryDateStr: string, now: Date = new Date()): number {
  if (!expiryDateStr) return 999;
  const expiry = new Date(expiryDateStr).getTime();
  if (isNaN(expiry)) return 999;
  const diffMs = expiry - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[parseInt(d, 10)] ?? d);
}

export function toEnglishDigits(value: string | number): string {
  return String(value).replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}

export function formatLocalizedNumber(
  value: number | string,
  locale: 'bn' | 'en' = 'bn',
  options?: {
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
    useGrouping?: boolean;
  }
): string {
  if (typeof value === 'string') {
    return locale === 'bn' ? toBengaliDigits(value) : toEnglishDigits(value);
  }

  if (!Number.isFinite(value)) {
    return locale === 'bn' ? '০' : '0';
  }

  const hasFractionOpts =
    options?.minimumFractionDigits !== undefined || options?.maximumFractionDigits !== undefined;

  if (locale === 'bn') {
    const raw = hasFractionOpts || options?.useGrouping
      ? new Intl.NumberFormat('en-US', {
          useGrouping: options?.useGrouping ?? false,
          minimumFractionDigits: options?.minimumFractionDigits,
          maximumFractionDigits: options?.maximumFractionDigits,
        }).format(value)
      : String(value);
    return toBengaliDigits(raw);
  }

  if (hasFractionOpts || options?.useGrouping !== undefined) {
    return new Intl.NumberFormat('en-US', {
      useGrouping: options?.useGrouping ?? true,
      minimumFractionDigits: options?.minimumFractionDigits,
      maximumFractionDigits: options?.maximumFractionDigits,
    }).format(value);
  }

  return value.toLocaleString('en-US');
}

export function parseLocalizedNumber(input: string): number | null {
  const normalized = toEnglishDigits(input)
    .replace(/[৳,\s]/g, '')
    .trim();
  if (!normalized) return null;
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

export function formatCurrency(amount: number, locale: 'bn' | 'en' = 'bn'): string {
  if (locale === 'bn') {
    const formatted = Math.round(amount).toString();
    return `৳${toBengaliDigits(formatted)}`;
  }
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}
