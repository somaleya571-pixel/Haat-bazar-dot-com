import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEffectivePrice,
  calculateCartTotals,
  calculateCourierDeliveryCharge,
  classifyShippingZone,
  isProductExpired,
  getDaysUntilExpiry,
  formatCurrency,
} from './pricing.js';
import {
  getDistricts,
  getUpazilas,
  getThanas,
  validateDeliveryAddress,
} from './location.js';
import {
  ORDER_TRACKING_STAGES,
  getTrackingStageIndex,
  isReturnEligible,
  generateOrderId,
  getOrderCancellationStatus,
} from './order.js';
import {
  sanitizeBengaliName,
  isValidBengaliName,
  sanitizeEnglishName,
  isValidEnglishName,
  normalizeDigitsWithoutLeadingZeros,
} from './productValidation.js';
import {
  buildHomepageShowcase,
  matchesCategoryFilter,
  seededShuffle,
} from './productDiscovery.js';
import {
  UPLOADED_MEDIA_TOKENS_KEY,
  collectOrphanProductUrls,
  collectOrphanUrlsOnProductUpdate,
  deleteMediaAssetsForUrls,
  getRecordedMediaTokens,
  purgeProductActivityLogs,
  purgeProductReviews,
  recordUploadedMediaAsset,
} from './mediaCleanup.js';
import {
  PRIVACY_PREFERENCES_STORAGE_KEY,
  buildCustomerDataExportPayload,
  loadPrivacyPreferences,
  savePrivacyPreferences,
} from './privacyPreferences.js';
import {
  normalizeCustomerPhone,
  upsertCustomerProfile,
  mergeRemoteCustomersWithLocal,
  reconcileCustomersWithServer,
  filterOrdersForCustomer,
  filterTicketsForCustomer,
} from './customerSync.js';
import { safeStorage } from './safeStorage.js';
import type { ActivityLog, CustomerInfo, Order, Product, ProductReview, SupportTicket } from '../types/index.js';

test('calculateEffectivePrice applies discount when within active dates', () => {
  const now = new Date('2026-11-06T12:00:00Z');
  const result = calculateEffectivePrice(
    1000,
    20,
    '2026-11-01T00:00:00Z',
    '2026-11-10T00:00:00Z',
    now
  );
  assert.equal(result.isDiscountActive, true);
  assert.equal(result.effectivePrice, 800);
  assert.equal(result.savings, 200);
});

test('calculateEffectivePrice falls back to regular price when discount expired', () => {
  const now = new Date('2026-11-15T12:00:00Z');
  const result = calculateEffectivePrice(
    1000,
    20,
    '2026-11-01T00:00:00Z',
    '2026-11-10T00:00:00Z',
    now
  );
  assert.equal(result.isDiscountActive, false);
  assert.equal(result.effectivePrice, 1000);
  assert.equal(result.savings, 0);
});

test('calculateCartTotals calculates subtotal, free delivery threshold, and total', () => {
  const items = [
    { price: 400, quantity: 2 }, // 800
    { price: 100, quantity: 1 }, // 100
  ];
  // Subtotal = 900 (less than 1000 threshold)
  const cartBelow = calculateCartTotals(items, 'inside_dhaka', 1000);
  assert.equal(cartBelow.subtotal, 900);
  assert.equal(cartBelow.deliveryCharge, 60);
  assert.equal(cartBelow.total, 960);
  assert.equal(cartBelow.qualifiesForFreeDelivery, false);

  // Add 1 more item -> 1100 -> Free delivery
  const cartAbove = calculateCartTotals([...items, { price: 200, quantity: 1 }], 'inside_dhaka', 1000);
  assert.equal(cartAbove.subtotal, 1100);
  assert.equal(cartAbove.deliveryCharge, 0);
  assert.equal(cartAbove.total, 1100);
  assert.equal(cartAbove.qualifiesForFreeDelivery, true);
});

test('isProductExpired detects past dates accurately', () => {
  const now = new Date('2026-11-06T12:00:00Z');
  assert.equal(isProductExpired('2026-11-01T00:00:00Z', now), true);
  assert.equal(isProductExpired('2026-12-01T00:00:00Z', now), false);
  assert.ok(getDaysUntilExpiry('2026-11-16T12:00:00Z', now) > 0);
});

