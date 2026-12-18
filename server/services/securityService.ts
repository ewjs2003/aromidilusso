import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';

export const securityRouter = Router();

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateBase32Secret(length = 20): string {
  const bytes = crypto.randomBytes(length);
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    output += BASE32_ALPHABET[bytes[i] % 32];
  }
  return output;
}

export function base32ToBuffer(base32: string): Buffer {
  const clean = base32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of clean) {
    const val = BASE32_ALPHABET.indexOf(ch);
    if (val >= 0) bits += val.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

export function generateTotpCode(secret: string, timeStepOffset = 0, nowMs = Date.now()): string {
  const counter = Math.floor(nowMs / 1000 / 30) + timeStepOffset;
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const key = base32ToBuffer(secret);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secret: string, token: string, nowMs = Date.now()): boolean {
  const cleanToken = String(token || '').replace(/\D/g, '');
  if (cleanToken.length !== 6) return false;
  for (const offset of [-1, 0, 1]) {
    if (generateTotpCode(secret, offset, nowMs) === cleanToken) {
      return true;
    }
  }
  return false;
}

securityRouter.post('/2fa/setup', (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 160) : 'cliente@aromidilusso.pe';
  const secret = generateBase32Secret(20);
  const currentCode = generateTotpCode(secret);
  const secretHash = crypto.createHash('sha256').update(secret).digest('hex');
  const recoveryCodes = Array.from({ length: 4 }, () =>
    `${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
  );
  const otpauthUri = `otpauth://totp/AROMI%20DI%20LUSSO:${encodeURIComponent(email)}?secret=${secret}&issuer=AROMI%20DI%20LUSSO&digits=6&period=30`;

  res.status(200).json({
    ok: true,
    service: 'security-2fa-microservice',
    secret,
    secretHash,
    otpauthUri,
    currentCode,
    recoveryCodes,
  });
});

securityRouter.post('/2fa/verify', (req: Request, res: Response) => {
  const { secret, token } = req.body ?? {};
  if (typeof secret !== 'string' || secret.length < 16) {
    res.status(400).json({ ok: false, verified: false, error: 'Clave secreta 2FA inválida.' });
    return;
  }
  const verified = verifyTotpCode(secret, String(token || ''));
  res.status(200).json({
    ok: true,
    service: 'security-2fa-microservice',
    verified,
    secretHash: verified ? crypto.createHash('sha256').update(secret).digest('hex') : null,
  });
});
