/**
 * ============================================================================
 * HAAT BAZAR (.COM) — OWNER-ONLY GOOGLE APPS SCRIPT WEBHOOK RECEIVER
 * ============================================================================
 * Purpose:
 *   Receives authenticated, HMAC-SHA256 signed webhook events exclusively from
 *   the Haat Bazar Owner Backend (/api/admin/webhook/dispatch).
 *
 * Strict Data Routing:
 *   - Sheet 1 (Index 0 / "Products"): Captures ALL product upload & update
 *     events including primary image, gallery images, regular price, discount %,
 *     effective price, discount schedule, stock, expiry, and specifications.
 *   - Sheet 2 (Index 1 / "Orders"): Captures ALL customer order details
 *     including customer info, full address, line items, subtotal, delivery
 *     charge, total amount, payment method, TrxID, courier, and order status.
 *
 * Security Safeguards:
 *   - Verifies HMAC-SHA256 signature computed with OWNER_WEBHOOK_SECRET.
 *   - Rejects stale requests (> 5 minutes old) and duplicate event IDs (replay protection).
 *   - Uses LockService to prevent concurrent row corruption.
 *   - Never exposes customer order data to Sheet 1 or product catalog rows to Sheet 2.
 *
 * Setup Instructions:
 *   1. Open your target Google Spreadsheet -> Extensions -> Apps Script.
 *   2. Paste this entire script into Code.gs and save.
 *   3. Run `setupHaatBazarSheets()` once to initialize Sheet 1 ("Products") and
 *      Sheet 2 ("Orders") headers and set your WEBHOOK_SECRET Script Property.
 *      (Or set Script Property `WEBHOOK_SECRET` manually in Project Settings -> Script Properties.)
 *   4. Click Deploy -> New deployment -> Web app:
 *        - Execute as: Me (Owner)
 *        - Who has access: Anyone (requests without valid HMAC signature are rejected)
 *   5. Copy the Web App URL (https://script.google.com/macros/s/.../exec) into
 *      Haat Bazar Admin Dashboard -> Webhook & Sheet Sync.
 * ============================================================================
 */

var SHEET_1_DEFAULT_NAME = 'Products';
var SHEET_2_DEFAULT_NAME = 'Orders';
var MAX_TIMESTAMP_DRIFT_MS = 5 * 60 * 1000; // 5 minutes

/**
 * One-time setup helper: creates Sheet 1 & Sheet 2 headers and stores WEBHOOK_SECRET.
 * Replace 'REPLACE_WITH_YOUR_SECRET_FROM_ADMIN_DASHBOARD' before running, or set
 * WEBHOOK_SECRET directly in Project Settings -> Script Properties.
 */
function setupHaatBazarSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureProductSheet_(ss, SHEET_1_DEFAULT_NAME);
  ensureOrderSheet_(ss, SHEET_2_DEFAULT_NAME);

  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('WEBHOOK_SECRET')) {
    props.setProperty('WEBHOOK_SECRET', 'REPLACE_WITH_YOUR_SECRET_FROM_ADMIN_DASHBOARD');
  }
  Logger.log('Haat Bazar Sheets initialized: Sheet 1 = Products, Sheet 2 = Orders');
}

/**
 * Health check endpoint (does NOT leak any sheet data or secrets).
 */
function doGet(e) {
  return jsonResponse_({
    ok: true,
    service: 'Haat Bazar Owner Webhook Receiver',
    routing: {
      sheet1: SHEET_1_DEFAULT_NAME + ' (index 0)',
      sheet2: SHEET_2_DEFAULT_NAME + ' (index 1)'
    },
    timestamp: new Date().toISOString()
  });
}

