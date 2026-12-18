export type PerfumeCategory = string;
export type OlfactiveFamily = string;
export type OrderStatus =
  | 'confirmado'
  | 'preparando'
  | 'despachado'
  | 'en_ruta'
  | 'entregado'
  | 'cancelado';

export type PaymentMethod =
  | 'Tarjeta Bancaria'
  | 'Yape / Plin'
  | 'Transferencia BCP/BBVA'
  | 'Pago en Efectivo';

export interface ProductVariant {
  id: string;
  sku: string;
  size: string; // e.g., '30ml', '50ml', '100ml'
  type: string; // e.g., 'Perfume', 'Crema', 'Para Carro', 'Envases'
  costPen: number;
  pricePen: number;
  promoPricePen?: number;
  stock: number;
}

export interface ShippingZone {
  id: string;
  name: string;
  shippingPen: number;
  estimatedDays: number;
}

export interface CatalogVariantOptions {
  sizes: string[];
  types: string[];
  olfactiveFamilies: string[];
  categories: string[];
  shippingZones?: ShippingZone[];
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  inspiredBy: string;
  productType?: string;
  category: PerfumeCategory;
  olfactiveFamily: OlfactiveFamily;
  costPen?: number;
  pricePen: number;
  promoPricePen?: number;
  originalPricePen?: number;
  volumeMl: number;
  concentration: string;
  stock: number;
  imageUrl: string;
  images?: string[]; // max 3 images
  variants?: ProductVariant[];
  description: string;
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  featured: boolean;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  cartKey: string; // productId + optional variantId
  product: Product;
  variant?: ProductVariant;
  quantity: number;
}

export interface OrderItemSnapshot {
  productId: string;
  variantId?: string;
  variantLabel?: string;
  sku: string;
  name: string;
  volumeMl: number;
  unitPricePen: number;
  quantity: number;
  lineTotalPen: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  district: string;
  city: string;
  items: OrderItemSnapshot[];
  subtotalPen: number;
  igvPen: number;
  shippingPen: number;
  totalPen: number;
  paymentMethod: PaymentMethod;
  paymentBank: string;
  paymentLast4: string;
  yapeOperationNumber?: string;
  paymentSecurityCode?: string;
  paymentReceiptImage?: string;
  paymentReceiptName?: string;
  transactionRef: string;
  invoiceType: 'Boleta' | 'Factura';
  invoiceNumber?: string;
  invoiceDocNumber: string;
  status: OrderStatus;
  trackingCode: string;
  currentLocation: string;
  estimatedDelivery: string;
  trackingEvents: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  shippingAddress?: string;
  district?: string;
  city?: string;
  favorites: string[];
  pushPreferences: string[];
  twoFactorEnabled: boolean;
  twoFactorSecretHash?: string;
  role: 'customer' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatThread {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  status: 'abierto' | 'resuelto';
  lastMessage: string;
  unreadByAdmin: number;
  unreadByUser: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  threadUserId: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'support';
  text: string;
  createdAt?: unknown;
}

export interface Promotion {
  id: string;
  title: string;
  message: string;
  targetFamily: 'Todas' | OlfactiveFamily;
  discountCode: string;
  discountPercent: number;
  active: boolean;
  createdAt?: unknown;
}

export interface BackupLog {
  id: string;
  backupType: 'automatico_diario' | 'manual';
  status: 'completado';
  productsCount: number;
  ordersCount: number;
  usersCount: number;
  triggeredBy: string;
  createdAt?: unknown;
}

export type ComplaintDocType = 'DNI' | 'CE' | 'Pasaporte';
export type ComplaintAssetType = 'PRODUCTO' | 'SERVICIO';
export type ComplaintKind = 'RECLAMO' | 'QUEJA';
export type ComplaintStatus = 'PENDIENTE' | 'FINALIZAR Y RESOLVER' | 'ANULADO';

export interface ComplaintRecord {
  id: string;
  complaintCode: string; // Formato: YYYY-000001
  registeredDateIso: string; // YYYY-MM-DD
  deadlineDateIso: string; // YYYY-MM-DD (15 días hábiles posteriores)
  // 1. Identificación del consumidor
  consumerFullName: string;
  consumerAddress: string;
  docType: ComplaintDocType;
  docNumber: string;
  phone: string;
  email: string;
  isMinor: boolean;
  guardianFullName?: string;
  guardianDocType?: ComplaintDocType;
  guardianDocNumber?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  // 2. Identificación del bien contratado
  assetType: ComplaintAssetType;
  claimedAmountPen?: number;
  assetDescription: string;
  // 3. Detalle de la reclamación
  complaintKind: ComplaintKind;
  detail: string;
  consumerRequest: string;
  // 4. Atención y seguimiento
  status: ComplaintStatus;
  adminResponse?: string;
  respondedAt?: string;
  respondedBy?: string;
  responseSentAt?: string;
  responseEmailRef?: string;
  receiptEmailRef?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ComplaintSubmissionInput {
  consumerFullName: string;
  consumerAddress: string;
  docType: ComplaintDocType;
  docNumber: string;
  phone: string;
  email: string;
  isMinor: boolean;
  guardianFullName?: string;
  guardianDocType?: ComplaintDocType;
  guardianDocNumber?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  assetType: ComplaintAssetType;
  claimedAmountPen?: number;
  assetDescription: string;
  complaintKind: ComplaintKind;
  detail: string;
  consumerRequest: string;
}

export type AppSection =
  | 'catalogo'
  | 'seguimiento'
  | 'cuenta'
  | 'soporte'
  | 'reclamaciones'
  | 'admin';
