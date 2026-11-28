import express from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const distPath = path.resolve(__dirname, 'dist');
  const hasDistBuild = fs.existsSync(path.resolve(distPath, 'index.html'));
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Server Health Endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'haat-bazar-server',
      mode: isProduction ? 'production' : 'development',
      port: PORT,
      nodeVersion: process.version,
      hasDistBuild,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Order WhatsApp Auto-Notification Endpoint
  app.post('/api/whatsapp/send-order-notification', async (req, res) => {
    try {
      const { customerPhone, officialWhatsapp, orderId, message } = req.body || {};

      if (!orderId || !message || typeof message !== 'string') {
        return res.status(400).json({
          ok: false,
          error: 'orderId and message are required',
        });
      }

      const rawDigits = String(customerPhone || '').replace(/\D/g, '');
      let normalizedCustomer = '';
      if (rawDigits.length === 11 && rawDigits.startsWith('01')) {
        normalizedCustomer = `88${rawDigits}`;
      } else if (rawDigits.length === 13 && rawDigits.startsWith('8801')) {
        normalizedCustomer = rawDigits;
      }

      const officialDigits = String(officialWhatsapp || '').replace(/\D/g, '');
      const normalizedOfficial =
        officialDigits.length === 11 && officialDigits.startsWith('01')
          ? `88${officialDigits}`
          : officialDigits || '8801700123456';
      const whatsappDeepLink = `https://wa.me/${normalizedOfficial}?text=${encodeURIComponent(message)}`;

      if (!normalizedCustomer) {
        return res.json({
          ok: true,
          deliveredVia: 'in_app_fallback',
          reasonCode: 'INVALID_OR_NON_WHATSAPP_PHONE',
          reasonMessageBn:
            'প্রদত্ত মোবাইল নম্বরটি সঠিক নয় বা এতে হোয়াটসঅ্যাপ অ্যাকাউন্ট পাওয়া যায়নি। তাই অ্যাপের স্ক্রিন নোটিফিকেশনে সম্পূর্ণ অর্ডার ডিটেইলস দেখানো হয়েছে।',
          reasonMessageEn:
            'Customer phone number is invalid or unreachable on WhatsApp. Full order details displayed on screen.',
          whatsappDeepLink,
        });
      }

      const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
      const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

      if (!accessToken || !phoneNumberId) {
        return res.json({
          ok: true,
          deliveredVia: 'in_app_fallback',
          reasonCode: 'WHATSAPP_API_NOT_CONFIGURED',
          reasonMessageBn:
            'হোয়াটসঅ্যাপ অটো-সেন্ড API কনফিগার না থাকায় বা গ্রাহকের নম্বরে হোয়াটসঅ্যাপ সংযোগ না পাওয়ায় অ্যাপ স্ক্রিনে সরাসরি অর্ডার নোটিফিকেশন দেখানো হয়েছে।',
          reasonMessageEn:
            'WhatsApp auto-send API is not configured or number is unreachable; order details displayed directly on screen.',
          recipientPhone: normalizedCustomer,
          whatsappDeepLink,
        });
      }

      const graphRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: normalizedCustomer,
            type: 'text',
            text: { preview_url: false, body: message },
          }),
        }
      );

      const graphData = (await graphRes.json().catch(() => ({}))) as {
        messages?: Array<{ id?: string }>;
        error?: { code?: number; message?: string };
      };

      if (graphRes.ok && graphData?.messages?.[0]?.id) {
        return res.json({
          ok: true,
          deliveredVia: 'whatsapp',
          messageId: graphData.messages[0].id,
          recipientPhone: normalizedCustomer,
          officialWhatsapp: normalizedOfficial,
        });
      }

      const errCode = graphData?.error?.code;
      const isNoWhatsapp = errCode === 131026 || errCode === 131030 || errCode === 131000;
      return res.json({
        ok: true,
        deliveredVia: 'in_app_fallback',
        reasonCode: isNoWhatsapp ? 'NO_WHATSAPP_ACCOUNT' : 'WHATSAPP_DELIVERY_FAILED',
        reasonMessageBn: isNoWhatsapp
          ? 'গ্রাহকের এই মোবাইল নম্বরে সক্রিয় হোয়াটসঅ্যাপ অ্যাকাউন্ট নেই। তাই অ্যাপ স্ক্রিনেই সম্পূর্ণ অর্ডার নোটিফিকেশন দেখানো হয়েছে।'
          : `হোয়াটসঅ্যাপে পাঠানো যায়নি (${graphData?.error?.message || 'গেটওয়ে ত্রুটি'}) — অ্যাপ স্ক্রিনে অর্ডার নোটিফিকেশন দেখানো হয়েছে।`,
        reasonMessageEn: isNoWhatsapp
          ? 'This phone number does not have an active WhatsApp account; order details displayed on screen instead.'
          : `WhatsApp delivery failed (${graphData?.error?.message || 'gateway error'}); displayed on screen instead.`,
        recipientPhone: normalizedCustomer,
        whatsappDeepLink,
      });
    } catch (err) {
      console.error('[WhatsApp Notification Error]:', err);
      return res.json({
        ok: true,
        deliveredVia: 'in_app_fallback',
        reasonCode: 'NETWORK_ERROR',
        reasonMessageBn:
          'সার্ভার থেকে হোয়াটসঅ্যাপ সংযোগ না পাওয়ায় অ্যাপ স্ক্রিনেই সম্পূর্ণ অর্ডার নোটিফিকেশন দেখানো হয়েছে।',
        reasonMessageEn:
          'Unable to reach WhatsApp service; full order notification displayed on screen.',
      });
    }
  });

  // Ensure unmatched /api/* endpoints return JSON 404 rather than HTML SPA fallback
  app.all('/api/*', (req, res) => {
    res.status(404).json({
      ok: false,
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  });

  // --- Vite Middleware in Dev / Static Serving in Production ---
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (hasDistBuild) {
      app.use(
        express.static(distPath, {
          maxAge: '1h',
          setHeaders: (res, filePath) => {
            if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
              res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            }
          },
        })
      );
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(path.resolve(distPath, 'index.html'));
      });
    } else {
      app.get('*', (_req, res) => {
        res.status(503).json({
          ok: false,
          error: 'Production build not found in dist/. Run "npm run build" before starting in production mode.',
        });
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Haat Bazar Server (${isProduction ? 'production' : 'development'}) running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