test('formatCurrency and Bengali numeral helpers format and parse 1 to 10000+ accurately', async () => {
  const {
    formatLocalizedNumber,
    parseLocalizedNumber,
    toBengaliDigits,
    toEnglishDigits,
  } = await import('./pricing');

  const formatted = formatCurrency(500, 'bn');
  assert.equal(formatted, '৳৫০০');
  assert.equal(formatCurrency(10000, 'bn'), '৳১০০০০');

  assert.equal(formatLocalizedNumber(1, 'bn'), '১');
  assert.equal(formatLocalizedNumber(10, 'bn'), '১০');
  assert.equal(formatLocalizedNumber(100, 'bn'), '১০০');
  assert.equal(formatLocalizedNumber(1000, 'bn'), '১০০০');
  assert.equal(formatLocalizedNumber(10000, 'bn'), '১০০০০');
  assert.equal(formatLocalizedNumber(4.8, 'bn', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), '৪.৮');
  assert.equal(formatLocalizedNumber('05', 'bn'), '০৫');
  assert.equal(toBengaliDigits('1-10000'), '১-১০০০০');
  assert.equal(toEnglishDigits('১-১০০০০'), '1-10000');

  assert.equal(parseLocalizedNumber('১'), 1);
  assert.equal(parseLocalizedNumber('৫০০'), 500);
  assert.equal(parseLocalizedNumber('১০০০'), 1000);
  assert.equal(parseLocalizedNumber('১০০০০'), 10000);
  assert.equal(parseLocalizedNumber('৳ ১০,০০০'), 10000);
  assert.equal(parseLocalizedNumber(''), null);
});

test('Bangladesh location cascading and validation works', () => {
  const districts = getDistricts();
  assert.ok(districts.includes('Dhaka'));
  assert.ok(districts.includes('Chittagong'));

  const upazilas = getUpazilas('Dhaka');
  assert.ok(upazilas.includes('Dhanmondi'));

  const thanas = getThanas('Dhaka', 'Dhanmondi');
  assert.ok(thanas.includes('Dhanmondi Thana'));

  // Invalid address validation test
  const invalidResult = validateDeliveryAddress({
    district: '',
    upazila: '',
    thana: '',
    village: '',
    addressDetails: '',
  });
  assert.equal(invalidResult.isValid, false);
  assert.ok(invalidResult.errors.district);
  assert.ok(invalidResult.errors.village);

  // Valid address test
  const validResult = validateDeliveryAddress({
    district: 'Dhaka',
    upazila: 'Dhanmondi',
    thana: 'Dhanmondi Thana',
    village: 'Road 4/A',
    addressDetails: 'House 25, Flat 4B',
  });
  assert.equal(validResult.isValid, true);
  assert.equal(Object.keys(validResult.errors).length, 0);
});

test('Order tracking stages and return eligibility', () => {
  assert.equal(ORDER_TRACKING_STAGES.length, 6);
  assert.equal(getTrackingStageIndex('Processing'), 2);
  assert.equal(getTrackingStageIndex('Delivered'), 5);

  const now = new Date('2026-11-06T12:00:00Z');
  // Delivered 3 days ago -> eligible
  const recentDelivery = isReturnEligible('2026-11-03T12:00:00Z', 7, now);
  assert.equal(recentDelivery.eligible, true);
  assert.ok(recentDelivery.daysRemaining > 0);

  // Delivered 15 days ago -> ineligible
  const oldDelivery = isReturnEligible('2026-10-20T12:00:00Z', 7, now);
  assert.equal(oldDelivery.eligible, false);

  const orderId = generateOrderId();
  assert.match(orderId, /^HB-2026-\d{5}$/);
});

test('calculateEffectivePrice keeps date-only same-day end dates active all day', () => {
  const sameDayMorning = new Date(2026, 10, 27, 9, 30, 0);
  const sameDayNight = new Date(2026, 10, 27, 23, 55, 0);
  const nextDay = new Date(2026, 10, 28, 0, 5, 0);

  const activeMorning = calculateEffectivePrice(500, 10, '2026-11-27', '2026-11-27', sameDayMorning);
  assert.equal(activeMorning.isDiscountActive, true);
  assert.equal(activeMorning.effectivePrice, 450);

  const activeNight = calculateEffectivePrice(500, 10, '2026-11-27', '2026-11-27', sameDayNight);
  assert.equal(activeNight.isDiscountActive, true);
  assert.equal(activeNight.effectivePrice, 450);

  const expiredNext = calculateEffectivePrice(500, 10, '2026-11-27', '2026-11-27', nextDay);
  assert.equal(expiredNext.isDiscountActive, false);
  assert.equal(expiredNext.effectivePrice, 500);
});

