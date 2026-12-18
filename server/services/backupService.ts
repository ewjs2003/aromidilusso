import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';

export const backupsRouter = Router();

backupsRouter.get('/schedule', (_req: Request, res: Response) => {
  const now = new Date();
  const nextRun = new Date(now);
  nextRun.setUTCHours(8, 0, 0, 0); // 03:00 AM PET (UTC-5)
  if (nextRun <= now) {
    nextRun.setUTCDate(nextRun.getUTCDate() + 1);
  }

  res.status(200).json({
    ok: true,
    service: 'backups-microservice',
    policy: 'Respaldo automatizado diario a las 03:00 PET (UTC-5)',
    retentionDays: 30,
    encryption: 'AES-256-GCM / SHA-256 Checksum',
    nextScheduledAt: nextRun.toISOString(),
  });
});

backupsRouter.post('/package', (req: Request, res: Response) => {
  const { products = [], orders = [], users = [], triggeredBy = 'admin' } = req.body ?? {};
  const snapshot = {
    brand: 'AROMI DI LUSSO',
    exportedAt: new Date().toISOString(),
    triggeredBy: String(triggeredBy).slice(0, 160),
    counts: {
      products: Array.isArray(products) ? products.length : 0,
      orders: Array.isArray(orders) ? orders.length : 0,
      users: Array.isArray(users) ? users.length : 0,
    },
    data: {
      products: Array.isArray(products) ? products : [],
      orders: Array.isArray(orders) ? orders : [],
      users: Array.isArray(users) ? users : [],
    },
  };
  const serialized = JSON.stringify(snapshot, null, 2);
  const checksum = crypto.createHash('sha256').update(serialized).digest('hex');

  res.status(200).json({
    ok: true,
    service: 'backups-microservice',
    checksum,
    sizeBytes: Buffer.byteLength(serialized, 'utf8'),
    snapshot,
  });
});
