import React, { useState, useEffect, useCallback } from 'react';
import {
  Webhook,
  ShieldCheck,
  FileSpreadsheet,
  Package,
  ShoppingCart,
  Copy,
  Download,
  RefreshCw,
  CheckCircle2,
  Send,
  Eye,
  EyeOff,
  Terminal,
  ArrowRight,
  RotateCcw,
  Check,
  Code2,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';

interface WebhookConfigState {
  webhookUrl: string;
  hasWebhookUrl: boolean;
  secretPreview: string;
  sheet1Name: string;
  sheet2Name: string;
  autoSyncProducts: boolean;
  autoSyncOrders: boolean;
}

interface DeliveryLogItem {
  id: string;
  eventId: string;
  eventType: string;
  route: 'SHEET_1_PRODUCTS' | 'SHEET_2_ORDERS' | 'SYSTEM_PING';
  targetSheet: string;
  recordId: string;
  summary: string;
  timestamp: string;
  status: 'delivered' | 'staged_only' | 'failed';
  httpStatus?: number;
  targetAction?: string;
  error?: string;
}

interface RoutedProductEntry {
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

interface RoutedOrderEntry {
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

export const AdminWebhookPage: React.FC = () => {
  const {
    products,
    orders,
    showToast,
  } = useShop();

  // Dashboard data state
  const [config, setConfig] = useState<WebhookConfigState>({
    webhookUrl: '',
    hasWebhookUrl: false,
    secretPreview: '',
    sheet1Name: 'Products',
    sheet2Name: 'Orders',
    autoSyncProducts: true,
    autoSyncOrders: true,
  });
  const [urlInput, setUrlInput] = useState('');
  const [sheet1Input, setSheet1Input] = useState('Products');
  const [sheet2Input, setSheet2Input] = useState('Orders');
  const [autoSyncProductsInput, setAutoSyncProductsInput] = useState(true);
  const [autoSyncOrdersInput, setAutoSyncOrdersInput] = useState(true);
  const [showSecret, setShowSecret] = useState(false);

  const [sheet1Products, setSheet1Products] = useState<RoutedProductEntry[]>([]);
  const [sheet2Orders, setSheet2Orders] = useState<RoutedOrderEntry[]>([]);
  const [logs, setLogs] = useState<DeliveryLogItem[]>([]);
  const [scriptText, setScriptText] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [activeSubTab, setActiveSubTab] = useState<'script' | 'sheet1' | 'sheet2' | 'logs'>('script');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  const loadWebhookDashboardData = useCallback(async () => {
    try {
      const [cfgRes, logsRes, scriptRes] = await Promise.all([
        fetch('/api/admin/webhook/config'),
        fetch('/api/admin/webhook/logs'),
        fetch('/api/admin/webhook/script'),
      ]);

      const cfgData = await cfgRes.json();
      if (cfgData.ok && cfgData.config) {
        setConfig(cfgData.config);
        setUrlInput(cfgData.config.webhookUrl || '');
        setSheet1Input(cfgData.config.sheet1Name || 'Products');
        setSheet2Input(cfgData.config.sheet2Name || 'Orders');
        setAutoSyncProductsInput(Boolean(cfgData.config.autoSyncProducts));
        setAutoSyncOrdersInput(Boolean(cfgData.config.autoSyncOrders));
      }

      const logsData = await logsRes.json();
      if (logsData.ok) {
        setSheet1Products(logsData.sheet1Products || []);
        setSheet2Orders(logsData.sheet2Orders || []);
        setLogs(logsData.logs || []);
      }

      const scriptData = await scriptRes.json();
      if (scriptData.ok && scriptData.script) {
        setScriptText(scriptData.script);
      }
    } catch {
      showToast('ওয়েববুক সার্ভারের সাথে সংযোগ করতে সমস্যা হয়েছে');
    }
  }, [showToast]);

  useEffect(() => {
    loadWebhookDashboardData();
    const timer = setInterval(() => {
      loadWebhookDashboardData();
    }, 8000);
    return () => clearInterval(timer);
  }, [loadWebhookDashboardData]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingConfig(true);
    try {
      const res = await fetch('/api/admin/webhook/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          webhookUrl: urlInput.trim(),
          sheet1Name: sheet1Input.trim() || 'Products',
          sheet2Name: sheet2Input.trim() || 'Orders',
          autoSyncProducts: autoSyncProductsInput,
          autoSyncOrders: autoSyncOrdersInput,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || 'কনফিগারেশন সেভ করা যায়নি');
        return;
      }
      setConfig(data.config);
      await loadWebhookDashboardData();
      showToast('ওয়েববুক ও শিট রাউটিং কনফিগারেশন সংরক্ষিত হয়েছে');
    } catch {
      showToast('কনফিগারেশন সংরক্ষণে ত্রুটি হয়েছে');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleRotateSecret = async () => {
    if (!window.confirm('আপনি কি নতুন HMAC সিকিউরিটি সিক্রেট তৈরি করতে চান? এটি Google Apps Script-এও আপডেট করতে হবে।')) {
      return;
    }
    try {
      const res = await fetch('/api/admin/webhook/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ rotateSecret: true }),
      });
      const data = await res.json();
      if (data.ok && data.config) {
        setConfig(data.config);
        showToast('নতুন HMAC সিক্রেট কী তৈরি করা হয়েছে');
      }
    } catch {
      showToast('সিক্রেট রোটেট করা যায়নি');
    }
  };

  const handleSyncProductsToSheet1 = async () => {
    if (products.length === 0) return;
    setIsSyncing(true);
    try {
      const events = products.slice(0, 100).map((product) => ({
        eventType: 'product.uploaded',
        product,
      }));
      const res = await fetch('/api/admin/webhook/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ events, force: true }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        showToast(`${data.processed}টি পণ্য Sheet 1 (${config.sheet1Name})-এ সরাসরি সিঙ্ক হয়েছে`);
        await loadWebhookDashboardData();
      } else {
        showToast(data.error || 'পণ্য সিঙ্ক ব্যর্থ হয়েছে');
      }
    } catch {
      showToast('পণ্য সিঙ্ক করতে সমস্যা হয়েছে');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSyncOrdersToSheet2 = async () => {
    if (orders.length === 0) return;
    setIsSyncing(true);
    try {
      const events = orders.slice(0, 100).map((order) => ({
        eventType: 'order.created',
        order,
      }));
      const res = await fetch('/api/admin/webhook/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ events, force: true }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        showToast(`${data.processed}টি অর্ডার Sheet 2 (${config.sheet2Name})-এ সরাসরি সিঙ্ক হয়েছে`);
        await loadWebhookDashboardData();
      } else {
        showToast(data.error || 'অর্ডার সিঙ্ক ব্যর্থ হয়েছে');
      }
    } catch {
      showToast('অর্ডার সিঙ্ক করতে সমস্যা হয়েছে');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleTestPing = async () => {
    setIsTesting(true);
    try {
      const res = await fetch('/api/admin/webhook/test', {
        method: 'POST',
      });
      const data = await res.json();
      if (data.ok) {
        const status = data.log?.status;
        if (status === 'delivered') {
          showToast('সরাসরি n8n কানেকশন সচল! Sheet 1 ও Sheet 2 প্রস্তুত।');
        } else if (status === 'staged_only') {
          showToast('ওনার ব্যাকএন্ড সক্রিয় (ওয়েববুক URL যোগ করা হয়নি)');
        } else {
          showToast(`সিঙ্ক ত্রুটি: ${data.log?.error || 'Check URL'}`);
        }
        await loadWebhookDashboardData();
      }
    } catch {
      showToast('সার্ভার কানেকশন চেক করা যায়নি');
    } finally {
      setIsTesting(false);
    }
  };

  const handleCopyScript = async () => {
    if (!scriptText) return;
    await navigator.clipboard.writeText(scriptText);
    setCopiedScript(true);
    showToast('Google Apps Script কপি হয়েছে');
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const handleDownloadScript = () => {
    if (!scriptText) return;
    const blob = new Blob([scriptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'haat-bazar-sheets-webhook.gs';
    a.click();
    URL.revokeObjectURL(url);
    showToast('haat-bazar-sheets-webhook.gs ডাউনলোড হয়েছে');
  };

  const handleCopySecret = async () => {
    if (!config.secretPreview) return;
    await navigator.clipboard.writeText(config.secretPreview);
    setCopiedSecret(true);
    showToast('HMAC Signing Secret কপি হয়েছে');
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  // DIRECT UNLOCKED OWNER WEBHOOK & ROUTING HUB
  return (
    <div className="space-y-6 viewport-padding-safe pb-28 sm:pb-12">
      {/* Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2E8F0] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#17231B] flex items-center gap-2">
              <Webhook className="w-6 h-6 text-[#006B35]" />
              <span>ওয়েববুক স্ক্রিপ্ট ও গুগল শিট রাউটিং</span>
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#006B35] text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Unlocked • Direct Server Connection
            </span>
          </div>
          <p className="text-xs text-[#64748B]">
            পণ্য যুক্ত বা আপডেট সেভ করার সাথে সাথে সরাসরি n8n দিয়ে প্রথম শিট ({config.sheet1Name}) এবং সকল অর্ডার → দ্বিতীয় শিট ({config.sheet2Name})-এ তাৎক্ষণিক অটো-সিঙ্ক হয়।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadWebhookDashboardData}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>রিফ্রেশ</span>
          </button>
        </div>
      </div>

      {/* Strict Routing & Isolation Architecture Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Route 1: Products -> Sheet 1 */}
        <div className="bg-white rounded-3xl p-5 border border-emerald-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-[#006B35] text-[11px] font-bold border border-emerald-200">
              <Package className="w-3.5 h-3.5" />
              ROUTE 1 → SHEET 1
            </span>
            <span className="text-lg font-black text-[#006B35]">{sheet1Products.length}</span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-[#17231B]">
              পণ্য আপলোড ও ক্যাটালগ → {config.sheet1Name}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              সব পণ্যের ছবি, গ্যালারি URL, নিয়মিত মূল্য, ডিসকাউন্ট (%), কার্যকর মূল্য, ডিসকাউন্ট সময়সীমা ও স্টক শুধুই প্রথম শিটে যায়।
            </p>
          </div>
          <button
            onClick={handleSyncProductsToSheet1}
            disabled={isSyncing || products.length === 0}
            className="w-full py-2 bg-[#006B35] hover:bg-[#005229] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>সব পণ্য Sheet 1-এ সিঙ্ক ({products.length})</span>
          </button>
        </div>

        {/* Route 2: Orders -> Sheet 2 */}
        <div className="bg-white rounded-3xl p-5 border border-blue-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 text-[11px] font-bold border border-blue-200">
              <ShoppingCart className="w-3.5 h-3.5" />
              ROUTE 2 → SHEET 2
            </span>
            <span className="text-lg font-black text-blue-700">{sheet2Orders.length}</span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-[#17231B]">
              গ্রাহক অর্ডার তথ্য → {config.sheet2Name}
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              গ্রাহকের নাম, ফোন, ইমেইল, সম্পূর্ণ ঠিকানা, অর্ডার আইটেম, ডেলিভারি চার্জ, মোট টাকা, TrxID ও কুরিয়ার শুধুই দ্বিতীয় শিটে যায়।
            </p>
          </div>
          <button
            onClick={handleSyncOrdersToSheet2}
            disabled={isSyncing || orders.length === 0}
            className="w-full py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>সব অর্ডার Sheet 2-এ সিঙ্ক ({orders.length})</span>
          </button>
        </div>

        {/* Direct Real-Time Sync Status Card */}
        <div className="bg-[#17231B] text-white rounded-3xl p-5 border border-emerald-900 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold border border-emerald-500/30">
              <CheckCircle2 className="w-3.5 h-3.5" />
              DIRECT REAL-TIME SYNC
            </span>
            <span className="text-[11px] font-mono text-emerald-300">ALWAYS UNLOCKED</span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">
              পণ্য সেভ করা মাত্রই সরাসরি n8n → Google Sheets সিঙ্ক
            </h3>
            <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
              কোনো ইমেইল বা পাসওয়ার্ড যাচাই ছাড়াই <code className="text-emerald-300">/api/admin/webhook/*</code> সরাসরি সচল। পণ্য আপলোড/আপডেট সেভ করামাত্র তাৎক্ষণিক লাইভ n8n ওয়েববুকে ডেটা পৌঁছে যায়।
            </p>
          </div>
          <button
            onClick={handleTestPing}
            disabled={isTesting}
            className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isTesting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>সরাসরি কানেকশন যাচাই করুন</span>
          </button>
        </div>
      </div>

      {/* Webhook Target & Sheet Names Configuration */}
      <form onSubmit={handleSaveConfig} className="bg-white rounded-3xl p-6 border border-[#E2E8F0] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#17231B] flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#006B35]" />
              <span>ওয়েববুক এন্ডপয়েন্ট ও শিট ম্যাপিং কনফিগারেশন</span>
            </h2>
            <p className="text-xs text-slate-500">
              লাইভ n8n Webhook URL (যেমন: <code className="bg-slate-100 px-1 rounded">https://haatbazar.app.n8n.cloud/webhook/haatbazar-store-events</code>) অথবা Google Apps Script Web App URL যুক্ত করুন।
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
              config.hasWebhookUrl
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {config.hasWebhookUrl ? 'Direct Live Webhook Connected' : 'Server Staging Mode'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Webhook Target URL — Live n8n / Apps Script (HTTPS)
            </label>
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://haatbazar.app.n8n.cloud/webhook/haatbazar-store-events"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
            {urlInput.includes('/webhook-test/') && (
              <p className="text-[11px] text-amber-700 mt-1">
                টিপস: সরাসরি অটোমেটিক সিঙ্কের জন্য লাইভ <code className="font-mono">/webhook/haatbazar-store-events</code> রুট ব্যবহার করুন (টেস্ট রাউট নয়)।
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700">
                HMAC-SHA256 Signing Secret (Apps Script Property: WEBHOOK_SECRET)
              </label>
              <button
                type="button"
                onClick={handleRotateSecret}
                className="text-[11px] font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>নতুন সিক্রেট তৈরি</span>
              </button>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showSecret ? 'text' : 'password'}
                  readOnly
                  value={config.secretPreview}
                  className="w-full pl-3 pr-9 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-mono text-slate-800"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret(!showSecret)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleCopySecret}
                className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>কপি</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ১ম শিট নাম (Sheet 1 — Products)
            </label>
            <input
              type="text"
              value={sheet1Input}
              onChange={(e) => setSheet1Input(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ২য় শিট নাম (Sheet 2 — Orders)
            </label>
            <input
              type="text"
              value={sheet2Input}
              onChange={(e) => setSheet2Input(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            />
          </div>

          <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={autoSyncProductsInput}
              onChange={(e) => setAutoSyncProductsInput(e.target.checked)}
              className="w-4 h-4 accent-[#006B35]"
            />
            <span>অটো-সিঙ্ক: পণ্য আপলোড → Sheet 1</span>
          </label>

          <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={autoSyncOrdersInput}
              onChange={(e) => setAutoSyncOrdersInput(e.target.checked)}
              className="w-4 h-4 accent-[#006B35]"
            />
            <span>অটো-সিঙ্ক: অর্ডার → Sheet 2</span>
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSavingConfig}
            className="px-5 py-2.5 bg-[#006B35] hover:bg-[#005229] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isSavingConfig ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>ওয়েববুক সেটিংস সংরক্ষণ করুন</span>
          </button>
        </div>
      </form>

      {/* Sub-Tabs: Script | Sheet 1 Products | Sheet 2 Orders | Delivery Logs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveSubTab('script')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeSubTab === 'script'
              ? 'bg-[#006B35] text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>ওয়েববুক স্ক্রিপ্ট (Apps Script .gs)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('sheet1')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeSubTab === 'sheet1'
              ? 'bg-[#006B35] text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Sheet 1: {config.sheet1Name} ({sheet1Products.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('sheet2')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeSubTab === 'sheet2'
              ? 'bg-[#006B35] text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Sheet 2: {config.sheet2Name} ({sheet2Orders.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
            activeSubTab === 'logs'
              ? 'bg-[#006B35] text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Terminal className="w-4 h-4" />
          <span>ডেলিভারি লগস ({logs.length})</span>
        </button>
      </div>

      {/* Tab Content 1: Webhook Script Viewer */}
      {activeSubTab === 'script' && (
        <div className="bg-white rounded-3xl p-6 border border-[#E2E8F0] shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-[#17231B]">
                n8n Sheet Routing & Google Apps Script Receiver (haat-bazar-sheets-webhook.gs)
              </h3>
              <p className="text-xs text-slate-500">
                n8n-এ প্রতিটি ইভেন্টের সাথে <code className="bg-slate-100 px-1 rounded">route</code> (<code className="bg-slate-100 px-1 rounded">SHEET_1_PRODUCTS</code> / <code className="bg-slate-100 px-1 rounded">SHEET_2_ORDERS</code>) এবং সরাসরি শিট-রেডি <code className="bg-slate-100 px-1 rounded">sheetRow</code> অবজেক্ট পাঠানো হয়।
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopyScript}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#006B35] border border-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedScript ? 'কপি হয়েছে' : 'স্ক্রিপ্ট কপি'}</span>
              </button>
              <button
                onClick={handleDownloadScript}
                className="px-3.5 py-2 rounded-xl bg-[#006B35] hover:bg-[#005229] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.gs ডাউনলোড</span>
              </button>
            </div>
          </div>

          <pre className="bg-[#0F172A] text-emerald-200 p-4 rounded-2xl text-[11px] font-mono overflow-x-auto max-h-[480px] leading-relaxed">
            {scriptText || '// Loading webhook script...'}
          </pre>
        </div>
      )}

      {/* Tab Content 2: Sheet 1 (Products) */}
      {activeSubTab === 'sheet1' && (
        <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-emerald-50/50 flex items-center justify-between">
            <span className="text-xs font-bold text-[#006B35]">
              Sheet 1 ({config.sheet1Name}) — Product Upload & Discount Events Only
            </span>
            <span className="text-[11px] text-slate-500">{sheet1Products.length} records routed</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Images</th>
                  <th className="py-3 px-4">Regular Price</th>
                  <th className="py-3 px-4">Discount</th>
                  <th className="py-3 px-4">Effective Price</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Event</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sheet1Products.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      এখনো কোনো পণ্য Sheet 1-এ রাউট হয়নি। উপরের "সব পণ্য Sheet 1-এ সিঙ্ক" বাটনে ক্লিক করুন অথবা নতুন পণ্য আপলোড করুন।
                    </td>
                  </tr>
                ) : (
                  sheet1Products.map((entry) => (
                    <tr key={entry.data.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={entry.data.image}
                            alt=""
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                          />
                          <div>
                            <p className="font-bold text-[#17231B]">{entry.data.nameBn || entry.data.name}</p>
                            <p className="text-[10px] font-mono text-slate-400">{entry.data.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono">
                        {entry.data.images?.length || 1} URL(s)
                      </td>
                      <td className="py-3 px-4 font-semibold">৳{entry.data.regularPrice}</td>
                      <td className="py-3 px-4">
                        {entry.data.discountPercentage > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold text-[10px]">
                            -{entry.data.discountPercentage}% (৳{entry.data.discountAmount})
                          </span>
                        ) : (
                          <span className="text-slate-400">0%</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#006B35]">৳{entry.data.effectivePrice}</td>
                      <td className="py-3 px-4">{entry.data.stock}</td>
                      <td className="py-3 px-4 font-mono text-[10px] text-slate-500">{entry.eventType}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab Content 3: Sheet 2 (Orders) */}
      {activeSubTab === 'sheet2' && (
        <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-blue-50/50 flex items-center justify-between">
            <span className="text-xs font-bold text-blue-800">
              Sheet 2 ({config.sheet2Name}) — Customer Order Details Only
            </span>
            <span className="text-[11px] text-slate-500">{sheet2Orders.length} records routed</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Payment / TrxID</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Event</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sheet2Orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      এখনো কোনো অর্ডার Sheet 2-এ রাউট হয়নি। উপরের "সব অর্ডার Sheet 2-এ সিঙ্ক" বাটনে ক্লিক করুন।
                    </td>
                  </tr>
                ) : (
                  sheet2Orders.map((entry) => (
                    <tr key={entry.data.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-bold text-blue-700">{entry.data.id}</td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#17231B]">{entry.data.customer?.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {entry.data.customer?.phone} • {entry.data.customer?.district}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {entry.data.items?.map((i) => `${i.nameBn || i.name} x${i.quantity}`).join(', ')}
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-700">৳{entry.data.totalAmount}</td>
                      <td className="py-3 px-4">
                        <span className="font-semibold">{entry.data.paymentMethod}</span>
                        {entry.data.trxId && (
                          <span className="block font-mono text-[10px] text-purple-700">{entry.data.trxId}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-bold">{entry.data.status}</td>
                      <td className="py-3 px-4 font-mono text-[10px] text-slate-500">{entry.eventType}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab Content 4: Delivery & Audit Logs */}
      {activeSubTab === 'logs' && (
        <div className="bg-white rounded-3xl border border-[#E2E8F0] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <span className="text-xs font-bold text-[#17231B]">
              Webhook Dispatch & Strict Routing Audit Logs
            </span>
            <span className="text-[11px] text-slate-500">Latest {logs.length} events</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4">Target Sheet</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Summary</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      এখনো কোনো ওয়েববুক ইভেন্ট লগ নেই।
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="py-3 px-4 font-bold">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] ${
                            log.route === 'SHEET_1_PRODUCTS'
                              ? 'bg-emerald-50 text-[#006B35]'
                              : log.route === 'SHEET_2_ORDERS'
                                ? 'bg-blue-50 text-blue-800'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {log.targetSheet}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[10px]">{log.eventType}</td>
                      <td className="py-3 px-4 text-slate-700">{log.summary}</td>
                      <td className="py-3 px-4">
                        {log.status === 'delivered' ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Delivered ({log.httpStatus})
                          </span>
                        ) : log.status === 'staged_only' ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Staged (Backend)
                          </span>
                        ) : (
                          <span
                            className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold"
                            title={log.error}
                          >
                            Failed: {log.error || 'Error'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