test('productValidation enforces Bengali/English separation, Title Case, and strips leading zeros', () => {
  const bnClean = sanitizeBengaliName('সুন্দরবনের Honey মধু 123', true);
  assert.equal(bnClean.hadInvalidChars, true);
  assert.equal(bnClean.value, 'সুন্দরবনের মধু');
  assert.equal(isValidBengaliName(bnClean.value), true);
  assert.equal(isValidBengaliName('Pure Honey'), false);

  const enClean = sanitizeEnglishName('pure SUNDARBAN মধু honey', true);
  assert.equal(enClean.hadInvalidChars, true);
  assert.equal(enClean.value, 'Pure Sundarban Honey');
  assert.equal(isValidEnglishName(enClean.value), true);
  assert.equal(isValidEnglishName('খাঁটি মধু'), false);

  assert.equal(normalizeDigitsWithoutLeadingZeros('05', { max: 100 }), '5');
  assert.equal(normalizeDigitsWithoutLeadingZeros('015', { max: 100 }), '15');
  assert.equal(normalizeDigitsWithoutLeadingZeros('00', { max: 100 }), '0');
  assert.equal(normalizeDigitsWithoutLeadingZeros('০৮', { max: 100 }), '8');
  assert.equal(normalizeDigitsWithoutLeadingZeros('150', { max: 100 }), '100');
});

test('productDiscovery surfaces newest, high-discount, and popular items and rotates across refresh seeds', () => {
  const makeProd = (overrides: Partial<Product> & { createdAt?: string }): Product & { createdAt?: string } => ({
    id: 'p-1',
    name: 'Test Product',
    nameBn: 'টেস্ট পণ্য',
    category: 'Grocery',
    categoryBn: 'মুদি বাজার',
    regularPrice: 200,
    discountPercentage: 0,
    expiryDate: '2028-01-01',
    description: 'desc',
    descriptionBn: 'বিবরণ',
    stock: 20,
    rating: 4.5,
    reviewCount: 10,
    image: 'https://example.com/a.jpg',
    unit: '1 kg',
    isAvailable: true,
    specifications: {},
    ...overrides,
  });

  const sampleProducts = [
    makeProd({ id: 'hb-prod-1', name: 'Old Item', isPopular: true, discountPercentage: 5 }),
    makeProd({ id: 'hb-prod-2', name: 'Popular Two', isPopular: true }),
    makeProd({ id: 'hb-prod-3', name: 'Popular Three', isPopular: true }),
    makeProd({ id: 'hb-prod-4', name: 'Popular Four', isPopular: true }),
    makeProd({ id: 'hb-prod-5', name: 'Big Discount', discountPercentage: 35, isFlashSale: false }),
    makeProd({ id: 'hb-prod-1764000000000', name: 'Brand New Admin Item', discountPercentage: 25, createdAt: '2026-11-28T04:00:00Z' }),
    makeProd({ id: 'hb-prod-7', name: 'Normal Item', isRecommended: true }),
  ];

  const now = new Date('2026-11-28T05:00:00Z');
  const showcaseA = buildHomepageShowcase(sampleProducts, 101, now);
  const showcaseB = buildHomepageShowcase(sampleProducts, 99999, now);

  // Newly added admin product must appear in featured, newArrivals, and allCatalogProducts
  assert.ok(showcaseA.featuredProducts.some((p) => p.id === 'hb-prod-1764000000000'));
  assert.equal(showcaseA.newArrivals[0].id, 'hb-prod-1764000000000');
  assert.equal(showcaseA.allCatalogProducts.length, sampleProducts.length);

  // High discount item (even without isFlashSale checked) must be surfaced at top of flashAndDiscountProducts
  const topDiscountIds = showcaseA.flashAndDiscountProducts.slice(0, 2).map((p) => p.id);
  assert.ok(topDiscountIds.includes('hb-prod-5'));
  assert.ok(topDiscountIds.includes('hb-prod-1764000000000'));

  // Different refresh seeds rotate popular products while keeping all popular items available
  const orderA = seededShuffle(sampleProducts, 111, 'popular').map((p) => p.id).join(',');
  const orderB = seededShuffle(sampleProducts, 22222, 'popular').map((p) => p.id).join(',');
  assert.notEqual(orderA, orderB);
  assert.equal(showcaseB.allCatalogProducts.length, sampleProducts.length);

  // Category alias matching bridges Admin categories with Storefront categories
  assert.equal(matchesCategoryFilter(makeProd({ category: 'Rice' }), 'Rice, Dal & Grains'), true);
  assert.equal(matchesCategoryFilter(makeProd({ category: 'Spices' }), 'Spices & Masala'), true);
  assert.equal(matchesCategoryFilter(makeProd({ category: 'Honey' }), 'Spices & Masala'), false);
});

