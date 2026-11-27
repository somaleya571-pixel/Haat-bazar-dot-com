import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEffectivePrice,
  calculateCartTotals,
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
} from './order.js';
import {
  sanitizeBengaliName,
  isValidBengaliName,
  sanitizeEnglishName,
  isValidEnglishName,
  normalizeDigitsWithoutLeadingZeros,
} from './productValidation.js';
import {
  isJsonContentType,
  normalizeWebhookUrl,
  generateManagedWebhookSecret,
  computeHmacSha256Hex,
  buildClientWebhookEnvelope,
} from './webhookClient.js';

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

test('formatCurrency formats Bengali digits correctly', () => {
  const formatted = formatCurrency(500, 'bn');
  assert.equal(formatted, '৳৫০০');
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

test('webhookClient detects HTML SPA fallback vs JSON and builds signed Sheet 1/2 envelopes', async () => {
  assert.equal(isJsonContentType('application/json; charset=utf-8'), true);
  assert.equal(isJsonContentType('text/html; charset=utf-8'), false);
  assert.equal(isJsonContentType(null), false);

  assert.equal(
    normalizeWebhookUrl('https://haatbazar.app.n8n.cloud/webhook-test/haatbazar-store-events', true),
    'https://haatbazar.app.n8n.cloud/webhook/haatbazar-store-events'
  );

  const secret = generateManagedWebhookSecret();
  assert.ok(secret.startsWith('hb_sec_'));
  assert.ok(secret.length >= 40);

  const hex = await computeHmacSha256Hex(secret, 'test-payload');
  assert.match(hex, /^[0-9a-f]{64}$/);

  const env = await buildClientWebhookEnvelope({
    eventType: 'product.uploaded',
    route: 'SHEET_1_PRODUCTS',
    dataObj: { id: 'p-1', name: 'Organic Honey', nameBn: 'খাঁটি মধু', regularPrice: 500, discountPercentage: 10, effectivePrice: 450 },
    webhookSecret: secret,
    sheet1Name: 'Products',
    sheet2Name: 'Orders',
  });
  assert.equal(env.targetSheetNumber, 1);
  assert.equal(env.targetSheetName, 'Products');
  assert.equal(env.sheetRow.productId, 'p-1');
  assert.match(env.auth.signature, /^[0-9a-f]{64}$/);
});

