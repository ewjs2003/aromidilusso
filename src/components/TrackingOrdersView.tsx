import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileDown,
  Image as ImageIcon,
  MapPin,
  Package,
  Search,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { OrderStatus } from '../types';
import { formatDatePe, formatPen, ORDER_STATUS_META } from '../utils/commerce';
import { exportOrderReceiptPdf } from '../utils/pdfReports';

const TRACKING_STAGES: OrderStatus[] = [
  'confirmado',
  'preparando',
  'despachado',
  'en_ruta',
  'entregado',
];

export const TrackingOrdersView: React.FC = () => {
  const { user, orders, signInWithGoogle, cancelCustomerOrder, setActiveSection } = useApp();
  const [searchCode, setSearchCode] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<{
    orderNumber: string;
    imageUrl: string;
    fileName?: string;
  } | null>(null);

  const userOrders = useMemo(() => {
    if (!user) return [];
    return orders.filter((o) => o.userId === user.uid);
  }, [orders, user]);

  const activeOrder = useMemo(() => {
    const q = searchCode.trim().toLowerCase();
    if (q) {
      const matched = userOrders.find(
        (o) =>
          o.trackingCode.toLowerCase().includes(q) ||
          o.orderNumber.toLowerCase().includes(q)
      );
      if (matched) return matched;
    }
    if (selectedOrderId) {
      return userOrders.find((o) => o.id === selectedOrderId) || userOrders[0] || null;
    }
    return userOrders[0] || null;
  }, [userOrders, searchCode, selectedOrderId]);

  if (!user) {
    return (
      <section className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-10 text-center">
          <Truck className="w-10 h-10 mx-auto text-[#8C6834] dark:text-[#C5A065]" />
          <h1 className="mt-4 font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
            Seguimiento de Envíos y Transacciones
          </h1>
          <p className="mt-3 text-sm text-[#5C554E] dark:text-[#A9A29A] max-w-md mx-auto leading-relaxed">
            Inicia sesión con tu correo y clave o con tu cuenta de Google para rastrear tus pedidos en tiempo real, ver tu historial detallado de pagos en Soles y descargar tus comprobantes en PDF.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setActiveSection('cuenta')}
              className="px-6 py-3 text-sm font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
            >
              Ingresar o Crear Cuenta
            </button>
            <button
              onClick={signInWithGoogle}
              className="px-6 py-3 text-sm font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
            >
              Continuar con Google
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
            Seguimiento en Tiempo Real e Historial
          </h1>
          <p className="mt-1.5 text-sm text-[#5C554E] dark:text-[#A9A29A]">
            Sincronización automática con el courier y comprobantes electrónicos en Soles (S/).
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#787067] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
            placeholder="Buscar por pedido ADL- o guía PE-..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-white dark:bg-[#191714] border border-[#E6DFD5] dark:border-[#2C2824]"
          />
        </div>
      </div>

      {userOrders.length === 0 ? (
        <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-12 text-center">
          <Package className="w-9 h-9 mx-auto text-[#8C6834] dark:text-[#C5A065]" />
          <h2 className="mt-3 font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
            Aún no registras pedidos
          </h2>
          <p className="mt-2 text-sm text-[#5C554E] dark:text-[#A9A29A]">
            Cuando realices una compra aparecerá aquí con rastreo en vivo y comprobante descargable.
          </p>
          <button
            onClick={() => setActiveSection('catalogo')}
            className="mt-5 px-5 py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
          >
            Explorar Perfumes
          </button>
        </div>
      ) : (
        <>
          {/* Live Shipment Tracker */}
          {activeOrder && (
            <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#EAE3D9] dark:border-[#282420]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#787067] dark:text-[#9A938B]">
                    <span className="font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                      {activeOrder.orderNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">Guía: {activeOrder.trackingCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDatePe(activeOrder.createdAt)}</span>
                  </div>
                  <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                    Estado actual: {ORDER_STATUS_META[activeOrder.status].label}
                  </h2>
                  <p className="mt-1 text-sm text-[#5C554E] dark:text-[#A9A29A] flex items-center gap-2">
                    <MapPin className="w-4 h-4 shrink-0 text-[#8C6834] dark:text-[#C5A065]" />
                    <span>{activeOrder.currentLocation}</span>
                    <span aria-hidden="true">·</span>
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>Entrega estimada: {activeOrder.estimatedDelivery}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => exportOrderReceiptPdf(activeOrder)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Descargar {activeOrder.invoiceType} PDF
                  </button>
                  {activeOrder.status === 'confirmado' && (
                    <button
                      onClick={() => cancelCustomerOrder(activeOrder)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Cancelar pedido
                    </button>
                  )}
                </div>
              </div>

              {/* 5-Stage Progress Bar */}
              {activeOrder.status !== 'cancelado' ? (
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
                  {TRACKING_STAGES.map((stage, idx) => {
                    const currentIdx = ORDER_STATUS_META[activeOrder.status].stepIndex;
                    const completed = idx <= currentIdx;
                    return (
                      <div key={stage} className="space-y-2">
                        <div
                          className={`h-1.5 w-full transition-colors ${
                            completed
                              ? 'bg-[#9C7640] dark:bg-[#C5A065]'
                              : 'bg-[#EAE3D9] dark:bg-[#2A2622]'
                          }`}
                        />
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              completed
                                ? 'text-[#9C7640] dark:text-[#C5A065]'
                                : 'text-[#BFB7AD] dark:text-[#4B453F]'
                            }`}
                          />
                          <span
                            className={`text-xs font-medium ${
                              completed
                                ? 'text-[#171513] dark:text-[#F4F1EC]'
                                : 'text-[#8C837A] dark:text-[#6E6760]'
                            }`}
                          >
                            {ORDER_STATUS_META[stage].label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-red-700 dark:text-red-400">
                  Este pedido fue cancelado antes del despacho en atelier.
                </p>
              )}

              {/* Live Event Feed & Items Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4 border-t border-[#EAE3D9] dark:border-[#282420]">
                <div className="lg:col-span-7 space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC]">
                    Bitácora de Movimientos del Envío
                  </h3>
                  <ul className="space-y-2 text-xs text-[#5C554E] dark:text-[#B4ADA5]">
                    {activeOrder.trackingEvents.map((ev, i) => (
                      <li key={i} className="py-2 border-b border-[#F2ECE3] dark:border-[#221F1B] last:border-0">
                        {ev}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-5 space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC]">
                    Detalle de Fragancias y Pago
                  </h3>
                  <div className="space-y-2 text-xs">
                    {activeOrder.items.map((item, i) => (
                      <div key={i} className="flex justify-between text-[#5C554E] dark:text-[#B4ADA5]">
                        <span>
                          {item.quantity}× {item.name} ({item.volumeMl} ml)
                        </span>
                        <span className="font-mono-tabular text-[#171513] dark:text-[#F4F1EC]">
                          {formatPen(item.lineTotalPen)}
                        </span>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-[#EAE3D9] dark:border-[#282420] flex justify-between font-semibold text-[#171513] dark:text-[#F4F1EC]">
                      <span>Total ({activeOrder.paymentMethod})</span>
                      <span className="font-mono-tabular">{formatPen(activeOrder.totalPen)}</span>
                    </div>
                    <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">
                      Ref. bancaria: {activeOrder.transactionRef} · {activeOrder.shippingAddress}, {activeOrder.district}
                    </p>
                    {activeOrder.paymentReceiptImage && (
                      <div className="pt-2.5 border-t border-[#EAE3D9] dark:border-[#282420] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                            <ImageIcon className="w-3.5 h-3.5 text-[#8C6834] dark:text-[#C5A065]" />
                            Comprobante de transferencia adjunto
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setReceiptPreview({
                                orderNumber: activeOrder.orderNumber,
                                imageUrl: activeOrder.paymentReceiptImage!,
                                fileName: activeOrder.paymentReceiptName,
                              })
                            }
                            className="text-[11px] font-medium text-[#8C6834] dark:text-[#C5A065] hover:underline cursor-pointer"
                          >
                            Ampliar
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setReceiptPreview({
                              orderNumber: activeOrder.orderNumber,
                              imageUrl: activeOrder.paymentReceiptImage!,
                              fileName: activeOrder.paymentReceiptName,
                            })
                          }
                          className="block w-full border border-[#E6DFD5] dark:border-[#2C2824] bg-[#FAF8F5] dark:bg-[#11100E] p-1.5 cursor-pointer"
                        >
                          <img
                            src={activeOrder.paymentReceiptImage}
                            alt={`Comprobante de transferencia ${activeOrder.orderNumber}`}
                            className="w-full max-h-36 object-contain"
                          />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Detailed Transaction History Table */}
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
              Historial Detallado de Transacciones ({userOrders.length})
            </h2>
            <div className="overflow-x-auto border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EAE3D9] dark:border-[#282420] text-[#787067] dark:text-[#9A938B]">
                  <tr>
                    <th className="py-3.5 px-4 font-medium">Pedido / Guía</th>
                    <th className="py-3.5 px-4 font-medium">Fecha</th>
                    <th className="py-3.5 px-4 font-medium">Pasarela / Ref.</th>
                    <th className="py-3.5 px-4 font-medium">Estado</th>
                    <th className="py-3.5 px-4 font-medium text-right">Total (S/)</th>
                    <th className="py-3.5 px-4 font-medium text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0] dark:divide-[#24201C]">
                  {userOrders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className={`cursor-pointer transition-colors ${
                        activeOrder?.id === order.id
                          ? 'bg-[#FAF8F5] dark:bg-[#221F1B]'
                          : 'hover:bg-[#FAF8F5]/70 dark:hover:bg-[#1D1A17]'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                          {order.orderNumber}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#787067] dark:text-[#9A938B]">
                          {order.trackingCode}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-[#5C554E] dark:text-[#B4ADA5]">
                        {formatDatePe(order.createdAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[#171513] dark:text-[#F4F1EC]">{order.paymentMethod}</p>
                        <p className="font-mono-tabular text-[11px] text-[#787067] dark:text-[#9A938B]">
                          {order.transactionRef}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#171513] dark:text-[#F4F1EC]">
                        {ORDER_STATUS_META[order.status].label}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                        {formatPen(order.totalPen)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            exportOrderReceiptPdf(order);
                          }}
                          className="inline-flex items-center gap-1 text-[#8C6834] dark:text-[#C5A065] hover:underline cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {receiptPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Comprobante de transferencia ${receiptPreview.orderNumber}`}
          onClick={() => setReceiptPreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-[#181613] border border-[#E6DFD5] dark:border-[#2C2824] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  Comprobante de Transferencia · {receiptPreview.orderNumber}
                </h3>
                {receiptPreview.fileName && (
                  <p className="text-xs text-[#787067] dark:text-[#9A938B]">
                    {receiptPreview.fileName}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                aria-label="Cerrar vista previa"
                className="p-1.5 text-[#665E56] hover:text-[#171513] dark:text-[#A9A29A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#FAF8F5] dark:bg-[#11100E] border border-[#E6DFD5] dark:border-[#2C2824] p-2">
              <img
                src={receiptPreview.imageUrl}
                alt={`Comprobante de transferencia ${receiptPreview.orderNumber}`}
                className="w-full max-h-[70vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