test('mediaCleanup detects orphan URLs, deletes Cloudinary tokens + storage, and purges reviews/logs', async () => {
  const baseProd = (overrides: Partial<Product>): Product => ({
    id: 'prod-1',
    name: 'Mustard Oil',
    nameBn: 'সরিষার তেল',
    category: 'Oil',
    categoryBn: 'তেল',
    regularPrice: 300,
    discountPercentage: 0,
    expiryDate: '2028-01-01',
    description: 'desc',
    descriptionBn: 'বিবরণ',
    stock: 10,
    rating: 4.8,
    reviewCount: 2,
    image: 'https://res.cloudinary.com/demo/image/upload/v1/unique-main.jpg',
    images: [
      'https://res.cloudinary.com/demo/image/upload/v1/unique-main.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/shared-gallery.jpg',
      'https://res.cloudinary.com/demo/image/upload/v1/unique-extra.jpg',
    ],
    unit: '1 L',
    isAvailable: true,
    specifications: {},
    ...overrides,
  });

  const target = baseProd({});
  const other = baseProd({
    id: 'prod-2',
    name: 'Ghee',
    nameBn: 'ঘি',
    image: 'https://res.cloudinary.com/demo/image/upload/v1/shared-gallery.jpg',
    images: ['https://res.cloudinary.com/demo/image/upload/v1/shared-gallery.jpg'],
  });

  // Delete cleanup: unique images only, preserving shared image still used by prod-2
  const orphanOnDelete = collectOrphanProductUrls(target, [other]);
  assert.deepEqual(orphanOnDelete, [
    'https://res.cloudinary.com/demo/image/upload/v1/unique-main.jpg',
    'https://res.cloudinary.com/demo/image/upload/v1/unique-extra.jpg',
  ]);

  // Update cleanup: removing unique-extra while keeping unique-main and replacing shared-gallery
  const updatedTarget = baseProd({
    images: ['https://res.cloudinary.com/demo/image/upload/v1/unique-main.jpg'],
  });
  const orphanOnUpdate = collectOrphanUrlsOnProductUpdate(target, updatedTarget, [other]);
  assert.deepEqual(orphanOnUpdate, [
    'https://res.cloudinary.com/demo/image/upload/v1/unique-extra.jpg',
  ]);

  // Cloudinary delete_by_token + safeStorage cleanup
  safeStorage.removeItem(UPLOADED_MEDIA_TOKENS_KEY);
  recordUploadedMediaAsset({
    url: 'https://res.cloudinary.com/demo/image/upload/v1/unique-main.jpg',
    cloudName: 'demo_cloud',
    publicId: 'unique-main',
    deleteToken: 'del-tok-123',
    uploadedAt: '2026-11-28T04:00:00Z',
  });
  recordUploadedMediaAsset({
    url: 'https://res.cloudinary.com/demo/image/upload/v1/shared-gallery.jpg',
    cloudName: 'demo_cloud',
    publicId: 'shared-gallery',
    deleteToken: 'del-tok-keep',
    uploadedAt: '2026-11-28T04:01:00Z',
  });

  const fetchCalls: Array<{ url: string; body: string }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    fetchCalls.push({
      url: String(input),
      body: init?.body ? String(init.body) : '',
    });
    return new Response(JSON.stringify({ result: 'ok' }), { status: 200 });
  }) as typeof fetch;

  try {
    await deleteMediaAssetsForUrls([
      'https://res.cloudinary.com/demo/image/upload/v1/unique-main.jpg',
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].url, 'https://api.cloudinary.com/v1_1/demo_cloud/delete_by_token');
  assert.equal(fetchCalls[0].body, 'token=del-tok-123');
  const remainingTokens = getRecordedMediaTokens();
  assert.equal(remainingTokens['https://res.cloudinary.com/demo/image/upload/v1/unique-main.jpg'], undefined);
  assert.ok(remainingTokens['https://res.cloudinary.com/demo/image/upload/v1/shared-gallery.jpg']);

  // Deleting the last token removes the storage key completely
  safeStorage.removeItem(UPLOADED_MEDIA_TOKENS_KEY);

  // Review & Activity Log purging removes all traces of deleted product
  const reviews: ProductReview[] = [
    {
      id: 'rev-1',
      productId: 'prod-1',
      customerName: 'Rahim',
      rating: 5,
      comment: 'Great',
      date: '2026-11-28T04:00:00Z',
      isVerifiedPurchase: true,
    },
    {
      id: 'rev-2',
      productId: 'prod-2',
      customerName: 'Karim',
      rating: 4,
      comment: 'Nice',
      date: '2026-11-28T04:00:00Z',
      isVerifiedPurchase: true,
    },
  ];
  assert.deepEqual(purgeProductReviews(reviews, 'prod-1').map((r) => r.id), ['rev-2']);

  const logs: ActivityLog[] = [
    {
      id: 'log-1',
      adminName: 'Admin',
      adminRole: 'Super Admin',
      action: 'Product Added',
      module: 'Products',
      details: 'Added সরিষার তেল',
      timestamp: '2026-11-28T04:00:00Z',
      recordId: 'prod-1',
    },
    {
      id: 'log-2',
      adminName: 'Admin',
      adminRole: 'Super Admin',
      action: 'Product Updated',
      module: 'Products',
      details: 'Updated Mustard Oil price',
      timestamp: '2026-11-28T04:05:00Z',
    },
    {
      id: 'log-3',
      adminName: 'Customer',
      adminRole: 'Authorized Staff',
      action: 'Order Placed',
      module: 'Orders',
      details: 'Order HB-2026-00001 confirmed',
      timestamp: '2026-11-28T04:10:00Z',
      recordId: 'HB-2026-00001',
    },
  ];
  const purgedLogs = purgeProductActivityLogs(logs, 'prod-1', ['সরিষার তেল', 'Mustard Oil']);
  assert.deepEqual(purgedLogs.map((l) => l.id), ['log-3']);
});

