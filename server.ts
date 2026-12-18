import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { paymentsRouter } from './server/services/paymentsService.ts';
import { shipmentsRouter } from './server/services/shipmentsService.ts';
import { securityRouter } from './server/services/securityService.ts';
import { backupsRouter } from './server/services/backupService.ts';
import { complaintsRouter } from './server/services/complaintsService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApiGateway() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // RESTful API v1 Microservice Routers
  app.get('/api/v1/health', (_req, res) => {
    res.status(200).json({
      ok: true,
      brand: 'AROMI DI LUSSO',
      architecture: 'modular-microservices-gateway',
      services: ['payments', 'shipments', 'security-2fa', 'backups', 'complaints'],
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/payments', paymentsRouter);
  app.use('/api/v1/shipments', shipmentsRouter);
  app.use('/api/v1/security', securityRouter);
  app.use('/api/v1/backups', backupsRouter);
  app.use('/api/v1/complaints', complaintsRouter);

  return app;
}

async function startServer() {
  const app = createApiGateway();
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // When HMR/WS are disabled in middleware mode, replace Vite 8's WebSocket
    // transport with a silent no-op transport so /@vite/client neither opens a
    // failing WebSocket nor throws SendBeforeConnectError when plugins call hot.send().
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed?.code) {
          return next();
        }
        const safeCode = transformed.code.replace(
          /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
          'const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });'
        );
        res.status(200).type('application/javascript').send(safeCode);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AROMI DI LUSSO Gateway listening on http://0.0.0.0:${PORT}`);
  });
}

// Start server only when executed directly (allows importing createApiGateway in tests)
const isDirectExecution = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('Failed to start AROMI DI LUSSO server:', err);
    process.exit(1);
  });
}