/**
 * Main Webhook POST Entrypoint.
 * Only accepts signed payloads matching the Owner Backend HMAC-SHA256 signature.
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Empty request payload' });
    }

    var payload = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');

    if (!secret || secret === 'REPLACE_WITH_YOUR_SECRET_FROM_ADMIN_DASHBOARD') {
      return jsonResponse_({
        ok: false,
        error: 'WEBHOOK_SECRET is not configured in Apps Script Properties.'
      });
    }

    // 1. Verify HMAC-SHA256 Signature & Timestamp Freshness & Replay Nonce
    var authCheck = verifySignedEnvelope_(payload, secret);
    if (!authCheck.valid) {
      return jsonResponse_({ ok: false, error: authCheck.error });
    }

    // 2. Strict Data Routing: Separate Products (Sheet 1) and Orders (Sheet 2)
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var targetRoute = payload.route; // 'SHEET_1_PRODUCTS' | 'SHEET_2_ORDERS'
    var eventType = String(payload.eventType || '');
    var sheet1Name = (payload.routingConfig && payload.routingConfig.sheet1Name) || SHEET_1_DEFAULT_NAME;
    var sheet2Name = (payload.routingConfig && payload.routingConfig.sheet2Name) || SHEET_2_DEFAULT_NAME;

    if (targetRoute === 'SHEET_1_PRODUCTS' && eventType.indexOf('product.') === 0) {
      var prodResult = routeProductToFirstSheet_(ss, sheet1Name, payload);
      return jsonResponse_({
        ok: true,
        routedTo: 'Sheet 1 (' + prodResult.sheetName + ')',
        action: prodResult.action,
        recordId: prodResult.recordId,
        eventId: payload.eventId
      });
    }

    if (targetRoute === 'SHEET_2_ORDERS' && eventType.indexOf('order.') === 0) {
      var orderResult = routeOrderToSecondSheet_(ss, sheet2Name, payload);
      return jsonResponse_({
        ok: true,
        routedTo: 'Sheet 2 (' + orderResult.sheetName + ')',
        action: orderResult.action,
        recordId: orderResult.recordId,
        eventId: payload.eventId
      });
    }

    if (eventType === 'system.ping') {
      ensureProductSheet_(ss, sheet1Name);
      ensureOrderSheet_(ss, sheet2Name);
      return jsonResponse_({
        ok: true,
        routedTo: 'Healthcheck (Sheets 1 & 2 verified)',
        eventId: payload.eventId
      });
    }

    return jsonResponse_({
      ok: false,
      error: 'Rejected by strict router: invalid route or eventType (' + eventType + ')'
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}

/**
 * Verifies HMAC-SHA256 signature inside payload.auth:
 *   canonicalMessage = timestamp + '.' + eventId + '.' + canonicalDataJson
 */
function verifySignedEnvelope_(payload, secret) {
  if (!payload || !payload.auth || !payload.eventId || !payload.canonicalDataJson) {
    return { valid: false, error: 'Unauthorized: missing signed auth envelope.' };
  }

  var timestampMs = Number(payload.auth.timestamp);
  if (!timestampMs || isNaN(timestampMs)) {
    return { valid: false, error: 'Unauthorized: invalid timestamp.' };
  }

  if (Math.abs(Date.now() - timestampMs) > MAX_TIMESTAMP_DRIFT_MS) {
    return { valid: false, error: 'Unauthorized: timestamp outside allowed 5-minute window.' };
  }

  // Replay protection using CacheService
  var cache = CacheService.getScriptCache();
  var cacheKey = 'hb_evt_' + String(payload.eventId);
  if (cache.get(cacheKey)) {
    return { valid: false, error: 'Duplicate event rejected (replay protection).' };
  }

  var message = String(timestampMs) + '.' + String(payload.eventId) + '.' + String(payload.canonicalDataJson);
  var rawSigBytes = Utilities.computeHmacSha256Signature(message, secret, Utilities.Charset.UTF_8);
  var expectedHex = bytesToHex_(rawSigBytes);
  var providedHex = String(payload.auth.signature || '').toLowerCase();

  if (!timingSafeEqualHex_(expectedHex, providedHex)) {
    return { valid: false, error: 'Unauthorized: invalid HMAC signature.' };
  }

  cache.put(cacheKey, '1', 600); // Remember eventId for 10 minutes
  return { valid: true };
}

/**
 * STRICT ROUTE 1: Product Upload / Update -> First Sheet (Index 0)
 */
function routeProductToFirstSheet_(ss, preferredName, payload) {
  var sheet = ensureProductSheet_(ss, preferredName);
  var p = JSON.parse(payload.canonicalDataJson);
  var syncedAtBst = formatBstTimestamp_(payload.timestamp);

  var galleryUrls = Array.isArray(p.images) ? p.images.join(' | ') : (p.image || '');
  var rowValues = [
    payload.eventId || '',
    payload.eventType || '',
    syncedAtBst,
    p.id || '',
    p.name || '',
    p.nameBn || '',
    p.category || '',
    p.categoryBn || '',
    Number(p.regularPrice || 0),
    Number(p.discountPercentage || 0),
    Number(p.discountAmount || 0),
    Number(p.effectivePrice || p.regularPrice || 0),
    p.discountStartDate || '',
    p.discountEndDate || '',
    Number(p.stock || 0),
    p.unit || '',
    p.expiryDate || '',
    p.image || '',
    galleryUrls,
    p.supplierName || '',
    p.isAvailable !== false ? 'Yes' : 'No',
    p.isFlashSale ? 'Yes' : 'No',
    p.isPopular ? 'Yes' : 'No',
    p.isRecommended ? 'Yes' : 'No',
    p.descriptionBn || p.description || '',
    p.specifications ? JSON.stringify(p.specifications) : '{}'
  ];

  // Idempotent upsert by Product ID (Column D = index 4)
  var existingRow = findRowByColumnValue_(sheet, 4, String(p.id || ''));
  if (existingRow > 1) {
    sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);
    return { sheetName: sheet.getName(), action: 'updated', recordId: p.id };
  } else {
    sheet.appendRow(rowValues);
    return { sheetName: sheet.getName(), action: 'inserted', recordId: p.id };
  }
}

/**
 * STRICT ROUTE 2: Customer Order Details -> Second Sheet (Index 1)
 */
