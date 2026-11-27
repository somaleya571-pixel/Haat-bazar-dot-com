import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Order, Product } from '../types';
import { calculateEffectivePrice } from './pricing';
import { safeStorage } from './safeStorage';

export const DEFAULT_LIVE_WEBHOOK_URL =
  'https://haatbazar.app.n8n.cloud/webhook/haatbazar-store-events';

const EDGE_CONFIG_STORAGE_KEY = 'hb_webhook_edge_config_v1';
const EDGE_LOGS_STORAGE_KEY = 'hb_webhook_edge_logs_v1';
const BACKEND_BASE_URL_STORAGE_KEY = 'hb_webhook_backend_base_url_v1';

export type WebhookConnectionMode = 'server' | 'edge';
export type WebhookRouteTarget = 'SHEET_1_PRODUCTS' | 'SHEET_2_ORDERS' | 'SYSTEM_PING';

export interface WebhookConfigState {
  webhookUrl: string;
  hasWebhookUrl: boolean;
  secretPreview: string;
  secretSource?: 'environment_variable' | 'managed_config' | 'auto_generated';
  sheet1Name: string;
  sheet2Name: string;
  autoSyncProducts: boolean;
  autoSyncOrders: boolean;
  backendApiBaseUrl?: string;
}

export interface WebhookDiagnostics {
  serverMode: string;
  connectionMode: WebhookConnectionMode;
  hasEnvWebhookUrl: boolean;
  hasEnvSecret: boolean;
  secretSource: string;
  isTestWebhookUrl: boolean;
  lastError: string | null;
  lastDeliveryStatus: string | null;
  backendUrlUsed: string;
}

export interface DeliveryLogItem {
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

export interface RoutedProductEntry {
  eventId: string;
  eventType: string;
  syncedAt: string;
  data: {
    id: string;
    name: string;
    nameBn: string;
    category: string;
    regularPrice: number;
    discountPercentage: number;
    discountAmount: number;
    effectivePrice: number;
    stock: number;
    image: string;
    images: string[];
    discountStartDate?: string;
    discountEndDate?: string;
  };
}

export interface RoutedOrderEntry {
  eventId: string;
  eventType: string;
  syncedAt: string;
  data: {
    id: string;
    date: string;
    status: string;
    customer: {
      name: string;
      phone: string;
      email: string;
      district: string;
      addressDetails: string;
    };
    items: Array<{ nameBn?: string; name: string; quantity: number; price: number }>;
    subtotal: number;
    deliveryCharge: number;
    totalAmount: number;
    paymentMethod: string;
    paymentStatus: string;
    trxId?: string;
  };
}

export interface WebhookDashboardSnapshot {
  connectionMode: WebhookConnectionMode;
  config: WebhookConfigState;
  sheet1Products: RoutedProductEntry[];
  sheet2Orders: RoutedOrderEntry[];
  logs: DeliveryLogItem[];
  scriptText: string;
  diagnostics: WebhookDiagnostics;
}

export function isJsonContentType(contentType: string | null | undefined): boolean {
  if (!contentType) return false;
  return contentType.toLowerCase().includes('application/json');
}

export function normalizeWebhookUrl(rawUrl: string, convertTestToLive = false): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (convertTestToLive && trimmed.includes('/webhook-test/')) {
    return trimmed.replace('/webhook-test/', '/webhook/');
  }
  return trimmed;
}

export function normalizeBackendBaseUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function getStoredBackendBaseUrl(): string {
  return normalizeBackendBaseUrl(safeStorage.getItem(BACKEND_BASE_URL_STORAGE_KEY) || '');
}

export function setStoredBackendBaseUrl(url: string): string {
  const normalized = normalizeBackendBaseUrl(url);
  if (normalized) {
    safeStorage.setItem(BACKEND_BASE_URL_STORAGE_KEY, normalized);
  } else {
    safeStorage.removeItem(BACKEND_BASE_URL_STORAGE_KEY);
  }
  return normalized;
}

export function generateManagedWebhookSecret(): string {
  const bytes = new Uint8Array(20);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `hb_sec_${hex}`;
}

