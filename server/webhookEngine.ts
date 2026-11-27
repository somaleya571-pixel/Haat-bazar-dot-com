import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, collection, doc, onSnapshot } from 'firebase/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');

// Server-only signing key (reads env var with ephemeral in-memory random fallback)
const SERVER_TOKEN_SIGNING_KEY: Buffer = process.env.WEBHOOK_SIGNING_KEY
  ? crypto.createHash('sha256').update(process.env.WEBHOOK_SIGNING_KEY).digest()
  : crypto.randomBytes(32);

const AUTHORIZED_OWNER_EMAILS = [
  'tanzilahammed130@gmail.com',
  'owner@haatbazar.com',
  'admin@haatbazar.com',
];

export type WebhookRouteTarget = 'SHEET_1_PRODUCTS' | 'SHEET_2_ORDERS' | 'SYSTEM_PING';

export interface ProductWebhookData {
  id: string;
  name: string;
  nameBn: string;
  category: string;
  categoryBn: string;
  regularPrice: number;
  discountPercentage: number;
  discountAmount: number;
  effectivePrice: number;
  discountStartDate?: string;
  discountEndDate?: string;
  stock: number;
  unit: string;
  expiryDate: string;
  image: string;
  images: string[];
  supplierName?: string;
  isAvailable: boolean;
  isFlashSale: boolean;
  isPopular: boolean;
  isRecommended: boolean;
  description?: string;
  descriptionBn?: string;
  specifications?: Record<string, string>;
}

export interface OrderWebhookData {
  id: string;
  date: string;
  status: string;
  customer: {
    name: string;
    phone: string;
    email: string;
    division?: string;
    district: string;
    upazila: string;
    thana: string;
    village: string;
    addressDetails: string;
    manualAddress?: string;
  };
  items: Array<{
    productId: string;
    name: string;
    nameBn: string;
    image: string;
    price: number;
    quantity: number;
  }>;
  subtotal: number;
  deliveryCharge: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  trxId?: string;
  bKashNumber?: string;
  assignedCourierName?: string;
  courierTrackingCode?: string;
  notes?: string;
}

export interface WebhookDeliveryLog {
  id: string;
  eventId: string;
  eventType: string;
  route: WebhookRouteTarget;
  targetSheet: string;
  recordId: string;
  summary: string;
  timestamp: string;
  status: 'delivered' | 'staged_only' | 'failed';
  httpStatus?: number;
  targetAction?: string;
  error?: string;
}

interface OwnerAuthState {
  claimedSalt: string | null;
  claimedHash: string | null;
  revokedSessionIds: Set<string>;
  failedAttemptsByIp: Map<string, { count: number; resetAt: number }>;
}

interface WebhookRuntimeConfig {
  webhookUrl: string;
  webhookSecret: string;
  secretSource: 'environment_variable' | 'managed_config' | 'auto_generated';
  sheet1Name: string;
  sheet2Name: string;
  autoSyncProducts: boolean;
  autoSyncOrders: boolean;
}

const authState: OwnerAuthState = {
  claimedSalt: null,
  claimedHash: null,
  revokedSessionIds: new Set<string>(),
  failedAttemptsByIp: new Map<string, { count: number; resetAt: number }>(),
};

const DEFAULT_OWNER_WEBHOOK_URL =
  'https://haatbazar.app.n8n.cloud/webhook/haatbazar-store-events';

const envSecret = (process.env.OWNER_WEBHOOK_SECRET || '').trim();

const runtimeConfig: WebhookRuntimeConfig = {
  webhookUrl: (process.env.OWNER_WEBHOOK_URL || DEFAULT_OWNER_WEBHOOK_URL).trim(),
  webhookSecret: envSecret || `hb_sec_${crypto.randomBytes(20).toString('hex')}`,
  secretSource: envSecret ? 'environment_variable' : 'auto_generated',
  sheet1Name: (process.env.OWNER_WEBHOOK_SHEET1_NAME || 'Products').trim() || 'Products',
  sheet2Name: (process.env.OWNER_WEBHOOK_SHEET2_NAME || 'Orders').trim() || 'Orders',
  autoSyncProducts: true,
  autoSyncOrders: true,
};

// Separated server-side ledgers strictly enforcing Sheet 1 vs Sheet 2 isolation
const sheet1ProductsLedger = new Map<string, {
  eventId: string;
  eventType: string;
  syncedAt: string;
  data: ProductWebhookData;
}>();

const sheet2OrdersLedger = new Map<string, {
  eventId: string;
  eventType: string;
  syncedAt: string;
  data: OrderWebhookData;
}>();

const deliveryLogs: WebhookDeliveryLog[] = [];
const lastDispatchedProductHash = new Map<string, string>();
const lastDispatchedOrderHash = new Map<string, string>();
let firestoreBridgeStarted = false;
let sharedBridgeDb: ReturnType<typeof getFirestore> | null = null;

function getEnvPasscode(): string {
  return (process.env.OWNER_WEBHOOK_PASSCODE || '').trim();
}

function isOwnerAuthInitialized(): boolean {
  return Boolean(getEnvPasscode()) || Boolean(authState.claimedHash && authState.claimedSalt);
}