test('privacyPreferences enforces essential cookies, persists toggles, and builds export payload', () => {
  safeStorage.removeItem(PRIVACY_PREFERENCES_STORAGE_KEY);
  const initial = loadPrivacyPreferences();
  assert.equal(initial.essentialCookies, true);
  assert.equal(initial.analyticsCookies, true);

  const saved = savePrivacyPreferences({
    ...initial,
    essentialCookies: false, // Must remain true
    marketingCookies: true,
    saveSearchHistory: false,
  });
  assert.equal(saved.essentialCookies, true);
  assert.equal(saved.marketingCookies, true);
  assert.equal(saved.saveSearchHistory, false);

  const reloaded = loadPrivacyPreferences();
  assert.equal(reloaded.essentialCookies, true);
  assert.equal(reloaded.marketingCookies, true);
  assert.equal(reloaded.saveSearchHistory, false);

  const exported = buildCustomerDataExportPayload({
    customer: {
      name: 'Test Customer',
      phone: '01712345678',
      email: 'test@example.com',
      district: 'Dhaka',
      upazila: 'Dhanmondi',
      thana: 'Dhanmondi Thana',
      village: 'Road 4',
      addressDetails: 'House 10',
    },
    savedAddresses: [],
    orders: [],
    savedItemIds: ['prod-1'],
    preferences: reloaded,
  });

  assert.equal(exported.platform, 'Haat Bazar.com');
  assert.equal(exported.accountProfile.name, 'Test Customer');
  assert.deepEqual(exported.savedProductIds, ['prod-1']);
  assert.equal(exported.privacyPreferences.marketingCookies, true);

  safeStorage.removeItem(PRIVACY_PREFERENCES_STORAGE_KEY);
});

