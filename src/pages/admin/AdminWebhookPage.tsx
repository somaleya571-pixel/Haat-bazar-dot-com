import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  Wrench,
  AlertTriangle,
  Server,
  KeyRound,
  Sparkles,
} from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import {
  DEFAULT_LIVE_WEBHOOK_URL,
  DeliveryLogItem,
  RoutedOrderEntry,
  RoutedProductEntry,
  WebhookConfigState,
  WebhookConnectionMode,
  WebhookDiagnostics,
  dispatchWebhookEventsUnified,
  fetchWebhookDashboardState,
  generateManagedWebhookSecret,
  normalizeWebhookUrl,
  saveWebhookConfigUnified,
  testWebhookConnectionUnified,
} from '../../utils/webhookClient';

type TroubleshootIssueId =
  | 'auto_summary'
  | 'workers_static'
  | 'env_secret'
  | 'n8n_route'
  | 'cors_network'
  | 'zero_sheets';

interface IssueGuide {
  id: TroubleshootIssueId;
  label: string;
  severity: 'ok' | 'warning' | 'error';
  cause: string;
  steps: string[];
  actionLabel: string;
}

export const AdminWebhookPage: React.FC = () => {
  const { products, orders, showToast } = useShop();

  const [connectionMode, setConnectionMode] = useState<WebhookConnectionMode>('edge');
  const [config, setConfig] = useState<WebhookConfigState>({
    webhookUrl: DEFAULT_LIVE_WEBHOOK_URL,
    hasWebhookUrl: true,
    secretPreview: '',
    secretSource: 'managed_config',
    sheet1Name: 'Products',
    sheet2Name: 'Orders',
    autoSyncProducts: true,
    autoSyncOrders: true,
    backendApiBaseUrl: '',
  });
  const [diagnostics, setDiagnostics] = useState<WebhookDiagnostics>({
    serverMode: 'production',
    connectionMode: 'edge',
    hasEnvWebhookUrl: true,
    hasEnvSecret: true,
    secretSource: 'managed_config',
    isTestWebhookUrl: false,
    lastError: null,
    lastDeliveryStatus: null,
    backendUrlUsed: '',
  });

  const [urlInput, setUrlInput] = useState(DEFAULT_LIVE_WEBHOOK_URL);
  const [secretInput, setSecretInput] = useState('');
  const [backendUrlInput, setBackendUrlInput] = useState('');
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
  const [copiedEnvSnippet, setCopiedEnvSnippet] = useState(false);

  const [activeSubTab, setActiveSubTab] = useState<'script' | 'sheet1' | 'sheet2' | 'logs'>('script');
  const [selectedIssueId, setSelectedIssueId] = useState<TroubleshootIssueId>('auto_summary');
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isFixingIssue, setIsFixingIssue] = useState(false);
  const [hasInitializedInputs, setHasInitializedInputs] = useState(false);

  const loadWebhookDashboardData = useCallback(
    async (forceSyncInputs = false) => {
      try {
        const snapshot = await fetchWebhookDashboardState(products, orders);
        setConnectionMode(snapshot.connectionMode);
        setConfig(snapshot.config);
        setDiagnostics(snapshot.diagnostics);
        setSheet1Products(snapshot.sheet1Products);
        setSheet2Orders(snapshot.sheet2Orders);
        setLogs(snapshot.logs);
        setScriptText(snapshot.scriptText);

        if (!hasInitializedInputs || forceSyncInputs) {
          setUrlInput(snapshot.config.webhookUrl || DEFAULT_LIVE_WEBHOOK_URL);
          setSecretInput(snapshot.config.secretPreview || '');
          setBackendUrlInput(snapshot.config.backendApiBaseUrl || '');
          setSheet1Input(snapshot.config.sheet1Name || 'Products');
          setSheet2Input(snapshot.config.sheet2Name || 'Orders');
          setAutoSyncProductsInput(Boolean(snapshot.config.autoSyncProducts));
          setAutoSyncOrdersInput(Boolean(snapshot.config.autoSyncOrders));
          setHasInitializedInputs(true);
        }
      } catch {
        // Fallback already handled in webhookClient
      }
    },
    [products, orders, hasInitializedInputs]
  );

  useEffect(() => {
    loadWebhookDashboardData(false);
    const timer = setInterval(() => {
      loadWebhookDashboardData(false);
    }, 10000);
    return () => clearInterval(timer);
  }, [loadWebhookDashboardData]);

  // Live issue detection for the Error & Troubleshooting Dropdown
  const detectedIssues = useMemo(() => {
    const failedLog = logs.find((l) => l.status === 'failed');
    const isTestRoute = urlInput.includes('/webhook-test/');
    const missingSecret = !secretInput.trim() || secretInput.trim().length < 8;
    const isCorsError = Boolean(
      failedLog?.error?.toLowerCase().includes('cors') ||
        failedLog?.error?.toLowerCase().includes('network')
    );
    const hasZeroSheetData =
      (products.length > 0 && sheet1Products.length === 0) ||
      (orders.length > 0 && sheet2Orders.length === 0);

    return {
      failedLog,
      isTestRoute,
      missingSecret,
      isCorsError,
      hasZeroSheetData,
      hasAnyFailure: Boolean(failedLog || isTestRoute || missingSecret || hasZeroSheetData),
    };
  }, [logs, urlInput, secretInput, products.length, sheet1Products.length, orders.length, sheet2Orders.length]);

  const issueGuides: Record<TroubleshootIssueId, IssueGuide> = useMemo(() => {
    const autoSeverity: IssueGuide['severity'] = detectedIssues.failedLog
      ? 'error'
      : detectedIssues.isTestRoute || detectedIssues.missingSecret || detectedIssues.hasZeroSheetData
        ? 'warning'
        : 'ok';

    const autoCause = detectedIssues.failedLog
      ? `সর্বশেষ ডেলিভারিতে ত্রুটি পাওয়া গেছে: "${detectedIssues.failedLog.error || 'Delivery error'}"`
      : detectedIssues.isTestRoute
        ? 'বর্তমান লিঙ্কে "/webhook-test/" যুক্ত আছে, যা প্রোডাকশনে অটো-সিঙ্ক বন্ধ করে দেয়।'
        : detectedIssues.missingSecret
          ? 'ওয়েববুক সিক্রেট কোড এখনো সেট বা সংরক্ষণ করা হয়নি।'
          : detectedIssues.hasZeroSheetData
            ? 'Sheet 1 বা Sheet 2-এ পণ্য/অর্ডার এখনো সিঙ্ক করা হয়নি।'
            : connectionMode === 'edge'
              ? 'অ্যাপটি Static/Workers প্রোডাকশন মোডে Direct Edge Sync দিয়ে সচল আছে (সার্ভার ত্রুটি নেই)।'
              : 'Node প্রোডাকশন সার্ভার ও ওয়েববুক রাউটিং সম্পূর্ণ সচল আছে।';

    return {
      auto_summary: {
        id: 'auto_summary',
        label: detectedIssues.hasAnyFailure
          ? '⚠️ [সনাক্তকৃত সমস্যা] স্বয়ংক্রিয় ডায়াগনস্টিক রিপোর্ট দেখুন'
          : '✅ [সব সচল] বর্তমান সিস্টেম ও প্রোডাকশন অবস্থা',
        severity: autoSeverity,
        cause: autoCause,
        steps: [
          '১) যদি Workers/Static হোস্টিংয়ে থাকেন, Direct Edge Sync স্বয়ংক্রিয়ভাবে n8n ওয়েববুকে ডেটা পাঠাবে।',
          '২) লাইভ URL (/webhook/haatbazar-store-events) এবং ম্যানেজড সিক্রেট উভয়ই সংরক্ষিত আছে কিনা যাচাই করুন।',
          '৩) নিচের অটো-ফিক্স বাটনে ক্লিক করলে সিক্রেট, লাইভ URL, ও পিং টেস্ট একসাথে সমাধান হবে।',
        ],
        actionLabel: 'সব সেটিংস যাচাই ও ১-ক্লিক অটো-ফিক্স করুন',
      },
      workers_static: {
        id: 'workers_static',
        label: '১. সার্ভার কানেকশন হচ্ছে না (Workers / Static হোস্টিংয়ে /api নেই)',
        severity: connectionMode === 'edge' ? 'warning' : 'ok',
        cause:
          'Cloudflare Workers (*.workers.dev) শুধুমাত্র স্ট্যাটিক dist/ ফাইল হোস্ট করে, তাই সেখানে Node /api সার্ভার থাকে না।',
        steps: [
          'সমাধান A (স্বয়ংক্রিয়): আমাদের Direct Production Edge Sync এখন /api ছাড়াই সরাসরি n8n ওয়েববুক ও Firestore-এ সিঙ্ক করে।',
          'সমাধান B (ঐচ্ছিক): আপনার নিজস্ব Node প্রোডাকশন সার্ভার URL (যেমন: https://your-node-server.run.app) নিচের "Remote Node Server URL" বক্সে বসিয়ে সেভ করুন।',
        ],
        actionLabel: 'Direct Edge মোড সক্রিয় করে সংযোগ টেস্ট করুন',
      },
      env_secret: {
        id: 'env_secret',
        label: '২. এনভায়রনমেন্ট ভেরিয়েবল ও ওয়েববুক সিক্রেট কোড সমস্যা',
        severity: detectedIssues.missingSecret ? 'error' : 'ok',
        cause:
          'প্রোডাকশনে .env ফাইল যুক্ত না থাকলে বা OWNER_WEBHOOK_SECRET না বসালে সিক্রেট খালি থাকতে পারে।',
        steps: [
          '১) এখন আপনাকে আলাদা .env খুঁজতে হবে না — এখান থেকেই Webhook Secret Code ম্যানেজ ও সেভ করা যায়।',
          '২) নিচের বাটনে ক্লিক করলে একটি সুরক্ষিত সিক্রেট কোড স্বয়ংক্রিয়ভাবে তৈরি হয়ে ক্লাউড ডেটাবেজ ও সার্ভারে সেট হয়ে যাবে।',
          '৩) Google Apps Script বা n8n-এ প্রয়োজন হলে কপি বাটন দিয়ে এই একই সিক্রেট কোড বসিয়ে নিন।',
        ],
        actionLabel: 'নতুন সুরক্ষিত সিক্রেট কোড তৈরি ও সেভ করুন',
      },
      n8n_route: {
        id: 'n8n_route',
        label: '৩. n8n ওয়েববুক সিঙ্ক হচ্ছে না (/webhook-test/ বা 404 ত্রুটি)',
        severity: detectedIssues.isTestRoute ? 'error' : 'ok',
        cause:
          'n8n-এ "/webhook-test/" লিঙ্ক শুধু "Listen for test event" চাপলে ১ বারের জন্য কাজ করে; এবং ওয়ার্কফ্লো Active না থাকলে 404 দেয়।',
        steps: [
          '১) ওয়েববুক লিঙ্কটি অবশ্যই লাইভ প্রোডাকশন রুট "/webhook/haatbazar-store-events" হতে হবে।',
          '২) আপনার n8n ড্যাশবোর্ডে গিয়ে ওয়ার্কফ্লো-এর উপরের ডানদিকের "Active / Publish" সুইচটি চালু (সবুজ) করুন।',
          '৩) নিচের বাটনে ক্লিক করে অটোমেটিক লাইভ রুট সেট ও টেস্ট পিং পাঠান।',
        ],
        actionLabel: 'লাইভ n8n রুট সেট ও সংযোগ টেস্ট করুন',
      },
      cors_network: {
        id: 'cors_network',
        label: '৪. ব্রাউজার CORS বা নেটওয়ার্ক ব্লক ত্রুটি',
        severity: detectedIssues.isCorsError ? 'error' : 'ok',
        cause:
          'Workers বা ব্রাউজার থেকে সরাসরি অন্য ডোমেইনের ওয়েববুকে ডেটা পাঠালে n8n Webhook নোডে CORS অনুমোদন না থাকলে ব্রাউজার রিকোয়েস্ট আটকে দিতে পারে।',
        steps: [
          '১) n8n-এর Webhook নোড খুলে Options → Allowed Origins (CORS) এ `*` সেট করে ওয়ার্কফ্লো সেভ/অ্যাক্টিভ করুন।',
          '২) অথবা কনফিগারেশনে "Remote Node Server URL" হিসেবে আপনার সচল Node সার্ভারের লিঙ্ক বসান (সার্ভার-টু-সার্ভার সিঙ্কে CORS বাধা থাকে না)।',
        ],
        actionLabel: 'CORS-সহজ মোডে টেস্ট পিং পাঠান',
      },
      zero_sheets: {
        id: 'zero_sheets',
        label: '৫. Sheet 1 বা Sheet 2-এ ডেটা 0 দেখাচ্ছে (সিঙ্ক হয়নি)',
        severity: detectedIssues.hasZeroSheetData ? 'warning' : 'ok',
        cause:
          'সার্ভার রিস্টার্ট বা প্রথমবার প্রোডাকশনে রিলিজের পর সব পণ্য ও অর্ডার সরাসরি Sheet 1 ও Sheet 2-এ পুশ করা হয়নি।',
        steps: [
          '১) নিচের বাটনে ক্লিক করলে ডাটাবেজের সব পণ্য সরাসরি Sheet 1 (Products) ও সব অর্ডার সরাসরি Sheet 2 (Orders)-এ সিঙ্ক হবে।',
          '২) এরপর থেকে নতুন পণ্য বা অর্ডার সেভ করা মাত্রই স্বয়ংক্রিয়ভাবে সিঙ্ক চলতে থাকবে।',
        ],
        actionLabel: `সব পণ্য (${products.length}) ও অর্ডার (${orders.length}) এখনই সিঙ্ক করুন`,
      },
    };
  }, [detectedIssues, connectionMode, products.length, orders.length]);

  const activeIssueGuide = issueGuides[selectedIssueId];

  const handleSaveConfig = async (e?: React.FormEvent, overrides?: Partial<{
    webhookUrl: string;
    webhookSecret: string;
    backendApiBaseUrl: string;
  }>) => {
    if (e) e.preventDefault();
    setIsSavingConfig(true);
    try {
      const nextUrl = (overrides?.webhookUrl ?? urlInput).trim();
      const nextSecret = (overrides?.webhookSecret ?? secretInput).trim();
      const nextBackendUrl = (overrides?.backendApiBaseUrl ?? backendUrlInput).trim();

      const res = await saveWebhookConfigUnified({
        webhookUrl: nextUrl,
        webhookSecret: nextSecret || undefined,
        sheet1Name: sheet1Input.trim() || 'Products',
        sheet2Name: sheet2Input.trim() || 'Orders',
        autoSyncProducts: autoSyncProductsInput,
        autoSyncOrders: autoSyncOrdersInput,
        backendApiBaseUrl: nextBackendUrl,
      });

      if (!res.ok || !res.config) {
        showToast(res.error || 'কনফিগারেশন সেভ করা যায়নি');
        return;
      }

      setConfig(res.config);
      setConnectionMode(res.connectionMode);
      setUrlInput(res.config.webhookUrl);
      setSecretInput(res.config.secretPreview);
      await loadWebhookDashboardData(true);
      showToast('প্রোডাকশন ওয়েববুক, সিক্রেট ও শিট রাউটিং সংরক্ষিত হয়েছে');
    } catch {
      showToast('কনফিগারেশন সংরক্ষণে ত্রুটি হয়েছে');
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleGenerateAndApplySecret = async () => {
    const freshSecret = generateManagedWebhookSecret();
    setSecretInput(freshSecret);
    await handleSaveConfig(undefined, { webhookSecret: freshSecret });
    showToast('নতুন Webhook সিক্রেট কোড তৈরি ও সেট করা হয়েছে');
  };

  const handleSyncProductsToSheet1 = async () => {
    if (products.length === 0) return;
    setIsSyncing(true);
    try {
      const events = products.slice(0, 100).map((product) => ({
        eventType: 'product.uploaded',
        product,
      }));
      const res = await dispatchWebhookEventsUnified(events, { force: true });
      await loadWebhookDashboardData(false);
      if (res.ok) {
        showToast(`${res.processed}টি পণ্য Sheet 1 (${config.sheet1Name})-এ সফলভাবে সিঙ্ক হয়েছে`);
      } else {
        showToast(res.error ? `Sheet 1 সিঙ্ক সতর্কতা: ${res.error}` : 'পণ্য সিঙ্ক ব্যর্থ হয়েছে');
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
      const res = await dispatchWebhookEventsUnified(events, { force: true });
      await loadWebhookDashboardData(false);
      if (res.ok) {
        showToast(`${res.processed}টি অর্ডার Sheet 2 (${config.sheet2Name})-এ সফলভাবে সিঙ্ক হয়েছে`);
      } else {
        showToast(res.error ? `Sheet 2 সিঙ্ক সতর্কতা: ${res.error}` : 'অর্ডার সিঙ্ক ব্যর্থ হয়েছে');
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
      const res = await testWebhookConnectionUnified();
      await loadWebhookDashboardData(false);
      const status = res.log?.status;
      if (status === 'delivered') {
        showToast(
          res.connectionMode === 'server'
            ? 'Node সার্ভার থেকে n8n কানেকশন সচল! Sheet 1 ও Sheet 2 প্রস্তুত।'
            : 'Direct Edge মোড থেকে n8n কানেকশন সচল! Sheet 1 ও Sheet 2 প্রস্তুত।'
        );
      } else if (status === 'staged_only') {
        showToast('ওয়েববুক URL যোগ করা হয়নি');
      } else {
        showToast(`সিঙ্ক ত্রুটি: ${res.log?.error || 'Check n8n workflow Active status'}`);
      }
    } catch {
      showToast('কানেকশন যাচাইয়ে সমস্যা হয়েছে');
    } finally {
      setIsTesting(false);
    }
  };

  const handleAutoFixSelectedIssue = async () => {
    setIsFixingIssue(true);
    try {
      if (selectedIssueId === 'env_secret') {
        await handleGenerateAndApplySecret();
        return;
      }

      if (selectedIssueId === 'n8n_route') {
        const fixedUrl = urlInput.includes('/webhook-test/')
          ? normalizeWebhookUrl(urlInput, true)
          : urlInput.trim() || DEFAULT_LIVE_WEBHOOK_URL;
        setUrlInput(fixedUrl);
        await handleSaveConfig(undefined, { webhookUrl: fixedUrl });
        await handleTestPing();
        return;
      }

      if (selectedIssueId === 'zero_sheets') {
        if (products.length > 0) {
          await dispatchWebhookEventsUnified(
            products.slice(0, 100).map((product) => ({ eventType: 'product.uploaded', product })),
            { force: true }
          );
        }
        if (orders.length > 0) {
          await dispatchWebhookEventsUnified(
            orders.slice(0, 100).map((order) => ({ eventType: 'order.created', order })),
            { force: true }
          );
        }
        await loadWebhookDashboardData(false);
        showToast('সব পণ্য (Sheet 1) ও অর্ডার (Sheet 2) সিঙ্ক করা হয়েছে');
        return;
      }

      if (selectedIssueId === 'workers_static' || selectedIssueId === 'cors_network') {
        await handleSaveConfig();
        await handleTestPing();
        return;
      }

      // auto_summary: comprehensive 1-click fix
      const fixedUrl = urlInput.includes('/webhook-test/')
        ? normalizeWebhookUrl(urlInput, true)
        : urlInput.trim() || DEFAULT_LIVE_WEBHOOK_URL;
      const ensuredSecret =
        secretInput.trim().length >= 8 ? secretInput.trim() : generateManagedWebhookSecret();

      setUrlInput(fixedUrl);
      setSecretInput(ensuredSecret);
      await saveWebhookConfigUnified({
        webhookUrl: fixedUrl,
        webhookSecret: ensuredSecret,
        sheet1Name: sheet1Input.trim() || 'Products',
        sheet2Name: sheet2Input.trim() || 'Orders',
        autoSyncProducts: true,
        autoSyncOrders: true,
        backendApiBaseUrl: backendUrlInput.trim(),
      });

      const pingRes = await testWebhookConnectionUnified();
      if (products.length > 0) {
        await dispatchWebhookEventsUnified(
          products.slice(0, 100).map((product) => ({ eventType: 'product.uploaded', product })),
          { force: true }
        );
      }
      if (orders.length > 0) {
        await dispatchWebhookEventsUnified(
          orders.slice(0, 100).map((order) => ({ eventType: 'order.created', order })),
          { force: true }
        );
      }

      await loadWebhookDashboardData(true);
      if (pingRes.log?.status === 'delivered') {
        showToast('সব সমস্যা সমাধান ও লাইভ n8n প্রোডাকশন সিঙ্ক চালু হয়েছে!');
      } else {
        showToast(
          `সেটিংস ও সিক্রেট সেভ হয়েছে! n8n রেসপন্স: ${pingRes.log?.error || 'Workflow Active আছে কিনা দেখুন'}`
        );
      }
    } finally {
      setIsFixingIssue(false);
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
    const val = secretInput || config.secretPreview;
    if (!val) return;
    await navigator.clipboard.writeText(val);
    setCopiedSecret(true);
    showToast('Webhook Secret Code কপি হয়েছে');
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const envSnippet = `NODE_ENV=production\nPORT=3000\nOWNER_WEBHOOK_URL=${urlInput || DEFAULT_LIVE_WEBHOOK_URL}\nOWNER_WEBHOOK_SECRET=${secretInput || config.secretPreview}\nOWNER_WEBHOOK_SHEET1_NAME=${sheet1Input || 'Products'}\nOWNER_WEBHOOK_SHEET2_NAME=${sheet2Input || 'Orders'}`;

  const handleCopyEnvSnippet = async () => {
    await navigator.clipboard.writeText(envSnippet);
    setCopiedEnvSnippet(true);
    showToast('.env ভেরিয়েবল কনফিগারেশন কপি হয়েছে');
    setTimeout(() => setCopiedEnvSnippet(false), 2000);
  };

  return (
    <div className="space-y-6 viewport-padding-safe pb-28 sm:pb-12">
      {/* Header */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2E8F0] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-[#17231B] flex items-center gap-2">
              <Webhook className="w-6 h-6 text-[#006B35]" />
              <span>ওয়েববুক স্ক্রিপ্ট ও গুগল শিট রাউটিং</span>
            </h1>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                connectionMode === 'server'
                  ? 'bg-emerald-100 text-[#006B35]'
                  : 'bg-teal-100 text-teal-800'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {connectionMode === 'server'
                ? 'Production Node Server Connected'
                : 'Production Direct Edge Sync Active'}
            </span>
          </div>
          <p className="text-xs text-[#64748B]">
            পণ্য যুক্ত বা আপডেট সেভ করার সাথে সাথে সরাসরি n8n দিয়ে প্রথম শিট ({config.sheet1Name}) এবং সকল অর্ডার → দ্বিতীয় শিট ({config.sheet2Name})-এ তাৎক্ষণিক অটো-সিঙ্ক হয় (Node সার্ভার এবং Workers উভয় হোস্টিংয়ে সচল)।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => loadWebhookDashboardData(false)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>রিফ্রেশ</span>
          </button>
        </div>
      </div>

      {/* Dedicated Error & Troubleshooting Dropdown Card */}
      <div
        className={`rounded-3xl p-5 sm:p-6 border shadow-xs space-y-4 ${
          activeIssueGuide.severity === 'error'
            ? 'bg-rose-50/70 border-rose-200'
            : activeIssueGuide.severity === 'warning'
              ? 'bg-amber-50/70 border-amber-200'
              : 'bg-emerald-50/50 border-emerald-200'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div
              className={`p-2 rounded-xl shrink-0 ${
                activeIssueGuide.severity === 'error'
                  ? 'bg-rose-100 text-rose-700'
                  : activeIssueGuide.severity === 'warning'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-[#006B35]'
              }`}
            >
              {activeIssueGuide.severity === 'ok' ? (
                <Wrench className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#17231B]">
                ত্রুটি নির্ণয় ও ১-ক্লিক সমাধান কেন্দ্র (Troubleshooting Dropdown)
              </h2>
              <p className="text-xs text-slate-600">
                কোনো সার্ভার, এনভায়রনমেন্ট ভেরিয়েবল, সিক্রেট, CORS বা সিঙ্ক সমস্যা থাকলে নিচের ড্রপডাউন থেকে নির্বাচন করে সরাসরি সমাধান করুন।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
              Mode: {diagnostics.serverMode === 'production_edge' ? 'Workers / Edge' : diagnostics.serverMode}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
              Secret: {secretInput ? 'Active' : 'Missing'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 space-y-2">
            <label
              htmlFor="webhook-troubleshoot-select"
              className="block text-xs font-bold text-slate-700"
            >
              সমস্যা বা ত্রুটির ধরন নির্বাচন করুন:
            </label>
            <select
              id="webhook-troubleshoot-select"
              value={selectedIssueId}
              onChange={(e) => setSelectedIssueId(e.target.value as TroubleshootIssueId)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-[#17231B] focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            >
              <option value="auto_summary">{issueGuides.auto_summary.label}</option>
              <option value="workers_static">{issueGuides.workers_static.label}</option>
              <option value="env_secret">{issueGuides.env_secret.label}</option>
              <option value="n8n_route">{issueGuides.n8n_route.label}</option>
              <option value="cors_network">{issueGuides.cors_network.label}</option>
              <option value="zero_sheets">{issueGuides.zero_sheets.label}</option>
            </select>

            <button
              type="button"
              onClick={handleAutoFixSelectedIssue}
              disabled={isFixingIssue}
              className="w-full py-2.5 px-4 bg-[#006B35] hover:bg-[#005229] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isFixingIssue ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{activeIssueGuide.actionLabel}</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl p-4 border border-slate-200 space-y-2">
            <p className="text-xs font-bold text-[#17231B]">
              সমস্যার কারণ:{' '}
              <span className="font-normal text-slate-700">{activeIssueGuide.cause}</span>
            </p>
            <ul className="space-y-1 text-[11px] text-slate-600 list-none">
              {activeIssueGuide.steps.map((step, idx) => (
                <li key={idx} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ul>
          </div>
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
              PRODUCTION READY
            </span>
            <span className="text-[11px] font-mono text-emerald-300">
              {connectionMode === 'server' ? 'NODE + FIRESTORE' : 'EDGE + FIRESTORE'}
            </span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-white">
              পণ্য সেভ করা মাত্রই সরাসরি n8n → Google Sheets সিঙ্ক
            </h3>
            <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
              সার্ভার ও ক্লাউড ডুয়াল-মোডে সংযুক্ত। Node সার্ভার না থাকলেও সরাসরি n8n প্রোডাকশন ওয়েববুকে তাৎক্ষণিক ডেটা পৌঁছে যায়।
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

      {/* Webhook Target, Managed Secret & Environment Configuration */}
      <form
        onSubmit={(e) => handleSaveConfig(e)}
        className="bg-white rounded-3xl p-6 border border-[#E2E8F0] shadow-xs space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#17231B] flex items-center gap-2">
              <Terminal className="w-4 h-4 text-[#006B35]" />
              <span>ওয়েববুক এন্ডপয়েন্ট, সিক্রেট কোড ও প্রোডাকশন এনভায়রনমেন্ট ম্যানেজমেন্ট</span>
            </h2>
            <p className="text-xs text-slate-500">
              এখান থেকেই সরাসরি লাইভ n8n Webhook URL এবং Webhook Secret Code ম্যানেজ ও সেভ করতে পারবেন।
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
              config.hasWebhookUrl
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {config.hasWebhookUrl ? 'Live Webhook Configured' : 'Needs Webhook URL'}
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
              placeholder={DEFAULT_LIVE_WEBHOOK_URL}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#006B35]"
            />
            {urlInput.includes('/webhook-test/') && (
              <p className="text-[11px] text-amber-700 mt-1">
                টিপস: সরাসরি অটোমেটিক সিঙ্কের জন্য লাইভ <code className="font-mono">/webhook/haatbazar-store-events</code> রুট ব্যবহার করুন।
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#006B35]" />
                <span>Webhook Secret Code (HMAC-SHA256)</span>
              </label>
              <button
                type="button"
                onClick={handleGenerateAndApplySecret}
                className="text-[11px] font-bold text-[#006B35] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>স্বয়ংক্রিয় সিক্রেট তৈরি ও সেট</span>
              </button>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  placeholder="কমপক্ষে ৮ অক্ষরের সিক্রেট কোড লিখুন বা অটো তৈরি করুন"
                  className="w-full pl-3 pr-9 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#006B35]"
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
            <p className="text-[11px] text-slate-500 mt-1">
              উৎস:{' '}
              <span className="font-semibold text-[#006B35]">
                {config.secretSource === 'environment_variable'
                  ? 'Environment Variable (OWNER_WEBHOOK_SECRET)'
                  : 'Admin ও Cloud Database-এ সংরক্ষিত (স্বয়ংক্রিয়)'}
              </span>
            </p>
          </div>
        </div>

        {/* Optional Remote Node Backend URL + Env Var Helper */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-slate-700" />
              <span className="text-xs font-bold text-slate-800">
                প্রোডাকশন সার্ভার ও এনভায়রনমেন্ট ভেরিয়েবল কনফিগারেশন
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyEnvSnippet}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer self-start sm:self-auto"
            >
              {copiedEnvSnippet ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>.env ভেরিয়েবল কপি</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Remote Node Backend URL (ঐচ্ছিক — Workers থেকে আলাদা Node সার্ভারে যুক্ত করতে)
              </label>
              <input
                type="url"
                value={backendUrlInput}
                onChange={(e) => setBackendUrlInput(e.target.value)}
                placeholder="ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে Direct Edge মোডে চলবে"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
              />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-600 mb-1">
                সক্রিয় এনভায়রনমেন্ট ভেরিয়েবল প্রিভিউ (Node সার্ভার / Hosting Secrets):
              </p>
              <pre className="bg-[#0F172A] text-emerald-200 px-3 py-2 rounded-xl text-[10px] font-mono overflow-x-auto leading-relaxed">
                {`OWNER_WEBHOOK_URL=${urlInput || DEFAULT_LIVE_WEBHOOK_URL}\nOWNER_WEBHOOK_SECRET=${showSecret ? (secretInput || config.secretPreview) : '••••••••••••'}`}
              </pre>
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
            <span>ওয়েববুক ও সিক্রেট সেটিংস সংরক্ষণ করুন</span>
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
                            Staged ({connectionMode === 'edge' ? 'Edge' : 'Backend'})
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