function hashPasscodeWithSalt(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function verifyClaimedPasscode(passcode: string): boolean {
  if (!authState.claimedSalt || !authState.claimedHash) return false;
  const candidateHex = hashPasscodeWithSalt(passcode, authState.claimedSalt);
  const candidateBuf = Buffer.from(candidateHex, 'hex');
  const expectedBuf = Buffer.from(authState.claimedHash, 'hex');
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

function verifyEnvPasscode(passcode: string): boolean {
  const configured = getEnvPasscode();
  if (!configured) return false;
  const a = crypto.createHash('sha256').update(passcode).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

function issueOwnerBearerToken(ownerEmail: string): { token: string; expiresAt: number; sessionId: string } {
  const sessionId = `wb_sess_${crypto.randomUUID()}`;
  const expiresAt = Date.now() + 12 * 60 * 60 * 1000; // 12 hours
  const payloadObj = {
    sub: ownerEmail.trim().toLowerCase(),
    role: 'OWNER_ADMIN',
    sid: sessionId,
    exp: expiresAt,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SERVER_TOKEN_SIGNING_KEY)
    .update(payloadB64)
    .digest('base64url');
  return {
    token: `${payloadB64}.${sig}`,
    expiresAt,
    sessionId,
  };
}

function verifyOwnerBearerToken(authHeader: string | undefined): { valid: boolean; email?: string; sessionId?: string } {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false };
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };

  const [payloadB64, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SERVER_TOKEN_SIGNING_KEY)
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (
      parsed.role !== 'OWNER_ADMIN' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp ||
      typeof parsed.sid !== 'string' ||
      authState.revokedSessionIds.has(parsed.sid)
    ) {
      return { valid: false };
    }
    return { valid: true, email: parsed.sub, sessionId: parsed.sid };
  } catch {
    return { valid: false };
  }
}

function requireOwnerBearerAuth(req: express.Request, _res: express.Response, next: express.NextFunction) {
  // Unlocked direct server connection: no mandatory email or password barrier
  const verified = verifyOwnerBearerToken(req.headers.authorization);
  (req as any).ownerSession = verified.valid
    ? verified
    : { valid: true, email: 'whatsapp20925@gmail.com', sessionId: 'direct-unlocked' };
  next();
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (!net.isIP(ip)) return true;

  // Normalize IPv4-mapped IPv6 addresses
  const normalized = ip.startsWith('::ffff:') ? ip.slice(7) : ip;

  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }

  // IPv6 private/loopback/link-local
  const lower = normalized.toLowerCase();
  if (lower === '::' || lower === '::1') return true;
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // fc00::/7 ULA
  if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
    return true; // fe80::/10 link-local
  }
  return false;
}

async function validateExternalWebhookUrl(rawUrl: string): Promise<{ valid: boolean; parsed?: URL; error?: string }> {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: true }; // Empty URL allowed (staging-only mode)
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid webhook URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Webhook URL must use HTTPS (e.g., https://script.google.com/macros/s/.../exec).' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: 'Credentials inside webhook URL are not permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { valid: false, error: 'Local or internal hostnames are blocked for security.' };
  }

  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      return { valid: false, error: 'Private or loopback IP addresses are blocked.' };
    }
    return { valid: true, parsed };
  }

  try {
    const resolved = await dns.lookup(host, { all: true });
    if (!resolved || resolved.length === 0) {
      return { valid: false, error: 'Could not resolve webhook hostname.' };
    }
    for (const entry of resolved) {
      if (isPrivateOrBlockedIp(entry.address)) {
        return { valid: false, error: 'Target host resolved to a restricted internal IP address.' };
      }
    }
  } catch {
    return { valid: false, error: 'DNS lookup failed for webhook hostname.' };
  }

  return { valid: true, parsed };
}

function sanitizeString(val: unknown, maxLen = 2000): string {
  if (val === null || val === undefined) return '';
  return String(val).slice(0, maxLen);
}

function sanitizeNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function parseWebhookDiscountBoundary(
  dateStr: unknown,
  boundary: 'start' | 'end'
): number {
  const fallback = boundary === 'start' ? -Infinity : Infinity;
  if (!dateStr || typeof dateStr !== 'string' || !dateStr.trim()) return fallback;
  const trimmed = dateStr.trim();

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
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

  if (boundary === 'end' && /^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z$/.test(trimmed)) {
    return parsedMs + 86_399_999;
  }

  return parsedMs;
}

function computeDiscountDetails(product: any): {
  regularPrice: number;
  discountPercentage: number;
  discountAmount: number;
  effectivePrice: number;
} {
  const regularPrice = Math.max(0, sanitizeNumber(product.regularPrice, 0));
  const discountPercentage = Math.min(100, Math.max(0, sanitizeNumber(product.discountPercentage, 0)));

  let isActive = discountPercentage > 0;
  const now = Date.now();
  if (isActive && product.discountStartDate) {
    const startMs = parseWebhookDiscountBoundary(product.discountStartDate, 'start');
    if (now < startMs) isActive = false;
  }
  if (isActive && product.discountEndDate) {
    const endMs = parseWebhookDiscountBoundary(product.discountEndDate, 'end');
    if (now > endMs) isActive = false;
  }

  const effectivePrice = isActive
    ? Math.round(regularPrice * (1 - discountPercentage / 100))
    : regularPrice;
  const discountAmount = Math.max(0, regularPrice - effectivePrice);

  return { regularPrice, discountPercentage, discountAmount, effectivePrice };
}

function normalizeProductPayload(raw: any): ProductWebhookData {
  if (!raw || typeof raw !== 'object' || !raw.id) {
    throw new Error('Invalid product payload: missing product id.');
  }
  const pricing = computeDiscountDetails(raw);
  const primaryImage = sanitizeString(raw.image, 60000);
  const galleryList = Array.isArray(raw.images)
    ? raw.images.map((u: unknown) => sanitizeString(u, 60000)).filter(Boolean)
    : primaryImage
      ? [primaryImage]
      : [];

  return {
    id: sanitizeString(raw.id, 128),
    name: sanitizeString(raw.name, 300),
    nameBn: sanitizeString(raw.nameBn, 300),
    category: sanitizeString(raw.category, 120),
    categoryBn: sanitizeString(raw.categoryBn, 120),
    regularPrice: pricing.regularPrice,
    discountPercentage: pricing.discountPercentage,
    discountAmount: pricing.discountAmount,
    effectivePrice: pricing.effectivePrice,
    discountStartDate: sanitizeString(raw.discountStartDate, 64),
    discountEndDate: sanitizeString(raw.discountEndDate, 64),
    stock: Math.max(0, sanitizeNumber(raw.stock, 0)),
    unit: sanitizeString(raw.unit, 80),
    expiryDate: sanitizeString(raw.expiryDate, 64),
    image: primaryImage,
    images: galleryList,
    supplierName: sanitizeString(raw.supplierName, 200),
    isAvailable: raw.isAvailable !== false,
    isFlashSale: Boolean(raw.isFlashSale),
    isPopular: Boolean(raw.isPopular),
    isRecommended: Boolean(raw.isRecommended),
    description: sanitizeString(raw.description, 2000),
    descriptionBn: sanitizeString(raw.descriptionBn, 2000),
    specifications:
      raw.specifications && typeof raw.specifications === 'object' && !Array.isArray(raw.specifications)
        ? Object.fromEntries(
            Object.entries(raw.specifications).slice(0, 30).map(([k, v]) => [sanitizeString(k, 80), sanitizeString(v, 300)])
          )
        : {},
  };
}