test('customerSync automatically upserts customer profile & avatar updates into Admin directory and filters per-customer orders/tickets', () => {
  assert.equal(normalizeCustomerPhone('+880 1712-345678'), '01712345678');
  assert.equal(normalizeCustomerPhone('8801819876543'), '01819876543');

  const initialList: CustomerInfo[] = [
    {
      id: 'CUST-002',
      name: 'Nasrin Akhter',
      phone: '01819-876543',
      email: 'nasrin@example.com',
      district: 'Chittagong',
      upazila: 'Panchlaish',
      thana: 'Panchlaish Thana',
      village: 'GEC Circle',
      addressDetails: 'Flat 3B',
      status: 'Active',
      totalOrders: 2,
      totalSpent: 1850,
    },
  ];

  // 1. Brand-new customer uploads profile picture first, then updates name/phone/address
  const emptyCustomer: CustomerInfo = {
    name: '',
    phone: '',
    email: '',
    district: '',
    upazila: '',
    thana: '',
    village: '',
    addressDetails: '',
  };

  const step1 = upsertCustomerProfile(
    initialList,
    emptyCustomer,
    { avatar: 'https://res.cloudinary.com/demo/image/upload/v1/avatar-new.jpg' },
    { now: 1764000001000 }
  );
  assert.equal(step1.resolvedId, 'CUST-1764000001000');
  assert.equal(step1.nextList.length, 2);
  assert.equal(step1.nextList[0].avatar, 'https://res.cloudinary.com/demo/image/upload/v1/avatar-new.jpg');

  // 2. Same customer edits name, phone, and address -> updates existing entry in place, preserving avatar
  const step2 = upsertCustomerProfile(
    step1.nextList,
    step1.nextCustomer,
    {
      name: 'Tariqul Islam',
      phone: '+880 1799-112233',
      email: 'tariqul@example.com',
      district: 'Dhaka',
      upazila: 'Mirpur',
      addressDetails: 'Road 5, Mirpur 10',
    },
    { now: 1764000002000 }
  );
  assert.equal(step2.resolvedId, 'CUST-1764000001000');
  assert.equal(step2.nextList.length, 2);
  assert.equal(step2.nextList[0].name, 'Tariqul Islam');
  assert.equal(step2.nextList[0].avatar, 'https://res.cloudinary.com/demo/image/upload/v1/avatar-new.jpg');

  // 3. Matching existing customer by formatted phone updates in place without duplicating
  const step3 = upsertCustomerProfile(
    step2.nextList,
    emptyCustomer,
    {
      phone: '+8801819876543',
      addressDetails: 'Updated Flat 4C, GEC Circle',
    },
    { now: 1764000003000 }
  );
  assert.equal(step3.resolvedId, 'CUST-002');
  assert.equal(step3.nextList.length, 2);
  assert.equal(step3.nextList[1].addressDetails, 'Updated Flat 4C, GEC Circle');
  assert.equal(step3.nextList[1].totalSpent, 1850);

  // 4. Remote Firestore merge respects newer timestamps and excludes deleted IDs
  const merged = mergeRemoteCustomersWithLocal(
    step3.nextList,
    [
      {
        ...step2.nextCustomer,
        name: 'Tariqul Islam Verified',
        updatedAt: new Date(1764000009000).toISOString(),
      },
      {
        ...step3.nextCustomer,
        id: 'CUST-DELETED',
        name: 'Should Stay Deleted',
      },
    ],
    ['CUST-DELETED']
  );
  assert.equal(merged.length, 2);
  assert.equal(
    merged.find((c) => c.id === 'CUST-1764000001000')?.name,
    'Tariqul Islam Verified'
  );

  // 5. Order and ticket filters match strictly by customer identity / normalized phone
  const sampleOrders: Order[] = [
    {
      id: 'HB-2026-10001',
      date: '28 Nov 2026',
      status: 'Pending',
      items: [],
      subtotal: 500,
      deliveryCharge: 60,
      totalAmount: 560,
      paymentMethod: 'Cash on Delivery',
      paymentStatus: 'Cash on Delivery',
      customer: { ...step2.nextCustomer, phone: '01799112233' },
      trackingHistory: [],
    },
    {
      id: 'HB-2026-10002',
      date: '28 Nov 2026',
      status: 'Delivered',
      items: [],
      subtotal: 900,
      deliveryCharge: 60,
      totalAmount: 960,
      paymentMethod: 'bKash',
      paymentStatus: 'Paid (Verified)',
      customer: initialList[0],
      trackingHistory: [],
    },
  ];
  const filteredOrders = filterOrdersForCustomer(sampleOrders, step2.nextCustomer);
  assert.deepEqual(filteredOrders.map((o) => o.id), ['HB-2026-10001']);

  const sampleTickets: SupportTicket[] = [
    {
      id: 'TCK-1',
      customerName: 'Tariqul Islam',
      customerPhone: '01799112233',
      customerEmail: 'tariqul@example.com',
      category: 'Delivery',
      priority: 'Medium',
      status: 'Open',
      subject: 'Delivery ETA',
      message: 'When will it arrive?',
      createdAt: '28 Nov 2026',
      updatedAt: '28 Nov 2026',
      replies: [],
    },
    {
      id: 'TCK-2',
      customerName: 'Nasrin Akhter',
      customerPhone: '01819876543',
      customerEmail: 'nasrin@example.com',
      category: 'Payment',
      priority: 'High',
      status: 'Open',
      subject: 'Payment check',
      message: 'Please verify',
      createdAt: '28 Nov 2026',
      updatedAt: '28 Nov 2026',
      replies: [],
    },
  ];
  const filteredTickets = filterTicketsForCustomer(sampleTickets, step2.nextCustomer);
  assert.deepEqual(filteredTickets.map((t) => t.id), ['TCK-1']);
});