function routeOrderToSecondSheet_(ss, preferredName, payload) {
  var sheet = ensureOrderSheet_(ss, preferredName);
  var o = JSON.parse(payload.canonicalDataJson);
  var syncedAtBst = formatBstTimestamp_(payload.timestamp);
  var cust = o.customer || {};
  var items = Array.isArray(o.items) ? o.items : [];

  var itemsSummary = items
    .map(function (it) {
      return (it.nameBn || it.name || it.productId) + ' x' + (it.quantity || 1) + ' (৳' + (it.price || 0) + ')';
    })
    .join('; ');

  var fullAddress = [
    cust.addressDetails || cust.manualAddress || '',
    cust.village || '',
    cust.thana || '',
    cust.upazila || '',
    cust.district || '',
    cust.division || ''
  ]
    .filter(function (part) {
      return Boolean(String(part).trim());
    })
    .join(', ');

  var rowValues = [
    payload.eventId || '',
    payload.eventType || '',
    syncedAtBst,
    o.id || '',
    o.date || '',
    o.status || '',
    cust.name || '',
    cust.phone || '',
    cust.email || '',
    cust.division || '',
    cust.district || '',
    cust.upazila || '',
    cust.thana || '',
    cust.village || '',
    fullAddress,
    items.length,
    itemsSummary,
    JSON.stringify(items),
    Number(o.subtotal || 0),
    Number(o.deliveryCharge || 0),
    Number(o.totalAmount || 0),
    o.paymentMethod || '',
    o.paymentStatus || '',
    o.trxId || '',
    o.bKashNumber || '',
    o.assignedCourierName || '',
    o.courierTrackingCode || '',
    o.notes || ''
  ];

  // Idempotent upsert by Order ID (Column D = index 4)
  var existingRow = findRowByColumnValue_(sheet, 4, String(o.id || ''));
  if (existingRow > 1) {
    sheet.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);
    return { sheetName: sheet.getName(), action: 'updated', recordId: o.id };
  } else {
    sheet.appendRow(rowValues);
    return { sheetName: sheet.getName(), action: 'inserted', recordId: o.id };
  }
}

/**
 * Ensures First Sheet (Index 0) exists and has Product headers.
 */
function ensureProductSheet_(ss, preferredName) {
  var sheets = ss.getSheets();
  var sheet = sheets[0];
  if (!sheet) {
    sheet = ss.insertSheet(preferredName || SHEET_1_DEFAULT_NAME, 0);
  } else if (preferredName && sheet.getName() !== preferredName && !ss.getSheetByName(preferredName)) {
    sheet.setName(preferredName);
  }

  var headers = [
    'Event ID', 'Event Type', 'Synced At (BST)', 'Product ID', 'Name (EN)', 'Name (BN)',
    'Category', 'Category (BN)', 'Regular Price (BDT)', 'Discount (%)', 'Discount Amount (BDT)',
    'Effective Price (BDT)', 'Discount Start', 'Discount End', 'Stock', 'Unit', 'Expiry Date',
    'Primary Image URL', 'Gallery Image URLs', 'Supplier', 'Available', 'Flash Sale',
    'Popular', 'Recommended', 'Description', 'Specifications JSON'
  ];

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#006B35').setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Ensures Second Sheet (Index 1) exists and has Order headers.
 */
function ensureOrderSheet_(ss, preferredName) {
  var sheets = ss.getSheets();
  var sheet = sheets.length >= 2 ? sheets[1] : null;
  if (!sheet) {
    sheet = ss.insertSheet(preferredName || SHEET_2_DEFAULT_NAME, 1);
  } else if (preferredName && sheet.getName() !== preferredName && !ss.getSheetByName(preferredName)) {
    sheet.setName(preferredName);
  }

  var headers = [
    'Event ID', 'Event Type', 'Synced At (BST)', 'Order ID', 'Order Date', 'Order Status',
    'Customer Name', 'Customer Phone', 'Customer Email', 'Division', 'District', 'Upazila',
    'Thana', 'Village', 'Full Address', 'Items Count', 'Items Summary', 'Items JSON',
    'Subtotal (BDT)', 'Delivery Charge (BDT)', 'Total Amount (BDT)', 'Payment Method',
    'Payment Status', 'Transaction ID (TrxID)', 'Sender Mobile', 'Assigned Courier',
    'Tracking Code', 'Order Notes'
  ];

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#17231B').setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function findRowByColumnValue_(sheet, colIndex, targetValue) {
  if (!targetValue) return -1;
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return -1;
  var values = sheet.getRange(2, colIndex, lastRow - 1, 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]) === targetValue) {
      return i + 2;
    }
  }
  return -1;
}

function formatBstTimestamp_(isoStr) {
  var dt = isoStr ? new Date(isoStr) : new Date();
  return Utilities.formatDate(dt, 'Asia/Dhaka', 'yyyy-MM-dd HH:mm:ss');
}

function bytesToHex_(bytes) {
  return bytes
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('')
    .toLowerCase();
}

function timingSafeEqualHex_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