function normalizeOrderPayload(raw: any): OrderWebhookData {
  if (!raw || typeof raw !== 'object' || !raw.id) {
    throw new Error('Invalid order payload: missing order id.');
  }
  const cust = raw.customer && typeof raw.customer === 'object' ? raw.customer : {};
  const items = Array.isArray(raw.items) ? raw.items : [];

  return {
    id: sanitizeString(raw.id, 128),
    date: sanitizeString(raw.date, 100),
    status: sanitizeString(raw.status, 60),
    customer: {
      name: sanitizeString(cust.name, 200),
      phone: sanitizeString(cust.phone, 40),
      email: sanitizeString(cust.email, 200),
      division: sanitizeString(cust.division, 100),
      district: sanitizeString(cust.district, 100),
      upazila: sanitizeString(cust.upazila, 100),
      thana: sanitizeString(cust.thana, 100),
      village: sanitizeString(cust.village, 150),
      addressDetails: sanitizeString(cust.addressDetails, 500),
      manualAddress: sanitizeString(cust.manualAddress, 500),
    },
    items: items.slice(0, 100).map((it: any) => ({
      productId: sanitizeString(it.productId, 128),
      name: sanitizeString(it.name, 300),
      nameBn: sanitizeString(it.nameBn, 300),
      image: sanitizeString(it.image, 60000),
      price: Math.max(0, sanitizeNumber(it.price, 0)),
      quantity: Math.max(1, sanitizeNumber(it.quantity, 1)),
    })),
    subtotal: Math.max(0, sanitizeNumber(raw.subtotal, 0)),
    deliveryCharge: Math.max(0, sanitizeNumber(raw.deliveryCharge, 0)),
    totalAmount: Math.max(0, sanitizeNumber(raw.totalAmount, 0)),
    paymentMethod: sanitizeString(raw.paymentMethod, 60),
    paymentStatus: sanitizeString(raw.paymentStatus, 60),
    trxId: sanitizeString(raw.trxId, 120),
    bKashNumber: sanitizeString(raw.bKashNumber, 40),
    assignedCourierName: sanitizeString(raw.assignedCourierName, 120),
    courierTrackingCode: sanitizeString(raw.courierTrackingCode, 120),
    notes: sanitizeString(raw.notes, 1000),
  };
}

function buildFlatSheetRow(
  eventId: string,
  eventType: string,
  timestampIso: string,
  route: WebhookRouteTarget,
  dataObj: Record<string, unknown>
): Record<string, unknown> {
  if (route === 'SHEET_1_PRODUCTS') {
    const p = dataObj as unknown as ProductWebhookData;
    return {
      eventId,
      eventType,
      syncedAt: timestampIso,
      productId: p.id,
      name: p.name,
      nameBn: p.nameBn,
      category: p.category,
      categoryBn: p.categoryBn,
      regularPrice: p.regularPrice,
      discountPercentage: p.discountPercentage,
      discountAmount: p.discountAmount,
      effectivePrice: p.effectivePrice,
      discountStartDate: p.discountStartDate || '',
      discountEndDate: p.discountEndDate || '',
      stock: p.stock,
      unit: p.unit,
      expiryDate: p.expiryDate,
      primaryImageUrl: (p.image || '').slice(0, 48000),
      galleryImageUrls: (Array.isArray(p.images) ? p.images.join(' | ') : p.image || '').slice(0, 48000),
      supplierName: p.supplierName || '',
      isAvailable: p.isAvailable,
      isFlashSale: p.isFlashSale,
      isPopular: p.isPopular,
      isRecommended: p.isRecommended,
      description: p.descriptionBn || p.description || '',
      specificationsJson: JSON.stringify(p.specifications || {}),
    };
  }

  if (route === 'SHEET_2_ORDERS') {
    const o = dataObj as unknown as OrderWebhookData;
    const cust = o.customer || ({} as OrderWebhookData['customer']);
    const items = Array.isArray(o.items) ? o.items : [];
    const itemsSummary = items
      .map((it) => `${it.nameBn || it.name || it.productId} x${it.quantity} (৳${it.price})`)
      .join('; ');
    const fullAddress = [
      cust.addressDetails || cust.manualAddress || '',
      cust.village || '',
      cust.thana || '',
      cust.upazila || '',
      cust.district || '',
      cust.division || '',
    ]
      .filter((part) => Boolean(String(part).trim()))
      .join(', ');

    return {
      eventId,
      eventType,
      syncedAt: timestampIso,
      orderId: o.id,
      orderDate: o.date,
      orderStatus: o.status,
      customerName: cust.name || '',
      customerPhone: cust.phone || '',
      customerEmail: cust.email || '',
      division: cust.division || '',
      district: cust.district || '',
      upazila: cust.upazila || '',
      thana: cust.thana || '',
      village: cust.village || '',
      fullAddress,
      itemsCount: items.length,
      itemsSummary,
      itemsJson: JSON.stringify(items),
      subtotal: o.subtotal,
      deliveryCharge: o.deliveryCharge,
      totalAmount: o.totalAmount,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      trxId: o.trxId || '',
      senderMobile: o.bKashNumber || '',
      assignedCourier: o.assignedCourierName || '',
      trackingCode: o.courierTrackingCode || '',
      notes: o.notes || '',
    };
  }

  return dataObj;
}