test('reconcileCustomersWithServer removes non-starter deleted customers without tombstones while keeping pending writes and Cancelled status', () => {
  const starterIds = new Set(['CUST-001']);
  const localCustomers: CustomerInfo[] = [
    {
      id: 'CUST-001',
      name: 'Starter Customer',
      phone: '01711111111',
      email: 'starter@example.com',
      district: 'Dhaka',
      upazila: 'Mirpur',
      thana: 'Mirpur',
      village: 'Section 10',
      addressDetails: 'Road 1',
      status: 'Active',
    },
    {
      id: 'CUST-999',
      name: 'Logged Out Customer',
      phone: '01722222222',
      email: 'logout@example.com',
      district: 'Dhaka',
      upazila: 'Uttara',
      thana: 'Uttara West',
      village: 'Sector 3',
      addressDetails: 'House 5',
      status: 'Active',
    },
    {
      id: 'CUST-PENDING',
      name: 'Just Saved Customer',
      phone: '01733333333',
      email: 'pending@example.com',
      district: 'Sylhet',
      upazila: 'Sadar',
      thana: 'Kotwali',
      village: 'Zindabazar',
      addressDetails: 'Flat 2A',
      status: 'Cancelled',
    },
  ];

  const pendingWrites = new Map<string, CustomerInfo>([
    ['CUST-PENDING', localCustomers[2]],
  ]);

  // Server snapshot has empty remote non-starter list (CUST-999 was permanently deleted on another device/logout)
  const reconciled = reconcileCustomersWithServer(localCustomers, [], {
    starterIds,
    deletedStarterIds: [],
    pendingWrites,
  });

  assert.deepEqual(reconciled.removedIds, ['CUST-999']);
  assert.deepEqual(
    reconciled.nextList.map((c) => c.id),
    ['CUST-001', 'CUST-PENDING']
  );
  assert.equal(
    reconciled.nextList.find((c) => c.id === 'CUST-PENDING')?.status,
    'Cancelled'
  );
});

