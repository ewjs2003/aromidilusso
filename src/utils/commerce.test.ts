import { describe, expect, it } from 'vitest';
import {
  calculateOrderTotals,
  calculateShippingPen,
  formatPen,
  getEffectivePricePen,
  getPromoDiscountPercent,
  luhnValidateCard,
} from './commerce';
import { SEED_PRODUCTS, SEED_PROMOTIONS } from '../data/seedCatalog';
import { generateBase32Secret, generateTotpCode, verifyTotpCode } from '../../server/services/securityService';

describe('AROMI DI LUSSO — Commerce, Variants, Pricing (S/) & 2FA Unit Tests', () => {
  it('formats Peruvian Soles currency accurately', () => {
    expect(formatPen(189)).toBe('S/ 189.00');
    expect(formatPen(1249.5)).toContain('S/');
    expect(formatPen(1249.5)).toContain('1,249.50');
  });

  it('computes promotional discount percentage and effective price accurately', () => {
    expect(getPromoDiscountPercent(200, 150)).toBe(25);
    expect(getPromoDiscountPercent(229, 189)).toBe(17);
    expect(getPromoDiscountPercent(145, 0)).toBe(0);
    expect(getPromoDiscountPercent(145, 160)).toBe(0);
    expect(getEffectivePricePen(229, 189)).toBe(189);
    expect(getEffectivePricePen(145, undefined)).toBe(145);
  });

  it('calculates free shipping above S/ 150 and administrable regional tariffs', () => {
    expect(calculateShippingPen(120, 'Lima')).toBe(15);
    expect(calculateShippingPen(120, 'Arequipa')).toBe(25);
    expect(calculateShippingPen(150, 'Cusco')).toBe(0);
    expect(calculateShippingPen(0, 'Lima')).toBe(0);

    const customZones = [
      { id: 'z1', name: 'Lima Metropolitana', shippingPen: 12, estimatedDays: 1 },
      { id: 'z2', name: 'Tacna', shippingPen: 32, estimatedDays: 4 },
    ];
    expect(calculateShippingPen(120, 'Lima Metropolitana', customZones)).toBe(12);
    expect(calculateShippingPen(120, 'Tacna', customZones)).toBe(32);
    expect(calculateShippingPen(160, 'Tacna', customZones)).toBe(0);
  });

  it('computes order totals using promo prices, variant prices, coupons, and 18% Peru IGV', () => {
    const oud = SEED_PRODUCTS[0]; // Sale S/ 229, Promo S/ 189
    const promo = SEED_PROMOTIONS[0]; // 15% off
    const result = calculateOrderTotals(
      [{ cartKey: oud.id, product: oud, quantity: 2 }],
      'Lima',
      promo
    );

    expect(result.grossSubtotal).toBe(378);
    expect(result.discountPen).toBe(56.7);
    expect(result.subtotalPen).toBe(321.3);
    expect(result.shippingPen).toBe(0); // >= S/ 150
    expect(result.totalPen).toBe(321.3);
    expect(result.igvPen).toBeCloseTo(49.01, 2);
  });

  it('validates bank cards using the Luhn checksum algorithm', () => {
    expect(luhnValidateCard('4532 0151 1283 0366')).toBe(true);
    expect(luhnValidateCard('4532 0151 1283 0367')).toBe(false);
    expect(luhnValidateCard('1234')).toBe(false);
  });

  it('generates and verifies RFC 6238 TOTP 2FA codes accurately', () => {
    const secret = generateBase32Secret(20);
    const fixedTime = 1_760_000_000_000;
    const code = generateTotpCode(secret, 0, fixedTime);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, fixedTime)).toBe(true);
    expect(verifyTotpCode(secret, '000000', fixedTime)).toBe(false);
  });
});