export async function computeHmacSha256Hex(secret: string, message: string): Promise<string> {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.subtle && typeof TextEncoder !== 'undefined') {
    const enc = new TextEncoder();
    const key = await cryptoObj.subtle.importKey(
      'raw',
      enc.encode(secret || 'haatbazar-default-key'),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const sigBuffer = await cryptoObj.subtle.sign('HMAC', key, enc.encode(message));
    return Array.from(new Uint8Array(sigBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return 'unsigned-client-fallback';
}

function buildProductPayloadForWebhook(p: Product) {
  const pricing = calculateEffectivePrice(
    p.regularPrice,
    p.discountPercentage || 0,
    p.discountStartDate,
    p.discountEndDate
  );
  const gallery = Array.isArray(p.images) && p.images.length > 0 ? p.images : p.image ? [p.image] : [];
  return {
    id: p.id,
    name: p.name || '',
    nameBn: p.nameBn || '',
    category: p.category || '',
    categoryBn: p.categoryBn || '',
    regularPrice: pricing.regularPrice,
    discountPercentage: pricing.discountPercentage,
    discountAmount: pricing.savings,
    effectivePrice: pricing.effectivePrice,
    discountStartDate: p.discountStartDate || '',
    discountEndDate: p.discountEndDate || '',
    stock: Number(p.stock || 0),
    unit: p.unit || '',
    expiryDate: p.expiryDate || '',
    image: p.image || gallery[0] || '',
    images: gallery,
    supplierName: p.supplierName || '',
    isAvailable: p.isAvailable !== false,
    isFlashSale: Boolean(p.isFlashSale),
    isPopular: Boolean(p.isPopular),
    isRecommended: Boolean(p.isRecommended),
    description: p.description || '',
    descriptionBn: p.descriptionBn || '',
    specifications: p.specifications || {},
  };
}

function buildOrderPayloadForWebhook(o: Order) {
  const cust = o.customer || ({} as Order['customer']);
  const items = Array.isArray(o.items) ? o.items : [];
  return {
    id: o.id,
    date: o.date || '',
    status: o.status || '',
    customer: {
      name: cust.name || '',
      phone: cust.phone || '',
      email: cust.email || '',
      division: cust.division || '',
      district: cust.district || '',
      upazila: cust.upazila || '',
      thana: cust.thana || '',
      village: cust.village || '',
      addressDetails: cust.addressDetails || '',
      manualAddress: cust.manualAddress || '',
    },
    items: items.map((it) => ({
      productId: it.productId,
      name: it.name || '',
      nameBn: it.nameBn || '',
      image: it.image || '',
      price: Number(it.price || 0),
      quantity: Math.max(1, Number(it.quantity || 1)),
    })),
    subtotal: Number(o.subtotal || 0),
    deliveryCharge: Number(o.deliveryCharge || 0),
    totalAmount: Number(o.totalAmount || 0),
    paymentMethod: o.paymentMethod || '',
    paymentStatus: o.paymentStatus || '',
    trxId: o.trxId || '',
    bKashNumber: o.bKashNumber || '',
    assignedCourierName: o.assignedCourierName || '',
    courierTrackingCode: o.courierTrackingCode || '',
    notes: o.notes || '',
  };
}

function buildFlatSheetRowClient(
  eventId: string,
  eventType: string,
  timestampIso: string,
  route: WebhookRouteTarget,
  dataObj: Record<string, any>
): Record<string, unknown> {
  if (route === 'SHEET_1_PRODUCTS') {
    return {
      eventId,
      eventType,
      syncedAt: timestampIso,
      productId: dataObj.id || '',
      name: dataObj.name || '',
      nameBn: dataObj.nameBn || '',
      category: dataObj.category || '',
      categoryBn: dataObj.categoryBn || '',
      regularPrice: Number(dataObj.regularPrice || 0),
      discountPercentage: Number(dataObj.discountPercentage || 0),
      discountAmount: Number(dataObj.discountAmount || 0),
      effectivePrice: Number(dataObj.effectivePrice || 0),
      discountStartDate: dataObj.discountStartDate || '',
      discountEndDate: dataObj.discountEndDate || '',
      stock: Number(dataObj.stock || 0),
      unit: dataObj.unit || '',
      expiryDate: dataObj.expiryDate || '',
      primaryImageUrl: String(dataObj.image || '').slice(0, 48000),
      galleryImageUrls: (Array.isArray(dataObj.images) ? dataObj.images.join(' | ') : String(dataObj.image || '')).slice(0, 48000),
      supplierName: dataObj.supplierName || '',
      isAvailable: dataObj.isAvailable !== false,
      isFlashSale: Boolean(dataObj.isFlashSale),
      isPopular: Boolean(dataObj.isPopular),
      isRecommended: Boolean(dataObj.isRecommended),
      description: dataObj.descriptionBn || dataObj.description || '',
      specificationsJson: JSON.stringify(dataObj.specifications || {}),
    };
  }

  if (route === 'SHEET_2_ORDERS') {
    const cust = dataObj.customer || {};
    const items = Array.isArray(dataObj.items) ? dataObj.items : [];
    const itemsSummary = items
      .map((it: any) => `${it.nameBn || it.name || it.productId} x${it.quantity} (৳${it.price})`)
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
      orderId: dataObj.id || '',
      orderDate: dataObj.date || '',
      orderStatus: dataObj.status || '',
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
      subtotal: Number(dataObj.subtotal || 0),
      deliveryCharge: Number(dataObj.deliveryCharge || 0),
      totalAmount: Number(dataObj.totalAmount || 0),
      paymentMethod: dataObj.paymentMethod || '',
      paymentStatus: dataObj.paymentStatus || '',
      trxId: dataObj.trxId || '',
      senderMobile: dataObj.bKashNumber || '',
      assignedCourier: dataObj.assignedCourierName || '',
      trackingCode: dataObj.courierTrackingCode || '',
      notes: dataObj.notes || '',
    };
  }

  return dataObj;
}

export async function buildClientWebhookEnvelope(params: {
  eventType: string;
  route: WebhookRouteTarget;
  dataObj: Record<string, any>;
  webhookSecret: string;
  sheet1Name: string;
  sheet2Name: string;
}) {
  const randomPart = Math.random().toString(16).slice(2, 10);
  const eventId = `hb_evt_${Date.now()}_${randomPart}`;
  const timestampMs = Date.now();
  const timestampIso = new Date(timestampMs).toISOString();
  const canonicalDataJson = JSON.stringify(params.dataObj);
  const message = `${timestampMs}.${eventId}.${canonicalDataJson}`;
  const signature = await computeHmacSha256Hex(params.webhookSecret, message);

  const targetSheetNumber =
    params.route === 'SHEET_1_PRODUCTS' ? 1 : params.route === 'SHEET_2_ORDERS' ? 2 : 0;
  const targetSheetName =
    params.route === 'SHEET_1_PRODUCTS'
      ? params.sheet1Name
      : params.route === 'SHEET_2_ORDERS'
        ? params.sheet2Name
        : 'System';

  return {
    eventId,
    eventType: params.eventType,
    route: params.route,
    targetSheetNumber,
    targetSheetName,
    timestamp: timestampIso,
    routingConfig: {
      sheet1Name: params.sheet1Name,
      sheet2Name: params.sheet2Name,
    },
    sheetRow: buildFlatSheetRowClient(
      eventId,
      params.eventType,
      timestampIso,
      params.route,
      params.dataObj
    ),
    canonicalDataJson,
    data: params.dataObj,
    auth: {
      algorithm: 'HMAC-SHA256',
      timestamp: timestampMs,
      signature,
    },
  };
}

export function formatProductForSheet1(product: Product, syncedAt: string): RoutedProductEntry {
  const p = buildProductPayloadForWebhook(product);
  return {
    eventId: `hb_sheet1_${p.id}`,
    eventType: 'product.synced',
    syncedAt,
    data: {
      id: p.id,
      name: p.name,
      nameBn: p.nameBn,
      category: p.category,
      regularPrice: p.regularPrice,
      discountPercentage: p.discountPercentage,
      discountAmount: p.discountAmount,
      effectivePrice: p.effectivePrice,
      stock: p.stock,
      image: p.image,
      images: p.images,
      discountStartDate: p.discountStartDate,
      discountEndDate: p.discountEndDate,
    },
  };
}

export function formatOrderForSheet2(order: Order, syncedAt: string): RoutedOrderEntry {
  const o = buildOrderPayloadForWebhook(order);
  return {
    eventId: `hb_sheet2_${o.id}`,
    eventType: 'order.synced',
    syncedAt,
    data: {
      id: o.id,
      date: o.date,
      status: o.status,
      customer: {
        name: o.customer.name,
        phone: o.customer.phone,
        email: o.customer.email,
        district: o.customer.district,
        addressDetails: o.customer.addressDetails,
      },
      items: o.items.map((it) => ({
        nameBn: it.nameBn,
        name: it.name,
        quantity: it.quantity,
        price: it.price,
      })),
      subtotal: o.subtotal,
      deliveryCharge: o.deliveryCharge,
      totalAmount: o.totalAmount,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      trxId: o.trxId,
    },
  };
}

export function buildAppsScriptTemplate(sheet1Name = 'Products', sheet2Name = 'Orders'): string {
  const s1 = JSON.stringify(sheet1Name || 'Products');
  const s2 = JSON.stringify(sheet2Name || 'Orders');
  return `/**
 * HAAT BAZAR (.COM) — GOOGLE APPS SCRIPT WEBHOOK RECEIVER
 * Sheet 1: ${sheet1Name} (Products & Discounts)
 * Sheet 2: ${sheet2Name} (Customer Orders)
 */
var SHEET_1_DEFAULT_NAME = ${s1};
var SHEET_2_DEFAULT_NAME = ${s2};
var MAX_TIMESTAMP_DRIFT_MS = 5 * 60 * 1000;

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Empty request payload' });
    }
    var payload = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');
    if (secret && secret !== 'REPLACE_WITH_YOUR_SECRET_FROM_ADMIN_DASHBOARD') {
      var authCheck = verifySignedEnvelope_(payload, secret);
      if (!authCheck.valid) return jsonResponse_({ ok: false, error: authCheck.error });
    }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var targetRoute = payload.route;
    var eventType = String(payload.eventType || '');
    var sheet1Name = (payload.routingConfig && payload.routingConfig.sheet1Name) || SHEET_1_DEFAULT_NAME;
    var sheet2Name = (payload.routingConfig && payload.routingConfig.sheet2Name) || SHEET_2_DEFAULT_NAME;

    if (targetRoute === 'SHEET_1_PRODUCTS' && eventType.indexOf('product.') === 0) {
      var pRes = routeProductToFirstSheet_(ss, sheet1Name, payload);
      return jsonResponse_({ ok: true, routedTo: 'Sheet 1 (' + pRes.sheetName + ')', action: pRes.action });
    }
    if (targetRoute === 'SHEET_2_ORDERS' && eventType.indexOf('order.') === 0) {
      var oRes = routeOrderToSecondSheet_(ss, sheet2Name, payload);
      return jsonResponse_({ ok: true, routedTo: 'Sheet 2 (' + oRes.sheetName + ')', action: oRes.action });
    }
    if (eventType === 'system.ping') {
      ensureProductSheet_(ss, sheet1Name);
      ensureOrderSheet_(ss, sheet2Name);
      return jsonResponse_({ ok: true, routedTo: 'Healthcheck Verified' });
    }
    return jsonResponse_({ ok: false, error: 'Unsupported route: ' + eventType });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err && err.message ? err.message : String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}`;
}

async function tryFetchBackendJson<T = any>(
  path: string,
  init?: RequestInit,
  explicitBaseUrl?: string
): Promise<{ ok: true; data: T; baseUrl: string } | { ok: false; reason: string; status?: number }> {
  const baseUrl = explicitBaseUrl !== undefined ? normalizeBackendBaseUrl(explicitBaseUrl) : getStoredBackendBaseUrl();
  const targetUrl = `${baseUrl}${path}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(targetUrl, {
      ...init,
      signal: controller.signal,
    });
    const contentType = response.headers.get('content-type');
    if (!isJsonContentType(contentType)) {
      return {
        ok: false,
        reason: 'non_json_response',
        status: response.status,
      };
    }
    const data = (await response.json()) as T;
    if (!response.ok) {
      return {
        ok: false,
        reason: (data as any)?.error || `HTTP ${response.status}`,
        status: response.status,
      };
    }
    return { ok: true, data, baseUrl };
  } catch (err: any) {
    return {
      ok: false,
      reason: err?.name === 'AbortError' ? 'timeout' : err?.message || 'network_error',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function loadEdgeConfigFromCloudAndCache(): Promise<WebhookConfigState> {
  const cached = safeStorage.getJSON<Partial<WebhookConfigState>>(EDGE_CONFIG_STORAGE_KEY, {});
  let firestoreData: Record<string, any> | null = null;

  try {
    const snap = await getDoc(doc(db, 'settings', 'webhook_config'));
    if (snap.exists()) {
      firestoreData = snap.data() || null;
    }
  } catch {
    // Offline or fallback to cache
  }

  const webhookUrl =
    (firestoreData?.webhookUrl && String(firestoreData.webhookUrl).trim()) ||
    (cached.webhookUrl && String(cached.webhookUrl).trim()) ||
    DEFAULT_LIVE_WEBHOOK_URL;

  let secretPreview =
    (firestoreData?.webhookSecret && String(firestoreData.webhookSecret).trim()) ||
    (cached.secretPreview && String(cached.secretPreview).trim()) ||
    '';

  let secretSource: WebhookConfigState['secretSource'] =
    firestoreData?.webhookSecret ? 'managed_config' : 'auto_generated';

  if (!secretPreview) {
    secretPreview = generateManagedWebhookSecret();
    secretSource = 'auto_generated';
  }

  const sheet1Name =
    (firestoreData?.sheet1Name && String(firestoreData.sheet1Name).trim()) ||
    (cached.sheet1Name && String(cached.sheet1Name).trim()) ||
    'Products';

  const sheet2Name =
    (firestoreData?.sheet2Name && String(firestoreData.sheet2Name).trim()) ||
    (cached.sheet2Name && String(cached.sheet2Name).trim()) ||
    'Orders';

  const autoSyncProducts =
    typeof firestoreData?.autoSyncProducts === 'boolean'
      ? firestoreData.autoSyncProducts
      : typeof cached.autoSyncProducts === 'boolean'
        ? cached.autoSyncProducts
        : true;

  const autoSyncOrders =
    typeof firestoreData?.autoSyncOrders === 'boolean'
      ? firestoreData.autoSyncOrders
      : typeof cached.autoSyncOrders === 'boolean'
        ? cached.autoSyncOrders
        : true;

  const backendApiBaseUrl = normalizeBackendBaseUrl(
    (firestoreData?.backendApiBaseUrl && String(firestoreData.backendApiBaseUrl)) ||
      getStoredBackendBaseUrl() ||
      ''
  );
  if (backendApiBaseUrl) {
    setStoredBackendBaseUrl(backendApiBaseUrl);
  }

  const resolved: WebhookConfigState = {
    webhookUrl,
    hasWebhookUrl: Boolean(webhookUrl),
    secretPreview,
    secretSource,
    sheet1Name,
    sheet2Name,
    autoSyncProducts,
    autoSyncOrders,
    backendApiBaseUrl,
  };

  safeStorage.setJSON(EDGE_CONFIG_STORAGE_KEY, resolved);

  // Ensure Firestore stores the initialized config & secret when bootstrapped in edge mode
  if (!firestoreData || !firestoreData.webhookSecret || !firestoreData.webhookUrl) {
    setDoc(
      doc(db, 'settings', 'webhook_config'),
      {
        webhookUrl: resolved.webhookUrl,
        webhookSecret: resolved.secretPreview,
        sheet1Name: resolved.sheet1Name,
        sheet2Name: resolved.sheet2Name,
        autoSyncProducts: resolved.autoSyncProducts,
        autoSyncOrders: resolved.autoSyncOrders,
        backendApiBaseUrl: resolved.backendApiBaseUrl || '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});
  }

  return resolved;
}

function getEdgeLogs(): DeliveryLogItem[] {
  return safeStorage.getJSON<DeliveryLogItem[]>(EDGE_LOGS_STORAGE_KEY, []);
}

async function appendEdgeLogs(entries: DeliveryLogItem[]): Promise<DeliveryLogItem[]> {
  if (entries.length === 0) return getEdgeLogs();
  const existing = getEdgeLogs();
  const merged = [...entries, ...existing].slice(0, 120);
  safeStorage.setJSON(EDGE_LOGS_STORAGE_KEY, merged);

  try {
    await setDoc(
      doc(db, 'settings', 'webhook_edge_logs'),
      {
        logs: merged.slice(0, 40),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Non-blocking
  }
  return merged;
}

async function loadEdgeLogsWithCloudFallback(): Promise<DeliveryLogItem[]> {
  const local = getEdgeLogs();
  if (local.length > 0) return local;
  try {
    const snap = await getDoc(doc(db, 'settings', 'webhook_edge_logs'));
    if (snap.exists() && Array.isArray(snap.data()?.logs)) {
      const cloudLogs = snap.data().logs as DeliveryLogItem[];
      safeStorage.setJSON(EDGE_LOGS_STORAGE_KEY, cloudLogs);
      return cloudLogs;
    }
  } catch {
    // Ignored
  }
  return [];
}

async function deliverDirectFromEdge(
  webhookUrl: string,
  envelope: Record<string, any>
): Promise<{
  delivered: boolean;
  httpStatus?: number;
  targetAction?: string;
  error?: string;
}> {
  if (!webhookUrl) {
    return { delivered: false, targetAction: 'staged_only', error: 'Webhook URL is empty' };
  }

  const bodyJson = JSON.stringify(envelope);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    // Attempt 1: Standard JSON POST without non-standard X-* headers that can break CORS preflight
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: bodyJson,
      signal: controller.signal,
    });

    const text = await res.text();
    let parsed: any = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      return {
        delivered: false,
        httpStatus: res.status,
        error: parsed?.error || parsed?.message || `HTTP ${res.status}`,
      };
    }

    if (parsed && parsed.ok === false) {
      return {
        delivered: false,
        httpStatus: res.status,
        error: parsed.error || 'Webhook receiver rejected payload',
      };
    }

    return {
      delivered: true,
      httpStatus: res.status,
      targetAction: parsed?.action || parsed?.routedTo || 'accepted_direct_edge',
    };
  } catch (err: any) {
    // Attempt 2: CORS-simple Content-Type fallback (for endpoints blocking application/json preflight)
    try {
      const fallbackRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=UTF-8',
        },
        body: bodyJson,
      });

      if (fallbackRes.ok) {
        return {
          delivered: true,
          httpStatus: fallbackRes.status,
          targetAction: 'accepted_cors_simple',
        };
      }
      return {
        delivered: false,
        httpStatus: fallbackRes.status,
        error: `HTTP ${fallbackRes.status} (CORS fallback)`,
      };
    } catch {
      // Attempt 3: Google Apps Script redirect often requires no-cors from browser
      if (webhookUrl.includes('script.google.com')) {
        try {
          await fetch(webhookUrl, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
              'Content-Type': 'text/plain;charset=UTF-8',
            },
            body: bodyJson,
          });
          return {
            delivered: true,
            httpStatus: 200,
            targetAction: 'sent_via_apps_script_edge',
          };
        } catch {
          // fall through
        }
      }

      return {
        delivered: false,
        error:
          err?.name === 'AbortError'
            ? 'Request timed out (12s)'
            : 'Browser CORS / Network blocked direct POST (Use Remote Node Server URL or enable CORS * in n8n)',
      };
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWebhookDashboardState(
  liveProducts: Product[],
  liveOrders: Order[]
): Promise<WebhookDashboardSnapshot> {
  const configuredBackend = getStoredBackendBaseUrl();

  // Try configured backend (same-origin '' or remote Node server URL)
  const [cfgAttempt, logsAttempt, scriptAttempt] = await Promise.all([
    tryFetchBackendJson<any>('/api/admin/webhook/config', undefined, configuredBackend),
    tryFetchBackendJson<any>('/api/admin/webhook/logs', undefined, configuredBackend),
    tryFetchBackendJson<any>('/api/admin/webhook/script', undefined, configuredBackend),
  ]);

  if (cfgAttempt.ok && cfgAttempt.data?.ok && cfgAttempt.data?.config) {
    const serverCfg = cfgAttempt.data.config;
    const serverDiag = cfgAttempt.data.diagnostics || {};
    const serverLogs: DeliveryLogItem[] = logsAttempt.ok ? logsAttempt.data.logs || [] : [];

    const nowIso = new Date().toISOString();
    const serverSheet1: RoutedProductEntry[] =
      logsAttempt.ok && Array.isArray(logsAttempt.data.sheet1Products) && logsAttempt.data.sheet1Products.length > 0
        ? logsAttempt.data.sheet1Products
        : liveProducts.map((p) => formatProductForSheet1(p, nowIso));

    const serverSheet2: RoutedOrderEntry[] =
      logsAttempt.ok && Array.isArray(logsAttempt.data.sheet2Orders) && logsAttempt.data.sheet2Orders.length > 0
        ? logsAttempt.data.sheet2Orders
        : liveOrders.map((o) => formatOrderForSheet2(o, nowIso));

    const scriptText =
      scriptAttempt.ok && scriptAttempt.data?.script
        ? scriptAttempt.data.script
        : buildAppsScriptTemplate(serverCfg.sheet1Name, serverCfg.sheet2Name);

    const resolvedConfig: WebhookConfigState = {
      ...serverCfg,
      backendApiBaseUrl: configuredBackend,
    };
    safeStorage.setJSON(EDGE_CONFIG_STORAGE_KEY, resolvedConfig);

    return {
      connectionMode: 'server',
      config: resolvedConfig,
      sheet1Products: serverSheet1,
      sheet2Orders: serverSheet2,
      logs: serverLogs,
      scriptText,
      diagnostics: {
        serverMode: serverDiag.serverMode || 'production',
        connectionMode: 'server',
        hasEnvWebhookUrl: Boolean(serverDiag.hasEnvWebhookUrl),
        hasEnvSecret: Boolean(serverDiag.hasEnvSecret),
        secretSource: serverCfg.secretSource || serverDiag.secretSource || 'managed_config',
        isTestWebhookUrl: Boolean(serverCfg.webhookUrl?.includes('/webhook-test/')),
        lastError: serverDiag.lastError || null,
        lastDeliveryStatus: serverDiag.lastDeliveryStatus || serverLogs[0]?.status || null,
        backendUrlUsed: configuredBackend || 'same-origin (/api)',
      },
    };
  }

  // Fallback gracefully to Direct Production Edge Mode (used on Cloudflare Workers / static builds)
  const edgeCfg = await loadEdgeConfigFromCloudAndCache();
  const edgeLogs = await loadEdgeLogsWithCloudFallback();
  const nowIso = new Date().toISOString();

  const sheet1Products = liveProducts.map((p) => formatProductForSheet1(p, nowIso));
  const sheet2Orders = liveOrders.map((o) => formatOrderForSheet2(o, nowIso));
  const lastFailed = edgeLogs.find((l) => l.status === 'failed');

  return {
    connectionMode: 'edge',
    config: edgeCfg,
    sheet1Products,
    sheet2Orders,
    logs: edgeLogs,
    scriptText: buildAppsScriptTemplate(edgeCfg.sheet1Name, edgeCfg.sheet2Name),
    diagnostics: {
      serverMode: 'production_edge',
      connectionMode: 'edge',
      hasEnvWebhookUrl: Boolean(edgeCfg.webhookUrl),
      hasEnvSecret: Boolean(edgeCfg.secretPreview),
      secretSource: edgeCfg.secretSource || 'managed_config',
      isTestWebhookUrl: Boolean(edgeCfg.webhookUrl?.includes('/webhook-test/')),
      lastError: lastFailed?.error || null,
      lastDeliveryStatus: edgeLogs[0]?.status || null,
      backendUrlUsed: edgeCfg.backendApiBaseUrl || 'direct-edge (no /api needed)',
    },
  };
}

export async function saveWebhookConfigUnified(payload: {
  webhookUrl?: string;
  webhookSecret?: string;
  rotateSecret?: boolean;
  sheet1Name?: string;
  sheet2Name?: string;
  autoSyncProducts?: boolean;
  autoSyncOrders?: boolean;
  backendApiBaseUrl?: string;
}): Promise<{ ok: boolean; config?: WebhookConfigState; connectionMode: WebhookConnectionMode; error?: string }> {
  if (typeof payload.backendApiBaseUrl === 'string') {
    setStoredBackendBaseUrl(payload.backendApiBaseUrl);
  }

  const baseUrl = getStoredBackendBaseUrl();
  const backendAttempt = await tryFetchBackendJson<any>(
    '/api/admin/webhook/config',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    baseUrl
  );

  if (backendAttempt.ok && backendAttempt.data?.ok && backendAttempt.data?.config) {
    const mergedCfg: WebhookConfigState = {
      ...backendAttempt.data.config,
      backendApiBaseUrl: baseUrl,
    };
    safeStorage.setJSON(EDGE_CONFIG_STORAGE_KEY, mergedCfg);
    setDoc(
      doc(db, 'settings', 'webhook_config'),
      {
        webhookUrl: mergedCfg.webhookUrl,
        webhookSecret: mergedCfg.secretPreview,
        sheet1Name: mergedCfg.sheet1Name,
        sheet2Name: mergedCfg.sheet2Name,
        autoSyncProducts: mergedCfg.autoSyncProducts,
        autoSyncOrders: mergedCfg.autoSyncOrders,
        backendApiBaseUrl: baseUrl,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});

    return { ok: true, config: mergedCfg, connectionMode: 'server' };
  }

  // Edge/Firestore save path (for static/workers deployments)
  const current = await loadEdgeConfigFromCloudAndCache();
  let nextUrl = current.webhookUrl;
  if (typeof payload.webhookUrl === 'string') {
    const candidate = payload.webhookUrl.trim();
    if (candidate && !candidate.startsWith('https://')) {
      return {
        ok: false,
        connectionMode: 'edge',
        error: 'Webhook URL must use HTTPS (e.g. https://haatbazar.app.n8n.cloud/webhook/haatbazar-store-events)',
      };
    }
    nextUrl = candidate;
  }

  let nextSecret = current.secretPreview;
  let nextSecretSource = current.secretSource || 'managed_config';
  if (payload.rotateSecret) {
    nextSecret = generateManagedWebhookSecret();
    nextSecretSource = 'managed_config';
  } else if (typeof payload.webhookSecret === 'string' && payload.webhookSecret.trim().length > 0) {
    if (payload.webhookSecret.trim().length < 8) {
      return {
        ok: false,
        connectionMode: 'edge',
        error: 'ওয়েববুক সিক্রেট কোড কমপক্ষে ৮ অক্ষরের হতে হবে।',
      };
    }
    nextSecret = payload.webhookSecret.trim();
    nextSecretSource = 'managed_config';
  }

  const nextConfig: WebhookConfigState = {
    webhookUrl: nextUrl,
    hasWebhookUrl: Boolean(nextUrl),
    secretPreview: nextSecret,
    secretSource: nextSecretSource,
    sheet1Name: payload.sheet1Name?.trim() || current.sheet1Name || 'Products',
    sheet2Name: payload.sheet2Name?.trim() || current.sheet2Name || 'Orders',
    autoSyncProducts:
      typeof payload.autoSyncProducts === 'boolean' ? payload.autoSyncProducts : current.autoSyncProducts,
    autoSyncOrders:
      typeof payload.autoSyncOrders === 'boolean' ? payload.autoSyncOrders : current.autoSyncOrders,
    backendApiBaseUrl: baseUrl,
  };

  safeStorage.setJSON(EDGE_CONFIG_STORAGE_KEY, nextConfig);
  try {
    await setDoc(
      doc(db, 'settings', 'webhook_config'),
      {
        webhookUrl: nextConfig.webhookUrl,
        webhookSecret: nextConfig.secretPreview,
        sheet1Name: nextConfig.sheet1Name,
        sheet2Name: nextConfig.sheet2Name,
        autoSyncProducts: nextConfig.autoSyncProducts,
        autoSyncOrders: nextConfig.autoSyncOrders,
        backendApiBaseUrl: baseUrl,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // Local cache still persisted
  }

  return { ok: true, config: nextConfig, connectionMode: 'edge' };
}

export async function dispatchWebhookEventsUnified(
  events: Array<{ eventType: string; product?: Product; order?: Order }>,
  options: { force?: boolean } = {}
): Promise<{
  ok: boolean;
  processed: number;
  connectionMode: WebhookConnectionMode;
  results: DeliveryLogItem[];
  error?: string;
}> {
  if (events.length === 0) {
    return { ok: true, processed: 0, connectionMode: 'server', results: [] };
  }

  const baseUrl = getStoredBackendBaseUrl();
  const serverAttempt = await tryFetchBackendJson<any>(
    '/api/admin/webhook/dispatch',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events, force: options.force ?? true }),
    },
    baseUrl
  );

  if (serverAttempt.ok && serverAttempt.data?.ok) {
    return {
      ok: true,
      processed: serverAttempt.data.processed ?? events.length,
      connectionMode: 'server',
      results: serverAttempt.data.results || [],
    };
  }

  // Fallback: Direct Edge dispatch straight to n8n / Apps Script
  const cfg = await loadEdgeConfigFromCloudAndCache();
  const newLogs: DeliveryLogItem[] = [];

  for (const item of events.slice(0, 100)) {
    const eventType = item.eventType || '';
    const isProduct = eventType.startsWith('product.') && item.product;
    const isOrder = eventType.startsWith('order.') && item.order;
    if (!isProduct && !isOrder) continue;

    const route: WebhookRouteTarget = isProduct ? 'SHEET_1_PRODUCTS' : 'SHEET_2_ORDERS';
    const shouldSend = isProduct ? cfg.autoSyncProducts || options.force : cfg.autoSyncOrders || options.force;

    const dataObj = isProduct
      ? buildProductPayloadForWebhook(item.product!)
      : buildOrderPayloadForWebhook(item.order!);

    const envelope = await buildClientWebhookEnvelope({
      eventType,
      route,
      dataObj,
      webhookSecret: cfg.secretPreview,
      sheet1Name: cfg.sheet1Name,
      sheet2Name: cfg.sheet2Name,
    });

    const delivery: {
      delivered: boolean;
      httpStatus?: number;
      targetAction?: string;
      error?: string;
    } =
      shouldSend && cfg.webhookUrl
        ? await deliverDirectFromEdge(cfg.webhookUrl, envelope)
        : { delivered: false, targetAction: 'staged_only' };

    const summary = isProduct
      ? `${(dataObj as any).nameBn || (dataObj as any).name} • ৳${(dataObj as any).effectivePrice} (${(dataObj as any).discountPercentage}% off)`
      : `${(dataObj as any).customer?.name || 'Customer'} (${(dataObj as any).customer?.phone || ''}) • ৳${(dataObj as any).totalAmount}`;

    newLogs.push({
      id: `log_edge_${Math.random().toString(16).slice(2, 10)}`,
      eventId: envelope.eventId,
      eventType,
      route,
      targetSheet: isProduct ? `Sheet 1 (${cfg.sheet1Name})` : `Sheet 2 (${cfg.sheet2Name})`,
      recordId: String(dataObj.id || ''),
      summary,
      timestamp: envelope.timestamp,
      status:
        shouldSend && cfg.webhookUrl
          ? delivery.delivered
            ? 'delivered'
            : 'failed'
          : 'staged_only',
      httpStatus: delivery.httpStatus,
      targetAction: delivery.targetAction,
      error: delivery.error,
    });
  }

  await appendEdgeLogs(newLogs);

  const anyFailed = newLogs.some((l) => l.status === 'failed');
  return {
    ok: !anyFailed,
    processed: newLogs.length,
    connectionMode: 'edge',
    results: newLogs,
    error: anyFailed ? newLogs.find((l) => l.status === 'failed')?.error : undefined,
  };
}

export async function testWebhookConnectionUnified(): Promise<{
  ok: boolean;
  connectionMode: WebhookConnectionMode;
  log: DeliveryLogItem;
}> {
  const baseUrl = getStoredBackendBaseUrl();
  const serverAttempt = await tryFetchBackendJson<any>(
    '/api/admin/webhook/test',
    { method: 'POST' },
    baseUrl
  );

  if (serverAttempt.ok && serverAttempt.data?.ok && serverAttempt.data?.log) {
    return {
      ok: true,
      connectionMode: 'server',
      log: serverAttempt.data.log,
    };
  }

  const cfg = await loadEdgeConfigFromCloudAndCache();
  const envelope = await buildClientWebhookEnvelope({
    eventType: 'system.ping',
    route: 'SYSTEM_PING',
    dataObj: {
      source: 'Haat Bazar Production Edge Dashboard',
      sheet1: cfg.sheet1Name,
      sheet2: cfg.sheet2Name,
    },
    webhookSecret: cfg.secretPreview,
    sheet1Name: cfg.sheet1Name,
    sheet2Name: cfg.sheet2Name,
  });

  const delivery = cfg.webhookUrl
    ? await deliverDirectFromEdge(cfg.webhookUrl, envelope)
    : { delivered: false, targetAction: 'staged_only', error: 'Webhook URL is empty' };

  const logEntry: DeliveryLogItem = {
    id: `log_ping_${Math.random().toString(16).slice(2, 10)}`,
    eventId: envelope.eventId,
    eventType: 'system.ping',
    route: 'SYSTEM_PING',
    targetSheet: `Sheet 1 (${cfg.sheet1Name}) & Sheet 2 (${cfg.sheet2Name})`,
    recordId: 'PING',
    summary: 'Direct Edge diagnostic ping & sheet verification',
    timestamp: envelope.timestamp,
    status: cfg.webhookUrl ? (delivery.delivered ? 'delivered' : 'failed') : 'staged_only',
    httpStatus: delivery.httpStatus,
    targetAction: delivery.targetAction,
    error: delivery.error,
  };

  await appendEdgeLogs([logEntry]);

  return {
    ok: logEntry.status === 'delivered',
    connectionMode: 'edge',
    log: logEntry,
  };
}