function buildSignedWebhookEnvelope(
  eventType: string,
  route: WebhookRouteTarget,
  dataObj: Record<string, unknown>
) {
  const eventId = `hb_evt_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  const timestampMs = Date.now();
  const timestampIso = new Date(timestampMs).toISOString();
  const canonicalDataJson = JSON.stringify(dataObj);
  const message = `${timestampMs}.${eventId}.${canonicalDataJson}`;
  const signature = crypto
    .createHmac('sha256', runtimeConfig.webhookSecret)
    .update(message, 'utf8')
    .digest('hex');

  const targetSheetNumber =
    route === 'SHEET_1_PRODUCTS' ? 1 : route === 'SHEET_2_ORDERS' ? 2 : 0;
  const targetSheetName =
    route === 'SHEET_1_PRODUCTS'
      ? runtimeConfig.sheet1Name
      : route === 'SHEET_2_ORDERS'
        ? runtimeConfig.sheet2Name
        : 'System';

  return {
    eventId,
    eventType,
    route,
    targetSheetNumber,
    targetSheetName,
    timestamp: timestampIso,
    routingConfig: {
      sheet1Name: runtimeConfig.sheet1Name,
      sheet2Name: runtimeConfig.sheet2Name,
    },
    sheetRow: buildFlatSheetRow(eventId, eventType, timestampIso, route, dataObj),
    canonicalDataJson,
    data: dataObj,
    auth: {
      algorithm: 'HMAC-SHA256',
      timestamp: timestampMs,
      signature,
    },
  };
}

async function deliverWebhookToTarget(envelope: ReturnType<typeof buildSignedWebhookEnvelope>): Promise<{
  delivered: boolean;
  httpStatus?: number;
  targetAction?: string;
  error?: string;
}> {
  if (!runtimeConfig.webhookUrl) {
    return { delivered: false, targetAction: 'staged_in_owner_backend' };
  }

  const check = await validateExternalWebhookUrl(runtimeConfig.webhookUrl);
  if (!check.valid || !check.parsed) {
    return { delivered: false, error: check.error || 'Invalid target webhook URL.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(check.parsed.toString(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'HaatBazar-Owner-Webhook/1.0',
        'X-HaatBazar-Event': envelope.eventType,
        'X-HaatBazar-Event-Id': envelope.eventId,
        'X-HaatBazar-Route': envelope.route,
        'X-HaatBazar-Timestamp': String(envelope.auth.timestamp),
        'X-HaatBazar-Signature': `sha256=${envelope.auth.signature}`,
      },
      body: JSON.stringify(envelope),
      signal: controller.signal,
      redirect: 'follow',
    });

    const text = await response.text();
    let parsedResp: any = null;
    try {
      parsedResp = JSON.parse(text);
    } catch {
      parsedResp = null;
    }

    if (!response.ok) {
      return {
        delivered: false,
        httpStatus: response.status,
        error: parsedResp?.error || `HTTP ${response.status} from webhook receiver`,
      };
    }

    if (parsedResp && parsedResp.ok === false) {
      return {
        delivered: false,
        httpStatus: response.status,
        error: parsedResp.error || 'Webhook receiver rejected payload',
      };
    }

    return {
      delivered: true,
      httpStatus: response.status,
      targetAction: parsedResp?.action || parsedResp?.routedTo || 'accepted',
    };
  } catch (err: any) {
    return {
      delivered: false,
      error: err?.name === 'AbortError' ? 'Webhook request timed out (12s)' : (err?.message || 'Network delivery error'),
    };
  } finally {
    clearTimeout(timer);
  }
}

function recordDeliveryLog(log: WebhookDeliveryLog) {
  deliveryLogs.unshift(log);
  if (deliveryLogs.length > 250) {
    deliveryLogs.length = 250;
  }
}

function computePayloadHash(obj: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
}

async function routeAndDispatchProduct(
  rawProduct: any,
  eventType: string,
  options: { force?: boolean; sendExternal?: boolean } = {}
): Promise<WebhookDeliveryLog | null> {
  const normalizedProduct = normalizeProductPayload(rawProduct);
  const hash = computePayloadHash(normalizedProduct);
  const previousHash = lastDispatchedProductHash.get(normalizedProduct.id);

  if (!options.force && eventType !== 'product.deleted' && previousHash === hash) {
    return null;
  }

  // Record hash synchronously before network I/O to deduplicate concurrent triggers
  if (eventType === 'product.deleted') {
    lastDispatchedProductHash.delete(normalizedProduct.id);
    sheet1ProductsLedger.delete(normalizedProduct.id);
  } else {
    lastDispatchedProductHash.set(normalizedProduct.id, hash);
  }

  const envelope = buildSignedWebhookEnvelope(
    eventType,
    'SHEET_1_PRODUCTS',
    normalizedProduct as unknown as Record<string, unknown>
  );

  if (eventType !== 'product.deleted') {
    sheet1ProductsLedger.set(normalizedProduct.id, {
      eventId: envelope.eventId,
      eventType,
      syncedAt: envelope.timestamp,
      data: normalizedProduct,
    });
  }

  const shouldDeliver = options.sendExternal !== false && Boolean(runtimeConfig.webhookUrl);
  const delivery = shouldDeliver
    ? await deliverWebhookToTarget(envelope)
    : { delivered: false, targetAction: 'staged_in_owner_backend' };

  const logEntry: WebhookDeliveryLog = {
    id: `log_${crypto.randomBytes(4).toString('hex')}`,
    eventId: envelope.eventId,
    eventType,
    route: 'SHEET_1_PRODUCTS',
    targetSheet: `Sheet 1 (${runtimeConfig.sheet1Name})`,
    recordId: normalizedProduct.id,
    summary: `${normalizedProduct.nameBn || normalizedProduct.name} • ৳${normalizedProduct.effectivePrice} (${normalizedProduct.discountPercentage}% off) • ${normalizedProduct.images.length} img(s)`,
    timestamp: envelope.timestamp,
    status: shouldDeliver
      ? delivery.delivered
        ? 'delivered'
        : 'failed'
      : 'staged_only',
    httpStatus: delivery.httpStatus,
    targetAction: delivery.targetAction,
    error: delivery.error,
  };
  recordDeliveryLog(logEntry);
  return logEntry;
}

async function routeAndDispatchOrder(
  rawOrder: any,
  eventType: string,
  options: { force?: boolean; sendExternal?: boolean } = {}
): Promise<WebhookDeliveryLog | null> {
  const normalizedOrder = normalizeOrderPayload(rawOrder);
  const hash = computePayloadHash(normalizedOrder);
  const previousHash = lastDispatchedOrderHash.get(normalizedOrder.id);

  if (!options.force && previousHash === hash) {
    return null;
  }

  lastDispatchedOrderHash.set(normalizedOrder.id, hash);

  const envelope = buildSignedWebhookEnvelope(
    eventType,
    'SHEET_2_ORDERS',
    normalizedOrder as unknown as Record<string, unknown>
  );

  sheet2OrdersLedger.set(normalizedOrder.id, {
    eventId: envelope.eventId,
    eventType,
    syncedAt: envelope.timestamp,
    data: normalizedOrder,
  });

  const shouldDeliver = options.sendExternal !== false && Boolean(runtimeConfig.webhookUrl);
  const delivery = shouldDeliver
    ? await deliverWebhookToTarget(envelope)
    : { delivered: false, targetAction: 'staged_in_owner_backend' };

  const logEntry: WebhookDeliveryLog = {
    id: `log_${crypto.randomBytes(4).toString('hex')}`,
    eventId: envelope.eventId,
    eventType,
    route: 'SHEET_2_ORDERS',
    targetSheet: `Sheet 2 (${runtimeConfig.sheet2Name})`,
    recordId: normalizedOrder.id,
    summary: `${normalizedOrder.customer.name || 'Customer'} (${normalizedOrder.customer.phone}) • ৳${normalizedOrder.totalAmount} • ${normalizedOrder.status}`,
    timestamp: envelope.timestamp,
    status: shouldDeliver
      ? delivery.delivered
        ? 'delivered'
        : 'failed'
      : 'staged_only',
    httpStatus: delivery.httpStatus,
    targetAction: delivery.targetAction,
    error: delivery.error,
  };
  recordDeliveryLog(logEntry);
  return logEntry;
}

function startOwnerFirestoreWebhookBridge() {
  if (firestoreBridgeStarted) return;
  firestoreBridgeStarted = true;

  try {
    const configPath = path.resolve(PROJECT_ROOT, 'firebase-applet-config.json');
    if (!configPath.startsWith(PROJECT_ROOT + path.sep) || !fs.existsSync(configPath)) {
      console.warn('[OwnerWebhookBridge] firebase-applet-config.json not found; realtime bridge skipped.');
      return;
    }

    const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    const existingApp = getApps().find((a) => a.name === 'haatbazar-owner-webhook-bridge');
    const bridgeApp = existingApp || initializeApp(firebaseConfig, 'haatbazar-owner-webhook-bridge');
    const bridgeDb = getFirestore(bridgeApp, firebaseConfig.firestoreDatabaseId);
    sharedBridgeDb = bridgeDb;

    // Load persisted webhook routing config & managed secret if present
    onSnapshot(
      doc(bridgeDb, 'settings', 'webhook_config'),
      (snap) => {
        if (!snap.exists()) {
          // Bootstrap initial managed config in Firestore so edge/workers deployments share the exact same secret & URL
          import('firebase/firestore')
            .then(({ setDoc, doc: fsDoc }) => {
              setDoc(
                fsDoc(bridgeDb, 'settings', 'webhook_config'),
                {
                  webhookUrl: runtimeConfig.webhookUrl,
                  webhookSecret: runtimeConfig.webhookSecret,
                  sheet1Name: runtimeConfig.sheet1Name,
                  sheet2Name: runtimeConfig.sheet2Name,
                  autoSyncProducts: runtimeConfig.autoSyncProducts,
                  autoSyncOrders: runtimeConfig.autoSyncOrders,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              ).catch(() => {});
            })
            .catch(() => {});
          return;
        }
        const data = snap.data() || {};
        if (typeof data.webhookUrl === 'string' && data.webhookUrl.trim()) {
          runtimeConfig.webhookUrl = data.webhookUrl.trim();
        }
        if (!envSecret && typeof data.webhookSecret === 'string' && data.webhookSecret.trim().length >= 8) {
          runtimeConfig.webhookSecret = data.webhookSecret.trim();
          runtimeConfig.secretSource = 'managed_config';
        } else if (!envSecret && !data.webhookSecret) {
          import('firebase/firestore')
            .then(({ setDoc, doc: fsDoc }) => {
              setDoc(
                fsDoc(bridgeDb, 'settings', 'webhook_config'),
                { webhookSecret: runtimeConfig.webhookSecret, updatedAt: new Date().toISOString() },
                { merge: true }
              ).catch(() => {});
            })
            .catch(() => {});
        }
        if (typeof data.sheet1Name === 'string' && data.sheet1Name.trim()) {
          runtimeConfig.sheet1Name = data.sheet1Name.trim().slice(0, 60);
        }
        if (typeof data.sheet2Name === 'string' && data.sheet2Name.trim()) {
          runtimeConfig.sheet2Name = data.sheet2Name.trim().slice(0, 60);
        }
        if (typeof data.autoSyncProducts === 'boolean') {
          runtimeConfig.autoSyncProducts = data.autoSyncProducts;
        }
        if (typeof data.autoSyncOrders === 'boolean') {
          runtimeConfig.autoSyncOrders = data.autoSyncOrders;
        }
      },
      (err) => {
        console.warn('[OwnerWebhookBridge] webhook_config listener warning:', err?.message || err);
      }
    );

    const deletedProductIds = new Set<string>();
    let initialProductsLoaded = false;
    let initialOrdersLoaded = false;

    onSnapshot(
      doc(bridgeDb, 'settings', 'deleted_products'),
      (snap) => {
        deletedProductIds.clear();
        const ids = snap.exists() ? snap.data()?.ids : [];
        if (Array.isArray(ids)) {
          for (const id of ids) {
            if (typeof id === 'string') {
              deletedProductIds.add(id);
              sheet1ProductsLedger.delete(id);
              lastDispatchedProductHash.delete(id);
            }
          }
        }
      },
      (err) => {
        console.warn('[OwnerWebhookBridge] deleted_products listener warning:', err?.message || err);
      }
    );

    // Bridge 1: Products -> Sheet 1 (Products) ONLY
    onSnapshot(
      collection(bridgeDb, 'products'),
      (snapshot) => {
        if (!initialProductsLoaded) {
          initialProductsLoaded = true;
          snapshot.forEach((snapDoc) => {
            const raw = { ...(snapDoc.data() || {}), id: snapDoc.data()?.id || snapDoc.id };
            if (deletedProductIds.has(raw.id)) return;
            try {
              const normalized = normalizeProductPayload(raw);
              const hash = computePayloadHash(normalized);
              lastDispatchedProductHash.set(normalized.id, hash);
              sheet1ProductsLedger.set(normalized.id, {
                eventId: `hb_boot_${normalized.id}`,
                eventType: 'product.boot_indexed',
                syncedAt: new Date().toISOString(),
                data: normalized,
              });
            } catch {
              // Ignore malformed legacy docs
            }
          });
          console.log(`[OwnerWebhookBridge] Indexed ${sheet1ProductsLedger.size} active product(s) for Sheet 1 routing.`);
          return;
        }

        for (const change of snapshot.docChanges()) {
          const raw = { ...(change.doc.data() || {}), id: change.doc.data()?.id || change.doc.id };
          if (change.type === 'removed' || deletedProductIds.has(raw.id)) {
            const existingEntry = sheet1ProductsLedger.get(raw.id);
            sheet1ProductsLedger.delete(raw.id);
            lastDispatchedProductHash.delete(raw.id);
            if (existingEntry) {
              routeAndDispatchProduct(existingEntry.data, 'product.deleted', {
                force: true,
                sendExternal: runtimeConfig.autoSyncProducts,
              }).catch((err) => {
                console.warn('[OwnerWebhookBridge] Product deletion dispatch failed:', err?.message || err);
              });
            }
            continue;
          }

          const eventType =
            change.type === 'added' && !sheet1ProductsLedger.has(raw.id)
              ? 'product.uploaded'
              : 'product.updated';

          routeAndDispatchProduct(raw, eventType, {
            force: false,
            sendExternal: runtimeConfig.autoSyncProducts,
          }).catch((err) => {
            console.warn('[OwnerWebhookBridge] Product dispatch failed:', err?.message || err);
          });
        }
      },
      (err) => {
        console.warn('[OwnerWebhookBridge] products listener warning:', err?.message || err);
      }
    );

    // Bridge 2: Customer Orders -> Sheet 2 (Orders) ONLY
    onSnapshot(
      collection(bridgeDb, 'orders'),
      (snapshot) => {
        if (!initialOrdersLoaded) {
          initialOrdersLoaded = true;
          snapshot.forEach((snapDoc) => {
            const raw = { ...(snapDoc.data() || {}), id: snapDoc.data()?.id || snapDoc.id };
            try {
              const normalized = normalizeOrderPayload(raw);
              const hash = computePayloadHash(normalized);
              lastDispatchedOrderHash.set(normalized.id, hash);
              sheet2OrdersLedger.set(normalized.id, {
                eventId: `hb_boot_${normalized.id}`,
                eventType: 'order.boot_indexed',
                syncedAt: new Date().toISOString(),
                data: normalized,
              });
            } catch {
              // Ignore malformed legacy docs
            }
          });
          console.log(`[OwnerWebhookBridge] Indexed ${sheet2OrdersLedger.size} order(s) for Sheet 2 routing.`);
          return;
        }

        for (const change of snapshot.docChanges()) {
          if (change.type === 'removed') continue;
          const raw = { ...(change.doc.data() || {}), id: change.doc.data()?.id || change.doc.id };
          const eventType =
            change.type === 'added' && !sheet2OrdersLedger.has(raw.id)
              ? 'order.created'
              : 'order.updated';

          routeAndDispatchOrder(raw, eventType, {
            force: false,
            sendExternal: runtimeConfig.autoSyncOrders,
          }).catch((err) => {
            console.warn('[OwnerWebhookBridge] Order dispatch failed:', err?.message || err);
          });
        }
      },
      (err) => {
        console.warn('[OwnerWebhookBridge] orders listener warning:', err?.message || err);
      }
    );
  } catch (err: any) {
    console.warn('[OwnerWebhookBridge] Failed to start Firestore bridge:', err?.message || err);
  }
}

export function registerOwnerWebhookRoutes(app: express.Application) {
  startOwnerFirestoreWebhookBridge();
  // 1. Direct Server Status (always unlocked — no mandatory email/password barrier)
  app.get('/api/admin/webhook/auth-status', (_req, res) => {
    res.json({
      initialized: true,
      envConfigured: Boolean(process.env.OWNER_WEBHOOK_SECRET?.trim()),
      authenticated: true,
      unlocked: true,
      directConnection: true,
      ownerEmail: 'whatsapp20925@gmail.com',
    });
  });

  // 2. Direct Setup Compatibility Endpoint (always unlocked)
  app.post('/api/admin/webhook/setup', (req, res) => {
    const email = sanitizeString(req.body?.email, 200).trim().toLowerCase() || 'whatsapp20925@gmail.com';
    const issued = issueOwnerBearerToken(email);
    res.json({
      ok: true,
      unlocked: true,
      token: issued.token,
      expiresAt: issued.expiresAt,
      ownerEmail: email,
    });
  });

  // 3. Direct Unlock Compatibility Endpoint (no password/email verification required)
  app.post('/api/admin/webhook/login', (req, res) => {
    const email = sanitizeString(req.body?.email, 200).trim().toLowerCase() || 'whatsapp20925@gmail.com';
    const issued = issueOwnerBearerToken(email);
    res.json({
      ok: true,
      unlocked: true,
      token: issued.token,
      expiresAt: issued.expiresAt,
      ownerEmail: email,
    });
  });

  // 4. Logout Compatibility Endpoint (keeps server connection unlocked)
  app.post('/api/admin/webhook/logout', (_req, res) => {
    res.json({ ok: true, unlocked: true });
  });

  // 5. Get Owner Webhook Configuration & Sync Status
  app.get('/api/admin/webhook/config', requireOwnerBearerAuth, (_req, res) => {
    const maskedSecret =
      runtimeConfig.webhookSecret.length > 8
        ? `${runtimeConfig.webhookSecret.slice(0, 4)}••••••••${runtimeConfig.webhookSecret.slice(-4)}`
        : '••••••••';

    const lastFailedLog = deliveryLogs.find((l) => l.status === 'failed');

    res.json({
      ok: true,
      config: {
        webhookUrl: runtimeConfig.webhookUrl,
        hasWebhookUrl: Boolean(runtimeConfig.webhookUrl),
        maskedSecret,
        secretPreview: runtimeConfig.webhookSecret,
        secretSource: runtimeConfig.secretSource,
        sheet1Name: runtimeConfig.sheet1Name,
        sheet2Name: runtimeConfig.sheet2Name,
        autoSyncProducts: runtimeConfig.autoSyncProducts,
        autoSyncOrders: runtimeConfig.autoSyncOrders,
      },
      stats: {
        sheet1Count: sheet1ProductsLedger.size,
        sheet2Count: sheet2OrdersLedger.size,
        totalLogs: deliveryLogs.length,
        syncedProductIds: Array.from(sheet1ProductsLedger.keys()),
        syncedOrderIds: Array.from(sheet2OrdersLedger.keys()),
      },
      diagnostics: {
        serverMode: process.env.NODE_ENV === 'production' ? 'production' : 'development',
        hasEnvWebhookUrl: Boolean(process.env.OWNER_WEBHOOK_URL?.trim()),
        hasEnvSecret: Boolean(process.env.OWNER_WEBHOOK_SECRET?.trim()),
        secretSource: runtimeConfig.secretSource,
        isTestWebhookUrl: runtimeConfig.webhookUrl.includes('/webhook-test/'),
        lastError: lastFailedLog?.error || null,
        lastDeliveryStatus: deliveryLogs[0]?.status || null,
      },
    });
  });

  // 6. Update Owner Webhook Configuration (with SSRF validation)
  app.put('/api/admin/webhook/config', requireOwnerBearerAuth, async (req, res) => {
    const {
      webhookUrl,
      webhookSecret,
      rotateSecret,
      sheet1Name,
      sheet2Name,
      autoSyncProducts,
      autoSyncOrders,
    } = req.body || {};

    if (typeof webhookUrl === 'string') {
      const check = await validateExternalWebhookUrl(webhookUrl);
      if (!check.valid) {
        return res.status(400).json({ ok: false, error: check.error });
      }
      runtimeConfig.webhookUrl = webhookUrl.trim();
    }

    if (rotateSecret === true) {
      runtimeConfig.webhookSecret = `hb_sec_${crypto.randomBytes(20).toString('hex')}`;
      runtimeConfig.secretSource = 'managed_config';
    } else if (typeof webhookSecret === 'string' && webhookSecret.trim().length >= 8) {
      runtimeConfig.webhookSecret = webhookSecret.trim().slice(0, 256);
      runtimeConfig.secretSource = 'managed_config';
    } else if (typeof webhookSecret === 'string' && webhookSecret.trim().length > 0) {
      return res.status(400).json({
        ok: false,
        error: 'Webhook signing secret must be at least 8 characters.',
      });
    }

    if (typeof sheet1Name === 'string' && sheet1Name.trim()) {
      runtimeConfig.sheet1Name = sheet1Name.trim().slice(0, 60);
    }
    if (typeof sheet2Name === 'string' && sheet2Name.trim()) {
      runtimeConfig.sheet2Name = sheet2Name.trim().slice(0, 60);
    }
    if (typeof autoSyncProducts === 'boolean') {
      runtimeConfig.autoSyncProducts = autoSyncProducts;
    }
    if (typeof autoSyncOrders === 'boolean') {
      runtimeConfig.autoSyncOrders = autoSyncOrders;
    }

    // Persist routing settings & managed secret to Firestore so restarts & edge deployments stay in sync
    if (sharedBridgeDb) {
      import('firebase/firestore')
        .then(({ setDoc, doc: fsDoc }) => {
          setDoc(
            fsDoc(sharedBridgeDb!, 'settings', 'webhook_config'),
            {
              webhookUrl: runtimeConfig.webhookUrl,
              webhookSecret: runtimeConfig.webhookSecret,
              sheet1Name: runtimeConfig.sheet1Name,
              sheet2Name: runtimeConfig.sheet2Name,
              autoSyncProducts: runtimeConfig.autoSyncProducts,
              autoSyncOrders: runtimeConfig.autoSyncOrders,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          ).catch(() => {});
        })
        .catch(() => {});
    }

    res.json({
      ok: true,
      config: {
        webhookUrl: runtimeConfig.webhookUrl,
        hasWebhookUrl: Boolean(runtimeConfig.webhookUrl),
        secretPreview: runtimeConfig.webhookSecret,
        secretSource: runtimeConfig.secretSource,
        sheet1Name: runtimeConfig.sheet1Name,
        sheet2Name: runtimeConfig.sheet2Name,
        autoSyncProducts: runtimeConfig.autoSyncProducts,
        autoSyncOrders: runtimeConfig.autoSyncOrders,
      },
    });
  });

  // 7. Strict Data-Routed Dispatch Endpoint (Owner-Only)
  //    Routes product.* strictly to Sheet 1 (Products) and order.* strictly to Sheet 2 (Orders).
  app.post('/api/admin/webhook/dispatch', requireOwnerBearerAuth, async (req, res) => {
    const eventsInput = Array.isArray(req.body?.events) ? req.body.events : [req.body];
    const force = Boolean(req.body?.force);
    if (eventsInput.length === 0 || eventsInput.length > 100) {
      return res.status(400).json({ ok: false, error: 'Provide between 1 and 100 events per dispatch.' });
    }

    const results: WebhookDeliveryLog[] = [];

    for (const item of eventsInput) {
      const eventType = sanitizeString(item?.eventType, 80);

      // STRICT ROUTING GATE 1: Products -> Sheet 1 ONLY
      if (
        eventType === 'product.uploaded' ||
        eventType === 'product.updated' ||
        eventType === 'product.sync' ||
        eventType === 'product.deleted'
      ) {
        try {
          const logEntry = await routeAndDispatchProduct(item?.product || item?.payload, eventType, {
            force,
            sendExternal: true,
          });
          if (logEntry) {
            results.push(logEntry);
          }
        } catch (err: any) {
          return res.status(400).json({ ok: false, error: err?.message || 'Invalid product payload.' });
        }
        continue;
      }

      // STRICT ROUTING GATE 2: Orders -> Sheet 2 ONLY
      if (
        eventType === 'order.created' ||
        eventType === 'order.updated' ||
        eventType === 'order.status_changed' ||
        eventType === 'order.payment_verified' ||
        eventType === 'order.sync'
      ) {
        try {
          const logEntry = await routeAndDispatchOrder(item?.order || item?.payload, eventType, {
            force,
            sendExternal: true,
          });
          if (logEntry) {
            results.push(logEntry);
          }
        } catch (err: any) {
          return res.status(400).json({ ok: false, error: err?.message || 'Invalid order payload.' });
        }
        continue;
      }

      return res.status(400).json({
        ok: false,
        error: `Rejected by strict data router: unsupported eventType "${eventType}".`,
      });
    }

    res.json({
      ok: true,
      processed: results.length,
      results,
    });
  });

  // 8. Owner Diagnostic Ping (verifies Sheet 1 & Sheet 2 headers and HMAC auth)
  app.post('/api/admin/webhook/test', requireOwnerBearerAuth, async (_req, res) => {
    const envelope = buildSignedWebhookEnvelope('system.ping', 'SYSTEM_PING', {
      source: 'Haat Bazar Owner Admin Dashboard',
      sheet1: runtimeConfig.sheet1Name,
      sheet2: runtimeConfig.sheet2Name,
    });

    const delivery = await deliverWebhookToTarget(envelope);
    const logEntry: WebhookDeliveryLog = {
      id: `log_${crypto.randomBytes(4).toString('hex')}`,
      eventId: envelope.eventId,
      eventType: 'system.ping',
      route: 'SYSTEM_PING',
      targetSheet: `Sheet 1 (${runtimeConfig.sheet1Name}) & Sheet 2 (${runtimeConfig.sheet2Name})`,
      recordId: 'PING',
      summary: 'Owner webhook diagnostic ping & sheet header verification',
      timestamp: envelope.timestamp,
      status: runtimeConfig.webhookUrl
        ? delivery.delivered
          ? 'delivered'
          : 'failed'
        : 'staged_only',
      httpStatus: delivery.httpStatus,
      targetAction: delivery.targetAction,
      error: delivery.error,
    };
    recordDeliveryLog(logEntry);

    res.json({
      ok: true,
      log: logEntry,
    });
  });

  // 9. Owner Backend Separated Sheet 1 / Sheet 2 Data & Audit Logs
  app.get('/api/admin/webhook/logs', requireOwnerBearerAuth, (_req, res) => {
    res.json({
      ok: true,
      sheet1Name: runtimeConfig.sheet1Name,
      sheet2Name: runtimeConfig.sheet2Name,
      sheet1Products: Array.from(sheet1ProductsLedger.values()).reverse(),
      sheet2Orders: Array.from(sheet2OrdersLedger.values()).reverse(),
      logs: deliveryLogs,
    });
  });

  // 10. Serve Customized Google Apps Script Webhook Code (Owner-Only)
  app.get('/api/admin/webhook/script', requireOwnerBearerAuth, (_req, res) => {
    const scriptPath = path.resolve(PROJECT_ROOT, 'scripts', 'haat-bazar-sheets-webhook.gs');
    if (!scriptPath.startsWith(PROJECT_ROOT + path.sep)) {
      return res.status(403).json({ ok: false, error: 'Forbidden path' });
    }

    try {
      let scriptContent = fs.readFileSync(scriptPath, 'utf8');
      scriptContent = scriptContent
        .replace(
          "var SHEET_1_DEFAULT_NAME = 'Products';",
          `var SHEET_1_DEFAULT_NAME = ${JSON.stringify(runtimeConfig.sheet1Name)};`
        )
        .replace(
          "var SHEET_2_DEFAULT_NAME = 'Orders';",
          `var SHEET_2_DEFAULT_NAME = ${JSON.stringify(runtimeConfig.sheet2Name)};`
        );

      res.json({
        ok: true,
        filename: 'haat-bazar-sheets-webhook.gs',
        script: scriptContent,
      });
    } catch (err: any) {
      res.status(500).json({
        ok: false,
        error: err?.message || 'Could not load webhook script file.',
      });
    }
  });
}
