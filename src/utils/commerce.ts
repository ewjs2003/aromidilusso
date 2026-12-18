import type {
  CartItem,
  OrderStatus,
  Product,
  ProductVariant,
  Promotion,
  ShippingZone,
} from '../types';

export const IGV_RATE = 0.18;
export const FREE_SHIPPING_PEN = 150;

export function formatPen(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `S/ ${safe.toLocaleString('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getPromoDiscountPercent(pricePen: number, promoPricePen?: number): number {
  if (!promoPricePen || promoPricePen <= 0 || pricePen <= 0 || promoPricePen >= pricePen) {
    return 0;
  }
  return Math.round(((pricePen - promoPricePen) / pricePen) * 100);
}

export function getEffectivePricePen(pricePen: number, promoPricePen?: number): number {
  if (promoPricePen && promoPricePen > 0 && promoPricePen < pricePen) {
    return promoPricePen;
  }
  return pricePen;
}

export function getProductImages(product: Product): string[] {
  const list = Array.isArray(product.images) ? product.images.filter((u) => typeof u === 'string' && u.trim().length > 0) : [];
  if (list.length > 0) return list.slice(0, 3);
  return product.imageUrl ? [product.imageUrl] : [];
}

export function getDefaultVariant(product: Product): ProductVariant | undefined {
  if (!product.variants || product.variants.length === 0) return undefined;
  return product.variants.find((v) => v.stock > 0) || product.variants[0];
}

export function getCartItemUnitPrice(item: CartItem): number {
  if (item.variant) {
    return getEffectivePricePen(item.variant.pricePen, item.variant.promoPricePen);
  }
  return getEffectivePricePen(item.product.pricePen, item.product.promoPricePen);
}

export function getCartItemKey(productId: string, variantId?: string): string {
  return variantId ? `${productId}::${variantId}` : productId;
}

export function findShippingZone(
  city: string,
  shippingZones?: ShippingZone[]
): ShippingZone | undefined {
  if (!Array.isArray(shippingZones) || shippingZones.length === 0) return undefined;
  const normalized = city.trim().toLowerCase();
  if (!normalized) return shippingZones[0];
  return (
    shippingZones.find((z) => z.name.trim().toLowerCase() === normalized) ||
    shippingZones.find(
      (z) =>
        z.name.trim().toLowerCase().includes(normalized) ||
        normalized.includes(z.name.trim().toLowerCase())
    )
  );
}

export function calculateShippingPen(
  subtotalAfterDiscount: number,
  city: string,
  shippingZones?: ShippingZone[]
): number {
  if (subtotalAfterDiscount <= 0) return 0;
  if (subtotalAfterDiscount >= FREE_SHIPPING_PEN) return 0;
  const matched = findShippingZone(city, shippingZones);
  if (matched) {
    return Math.max(0, Number(matched.shippingPen) || 0);
  }
  const normalized = city.trim().toLowerCase();
  const isLima = normalized.includes('lima') || normalized.includes('callao');
  return isLima ? 15 : 25;
}

export function calculateOrderTotals(
  items: CartItem[],
  city: string,
  promo?: Promotion | null,
  shippingZones?: ShippingZone[]
) {
  const grossSubtotal = items.reduce(
    (sum, item) => sum + getCartItemUnitPrice(item) * item.quantity,
    0
  );
  const discountRate = promo && promo.active ? Math.min(Math.max(promo.discountPercent, 0), 80) / 100 : 0;
  const discountPen = Number((grossSubtotal * discountRate).toFixed(2));
  const subtotalPen = Number(Math.max(0, grossSubtotal - discountPen).toFixed(2));
  // Prices in Peru include 18% IGV; separate base + IGV clearly for Boleta/Factura
  const igvPen = Number(((subtotalPen * IGV_RATE) / (1 + IGV_RATE)).toFixed(2));
  const shippingPen = calculateShippingPen(subtotalPen, city, shippingZones);
  const totalPen = Number((subtotalPen + shippingPen).toFixed(2));

  return {
    grossSubtotal: Number(grossSubtotal.toFixed(2)),
    discountPen,
    subtotalPen,
    igvPen,
    shippingPen,
    totalPen,
  };
}

export function luhnValidateCard(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (dbl) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

export function formatCardNumberInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; stepIndex: number; description: string }
> = {
  confirmado: {
    label: 'Confirmado',
    stepIndex: 0,
    description: 'Pago verificado por la pasarela bancaria y orden registrada.',
  },
  preparando: {
    label: 'En Preparación',
    stepIndex: 1,
    description: 'Nuestro atelier embotella, sella y controla la calidad del lote.',
  },
  despachado: {
    label: 'Despachado',
    stepIndex: 2,
    description: 'Paquete entregado al courier asegurado con guía rastreable.',
  },
  en_ruta: {
    label: 'En Ruta de Entrega',
    stepIndex: 3,
    description: 'El repartidor está en camino a tu dirección registrada.',
  },
  entregado: {
    label: 'Entregado',
    stepIndex: 4,
    description: 'Pedido recibido conforme en destino.',
  },
  cancelado: {
    label: 'Cancelado',
    stepIndex: -1,
    description: 'Pedido cancelado antes del despacho.',
  },
};

export function timestampToDate(ts: unknown): Date {
  if (!ts) return new Date();
  if (ts instanceof Date) return ts;
  if (typeof ts === 'string' || typeof ts === 'number') return new Date(ts);
  if (typeof ts === 'object' && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate();
  }
  if (typeof ts === 'object' && 'seconds' in ts && typeof (ts as { seconds: number }).seconds === 'number') {
    return new Date((ts as { seconds: number }).seconds * 1000);
  }
  return new Date();
}

export function formatDatePe(ts: unknown): string {
  return timestampToDate(ts).toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatInvoiceNumber(invoiceType: 'Boleta' | 'Factura', correlative: number): string {
  const series = invoiceType === 'Factura' ? 'F001' : 'B001';
  const safeNum = Math.max(1, Math.min(999999, Math.trunc(correlative)));
  return `${series}-${String(safeNum).padStart(6, '0')}`;
}

export function resolveInvoiceNumber(order: {
  invoiceNumber?: string;
  invoiceType: 'Boleta' | 'Factura';
  orderNumber: string;
}): string {
  if (order.invoiceNumber && /^[BF]001-[0-9]{6}$/.test(order.invoiceNumber.trim())) {
    return order.invoiceNumber.trim();
  }
  const series = order.invoiceType === 'Factura' ? 'F001' : 'B001';
  const digits = order.orderNumber.replace(/\D/g, '').slice(-6).padStart(6, '0');
  return `${series}-${digits || '000001'}`;
}
