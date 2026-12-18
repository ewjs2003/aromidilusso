import React, { useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  FileDown,
  Image as ImageIcon,
  Lock,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { doc, runTransaction, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Order, PaymentMethod } from '../types';
import {
  calculateOrderTotals,
  findShippingZone,
  formatCardNumberInput,
  formatInvoiceNumber,
  formatPen,
  FREE_SHIPPING_PEN,
  getCartItemUnitPrice,
  resolveInvoiceNumber,
} from '../utils/commerce';
import { compressLocalImageFile, MAX_PRODUCT_IMAGE_CHARS } from '../utils/imageUpload';
import { exportOrderReceiptPdf } from '../utils/pdfReports';

type CheckoutStep = 'cart' | 'shipping' | 'payment' | 'confirmed';

export const CartCheckoutDrawer: React.FC = () => {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    promotions,
    shippingZones,
    user,
    profile,
    signInWithGoogle,
    firestoreProductIds,
    setActiveSection,
    notifyUser,
  } = useApp();

  const [step, setStep] = useState<CheckoutStep>('cart');
  const [couponInput, setCouponInput] = useState('');
  const [appliedPromoId, setAppliedPromoId] = useState<string | null>(null);
  const [couponError, setCouponError] = useState('');

  // Shipping & Invoice
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [city, setCity] = useState(() => shippingZones[0]?.name || 'Lima Metropolitana');
  const [district, setDistrict] = useState('Miraflores');
  const [shippingAddress, setShippingAddress] = useState('');
  const [invoiceType, setInvoiceType] = useState<'Boleta' | 'Factura'>('Boleta');
  const [invoiceDocNumber, setInvoiceDocNumber] = useState('');
  const [payInCash, setPayInCash] = useState(false);
  const [cashTendered, setCashTendered] = useState('');

  // Payment Gateway
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Yape / Plin');
  const [paymentBank, setPaymentBank] = useState('Yape');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [yapeCode, setYapeCode] = useState('');
  const [yapeSecurityCode, setYapeSecurityCode] = useState('');
  const [transferCode, setTransferCode] = useState('');
  const [paymentReceiptImage, setPaymentReceiptImage] = useState('');
  const [paymentReceiptName, setPaymentReceiptName] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptError, setReceiptError] = useState('');
  const receiptFileInputRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const appliedPromo = useMemo(
    () => promotions.find((p) => p.id === appliedPromoId && p.active) ?? null,
    [promotions, appliedPromoId]
  );

  const matchedZone = useMemo(
    () => findShippingZone(city, shippingZones),
    [city, shippingZones]
  );

  const totals = useMemo(
    () => calculateOrderTotals(cart, city, appliedPromo, shippingZones),
    [cart, city, appliedPromo, shippingZones]
  );

  if (!cartOpen) return null;

  const hydrateFromProfile = () => {
    if (!customerName && (profile?.displayName || user?.displayName)) {
      setCustomerName(profile?.displayName || user?.displayName || '');
    }
    if (!customerPhone && profile?.phone) setCustomerPhone(profile.phone);
    if (profile?.city) {
      setCity(profile.city);
    } else if (shippingZones.length > 0 && !findShippingZone(city, shippingZones)) {
      setCity(shippingZones[0].name);
    }
    if (profile?.district) setDistrict(profile.district);
    if (!shippingAddress && profile?.shippingAddress) setShippingAddress(profile.shippingAddress);
  };

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const match = promotions.find((p) => p.active && p.discountCode.toUpperCase() === code);
    if (!match) {
      setCouponError('Código no válido o expirado. Prueba LUSSO15.');
      setAppliedPromoId(null);
      return;
    }
    setCouponError('');
    setAppliedPromoId(match.id);
    notifyUser('Descuento aplicado', `${match.discountCode}: ${match.discountPercent}% de ahorro.`);
  };

  const proceedToShipping = () => {
    hydrateFromProfile();
    setPaymentError('');
    setStep('shipping');
  };

  const proceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customerName.trim().length < 2 || customerPhone.trim().length < 6 || shippingAddress.trim().length < 5) {
      setPaymentError('Completa tu nombre, teléfono y dirección de entrega.');
      return;
    }
    if (invoiceDocNumber.trim().length < 8) {
      setPaymentError(invoiceType === 'Factura' ? 'Ingresa un RUC válido (11 dígitos).' : 'Ingresa tu DNI válido (8 dígitos).');
      return;
    }
    if (payInCash) {
      if (cashTendered && Number(cashTendered) < totals.totalPen) {
        setPaymentError(`El monto en efectivo debe ser igual o mayor a ${formatPen(totals.totalPen)}.`);
        return;
      }
      setPaymentError('');
      await executeOrderCreation('Pago en Efectivo');
      return;
    }
    setPaymentError('');
    setStep('payment');
  };

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingReceipt(true);
    setReceiptError('');
    try {
      const compressedDataUrl = await compressLocalImageFile(file);
      setPaymentReceiptImage(compressedDataUrl);
      setPaymentReceiptName(file.name.trim().slice(0, 120) || 'comprobante-transferencia.jpg');
    } catch (err) {
      setReceiptError(
        err instanceof Error
          ? err.message
          : 'No se pudo procesar la imagen de la transferencia.'
      );
    } finally {
      setUploadingReceipt(false);
    }
  };

  const clearPaymentReceipt = () => {
    setPaymentReceiptImage('');
    setPaymentReceiptName('');
    setReceiptError('');
  };

  const executeOrderCreation = async (resolvedMethod: PaymentMethod) => {
    if (!user) {
      setPaymentError('Debes iniciar sesión con tu correo y clave o cuenta de Google para confirmar y generar tu comprobante.');
      return;
    }
    if (cart.length === 0) return;

    setSubmitting(true);
    setPaymentError('');

    try {
      // 1. Call RESTful Payments Microservice
      const payRes = await fetch('/api/v1/payments/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: resolvedMethod,
          bank: resolvedMethod === 'Pago en Efectivo' ? 'Pago Contra Entrega (Efectivo)' : paymentBank,
          amountPen: totals.totalPen,
          cardNumber,
          cardExpiry,
          cardCvv,
          approvalCode: yapeCode,
          operationNumber: yapeCode,
          securityCode: yapeSecurityCode,
          transferCode,
          cashTenderedPen: resolvedMethod === 'Pago en Efectivo' && cashTendered ? Number(cashTendered) : undefined,
        }),
      });
      const payJson = await payRes.json();
      if (!payRes.ok || !payJson.ok) {
        setPaymentError(payJson.error || 'No se pudo autorizar el pago.');
        setSubmitting(false);
        return;
      }

      // 2. Call Shipments Microservice for ETA
      const shipRes = await fetch('/api/v1/shipments/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city,
          district,
          subtotalPen: totals.subtotalPen,
          customShippingPen: matchedZone?.shippingPen,
          estimatedDays: matchedZone?.estimatedDays,
        }),
      });
      const shipJson = await shipRes.json();
      const estimatedDelivery: string = shipJson?.estimatedDelivery || '24–48 horas';

      // 3. Allocate correlative receipt number (B001-000001 / F001-000001) & Persist Order in Firestore
      const suffix = Date.now().toString().slice(-6);
      const orderId = `ord-${Date.now()}`;
      const orderNumber = `ADL-${suffix}`;
      const trackingCode = `PE-${suffix}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
      const series = invoiceType === 'Factura' ? 'F001' : 'B001';
      let invoiceNumber = resolveInvoiceNumber({ invoiceType, orderNumber });
      try {
        const counterRef = doc(db, 'counters', `invoices_${series}`);
        const nextNum = await runTransaction(db, async (tx) => {
          const snap = await tx.get(counterRef);
          if (!snap.exists()) {
            tx.set(counterRef, {
              year: new Date().getFullYear(),
              lastNumber: 1,
              updatedAt: serverTimestamp(),
            });
            return 1;
          }
          const current = Number(snap.data().lastNumber ?? 0);
          const next = current + 1;
          tx.update(counterRef, {
            lastNumber: next,
            updatedAt: serverTimestamp(),
          });
          return next;
        });
        invoiceNumber = formatInvoiceNumber(invoiceType, nextNum);
      } catch {
        // Fallback to deterministic receipt number if counter transaction is temporarily unavailable
      }
      const stamp = new Date().toLocaleString('es-PE', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });

      const orderDocData = {
        orderNumber,
        userId: user.uid,
        customerName: customerName.trim().slice(0, 120),
        customerEmail: (user.email || 'cliente@aromidilusso.pe').slice(0, 160),
        customerPhone: customerPhone.trim().slice(0, 30),
        shippingAddress: shippingAddress.trim().slice(0, 240),
        district: district.trim().slice(0, 80),
        city: city.trim().slice(0, 80),
        items: cart.slice(0, 25).map((item) => {
          const unitPricePen = getCartItemUnitPrice(item);
          const snapshot: {
            productId: string;
            variantId?: string;
            variantLabel?: string;
            sku: string;
            name: string;
            volumeMl: number;
            unitPricePen: number;
            quantity: number;
            lineTotalPen: number;
          } = {
            productId: item.product.id,
            sku: item.variant?.sku || item.product.sku,
            name: item.variant
              ? `${item.product.name} (${item.variant.type} · ${item.variant.size})`
              : item.product.name,
            volumeMl: item.product.volumeMl,
            unitPricePen,
            quantity: item.quantity,
            lineTotalPen: Number((unitPricePen * item.quantity).toFixed(2)),
          };
          if (item.variant) {
            snapshot.variantId = item.variant.id;
            snapshot.variantLabel = `${item.variant.type} · ${item.variant.size}`;
          }
          return snapshot;
        }),
        subtotalPen: totals.subtotalPen,
        igvPen: totals.igvPen,
        shippingPen: totals.shippingPen,
        totalPen: totals.totalPen,
        paymentMethod: resolvedMethod,
        paymentBank: String(payJson.paymentBank).slice(0, 80),
        paymentLast4: String(payJson.paymentLast4).slice(0, 16),
        ...(resolvedMethod === 'Yape / Plin' && payJson.yapeOperationNumber
          ? { yapeOperationNumber: String(payJson.yapeOperationNumber).replace(/\D/g, '').slice(0, 8) }
          : {}),
        ...(resolvedMethod === 'Yape / Plin' && payJson.paymentSecurityCode
          ? { paymentSecurityCode: String(payJson.paymentSecurityCode).replace(/\D/g, '').slice(0, 4) }
          : {}),
        ...(paymentReceiptImage &&
        paymentReceiptImage.startsWith('data:image/') &&
        paymentReceiptImage.length <= MAX_PRODUCT_IMAGE_CHARS
          ? {
              paymentReceiptImage,
              ...(paymentReceiptName.trim().length > 0
                ? { paymentReceiptName: paymentReceiptName.trim().slice(0, 120) }
                : {}),
            }
          : {}),
        transactionRef: String(payJson.transactionRef).slice(0, 64),
        invoiceType,
        invoiceNumber,
        invoiceDocNumber: invoiceDocNumber.trim().slice(0, 20),
        status: 'confirmado' as const,
        trackingCode,
        currentLocation: 'Atelier: AROMI DI LUSSO · SMP, Lima',
        estimatedDelivery: estimatedDelivery.slice(0, 60),
        trackingEvents: [
          resolvedMethod === 'Pago en Efectivo'
            ? `${stamp} · Pedido Confirmado — Pago en Efectivo contra entrega (${payJson.transactionRef})`
            : `${stamp} · Pedido Confirmado — Pago verificado (${payJson.transactionRef})`,
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'orders', orderId), orderDocData);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
      }

      // 4. Decrement stock on existing Firestore products (product total + matched variant)
      for (const item of cart) {
        if (firestoreProductIds.has(item.product.id) && item.product.stock >= item.quantity) {
          try {
            const updatePayload: Record<string, unknown> = {
              stock: Math.max(0, item.product.stock - item.quantity),
              updatedAt: serverTimestamp(),
            };
            if (item.variant && Array.isArray(item.product.variants) && item.product.variants.length > 0) {
              updatePayload.variants = item.product.variants.map((v) =>
                v.id === item.variant?.id
                  ? { ...v, stock: Math.max(0, v.stock - item.quantity) }
                  : v
              );
            }
            await updateDoc(doc(db, 'products', item.product.id), updatePayload);
          } catch {
            // Non-blocking stock sync
          }
        }
      }

      const finalOrder: Order = {
        ...orderDocData,
        id: orderId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setConfirmedOrder(finalOrder);
      setYapeCode('');
      setYapeSecurityCode('');
      setTransferCode('');
      setPaymentReceiptImage('');
      setPaymentReceiptName('');
      setReceiptError('');
      clearCart();
      setStep('confirmed');
      notifyUser(
        `Pedido ${orderNumber} confirmado`,
        resolvedMethod === 'Pago en Efectivo'
          ? `Comprobante ${invoiceType} listo · Pago en efectivo ${formatPen(totals.totalPen)}`
          : `Código de rastreo ${trackingCode} · Total ${formatPen(totals.totalPen)}`
      );
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'Error procesando el pago.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthorizeAndOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMethod === 'Tarjeta Bancaria') {
      setPaymentError('El pago con tarjeta está desactivado temporalmente. Selecciona Yape / Plin o Banca Online.');
      return;
    }
    await executeOrderCreation(paymentMethod);
  };

  const closeDrawer = () => {
    setCartOpen(false);
    if (step === 'confirmed') {
      setStep('cart');
      setConfirmedOrder(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60" role="dialog" aria-modal="true" aria-label="Bolsa de compras y pago">
      <div className="w-full max-w-lg bg-[#FAF8F5] dark:bg-[#141210] h-full flex flex-col border-l border-[#E6DFD5] dark:border-[#2C2824]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E6DFD5] dark:border-[#2C2824] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
              {step === 'cart' && 'Tu Bolsa de Compras'}
              {step === 'shipping' && 'Envío y Comprobante'}
              {step === 'payment' && 'Pasarela Bancaria Segura'}
              {step === 'confirmed' && 'Pedido Confirmado'}
            </h2>
            <p className="text-xs text-[#665E56] dark:text-[#A9A29A]">
              Precios en Soles Peruanos (PEN · S/)
            </p>
          </div>
          <button
            onClick={closeDrawer}
            aria-label="Cerrar bolsa"
            className="p-2 text-[#665E56] hover:text-[#171513] dark:text-[#A9A29A] dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'cart' && (
            <>
              {cart.length === 0 ? (
                <div className="py-20 text-center">
                  <p className="font-display text-2xl text-[#171513] dark:text-[#F4F1EC]">Tu bolsa está vacía</p>
                  <p className="mt-2 text-sm text-[#665E56] dark:text-[#A9A29A]">
                    Explora nuestra colección de perfumes alternativos de alta concentración.
                  </p>
                  <button
                    onClick={closeDrawer}
                    className="mt-6 px-5 py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
                  >
                    Ver Catálogo
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {totals.subtotalPen < FREE_SHIPPING_PEN ? (
                    <p className="text-xs text-[#5C554E] dark:text-[#B4ADA5] bg-white dark:bg-[#1C1916] border border-[#E6DFD5] dark:border-[#2C2824] px-3.5 py-2.5">
                      Agrega <strong className="font-mono-tabular">{formatPen(FREE_SHIPPING_PEN - totals.subtotalPen)}</strong> más para obtener envío gratis a nivel nacional.
                    </p>
                  ) : (
                    <p className="text-xs text-[#265C3A] dark:text-[#7CD49B] bg-white dark:bg-[#1C1916] border border-[#E6DFD5] dark:border-[#2C2824] px-3.5 py-2.5">
                      Envío cortesía desbloqueado en todo el Perú.
                    </p>
                  )}

                  <ul className="divide-y divide-[#E6DFD5] dark:divide-[#26221E]">
                    {cart.map((item) => {
                      const unitPrice = getCartItemUnitPrice(item);
                      return (
                        <li key={item.cartKey} className="py-4 flex gap-4">
                          <img
                            src={item.product.imageUrl}
                            alt={item.product.name}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 object-cover bg-[#EFE9DF] dark:bg-[#221F1B] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h3 className="font-display text-lg font-semibold text-[#171513] dark:text-[#F4F1EC] truncate">
                                  {item.product.name}
                                </h3>
                                <p className="text-xs text-[#787067] dark:text-[#9A938B]">
                                  {item.variant
                                    ? `${item.variant.type} · ${item.variant.size}`
                                    : `${item.product.volumeMl} ml · ${item.product.concentration}`}
                                </p>
                              </div>
                              <button
                                onClick={() => removeFromCart(item.cartKey)}
                                aria-label={`Eliminar ${item.product.name}`}
                                className="p-1 text-[#8C837A] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="mt-3 flex items-center justify-between">
                              <div className="inline-flex items-center border border-[#D8CEC0] dark:border-[#342F2A]">
                                <button
                                  onClick={() => updateCartQuantity(item.cartKey, item.quantity - 1)}
                                  className="w-7 h-7 flex items-center justify-center text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-8 text-center font-mono-tabular text-xs font-medium">
                                  {item.quantity}
                                </span>
                                <button
                                  onClick={() => updateCartQuantity(item.cartKey, item.quantity + 1)}
                                  className="w-7 h-7 flex items-center justify-center text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <span className="font-mono-tabular text-sm font-semibold text-[#171513] dark:text-[#F4F1EC]">
                                {formatPen(unitPrice * item.quantity)}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </>
          )}

          {step === 'shipping' && (
            <form id="shipping-form" onSubmit={proceedToPayment} className="space-y-4">
              {!user && (
                <div className="p-4 bg-white dark:bg-[#1C1916] border border-[#E6DFD5] dark:border-[#2C2824] space-y-2.5">
                  <p className="text-xs text-[#5C554E] dark:text-[#B4ADA5]">
                    Inicia sesión o regístrate con tu correo y clave (o Google) para guardar tu pedido, historial de compras y seguimiento en tiempo real.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        setActiveSection('cuenta');
                      }}
                      className="w-full py-2 px-3 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
                    >
                      Correo y Clave / Registro
                    </button>
                    <button
                      type="button"
                      onClick={signInWithGoogle}
                      className="w-full py-2 px-3 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
                    >
                      Continuar con Google
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                  Nombre completo del destinatario
                </label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="999 000 000"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                    Ciudad / Región
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824]"
                  >
                    {!shippingZones.some((z) => z.name === city) && city && (
                      <option value={city}>{city}</option>
                    )}
                    {shippingZones.map((zone) => (
                      <option key={zone.id} value={zone.name}>
                        {zone.name} — {formatPen(zone.shippingPen)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                  Distrito
                </label>
                <input
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="Miraflores, San Isidro, Surco..."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                  Dirección exacta y referencia
                </label>
                <input
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Av. Pardo 480, Dpto 502"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824]"
                />
              </div>

              <div className="pt-3 border-t border-[#E6DFD5] dark:border-[#26221E] grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                    Comprobante SUNAT
                  </label>
                  <select
                    value="Boleta"
                    disabled
                    aria-disabled="true"
                    onChange={() => setInvoiceType('Boleta')}
                    className="w-full px-3 py-2 text-sm bg-[#F3EFE9] dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824] text-[#787067] dark:text-[#9A938B] opacity-75 cursor-not-allowed"
                  >
                    <option value="Boleta">Boleta (DNI)</option>
                    <option value="Factura">Factura (RUC)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                    {invoiceType === 'Factura' ? 'Número de RUC' : 'Número de DNI'}
                  </label>
                  <input
                    required
                    value={invoiceDocNumber}
                    onChange={(e) => setInvoiceDocNumber(e.target.value.replace(/\D/g, '').slice(0, 11))}
                    placeholder={invoiceType === 'Factura' ? '20600000001' : '45891234'}
                    className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                </div>
              </div>

              {/* Discount Code (Envío y Comprobante) */}
              <div className="pt-3 border-t border-[#E6DFD5] dark:border-[#26221E]">
                <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1.5">
                  Código promocional (ej. LUSSO15)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="LUSSO15"
                    className="flex-1 px-3 py-2 text-sm uppercase bg-white dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 text-xs font-medium border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] cursor-pointer"
                  >
                    Aplicar
                  </button>
                </div>
                {couponError && <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{couponError}</p>}
                {appliedPromo && (
                  <p className="mt-1.5 text-xs text-[#265C3A] dark:text-[#7CD49B]">
                    Cupón {appliedPromo.discountCode} activo (-{appliedPromo.discountPercent}%)
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#E6DFD5] dark:border-[#26221E] space-y-3">
                <p className="text-xs font-medium text-[#5C554E] dark:text-[#A9A29A]">
                  Modalidad de pago
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPayInCash(false);
                      setPaymentError('');
                    }}
                    className={`p-3 border text-left flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      !payInCash
                        ? 'border-[#171513] dark:border-[#C5A065] bg-white dark:bg-[#221F1B] text-[#171513] dark:text-[#F4F1EC]'
                        : 'border-[#E6DFD5] dark:border-[#2C2824] text-[#665E56] dark:text-[#A9A29A]'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span>Pasarela Bancaria</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPayInCash(true);
                      setPaymentError('');
                    }}
                    className={`p-3 border text-left flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      payInCash
                        ? 'border-[#171513] dark:border-[#C5A065] bg-white dark:bg-[#221F1B] text-[#171513] dark:text-[#F4F1EC]'
                        : 'border-[#E6DFD5] dark:border-[#2C2824] text-[#665E56] dark:text-[#A9A29A]'
                    }`}
                  >
                    <Banknote className="w-4 h-4 shrink-0" />
                    <span>Pago en Efectivo</span>
                  </button>
                </div>

                {payInCash && (
                  <div className="p-4 bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] space-y-3">
                    <p className="text-xs text-[#5C554E] dark:text-[#B4ADA5] leading-relaxed">
                      Pagarás <strong className="font-mono-tabular text-[#171513] dark:text-[#F4F1EC]">{formatPen(totals.totalPen)}</strong> en efectivo contra entrega al courier. Al continuar se generará de inmediato tu <strong>{invoiceType}</strong> electrónica en PDF.
                    </p>
                    <div>
                      <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                        ¿Con cuánto pagará? (Opcional, para llevar vuelto en S/)
                      </label>
                      <input
                        type="number"
                        min={totals.totalPen}
                        step="1"
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                        placeholder={`Monto exacto (${formatPen(totals.totalPen)})`}
                        className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                      {cashTendered && Number(cashTendered) >= totals.totalPen && (
                        <p className="mt-1.5 text-[11px] text-[#265C3A] dark:text-[#7CD49B] font-mono-tabular">
                          Vuelto estimado a llevar: {formatPen(Number(cashTendered) - totals.totalPen)}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {paymentError && <p className="text-xs text-red-600 dark:text-red-400">{paymentError}</p>}
            </form>
          )}

          {step === 'payment' && (
            <form id="payment-form" onSubmit={handleAuthorizeAndOrder} className="space-y-5">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'Tarjeta Bancaria', label: 'Tarjeta', icon: CreditCard, disabled: true },
                    { id: 'Yape / Plin', label: 'Yape / Plin', icon: QrCode, disabled: false },
                    { id: 'Transferencia BCP/BBVA', label: 'Banca Online', icon: Building2, disabled: false },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = paymentMethod === tab.id && !tab.disabled;
                  return (
                    <button
                      type="button"
                      key={tab.id}
                      disabled={tab.disabled}
                      aria-disabled={tab.disabled}
                      title={tab.disabled ? 'Opción temporalmente desactivada' : undefined}
                      onClick={() => {
                        if (tab.disabled) return;
                        setPaymentMethod(tab.id);
                        if (tab.id === 'Yape / Plin' && paymentBank !== 'Yape' && paymentBank !== 'Plin') {
                          setPaymentBank('Yape');
                        }
                        setPaymentError('');
                      }}
                      className={`p-3 border text-center flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                        tab.disabled
                          ? 'border-[#E6DFD5] dark:border-[#2C2824] bg-[#F3EFE9] dark:bg-[#191714] text-[#9A938B] dark:text-[#665E56] opacity-55 cursor-not-allowed'
                          : active
                            ? 'border-[#171513] dark:border-[#C5A065] bg-white dark:bg-[#221F1B] text-[#171513] dark:text-[#F4F1EC] cursor-pointer'
                            : 'border-[#E6DFD5] dark:border-[#2C2824] text-[#665E56] dark:text-[#A9A29A] cursor-pointer'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                      {tab.disabled && (
                        <span className="text-[10px] font-normal leading-none opacity-80">
                          Desactivado
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {paymentMethod === 'Tarjeta Bancaria' && (
                <div className="space-y-3.5 bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] p-4">
                  <div>
                    <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                      Banco Emisor
                    </label>
                    <select
                      value={paymentBank}
                      onChange={(e) => setPaymentBank(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    >
                      <option>BCP — Visa / Mastercard</option>
                      <option>BBVA Perú — Visa / Mastercard</option>
                      <option>Interbank — Visa / Amex</option>
                      <option>Scotiabank Perú</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-[#5C554E] dark:text-[#A9A29A]">
                        Número de tarjeta
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setCardNumber('4532 0151 1283 0366');
                          setCardExpiry('08/29');
                          setCardCvv('842');
                        }}
                        className="text-[11px] text-[#8C6834] dark:text-[#C5A065] underline cursor-pointer"
                      >
                        Completar tarjeta de prueba
                      </button>
                    </div>
                    <input
                      required
                      value={cardNumber}
                      onChange={(e) => setCardNumber(formatCardNumberInput(e.target.value))}
                      placeholder="4532 0151 1283 0366"
                      className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                        Vencimiento (MM/AA)
                      </label>
                      <input
                        required
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value.slice(0, 5))}
                        placeholder="08/29"
                        className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                        CVV
                      </label>
                      <input
                        required
                        type="password"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="842"
                        className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {paymentMethod === 'Yape / Plin' && (
                <div className="space-y-3.5 bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#171513] dark:text-[#F4F1EC]">EDWIN JIM*</span>
                    <span className="font-mono-tabular text-[#8C6834] dark:text-[#C5A065]">+51 997 248 953</span>
                  </div>
                  <p className="text-xs text-[#5C554E] dark:text-[#A9A29A] leading-relaxed">
                    Yapea o Plinea exactamente <strong className="font-mono-tabular">{formatPen(totals.totalPen)}</strong> y escribe el Nro. de operación (hasta 8 dígitos) y tu Código de Seguridad (hasta 4 dígitos) generados por tu app.
                  </p>
                  <div className="flex gap-2">
                    {['Yape', 'Plin'].map((app) => (
                      <button
                        type="button"
                        key={app}
                        onClick={() => setPaymentBank(app)}
                        className={`flex-1 py-2 text-xs font-medium border cursor-pointer ${
                          paymentBank === app
                            ? 'border-[#171513] dark:border-[#C5A065] bg-[#FAF8F5] dark:bg-[#221F1B]'
                            : 'border-[#E6DFD5] dark:border-[#2C2824]'
                        }`}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-7">
                      <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                        Nro. de operación(8 dígitos)
                      </label>
                      <input
                        required
                        inputMode="numeric"
                        maxLength={8}
                        pattern="[0-9]{1,8}"
                        value={yapeCode}
                        onChange={(e) => setYapeCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                        placeholder="12345678"
                        className="w-full px-3 py-2 text-sm font-mono-tabular tracking-[0.15em] bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                        Código de Seguridad
                      </label>
                      <input
                        required
                        inputMode="numeric"
                        maxLength={4}
                        pattern="[0-9]{1,4}"
                        value={yapeSecurityCode}
                        onChange={(e) => setYapeSecurityCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="1234"
                        className="w-full px-3 py-2 text-sm font-mono-tabular tracking-[0.2em] bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {paymentMethod === 'Transferencia BCP/BBVA' && (
                <div className="space-y-3.5 bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] p-4">
                  <div className="text-xs space-y-1 text-[#5C554E] dark:text-[#B4ADA5]">
                    <p><strong>BCP Soles:</strong> 193-98241052-0-44</p>
                    <p><strong>CCI Interbancario:</strong> 002-193-009824105204-41</p>
                    <p><strong>Titular:</strong> AROMI DI LUSSO PERÚ S.A.C.</p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C554E] dark:text-[#A9A29A] mb-1">
                      Número de operación bancaria
                    </label>
                    <input
                      required
                      value={transferCode}
                      onChange={(e) => setTransferCode(e.target.value.slice(0, 24))}
                      placeholder="OP-98421055"
                      className="w-full px-3 py-2 text-sm font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>
                </div>
              )}

              {/* Imagen / Comprobante de Transferencia (disponible para cualquier opción de pago) */}
              <div className="space-y-3 bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC] flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-[#8C6834] dark:text-[#C5A065]" />
                      Comprobante de Transferencia (Imagen)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#665E56] dark:text-[#A9A29A] leading-relaxed">
                      Adjunta la captura o foto de tu pago ({paymentMethod}). Se almacenará de forma segura en tu pedido.
                    </p>
                  </div>
                  <input
                    ref={receiptFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    onChange={handleReceiptFileChange}
                    className="hidden"
                  />
                </div>

                {!paymentReceiptImage ? (
                  <button
                    type="button"
                    disabled={uploadingReceipt}
                    onClick={() => receiptFileInputRef.current?.click()}
                    className="w-full py-4 px-4 border border-dashed border-[#C5B9A8] dark:border-[#3A342E] bg-[#FAF8F5] dark:bg-[#11100E] hover:border-[#8C6834] dark:hover:border-[#C5A065] transition-colors flex flex-col items-center justify-center gap-1.5 text-xs text-[#5C554E] dark:text-[#B4ADA5] disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#8C6834] dark:text-[#C5A065]" />
                    <span className="font-medium text-[#171513] dark:text-[#F4F1EC]">
                      {uploadingReceipt
                        ? 'Optimizando imagen del comprobante...'
                        : 'Subir imagen de la transferencia'}
                    </span>
                    <span className="text-[11px] text-[#787067] dark:text-[#8E877F]">
                      JPG, PNG o WebP · Se comprime automáticamente
                    </span>
                  </button>
                ) : (
                  <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-[#FAF8F5] dark:bg-[#11100E] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#265C3A] dark:text-[#7CD49B] font-medium truncate">
                        Adjunto: {paymentReceiptName || 'Comprobante cargado'}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => receiptFileInputRef.current?.click()}
                          className="text-[#8C6834] dark:text-[#C5A065] hover:underline cursor-pointer"
                        >
                          Cambiar
                        </button>
                        <button
                          type="button"
                          onClick={clearPaymentReceipt}
                          className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                    <img
                      src={paymentReceiptImage}
                      alt="Vista previa del comprobante de transferencia"
                      className="w-full max-h-56 object-contain bg-white dark:bg-[#181613] border border-[#EAE3D9] dark:border-[#282420]"
                    />
                  </div>
                )}

                {receiptError && (
                  <p className="text-xs text-red-600 dark:text-red-400">{receiptError}</p>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-[#665E56] dark:text-[#A9A29A]">
                <Lock className="w-3.5 h-3.5 shrink-0 text-[#8C6834] dark:text-[#C5A065]" />
                <span>Transacción cifrada TLS 1.3 · Validación bancaria vía microservicio seguro</span>
              </div>

              {paymentError && <p className="text-xs text-red-600 dark:text-red-400">{paymentError}</p>}
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="py-6 space-y-6">
              <div className="text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 mx-auto text-[#265C3A] dark:text-[#7CD49B]" />
                <h3 className="font-display text-3xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  Orden {confirmedOrder.orderNumber} Confirmada
                </h3>
                <p className="text-sm text-[#5C554E] dark:text-[#A9A29A]">
                  {confirmedOrder.paymentMethod === 'Pago en Efectivo'
                    ? `Pago en Efectivo contra entrega · Comprobante ${confirmedOrder.invoiceType} generado · Ref. ${confirmedOrder.transactionRef}`
                    : `Pago autorizado por ${confirmedOrder.paymentBank} · Ref. ${confirmedOrder.transactionRef}`}
                </p>
              </div>

              <div className="bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824] p-5 space-y-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#787067] dark:text-[#9A938B]">Comprobante solicitado:</span>
                  <span className="font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                    {confirmedOrder.invoiceType} · {confirmedOrder.invoiceDocNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#787067] dark:text-[#9A938B]">Código de seguimiento:</span>
                  <span className="font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                    {confirmedOrder.trackingCode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#787067] dark:text-[#9A938B]">Entrega estimada:</span>
                  <span className="font-medium text-[#171513] dark:text-[#F4F1EC]">{confirmedOrder.estimatedDelivery}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#787067] dark:text-[#9A938B]">
                    {confirmedOrder.paymentMethod === 'Pago en Efectivo'
                      ? 'Total a pagar en efectivo:'
                      : 'Total pagado:'}
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                    {formatPen(confirmedOrder.totalPen)}
                  </span>
                </div>
                {confirmedOrder.paymentReceiptImage && (
                  <div className="pt-3 border-t border-[#EAE3D9] dark:border-[#282420] space-y-2">
                    <span className="block text-[#787067] dark:text-[#9A938B]">
                      Comprobante de transferencia guardado:
                    </span>
                    <img
                      src={confirmedOrder.paymentReceiptImage}
                      alt={`Comprobante de pago ${confirmedOrder.orderNumber}`}
                      className="w-full max-h-48 object-contain bg-[#FAF8F5] dark:bg-[#11100E] border border-[#E6DFD5] dark:border-[#2C2824]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                <button
                  onClick={() => exportOrderReceiptPdf(confirmedOrder)}
                  className="inline-flex items-center justify-center gap-2 py-3 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  Descargar {confirmedOrder.invoiceType} en PDF
                </button>
                <button
                  onClick={() => {
                    closeDrawer();
                    setActiveSection('seguimiento');
                  }}
                  className="py-3 text-sm font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
                >
                  Ver seguimiento en tiempo real
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Totals & Actions */}
        {step !== 'confirmed' && cart.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] space-y-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#665E56] dark:text-[#A9A29A]">
                <span>Subtotal</span>
                <span className="font-mono-tabular">{formatPen(totals.grossSubtotal)}</span>
              </div>
              {totals.discountPen > 0 && (
                <div className="flex justify-between text-[#265C3A] dark:text-[#7CD49B]">
                  <span>Descuento promocional</span>
                  <span className="font-mono-tabular">-{formatPen(totals.discountPen)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#665E56] dark:text-[#A9A29A]">
                <span>Envío asegurado ({city})</span>
                <span className="font-mono-tabular">
                  {totals.shippingPen === 0 ? 'Gratis' : formatPen(totals.shippingPen)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#EAE3D9] dark:border-[#282420] flex justify-between text-base font-semibold text-[#171513] dark:text-[#F4F1EC]">
                <span>Total a Pagar</span>
                <span className="font-mono-tabular">{formatPen(totals.totalPen)}</span>
              </div>
            </div>

            {step === 'cart' && (
              <button
                onClick={proceedToShipping}
                className="w-full py-3.5 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 transition-opacity cursor-pointer"
              >
                Continuar al Envío
              </button>
            )}

            {step === 'shipping' && (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-3 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] cursor-pointer"
                >
                  Volver
                </button>
                <button
                  type="submit"
                  form="shipping-form"
                  disabled={submitting}
                  className="flex-1 py-3 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] disabled:opacity-50 cursor-pointer"
                >
                  {payInCash
                    ? submitting
                      ? 'Generando comprobante...'
                      : `Generar ${invoiceType} (Efectivo)`
                    : 'Ir a Pasarela de Pago'}
                </button>
              </div>
            )}

            {step === 'payment' && (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('shipping')}
                  className="px-4 py-3 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] cursor-pointer"
                >
                  Volver
                </button>
                <button
                  type="submit"
                  form="payment-form"
                  disabled={submitting}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {submitting ? 'Autorizando pago...' : `Pagar ${formatPen(totals.totalPen)}`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
