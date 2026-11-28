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
