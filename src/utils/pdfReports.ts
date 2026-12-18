import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ComplaintRecord, Order, Product } from '../types';
import { formatDatePe, formatPen, ORDER_STATUS_META, resolveInvoiceNumber } from './commerce';
import { COMPANY_LEGAL_INFO, formatDateOnlyPe } from './complaints';

export function exportOrderReceiptPdf(order: Order): void {
  const doc = new jsPDF();
  const invoiceNumberDisplay =
    typeof order.invoiceNumber === 'string' && order.invoiceNumber.trim().length > 0
      ? order.invoiceNumber.trim()
      : resolveInvoiceNumber(order);

  doc.setFillColor(20, 18, 16);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(244, 241, 236);
  doc.setFontSize(20);
  doc.text('AROMI DI LUSSO', 14, 18);
  doc.setFontSize(9);
  doc.setTextColor(197, 160, 101);
  doc.text('ALTA PERFUMERÍA ALTERNATIVA · RUC 20612948512 · LIMA, PERÚ', 14, 26);

  doc.setTextColor(23, 21, 19);
  doc.setFontSize(13);
  doc.text(`${order.invoiceType.toUpperCase()} ELECTRÓNICA · ${invoiceNumberDisplay}`, 14, 44);

  doc.setFontSize(10);
  doc.text(`Nro. Pedido/Guía: ${order.orderNumber}`, 14, 51);

  doc.setFontSize(9.5);
  doc.text(`Cliente: ${order.customerName}`, 14, 59);
  doc.text(`Documento (${order.invoiceType === 'Factura' ? 'RUC' : 'DNI'}): ${order.invoiceDocNumber}`, 14, 65);
  doc.text(`Correo: ${order.customerEmail}`, 14, 71);
  doc.text(`Dirección: ${order.shippingAddress}, ${order.district}, ${order.city}`, 14, 77);

  doc.text(`Fecha: ${formatDatePe(order.createdAt)}`, 125, 59);
  doc.text(`Método: ${order.paymentMethod}`, 125, 65);
  doc.text(`Entidad: ${order.paymentBank} (${order.paymentLast4})`, 125, 71);
  const bankReference =
    typeof order.yapeOperationNumber === 'string' && order.yapeOperationNumber.trim().length > 0
      ? order.yapeOperationNumber.trim()
      : order.trackingCode;
  doc.text(`Ref. Bancaria: ${bankReference}`, 125, 77);

  autoTable(doc, {
    startY: 86,
    head: [['SKU', 'Fragancia', 'Vol.', 'Cant.', 'Precio Unit.', 'Importe']],
    body: order.items.map((item) => [
      item.sku,
      item.name,
      `${item.volumeMl} ml`,
      String(item.quantity),
      formatPen(item.unitPricePen),
      formatPen(item.lineTotalPen),
    ]),
    headStyles: { fillColor: [20, 18, 16], textColor: [244, 241, 236] },
    styles: { fontSize: 9 },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 130;
  doc.setFontSize(10);
  doc.text('Subtotal:', 110, finalY + 12);
  doc.text(formatPen(order.subtotalPen), 195, finalY + 12, { align: 'right' });
  doc.text('Envío rastreado:', 110, finalY + 19);
  doc.text(order.shippingPen === 0 ? 'Cortesía (S/ 0.00)' : formatPen(order.shippingPen), 195, finalY + 19, { align: 'right' });

  doc.setFontSize(12);
  doc.text('TOTAL PAGADO (PEN):', 110, finalY + 29);
  doc.text(formatPen(order.totalPen), 195, finalY + 29, { align: 'right' });

  doc.setFontSize(8.5);
  doc.setTextColor(100, 95, 90);
  doc.text(`Código de seguimiento en tiempo real: ${order.trackingCode} · Estado: ${ORDER_STATUS_META[order.status].label}`, 14, finalY + 44);
  doc.text('Gracias por elegir AROMI DI LUSSO. Conserva este comprobante para garantía y cambios.', 14, finalY + 50);

  doc.save(`AROMI-DI-LUSSO-${order.orderNumber}.pdf`);
}

export function exportSalesReportPdf(orders: Order[], products: Product[]): void {
  const doc = new jsPDF();
  const validOrders = orders.filter((o) => o.status !== 'cancelado');
  const totalRevenue = validOrders.reduce((s, o) => s + o.totalPen, 0);
  const avgTicket = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;

  doc.setFillColor(20, 18, 16);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(244, 241, 236);
  doc.setFontSize(18);
  doc.text('AROMI DI LUSSO — Reporte de Ventas Mensuales', 14, 17);
  doc.setFontSize(9);
  doc.setTextColor(197, 160, 101);
  doc.text(`Generado: ${new Date().toLocaleString('es-PE')} · Moneda: Soles Peruanos (PEN)`, 14, 25);

  doc.setTextColor(23, 21, 19);
  doc.setFontSize(10.5);
  doc.text(`Ventas Totales: ${formatPen(totalRevenue)}`, 14, 44);
  doc.text(`Pedidos Válidos: ${validOrders.length}`, 82, 44);
  doc.text(`Ticket Promedio: ${formatPen(avgTicket)}`, 135, 44);
  doc.text(`Referencias Activas en Catálogo: ${products.filter((p) => p.active).length}`, 14, 52);

  autoTable(doc, {
    startY: 60,
    head: [['Pedido', 'Fecha', 'Cliente', 'Pago', 'Estado', 'Total (S/)']],
    body: orders.map((order) => [
      order.orderNumber,
      formatDatePe(order.createdAt),
      order.customerName,
      order.paymentMethod,
      ORDER_STATUS_META[order.status].label,
      formatPen(order.totalPen),
    ]),
    headStyles: { fillColor: [20, 18, 16], textColor: [244, 241, 236] },
    styles: { fontSize: 8.5 },
  });

  doc.save(`AROMI-DI-LUSSO-Reporte-Ventas-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportInventoryReportPdf(products: Product[]): void {
  const doc = new jsPDF();
  const totalUnits = products.reduce((s, p) => s + p.stock, 0);
  const totalValue = products.reduce((s, p) => s + p.stock * (p.promoPricePen && p.promoPricePen > 0 && p.promoPricePen < p.pricePen ? p.promoPricePen : p.pricePen), 0);

  doc.setFillColor(20, 18, 16);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(244, 241, 236);
  doc.setFontSize(18);
  doc.text('AROMI DI LUSSO — Reporte de Inventario', 14, 17);
  doc.setFontSize(9);
  doc.setTextColor(197, 160, 101);
  doc.text(`Generado: ${new Date().toLocaleString('es-PE')} · Stock Total: ${totalUnits} u. · Valorizado: ${formatPen(totalValue)}`, 14, 25);

  autoTable(doc, {
    startY: 42,
    head: [['SKU', 'Producto', 'Tipo', 'Costo', 'P. Venta', 'P. Promo', 'Var.', 'Stock', 'Web']],
    body: products.map((p) => {
      const hasPromo = Boolean(p.promoPricePen && p.promoPricePen > 0 && p.promoPricePen < p.pricePen);
      const pct = hasPromo ? Math.round(((p.pricePen - (p.promoPricePen || 0)) / p.pricePen) * 100) : 0;
      return [
        p.sku,
        p.name,
        p.productType || 'Perfume',
        formatPen(p.costPen ?? 0),
        formatPen(p.pricePen),
        hasPromo ? `${formatPen(p.promoPricePen || 0)} (-${pct}%)` : '—',
        String(p.variants?.length ?? 0),
        String(p.stock),
        p.active ? 'Visible' : 'Oculto',
      ];
    }),
    headStyles: { fillColor: [20, 18, 16], textColor: [244, 241, 236] },
    styles: { fontSize: 8 },
  });

  doc.save(`AROMI-DI-LUSSO-Inventario-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportComplaintSheetPdf(complaint: ComplaintRecord): void {
  const doc = new jsPDF();

  // Official Header Banner
  doc.setFillColor(20, 18, 16);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setTextColor(244, 241, 236);
  doc.setFontSize(17);
  doc.text('LIBRO DE RECLAMACIONES VIRTUAL', 14, 15);
  doc.setFontSize(9.5);
  doc.setTextColor(197, 160, 101);
  doc.text(`${COMPANY_LEGAL_INFO.razonSocial} · RUC: ${COMPANY_LEGAL_INFO.ruc}`, 14, 23);
  doc.setFontSize(8.5);
  doc.setTextColor(225, 220, 212);
  doc.text(`Dirección: ${COMPANY_LEGAL_INFO.address}`, 14, 30);

  // Correlative & Dates Summary Box
  doc.setTextColor(23, 21, 19);
  doc.setFontSize(11);
  doc.text(`HOJA DE RECLAMACIÓN N° ${complaint.complaintCode}`, 14, 46);
  doc.setFontSize(9);
  doc.text(`Fecha de registro: ${formatDateOnlyPe(complaint.registeredDateIso)}`, 14, 53);
  doc.text(
    `Fecha máxima de atención (15 días hábiles): ${formatDateOnlyPe(complaint.deadlineDateIso)}`,
    88,
    53
  );
  doc.text(`Estado de atención: ${complaint.status}`, 14, 60);

  // Section 1: Consumer Identification
  const consumerRows: [string, string][] = [
    ['Nombres y Apellidos', complaint.consumerFullName],
    ['Domicilio', complaint.consumerAddress],
    ['Documento de Identidad', `${complaint.docType}: ${complaint.docNumber}`],
    ['Teléfono / Correo', `${complaint.phone}  |  ${complaint.email}`],
  ];

  if (complaint.isMinor) {
    consumerRows.push([
      'Padre / Madre o Apoderado (Menor)',
      `${complaint.guardianFullName || '—'} · ${complaint.guardianDocType || ''} ${complaint.guardianDocNumber || ''} · Tel: ${complaint.guardianPhone || '—'}`,
    ]);
  }

  autoTable(doc, {
    startY: 66,
    head: [['1. IDENTIFICACIÓN DEL CONSUMIDOR RECLAMANTE', 'DETALLE']],
    body: consumerRows,
    headStyles: { fillColor: [20, 18, 16], textColor: [244, 241, 236], fontSize: 8.5 },
    columnStyles: { 0: { cellWidth: 64, fontStyle: 'bold' } },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  const yAfterConsumer =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 110;

  // Section 2: Contracted Asset
  autoTable(doc, {
    startY: yAfterConsumer + 6,
    head: [['2. IDENTIFICACIÓN DEL BIEN CONTRATADO', 'DETALLE']],
    body: [
      ['Tipo de Bien', complaint.assetType],
      [
        'Monto Reclamado',
        complaint.claimedAmountPen !== undefined && complaint.claimedAmountPen > 0
          ? formatPen(complaint.claimedAmountPen)
          : 'No especificado',
      ],
      ['Descripción del Producto/Servicio', complaint.assetDescription],
    ],
    headStyles: { fillColor: [20, 18, 16], textColor: [244, 241, 236], fontSize: 8.5 },
    columnStyles: { 0: { cellWidth: 64, fontStyle: 'bold' } },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  const yAfterAsset =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;

  // Section 3: Claim Details
  autoTable(doc, {
    startY: yAfterAsset + 6,
    head: [['3. DETALLE DE LA RECLAMACIÓN Y PEDIDO DEL CONSUMIDOR', 'DETALLE']],
    body: [
      ['Tipo de Registro', complaint.complaintKind],
      ['Detalle de los Hechos', complaint.detail],
      ['Pedido del Consumidor', complaint.consumerRequest],
    ],
    headStyles: { fillColor: [20, 18, 16], textColor: [244, 241, 236], fontSize: 8.5 },
    columnStyles: { 0: { cellWidth: 64, fontStyle: 'bold' } },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  const yAfterClaim =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 200;

  // Section 4: Provider Response (if registered)
  if (complaint.adminResponse && complaint.adminResponse.trim().length > 0) {
    autoTable(doc, {
      startY: yAfterClaim + 6,
      head: [['4. OBSERVACIONES Y ACCIONES ADOPTADAS POR EL PROVEEDOR', 'DETALLE']],
      body: [
        ['Estado', complaint.status],
        ['Respuesta Formal', complaint.adminResponse],
        [
          'Fecha de Respuesta',
          complaint.respondedAt ? formatDatePe(complaint.respondedAt) : 'Registrada',
        ],
      ],
      headStyles: { fillColor: [140, 104, 52], textColor: [255, 255, 255], fontSize: 8.5 },
      columnStyles: { 0: { cellWidth: 64, fontStyle: 'bold' } },
      styles: { fontSize: 8.5, cellPadding: 2.5 },
    });
  }

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 240;

  doc.setFontSize(7.5);
  doc.setTextColor(95, 90, 84);
  const legalLines = doc.splitTextToSize(
    `La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI. El proveedor debe dar respuesta al reclamo o queja en un plazo no mayor a quince (15) días hábiles (${COMPANY_LEGAL_INFO.legalFramework}).`,
    182
  );
  doc.text(legalLines, 14, Math.min(275, finalY + 10));

  doc.save(`AROMI-DI-LUSSO-Hoja-Reclamacion-${complaint.complaintCode}.pdf`);
}
