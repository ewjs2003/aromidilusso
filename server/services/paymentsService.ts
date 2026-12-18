import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';

export const paymentsRouter = Router();

export function luhnCheck(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

paymentsRouter.post('/authorize', (req: Request, res: Response) => {
  const {
    method,
    bank,
    amountPen,
    cardNumber,
    cardExpiry,
    cardCvv,
    approvalCode,
    operationNumber,
    securityCode,
    transferCode,
    cashTenderedPen,
  } = req.body ?? {};

  if (typeof amountPen !== 'number' || !Number.isFinite(amountPen) || amountPen <= 0 || amountPen > 60000) {
    res.status(400).json({ ok: false, error: 'Monto en Soles inválido para autorización bancaria.' });
    return;
  }

  const allowedMethods = ['Tarjeta Bancaria', 'Yape / Plin', 'Transferencia BCP/BBVA', 'Pago en Efectivo'];
  if (!allowedMethods.includes(method)) {
    res.status(400).json({ ok: false, error: 'Método de pago no soportado.' });
    return;
  }

  let last4 = '0000';
  let resolvedBank = typeof bank === 'string' && bank.trim().length >= 2 ? bank.trim().slice(0, 80) : 'Banco de Crédito del Perú (BCP)';
  let validatedOperationNumber: string | undefined;
  let validatedSecurityCode: string | undefined;

  if (method === 'Tarjeta Bancaria') {
    const cleanCard = String(cardNumber || '').replace(/\D/g, '');
    if (!luhnCheck(cleanCard)) {
      res.status(422).json({ ok: false, error: 'El número de tarjeta no superó la validación bancaria (Luhn).' });
      return;
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(String(cardExpiry || ''))) {
      res.status(422).json({ ok: false, error: 'Fecha de vencimiento inválida (use MM/AA).' });
      return;
    }
    if (!/^\d{3,4}$/.test(String(cardCvv || ''))) {
      res.status(422).json({ ok: false, error: 'Código de seguridad CVV inválido.' });
      return;
    }
    last4 = cleanCard.slice(-4);
  } else if (method === 'Yape / Plin') {
    const rawOp = String(operationNumber ?? approvalCode ?? '').trim();
    const rawSec = String(securityCode ?? '').trim();
    if (!/^\d{1,8}$/.test(rawOp)) {
      res.status(422).json({ ok: false, error: 'Ingrese un Nro. de operación válido (hasta 8 dígitos numéricos).' });
      return;
    }
    if (!/^\d{1,4}$/.test(rawSec)) {
      res.status(422).json({ ok: false, error: 'Ingrese un Código de Seguridad válido (hasta 4 dígitos numéricos).' });
      return;
    }
    validatedOperationNumber = rawOp;
    validatedSecurityCode = rawSec;
    resolvedBank = bank === 'Plin' ? 'Plin Interbancario' : 'Yape BCP';
    last4 = `YP-${rawOp.slice(-4)}`;
  } else if (method === 'Transferencia BCP/BBVA') {
    const cleanRef = String(transferCode || '').trim();
    if (cleanRef.length < 6 || cleanRef.length > 24) {
      res.status(422).json({ ok: false, error: 'Ingrese un número de operación interbancaria válido (6 a 24 caracteres).' });
      return;
    }
    last4 = cleanRef.slice(-4).toUpperCase();
  } else if (method === 'Pago en Efectivo') {
    const tendered = Number(cashTenderedPen || 0);
    if (tendered > 0 && tendered < amountPen) {
      res.status(422).json({ ok: false, error: 'El monto en efectivo indicado no puede ser menor al total del pedido.' });
      return;
    }
    resolvedBank = 'Pago Contra Entrega (Efectivo)';
    last4 = tendered > 0 ? `PAGA-S/${Math.round(tendered)}`.slice(0, 16) : 'MONTO-EXACTO';
  }

  const prefix = method === 'Pago en Efectivo' ? 'EFEC' : 'TXN';
  const transactionRef = `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  res.status(200).json({
    ok: true,
    service: 'payments-microservice',
    authorized: true,
    currency: 'PEN',
    amountPen: Number(amountPen.toFixed(2)),
    paymentMethod: method,
    paymentBank: resolvedBank,
    paymentLast4: last4,
    yapeOperationNumber: validatedOperationNumber,
    paymentSecurityCode: validatedSecurityCode,
    transactionRef,
    authorizedAt: new Date().toISOString(),
  });
});