test('Daraz-style shipping zones classify District + Upazila + Thana and respect global & per-product free delivery rules', () => {
  const sampleCourier = {
    insideDhakaRate: 60,
    outsideDhakaRate: 120,
    baseWeightKg: 1,
    additionalPerKg: 20,
    estimatedDaysInside: '১২-২৪ ঘণ্টা',
    estimatedDaysOutside: '৪৮-৭২ ঘণ্টা',
    isActive: true,
  };

  assert.equal(classifyShippingZone('Dhaka', 'Dhanmondi', 'Dhanmondi').zone, 'dhaka_metro');
  assert.equal(classifyShippingZone('Dhaka', 'Savar', 'Savar').zone, 'dhaka_suburban');
  assert.equal(classifyShippingZone('Gazipur', 'Sadar', 'Joydebpur').zone, 'metro_adjacent');
  assert.equal(classifyShippingZone('Bandarban', 'Thanchi', 'Thanchi').zone, 'upazila_remote');

  // Dhaka Metro vs Suburban vs Adjacent vs Remote
  const metroFee = calculateCourierDeliveryCharge({
    courier: sampleCourier,
    district: 'Dhaka',
    upazila: 'Mirpur',
    subtotal: 500,
    freeDeliveryThreshold: 1000,
    freeDeliveryEnabled: true,
  });
  assert.equal(metroFee.charge, 60);
  assert.equal(metroFee.isFree, false);

  const suburbanFee = calculateCourierDeliveryCharge({
    courier: sampleCourier,
    district: 'Dhaka',
    upazila: 'Savar',
    subtotal: 500,
    freeDeliveryThreshold: 1000,
    freeDeliveryEnabled: true,
  });
  assert.equal(suburbanFee.charge, 80);

  const remoteFee = calculateCourierDeliveryCharge({
    courier: sampleCourier,
    district: 'Bandarban',
    upazila: 'Thanchi',
    subtotal: 500,
    freeDeliveryThreshold: 1000,
    freeDeliveryEnabled: true,
  });
  assert.equal(remoteFee.charge, 150);

  // Global free delivery disabled: threshold does NOT waive fee, but allItemsFreeDelivery DOES
  const disabledGlobal = calculateCourierDeliveryCharge({
    courier: sampleCourier,
    district: 'Dhaka',
    upazila: 'Mirpur',
    subtotal: 2500,
    freeDeliveryThreshold: 1000,
    freeDeliveryEnabled: false,
    allItemsFreeDelivery: false,
  });
  assert.equal(disabledGlobal.charge, 60);
  assert.equal(disabledGlobal.isFree, false);

  const freeByProduct = calculateCourierDeliveryCharge({
    courier: sampleCourier,
    district: 'Bandarban',
    upazila: 'Thanchi',
    subtotal: 200,
    freeDeliveryThreshold: 1000,
    freeDeliveryEnabled: false,
    allItemsFreeDelivery: true,
  });
  assert.equal(freeByProduct.charge, 0);
  assert.equal(freeByProduct.isFree, true);
  assert.equal(freeByProduct.isFreeByProduct, true);

  // calculateCartTotals honors global toggle & per-product flag
  const cartDisabled = calculateCartTotals([{ price: 1500, quantity: 1 }], 'inside_dhaka', 1000, {
    freeDeliveryEnabled: false,
    district: 'Dhaka',
    upazila: 'Savar',
  });
  assert.equal(cartDisabled.deliveryCharge, 80);
  assert.equal(cartDisabled.qualifiesForFreeDelivery, false);

  const cartFreeItem = calculateCartTotals(
    [{ price: 300, quantity: 1, isFreeDelivery: true }],
    'outside_dhaka',
    1000,
    { freeDeliveryEnabled: false, district: 'Sylhet', upazila: 'Sadar' }
  );
  assert.equal(cartFreeItem.deliveryCharge, 0);
  assert.equal(cartFreeItem.qualifiesForFreeDelivery, true);
});

test('getOrderCancellationStatus permits cancel/delete even on confirmed orders within configurable window and blocks after expiry or delivery', () => {
  const placedAt = new Date('2026-11-28T06:00:00.000Z');
  const twoHoursLater = new Date('2026-11-28T08:00:00.000Z');
  const fiveHoursLater = new Date('2026-11-28T11:00:00.000Z');
  const thirteenHoursLater = new Date('2026-11-28T19:00:00.000Z');

  const confirmedOrder = {
    status: 'Confirmed',
    createdAt: placedAt.toISOString(),
    date: '2026-11-28 06:00',
  };

  // Within default 12h window even when Confirmed
  const within12h = getOrderCancellationStatus(confirmedOrder, 12, twoHoursLater);
  assert.equal(within12h.canCancel, true);
  assert.equal(within12h.canDelete, true);
  assert.equal(within12h.isExpired, false);

  // Configurable 3h window expires at 5h
  const expired3h = getOrderCancellationStatus(confirmedOrder, 3, fiveHoursLater);
  assert.equal(expired3h.canCancel, false);
  assert.equal(expired3h.canDelete, false);
  assert.equal(expired3h.isExpired, true);

  // Default 12h expires at 13h
  const expired12h = getOrderCancellationStatus(confirmedOrder, 12, thirteenHoursLater);
  assert.equal(expired12h.canCancel, false);
  assert.equal(expired12h.canDelete, false);
  assert.equal(expired12h.isExpired, true);

  // Cancelled order inside window: canDelete=true, canCancel=false
  const cancelledInside = getOrderCancellationStatus(
    { ...confirmedOrder, status: 'Cancelled' },
    12,
    twoHoursLater
  );
  assert.equal(cancelledInside.canCancel, false);
  assert.equal(cancelledInside.canDelete, true);

  // Delivered order is terminal: never cancellable or deletable
  const deliveredOrder = getOrderCancellationStatus(
    { ...confirmedOrder, status: 'Delivered' },
    12,
    twoHoursLater
  );
  assert.equal(deliveredOrder.isTerminalStatus, true);
  assert.equal(deliveredOrder.canCancel, false);
  assert.equal(deliveredOrder.canDelete, false);
});


