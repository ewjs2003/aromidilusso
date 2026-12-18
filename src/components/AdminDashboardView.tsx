import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FileDown,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Save,
  Search,
  Send,
  ShieldAlert,
  Star,
  Trash2,
  Truck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, isFirestoreQuotaError, OperationType } from '../lib/firebase';
import { PRODUCT_IMAGE_PRESETS } from '../data/seedCatalog';
import type {
  ChatMessage,
  ComplaintStatus,
  OlfactiveFamily,
  OrderStatus,
  PerfumeCategory,
  Product,
  ProductVariant,
  ShippingZone,
} from '../types';
import {
  formatDatePe,
  formatPen,
  getEffectivePricePen,
  getProductImages,
  getPromoDiscountPercent,
  ORDER_STATUS_META,
  timestampToDate,
} from '../utils/commerce';
import { COMPLAINT_STATUS_META, formatDateOnlyPe } from '../utils/complaints';
import {
  exportComplaintSheetPdf,
  exportInventoryReportPdf,
  exportOrderReceiptPdf,
  exportSalesReportPdf,
} from '../utils/pdfReports';
import {
  compressLocalImageFile,
  isAllowedProductImageSrc,
  MAX_PRODUCT_IMAGE_CHARS,
} from '../utils/imageUpload';
import {
  exportProductsTemplateExcel,
  exportProductsToExcel,
  parseProductsExcelFile,
  type ProductExcelImportResult,
} from '../utils/productExcel';

type AdminTab =
  | 'analitica'
  | 'inventario'
  | 'pedidos'
  | 'usuarios'
  | 'ofertas'
  | 'soporte'
  | 'reclamos'
  | 'respaldos';

const EMPTY_PRODUCT: Omit<Product, 'createdAt' | 'updatedAt'> = {
  id: '',
  sku: 'ADL-NEW-100',
  name: '',
  inspiredBy: '',
  productType: 'Perfume',
  category: 'Unisex',
  olfactiveFamily: 'Amaderado',
  costPen: 60,
  pricePen: 169,
  promoPricePen: 0,
  originalPricePen: 0,
  volumeMl: 100,
  concentration: 'Extrait de Parfum 30%',
  stock: 20,
  imageUrl: PRODUCT_IMAGE_PRESETS[0].url,
  images: [PRODUCT_IMAGE_PRESETS[0].url],
  variants: [],
  description: '',
  topNotes: '',
  heartNotes: '',
  baseNotes: '',
  featured: true,
  active: true,
};

export const AdminDashboardView: React.FC = () => {
  const {
    user,
    isAdmin,
    products,
    variantOptions,
    saveVariantOptions,
    shippingZones,
    saveShippingZones,
    orders,
    allUsers,
    promotions,
    chatThreads,
    backups,
    complaints,
    saveProduct,
    importProductsBatch,
    toggleProductVisibility,
    deleteProductById,
    updateOrderShipment,
    createPromotion,
    togglePromotionActive,
    updateUserRole,
    recordBackup,
    saveComplaintResponse,
    sendComplaintResponseEmail,
    notifyUser,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('analitica');

  // Product Form State
  const [editingProduct, setEditingProduct] = useState<Omit<Product, 'createdAt' | 'updatedAt'> | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(true);
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [selectedPresetUrl, setSelectedPresetUrl] = useState(PRODUCT_IMAGE_PRESETS[0].url);
  const [uploadingLocalImage, setUploadingLocalImage] = useState(false);
  const [localImageError, setLocalImageError] = useState('');
  const [adminImageFitWidth, setAdminImageFitWidth] = useState(true);
  const [editScrollTrigger, setEditScrollTrigger] = useState(0);
  const localFileInputRef = useRef<HTMLInputElement>(null);
  const productEditFormRef = useRef<HTMLFormElement>(null);
  const productNameInputRef = useRef<HTMLInputElement>(null);

  // Global Variant Options Manager State
  const [newSizeOption, setNewSizeOption] = useState('');
  const [newTypeOption, setNewTypeOption] = useState('');
  const [newFamilyOption, setNewFamilyOption] = useState('');
  const [newCategoryOption, setNewCategoryOption] = useState('');
  const [inventoryProductSearch, setInventoryProductSearch] = useState('');

  // Excel (.XLSX) Inventory Export / Import State
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [excelBusy, setExcelBusy] = useState<'export' | 'template' | 'parse' | 'import' | null>(null);
  const [excelFileName, setExcelFileName] = useState('');
  const [excelPreview, setExcelPreview] = useState<ProductExcelImportResult | null>(null);
  const [excelFeedback, setExcelFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Administrable Shipping Zones State (Ciudad / Región)
  const [zoneDrafts, setZoneDrafts] = useState<ShippingZone[]>(shippingZones);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneCost, setNewZoneCost] = useState('20');
  const [newZoneDays, setNewZoneDays] = useState('2');
  const [savingZones, setSavingZones] = useState(false);

  // Order Update State
  const [orderLocations, setOrderLocations] = useState<Record<string, string>>({});
  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});
  const [receiptPreviewOrder, setReceiptPreviewOrder] = useState<{
    orderNumber: string;
    customerName: string;
    paymentMethod: string;
    paymentBank: string;
    imageUrl: string;
    fileName?: string;
  } | null>(null);

  // Promotion Form State
  const [promoTitle, setPromoTitle] = useState('');
  const [promoMessage, setPromoMessage] = useState('');
  const [promoFamily, setPromoFamily] = useState<'Todas' | OlfactiveFamily>('Todas');
  const [promoCode, setPromoCode] = useState('');
  const [promoPercent, setPromoPercent] = useState(15);

  // Admin Support Chat State
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<ChatMessage[]>([]);
  const [adminReply, setAdminReply] = useState('');

  // Backup Schedule State
  const [backupPolicy, setBackupPolicy] = useState<{
    policy: string;
    retentionDays: number;
    encryption: string;
    nextScheduledAt: string;
  } | null>(null);
  const [exportingBackup, setExportingBackup] = useState(false);

  // Admin Libro de Reclamaciones State
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [complaintFilterStatus, setComplaintFilterStatus] = useState<'ALL' | ComplaintStatus>('ALL');
  const [complaintStatusDraft, setComplaintStatusDraft] = useState<ComplaintStatus>('PENDIENTE');
  const [complaintResponseDraft, setComplaintResponseDraft] = useState('');
  const [complaintActionBusy, setComplaintActionBusy] = useState<'save' | 'send' | null>(null);
  const [complaintFeedback, setComplaintFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const filteredInventoryProducts = useMemo(() => {
    const normalize = (value: string) =>
      value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const query = normalize(inventoryProductSearch.trim());
    if (!query) return products;
    return products.filter(
      (p) => normalize(p.name).includes(query) || normalize(p.sku).includes(query)
    );
  }, [products, inventoryProductSearch]);

  const filteredComplaints = useMemo(() => {
    if (complaintFilterStatus === 'ALL') return complaints;
    return complaints.filter((c) => c.status === complaintFilterStatus);
  }, [complaints, complaintFilterStatus]);

  const selectedComplaint = useMemo(
    () => complaints.find((c) => c.id === selectedComplaintId) || null,
    [complaints, selectedComplaintId]
  );

  useEffect(() => {
    if (!selectedComplaint) return;
    setComplaintStatusDraft(selectedComplaint.status);
    setComplaintResponseDraft(selectedComplaint.adminResponse || '');
    setComplaintFeedback(null);
  }, [selectedComplaint?.id]);

  useEffect(() => {
    setZoneDrafts(shippingZones.map((z) => ({ ...z })));
  }, [shippingZones]);

  useEffect(() => {
    if (editScrollTrigger === 0 || !editingProduct) return;
    const rafId = requestAnimationFrame(() => {
      productEditFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      productNameInputRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(rafId);
  }, [editScrollTrigger]);

  useEffect(() => {
    if (!isAdmin) return;
    fetch('/api/v1/backups/schedule')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setBackupPolicy(d);
      })
      .catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin || !selectedThreadId) {
      setThreadMessages([]);
      return;
    }
    const path = `chat_threads/${selectedThreadId}/messages`;
    const unsub = onSnapshot(
      query(collection(db, 'chat_threads', selectedThreadId, 'messages'), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as Omit<ChatMessage, 'id'>),
          id: d.id,
        }));
        list.sort((a, b) => timestampToDate(a.createdAt).getTime() - timestampToDate(b.createdAt).getTime());
        setThreadMessages(list);
      },
      (error) => {
        if (isFirestoreQuotaError(error)) return;
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return () => unsub();
  }, [isAdmin, selectedThreadId]);

  const analytics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelado');
    const totalRevenue = valid.reduce((s, o) => s + o.totalPen, 0);
    const avgTicket = valid.length > 0 ? totalRevenue / valid.length : 0;
    const lowStock = products.filter((p) => p.stock <= 10).length;

    const monthLabels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const buckets: Record<string, { month: string; ventas: number; pedidos: number }> = {};

    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      buckets[key] = { month: `${monthLabels[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`, ventas: 0, pedidos: 0 };
    }

    for (const o of valid) {
      const d = timestampToDate(o.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!buckets[key]) {
        buckets[key] = { month: `${monthLabels[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`, ventas: 0, pedidos: 0 };
      }
      buckets[key].ventas = Number((buckets[key].ventas + o.totalPen).toFixed(2));
      buckets[key].pedidos += 1;
    }

    return {
      totalRevenue,
      validCount: valid.length,
      avgTicket,
      lowStock,
      monthlyData: Object.values(buckets),
    };
  }, [orders, products]);

  if (!isAdmin) {
    return (
      <section className="max-w-[900px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-10 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 mx-auto text-[#8C6834] dark:text-[#C5A065]" />
          <h1 className="font-display text-3xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
            Acceso Restringido al Panel Administrativo
          </h1>
          <p className="text-sm text-[#5C554E] dark:text-[#A9A29A] max-w-md mx-auto">
            Esta sección requiere una cuenta verificada con rol de administrador en AROMI DI LUSSO.
          </p>
        </div>
      </section>
    );
  }

  const handleAddGlobalSize = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = newSizeOption.trim();
    if (!val || variantOptions.sizes.includes(val)) return;
    await saveVariantOptions({
      sizes: [...variantOptions.sizes, val],
      types: variantOptions.types,
      olfactiveFamilies: variantOptions.olfactiveFamilies,
      categories: variantOptions.categories,
    });
    setNewSizeOption('');
  };

  const handleRemoveGlobalSize = async (size: string) => {
    if (variantOptions.sizes.length <= 1) return;
    await saveVariantOptions({
      sizes: variantOptions.sizes.filter((s) => s !== size),
      types: variantOptions.types,
      olfactiveFamilies: variantOptions.olfactiveFamilies,
      categories: variantOptions.categories,
    });
  };

  const handleAddGlobalType = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = newTypeOption.trim();
    if (val.length < 2 || variantOptions.types.includes(val)) return;
    await saveVariantOptions({
      sizes: variantOptions.sizes,
      types: [...variantOptions.types, val],
      olfactiveFamilies: variantOptions.olfactiveFamilies,
      categories: variantOptions.categories,
    });
    setNewTypeOption('');
  };

  const handleRemoveGlobalType = async (type: string) => {
    if (variantOptions.types.length <= 1) return;
    await saveVariantOptions({
      sizes: variantOptions.sizes,
      types: variantOptions.types.filter((t) => t !== type),
      olfactiveFamilies: variantOptions.olfactiveFamilies,
      categories: variantOptions.categories,
    });
  };

  const handleAddGlobalFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = newFamilyOption.trim();
    if (val.length < 2 || variantOptions.olfactiveFamilies.includes(val)) return;
    await saveVariantOptions({
      sizes: variantOptions.sizes,
      types: variantOptions.types,
      olfactiveFamilies: [...variantOptions.olfactiveFamilies, val],
      categories: variantOptions.categories,
    });
    setNewFamilyOption('');
  };

  const handleRemoveGlobalFamily = async (family: string) => {
    if (variantOptions.olfactiveFamilies.length <= 1) return;
    await saveVariantOptions({
      sizes: variantOptions.sizes,
      types: variantOptions.types,
      olfactiveFamilies: variantOptions.olfactiveFamilies.filter((f) => f !== family),
      categories: variantOptions.categories,
    });
  };

  const handleAddGlobalCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = newCategoryOption.trim();
    if (
      val.length < 2 ||
      variantOptions.categories.some((c) => c.toLowerCase() === val.toLowerCase())
    ) {
      return;
    }
    await saveVariantOptions({
      sizes: variantOptions.sizes,
      types: variantOptions.types,
      olfactiveFamilies: variantOptions.olfactiveFamilies,
      categories: [...variantOptions.categories, val],
    });
    setNewCategoryOption('');
  };

  const handleRemoveGlobalCategory = async (category: string) => {
    if (variantOptions.categories.length <= 1) return;
    await saveVariantOptions({
      sizes: variantOptions.sizes,
      types: variantOptions.types,
      olfactiveFamilies: variantOptions.olfactiveFamilies,
      categories: variantOptions.categories.filter((c) => c !== category),
    });
  };

  const handleUpdateZoneDraft = (index: number, patch: Partial<ShippingZone>) => {
    setZoneDrafts((prev) => prev.map((z, i) => (i === index ? { ...z, ...patch } : z)));
  };

  const handleRemoveZoneDraft = (index: number) => {
    setZoneDrafts((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  };

  const handleAddZoneDraft = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newZoneName.trim();
    if (!trimmed) return;
    if (zoneDrafts.length >= 40) return;
    if (zoneDrafts.some((z) => z.name.toLowerCase() === trimmed.toLowerCase())) return;
    const cost = Math.max(0, Math.min(500, Number(newZoneCost) || 0));
    const days = Math.max(1, Math.min(30, Math.round(Number(newZoneDays) || 2)));
    const id =
      trimmed
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32) || `zona-${Date.now()}`;
    setZoneDrafts((prev) => [
      ...prev,
      {
        id: prev.some((z) => z.id === id) ? `${id}-${Date.now().toString().slice(-3)}` : id,
        name: trimmed.slice(0, 60),
        shippingPen: Number(cost.toFixed(2)),
        estimatedDays: days,
      },
    ]);
    setNewZoneName('');
    setNewZoneCost('20');
    setNewZoneDays('2');
  };

  const handleSaveShippingZones = async () => {
    const cleaned = zoneDrafts
      .map((z, idx) => ({
        id: (z.id || `zona-${idx + 1}`).trim().slice(0, 40),
        name: z.name.trim().slice(0, 60),
        shippingPen: Number(Math.max(0, Math.min(500, Number(z.shippingPen) || 0)).toFixed(2)),
        estimatedDays: Math.max(1, Math.min(30, Math.round(Number(z.estimatedDays) || 2))),
      }))
      .filter((z) => z.name.length > 0);
    if (cleaned.length === 0) return;
    setSavingZones(true);
    await saveShippingZones(cleaned);
    setSavingZones(false);
  };

  const openEditProduct = (product: Product) => {
    const existingImages = getProductImages(product);
    setIsNewProduct(false);
    setCustomImageUrl('');
    setLocalImageError('');
    setEditingProduct({
      ...product,
      productType: product.productType || variantOptions.types[0] || 'Perfume',
      costPen: product.costPen ?? 0,
      promoPricePen: product.promoPricePen ?? 0,
      images: existingImages.length > 0 ? existingImages : [product.imageUrl],
      variants: Array.isArray(product.variants) ? product.variants.map((v) => ({ ...v })) : [],
    });
    setEditScrollTrigger((prev) => prev + 1);
  };

  const handleAddProductImage = (url: string) => {
    if (!editingProduct) return;
    const trimmed = url.trim().slice(0, MAX_PRODUCT_IMAGE_CHARS);
    if (!trimmed) return;
    if (!isAllowedProductImageSrc(trimmed)) {
      setLocalImageError('Ingresa una URL válida (https://, http:// o /ruta).');
      return;
    }
    setLocalImageError('');
    const current = editingProduct.images ?? (editingProduct.imageUrl ? [editingProduct.imageUrl] : []);
    if (current.length >= 3) return;
    const next = [...current, trimmed];
    setEditingProduct({
      ...editingProduct,
      imageUrl: next[0],
      images: next,
    });
  };

  const handleUploadLocalImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !editingProduct) return;

    const current = editingProduct.images ?? (editingProduct.imageUrl ? [editingProduct.imageUrl] : []);
    const remainingSlots = Math.max(0, 3 - current.length);
    if (remainingSlots <= 0) {
      e.target.value = '';
      return;
    }

    setUploadingLocalImage(true);
    setLocalImageError('');
    const selectedFiles = Array.from(files).slice(0, remainingSlots);
    const uploadedUrls: string[] = [];

    try {
      for (const file of selectedFiles) {
        const compressed = await compressLocalImageFile(file);
        uploadedUrls.push(compressed);
      }

      if (uploadedUrls.length > 0) {
        setEditingProduct((prev) => {
          if (!prev) return prev;
          const prevImages = prev.images ?? (prev.imageUrl ? [prev.imageUrl] : []);
          const next = [...prevImages, ...uploadedUrls].slice(0, 3);
          return {
            ...prev,
            imageUrl: next[0],
            images: next,
          };
        });
        notifyUser(
          uploadedUrls.length === 1 ? 'Imagen local cargada' : `${uploadedUrls.length} imágenes locales cargadas`,
          'Presiona "Guardar Producto" para aplicar los cambios en el catálogo.'
        );
      }
    } catch (error) {
      setLocalImageError(
        error instanceof Error ? error.message : 'No se pudo procesar la imagen seleccionada.'
      );
    } finally {
      setUploadingLocalImage(false);
      e.target.value = '';
    }
  };

  const handleRemoveProductImage = (index: number) => {
    if (!editingProduct) return;
    const current = editingProduct.images ?? [];
    if (current.length <= 1) return;
    const next = current.filter((_, i) => i !== index);
    setEditingProduct({
      ...editingProduct,
      imageUrl: next[0],
      images: next,
    });
  };

  const handleMakePrimaryImage = (index: number) => {
    if (!editingProduct) return;
    const current = [...(editingProduct.images ?? [])];
    if (index <= 0 || index >= current.length) return;
    const [picked] = current.splice(index, 1);
    const next = [picked, ...current];
    setEditingProduct({
      ...editingProduct,
      imageUrl: next[0],
      images: next,
    });
  };

  const handleAddVariantRow = () => {
    if (!editingProduct) return;
    const current = editingProduct.variants ?? [];
    if (current.length >= 20) return;
    const nextSize =
      variantOptions.sizes.find((s) => !current.some((v) => v.size === s)) ||
      variantOptions.sizes[0] ||
      '100ml';
    const nextType = editingProduct.productType || variantOptions.types[0] || 'Perfume';
    const newVar: ProductVariant = {
      id: `var-${Date.now().toString().slice(-5)}-${current.length + 1}`,
      sku: `${editingProduct.sku || 'ADL'}-${nextSize.replace(/\s+/g, '').toUpperCase()}`.slice(0, 40),
      size: nextSize,
      type: nextType,
      costPen: editingProduct.costPen ?? 50,
      pricePen: editingProduct.pricePen || 150,
      promoPricePen: editingProduct.promoPricePen || 0,
      stock: 10,
    };
    setEditingProduct({
      ...editingProduct,
      variants: [...current, newVar],
    });
  };

  const handleUpdateVariantRow = (index: number, patch: Partial<ProductVariant>) => {
    if (!editingProduct) return;
    const next = (editingProduct.variants ?? []).map((v, i) =>
      i === index ? { ...v, ...patch } : v
    );
    setEditingProduct({ ...editingProduct, variants: next });
  };

  const handleRemoveVariantRow = (index: number) => {
    if (!editingProduct) return;
    const next = (editingProduct.variants ?? []).filter((_, i) => i !== index);
    setEditingProduct({ ...editingProduct, variants: next });
  };

  const handleDownloadExcelTemplate = async () => {
    setExcelBusy('template');
    setExcelFeedback(null);
    try {
      await exportProductsTemplateExcel();
      notifyUser(
        'Plantilla Excel descargada',
        'Usa las hojas "Productos", "Variantes" e "Instrucciones" para cargar o actualizar inventario.'
      );
    } catch {
      setExcelFeedback({
        type: 'error',
        message: 'No se pudo generar la plantilla Excel. Intenta nuevamente.',
      });
    } finally {
      setExcelBusy(null);
    }
  };

  const handleExportCatalogExcel = async () => {
    setExcelBusy('export');
    setExcelFeedback(null);
    try {
      await exportProductsToExcel(products);
      notifyUser(
        'Catálogo exportado a Excel',
        `${products.length} producto(s) y sus variantes fueron exportados en formato .xlsx.`
      );
    } catch {
      setExcelFeedback({
        type: 'error',
        message: 'No se pudo exportar el inventario actual a Excel.',
      });
    } finally {
      setExcelBusy(null);
    }
  };

  const handleExcelFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelBusy('parse');
    setExcelFeedback(null);
    setExcelFileName(file.name);
    try {
      const parsed = await parseProductsExcelFile(
        file,
        products,
        variantOptions.olfactiveFamilies,
        variantOptions.categories
      );
      setExcelPreview(parsed);
      if (parsed.items.length === 0 && parsed.issues.length > 0) {
        setExcelFeedback({
          type: 'error',
          message: 'El archivo contiene observaciones bloqueantes y no tiene productos válidos para importar.',
        });
      }
    } catch {
      setExcelPreview(null);
      setExcelFeedback({
        type: 'error',
        message: 'No se pudo leer el archivo .xlsx. Verifica que sea un libro Excel válido.',
      });
    } finally {
      setExcelBusy(null);
      e.target.value = '';
    }
  };

  const handleConfirmExcelImport = async () => {
    if (!excelPreview || excelPreview.items.length === 0) return;
    setExcelBusy('import');
    setExcelFeedback(null);
    try {
      const result = await importProductsBatch(excelPreview.items.map((row) => row.product));
      setExcelFeedback({
        type: 'success',
        message: `Importación finalizada: ${result.created} producto(s) nuevo(s) y ${result.updated} actualizado(s) en la colección "products".`,
      });
      setExcelPreview(null);
      setExcelFileName('');
    } catch {
      setExcelFeedback({
        type: 'error',
        message: 'Ocurrió un error al guardar los productos en Firestore. Verifica tu sesión de administrador.',
      });
    } finally {
      setExcelBusy(null);
    }
  };

  const handleClearExcelPreview = () => {
    setExcelPreview(null);
    setExcelFileName('');
    setExcelFeedback(null);
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const id =
      editingProduct.id ||
      editingProduct.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') + `-${Date.now().toString().slice(-4)}`;

    const imgs = (editingProduct.images ?? []).filter((u) => u.trim().length > 0).slice(0, 3);
    await saveProduct(
      {
        ...editingProduct,
        id,
        imageUrl: imgs[0] || editingProduct.imageUrl || PRODUCT_IMAGE_PRESETS[0].url,
        images: imgs.length > 0 ? imgs : [editingProduct.imageUrl || PRODUCT_IMAGE_PRESETS[0].url],
      },
      isNewProduct
    );
    setEditingProduct(null);
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoTitle.trim() || !promoCode.trim()) return;
    await createPromotion({
      title: promoTitle,
      message: promoMessage,
      targetFamily: promoFamily,
      discountCode: promoCode,
      discountPercent: promoPercent,
      active: true,
    });
    setPromoTitle('');
    setPromoMessage('');
    setPromoCode('');
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThreadId || !adminReply.trim() || !user) return;
    const text = adminReply.trim().slice(0, 1000);
    const threadRef = doc(db, 'chat_threads', selectedThreadId);
    const msgId = `sup-${Date.now()}`;
    const msgRef = doc(db, 'chat_threads', selectedThreadId, 'messages', msgId);

    try {
      const batch = writeBatch(db);
      batch.update(threadRef, {
        lastMessage: text.slice(0, 500),
        unreadByAdmin: 0,
        unreadByUser: 1,
        updatedAt: serverTimestamp(),
      });
      batch.set(msgRef, {
        threadUserId: selectedThreadId,
        senderId: user.uid,
        senderName: user.displayName || 'Asesor AROMI DI LUSSO',
        senderRole: 'support',
        text,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setAdminReply('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `chat_threads/${selectedThreadId}/messages/${msgId}`);
    }
  };

  const handleRunBackup = async (backupType: 'automatico_diario' | 'manual') => {
    setExportingBackup(true);
    try {
      const res = await fetch('/api/v1/backups/package', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          products,
          orders,
          users: allUsers,
          triggeredBy: user?.email || 'admin',
        }),
      });
      const json = await res.json();
      await recordBackup(backupType);

      if (json.ok && json.snapshot) {
        const blob = new Blob([JSON.stringify(json.snapshot, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `AROMI-DI-LUSSO-Backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        notifyUser('Respaldo descargado', `Checksum SHA-256: ${String(json.checksum).slice(0, 14)}...`);
      }
    } finally {
      setExportingBackup(false);
    }
  };

  const handleSaveComplaintResponse = async () => {
    if (!selectedComplaint) return;
    setComplaintFeedback(null);
    setComplaintActionBusy('save');
    const result = await saveComplaintResponse(
      selectedComplaint,
      complaintStatusDraft,
      complaintResponseDraft
    );
    setComplaintActionBusy(null);
    if (!result.ok) {
      setComplaintFeedback({
        type: 'error',
        message: result.error || 'No se pudo grabar la respuesta.',
      });
      return;
    }
    setComplaintFeedback({
      type: 'success',
      message: `Respuesta grabada correctamente con estado "${complaintStatusDraft}".`,
    });
  };

  const handleSendComplaintResponse = async () => {
    if (!selectedComplaint) return;
    setComplaintFeedback(null);
    setComplaintActionBusy('send');
    const result = await sendComplaintResponseEmail(
      selectedComplaint,
      complaintStatusDraft,
      complaintResponseDraft
    );
    setComplaintActionBusy(null);
    if (!result.ok) {
      setComplaintFeedback({
        type: 'error',
        message: result.error || 'No se pudo remitir la respuesta al correo del cliente.',
      });
      return;
    }
    setComplaintFeedback({
      type: 'success',
      message: `Respuesta remitida al correo ${selectedComplaint.email}${result.deliveryRef ? ` (Ref. ${result.deliveryRef})` : ''}.`,
    });
  };

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'analitica', label: 'Ventas Mensuales' },
    { id: 'inventario', label: `Inventario (${products.length})` },
    { id: 'pedidos', label: `Pedidos (${orders.length})` },
    { id: 'reclamos', label: `Reclamos (${complaints.length})` },
    { id: 'usuarios', label: `Usuarios (${allUsers.length})` },
    { id: 'ofertas', label: 'Alertas Push' },
    { id: 'soporte', label: `Chat Vivo (${chatThreads.length})` },
    { id: 'respaldos', label: 'Respaldos' },
  ];

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header & Global PDF Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#E6DFD5] dark:border-[#26221E]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
            Panel de Control Administrativo
          </h1>
          <p className="mt-1 text-sm text-[#5C554E] dark:text-[#A9A29A]">
            Gestión centralizada de inventario, ventas en Soles (S/), logística en tiempo real, clientes y respaldos diarios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => exportSalesReportPdf(orders, products)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Reporte Ventas PDF
          </button>
          <button
            onClick={() => exportInventoryReportPdf(products)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            Inventario PDF
          </button>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#EAE3D9] dark:border-[#282420] pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id
                ? 'bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210]'
                : 'text-[#665E56] dark:text-[#A9A29A] hover:text-[#171513] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Monthly Sales Analytics */}
      {tab === 'analitica' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-5">
              <p className="text-xs text-[#787067] dark:text-[#9A938B]">Ingresos Acumulados</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                {formatPen(analytics.totalRevenue)}
              </p>
            </div>
            <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-5">
              <p className="text-xs text-[#787067] dark:text-[#9A938B]">Pedidos Procesados</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                {analytics.validCount}
              </p>
            </div>
            <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-5">
              <p className="text-xs text-[#787067] dark:text-[#9A938B]">Ticket Promedio</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                {formatPen(analytics.avgTicket)}
              </p>
            </div>
            <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-5">
              <p className="text-xs text-[#787067] dark:text-[#9A938B]">Stock Bajo (≤ 10 u.)</p>
              <p className="mt-2 font-mono-tabular text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                {analytics.lowStock}
              </p>
            </div>
          </div>

          <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  Evolución de Ventas Mensuales (S/)
                </h2>
                <p className="text-xs text-[#787067] dark:text-[#9A938B]">
                  Actualización instantánea con cada pedido confirmado en Firestore
                </p>
              </div>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6DFD5" opacity={0.35} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `S/ ${v}`} />
                  <Tooltip formatter={(value) => formatPen(Number(value))} />
                  <Bar dataKey="ventas" name="Ventas (S/)" fill="#9C7640" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Inventory, Variants, Pricing, Images (max 3) & Web Visibility */}
      {tab === 'inventario' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                Catálogo, Variantes e Inventario
              </h2>
              <p className="text-xs text-[#665E56] dark:text-[#A9A29A]">
                Administra variantes (Tamaño / Tipo), costos, precios de venta, promociones (% de rebaja), hasta 3 fotos y visibilidad en web.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="px-4 py-2 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#787067] dark:text-[#9A938B] bg-[#F3EFE9] dark:bg-[#191714] opacity-60 cursor-not-allowed"
              >
                Restaurar Catálogo Base
              </button>
              <button
                onClick={() => {
                  setIsNewProduct(true);
                  setCustomImageUrl('');
                  setEditingProduct({
                    ...EMPTY_PRODUCT,
                    productType: variantOptions.types[0] || 'Perfume',
                    category: variantOptions.categories[0] || 'Unisex',
                    olfactiveFamily: variantOptions.olfactiveFamilies[0] || 'Amaderado',
                    images: [PRODUCT_IMAGE_PRESETS[0].url],
                    variants: [
                      {
                        id: `var-${Date.now().toString().slice(-4)}-1`,
                        sku: 'ADL-NEW-100',
                        size: variantOptions.sizes.includes('100ml') ? '100ml' : variantOptions.sizes[0] || '100ml',
                        type: variantOptions.types[0] || 'Perfume',
                        costPen: 60,
                        pricePen: 169,
                        promoPricePen: 0,
                        stock: 20,
                      },
                    ],
                  });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Nuevo Producto
              </button>
            </div>
          </div>

          {/* Administrable Global Variant Options (TAMAÑO, TIPO, FAMILIA OLFATIVA & CATEGORÍA) */}
          <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#8C6834] dark:text-[#C5A065]" />
              <h3 className="font-display text-lg font-semibold text-[#171513] dark:text-[#F4F1EC]">
                Atributos Administrables de Variantes (Tamaño, Tipo, Familia Olfativa y Categoría)
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 text-xs">
              {/* TAMAÑOS */}
              <div className="space-y-2.5">
                <p className="font-semibold text-[#5C554E] dark:text-[#B4ADA5]">
                  Tamaños disponibles (ej. 30ml, 50ml, 100ml)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {variantOptions.sizes.map((size) => (
                    <span
                      key={size}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] font-mono-tabular"
                    >
                      {size}
                      {variantOptions.sizes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveGlobalSize(size)}
                          aria-label={`Quitar tamaño ${size}`}
                          className="text-[#8C837A] hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <form onSubmit={handleAddGlobalSize} className="flex gap-2">
                  <input
                    value={newSizeOption}
                    onChange={(e) => setNewSizeOption(e.target.value)}
                    placeholder="Agregar tamaño (ej. 150ml, 250g)"
                    className="flex-1 min-w-0 px-3 py-1.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 font-medium whitespace-nowrap shrink-0 border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] cursor-pointer"
                  >
                    Añadir
                  </button>
                </form>
              </div>

              {/* TIPOS */}
              <div className="space-y-2.5">
                <p className="font-semibold text-[#5C554E] dark:text-[#B4ADA5]">
                  Tipos disponibles (ej. Perfume, Crema, Para Carro, Envases)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {variantOptions.types.map((type) => (
                    <span
                      key={type}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    >
                      {type}
                      {variantOptions.types.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveGlobalType(type)}
                          aria-label={`Quitar tipo ${type}`}
                          className="text-[#8C837A] hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <form onSubmit={handleAddGlobalType} className="flex gap-2">
                  <input
                    value={newTypeOption}
                    onChange={(e) => setNewTypeOption(e.target.value)}
                    placeholder="Agregar tipo (ej. Difusor, Body Mist)"
                    className="flex-1 min-w-0 px-3 py-1.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 font-medium whitespace-nowrap shrink-0 border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] cursor-pointer"
                  >
                    Añadir
                  </button>
                </form>
              </div>

              {/* FAMILIAS OLFATIVAS */}
              <div className="space-y-2.5">
                <p className="font-semibold text-[#5C554E] dark:text-[#B4ADA5]">
                  Familias Olfativas disponibles (ej. Amaderado, Cítrico, Floral)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {variantOptions.olfactiveFamilies.map((family) => (
                    <span
                      key={family}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    >
                      {family}
                      {variantOptions.olfactiveFamilies.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveGlobalFamily(family)}
                          aria-label={`Quitar familia olfativa ${family}`}
                          className="text-[#8C837A] hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <form onSubmit={handleAddGlobalFamily} className="flex gap-2">
                  <input
                    value={newFamilyOption}
                    onChange={(e) => setNewFamilyOption(e.target.value)}
                    placeholder="Agregar familia (ej. Gourmand, Cuero)"
                    className="flex-1 min-w-0 px-3 py-1.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 font-medium whitespace-nowrap shrink-0 border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] cursor-pointer"
                  >
                    Añadir
                  </button>
                </form>
              </div>

              {/* CATEGORÍAS */}
              <div className="space-y-2.5">
                <p className="font-semibold text-[#5C554E] dark:text-[#B4ADA5]">
                  Categorías disponibles (ej. Unisex, Masculino, Femenino, Extrait)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {variantOptions.categories.map((category) => (
                    <span
                      key={category}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    >
                      {category}
                      {variantOptions.categories.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveGlobalCategory(category)}
                          aria-label={`Quitar categoría ${category}`}
                          className="text-[#8C837A] hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                <form onSubmit={handleAddGlobalCategory} className="flex gap-2">
                  <input
                    value={newCategoryOption}
                    onChange={(e) => setNewCategoryOption(e.target.value)}
                    placeholder="Agregar categoría (ej. Nicho, Infantil)"
                    className="flex-1 min-w-0 px-3 py-1.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 font-medium whitespace-nowrap shrink-0 border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] cursor-pointer"
                  >
                    Añadir
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Excel (.XLSX) Bulk Export & Import for Firestore "products" (with Variants) */}
          <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#8C6834] dark:text-[#C5A065]" />
                  <h3 className="font-display text-lg font-semibold text-[#171513] dark:text-[#F4F1EC]">
                    Carga y Descarga Masiva en Excel (.XLSX)
                  </h3>
                </div>
                <p className="text-xs text-[#665E56] dark:text-[#A9A29A] leading-relaxed">
                  Estructura sincronizada con la colección <span className="font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">products</span> en Firestore: incluye las hojas <strong className="font-medium">Productos</strong>, <strong className="font-medium">Variantes</strong> (enlazadas por <span className="font-mono-tabular">productId</span> o <span className="font-mono-tabular">productSku</span>, hasta 20 por producto) e <strong className="font-medium">Instrucciones</strong>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadExcelTemplate}
                  disabled={excelBusy !== null}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-[#8C6834] dark:hover:border-[#C5A065] disabled:opacity-50 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  {excelBusy === 'template' ? 'Generando...' : 'Descargar Plantilla (.xlsx)'}
                </button>

                <button
                  type="button"
                  onClick={handleExportCatalogExcel}
                  disabled={excelBusy !== null}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] hover:bg-[#FAF8F5] dark:hover:bg-[#1E1B18] disabled:opacity-50 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  {excelBusy === 'export' ? 'Exportando...' : 'Exportar Catálogo (.xlsx)'}
                </button>

                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={handleExcelFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => excelInputRef.current?.click()}
                  disabled={excelBusy !== null}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {excelBusy === 'parse' ? 'Validando Excel...' : 'Importar desde Excel (.xlsx)'}
                </button>
              </div>
            </div>

            {excelFeedback && (
              <div
                className={`px-3.5 py-2.5 text-xs border flex items-center justify-between gap-3 ${
                  excelFeedback.type === 'success'
                    ? 'border-emerald-700/30 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200'
                    : 'border-red-700/30 bg-red-50/70 text-red-900 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-200'
                }`}
              >
                <span>{excelFeedback.message}</span>
                <button
                  type="button"
                  onClick={() => setExcelFeedback(null)}
                  aria-label="Cerrar aviso"
                  className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {excelPreview && (
              <div className="border-t border-[#E6DFD5] dark:border-[#2C2824] pt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC]">
                      Vista previa de importación: <span className="font-mono-tabular font-normal">{excelFileName}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-[#665E56] dark:text-[#A9A29A] font-mono-tabular">
                      <span>Listos: <strong className="text-[#171513] dark:text-[#F4F1EC]">{excelPreview.items.length}</strong></span>
                      <span>Nuevos: <strong className="text-emerald-700 dark:text-emerald-400">{excelPreview.createdCount}</strong></span>
                      <span>Actualizaciones: <strong className="text-[#8C6834] dark:text-[#C5A065]">{excelPreview.updatedCount}</strong></span>
                      <span>Variantes: <strong className="text-[#171513] dark:text-[#F4F1EC]">{excelPreview.totalVariants}</strong></span>
                      <span>Observaciones: <strong className={excelPreview.issues.some((i) => i.severity === 'error') ? 'text-red-700 dark:text-red-400' : 'text-[#171513] dark:text-[#F4F1EC]'}>{excelPreview.issues.length}</strong></span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleClearExcelPreview}
                      disabled={excelBusy === 'import'}
                      className="px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border border-[#D8CEC0] dark:border-[#342F2A] text-[#5C554E] dark:text-[#B4ADA5] cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmExcelImport}
                      disabled={excelPreview.items.length === 0 || excelBusy === 'import'}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {excelBusy === 'import'
                        ? 'Importando en Firestore...'
                        : `Confirmar e Importar (${excelPreview.items.length})`}
                    </button>
                  </div>
                </div>

                {excelPreview.issues.length > 0 && (
                  <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-[#FAF8F5] dark:bg-[#11100E] p-3 space-y-1.5 max-h-40 overflow-y-auto">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#665E56] dark:text-[#A9A29A]">
                      Validaciones detectadas ({excelPreview.issues.length})
                    </p>
                    {excelPreview.issues.map((issue, idx) => (
                      <div
                        key={`${issue.sheet}-${issue.rowNumber}-${idx}`}
                        className={`text-xs flex items-start gap-2 ${
                          issue.severity === 'error'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-[#8C6834] dark:text-[#D4B179]'
                        }`}
                      >
                        <span className="font-mono-tabular shrink-0 font-semibold">
                          [{issue.severity === 'error' ? 'Error' : 'Aviso'} · {issue.sheet} F{issue.rowNumber}]
                        </span>
                        <span>{issue.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                {excelPreview.items.length > 0 && (
                  <div className="overflow-x-auto border border-[#E6DFD5] dark:border-[#2C2824]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF8F5] dark:bg-[#11100E] border-b border-[#E6DFD5] dark:border-[#2C2824] text-[11px] uppercase tracking-wider text-[#665E56] dark:text-[#A9A29A]">
                        <tr>
                          <th className="py-2 px-3 font-medium">Acción</th>
                          <th className="py-2 px-3 font-medium">SKU</th>
                          <th className="py-2 px-3 font-medium">Producto</th>
                          <th className="py-2 px-3 font-medium">Categoría / Familia</th>
                          <th className="py-2 px-3 font-medium text-right">Precio (S/)</th>
                          <th className="py-2 px-3 font-medium text-right">Variantes</th>
                          <th className="py-2 px-3 font-medium text-right">Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAE2] dark:divide-[#26221E]">
                        {excelPreview.items.slice(0, 25).map((row) => (
                          <tr key={row.product.id} className="hover:bg-[#FAF8F5]/60 dark:hover:bg-[#1E1B18]/40">
                            <td className="py-2 px-3 whitespace-nowrap font-mono-tabular">
                              <span
                                className={
                                  row.isUpdate
                                    ? 'text-[#8C6834] dark:text-[#C5A065] font-semibold'
                                    : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                }
                              >
                                {row.isUpdate ? 'Actualizar' : 'Nuevo'}
                              </span>
                            </td>
                            <td className="py-2 px-3 font-mono-tabular text-[#5C554E] dark:text-[#B4ADA5]">
                              {row.product.sku}
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-medium text-[#171513] dark:text-[#F4F1EC]">
                                {row.product.name}
                              </div>
                              <div className="text-[11px] text-[#787067] dark:text-[#9A938B] font-mono-tabular">
                                id: {row.product.id}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-[#5C554E] dark:text-[#B4ADA5]">
                              {row.product.category} · {row.product.olfactiveFamily}
                            </td>
                            <td className="py-2 px-3 text-right font-mono-tabular">
                              {formatPen(row.product.pricePen)}
                              {row.product.promoPricePen && row.product.promoPricePen > 0 ? (
                                <div className="text-[11px] text-[#8C6834] dark:text-[#C5A065]">
                                  Promo {formatPen(row.product.promoPricePen)}
                                </div>
                              ) : null}
                            </td>
                            <td className="py-2 px-3 text-right font-mono-tabular">
                              {row.product.variants?.length ?? 0}
                            </td>
                            <td className="py-2 px-3 text-right font-mono-tabular font-medium">
                              {row.product.stock}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {excelPreview.items.length > 25 && (
                      <p className="px-3 py-2 text-[11px] text-[#787067] dark:text-[#9A938B] border-t border-[#EFEAE2] dark:border-[#26221E]">
                        Mostrando los primeros 25 de {excelPreview.items.length} productos listos para importar.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Product Create / Edit Form */}
          {editingProduct && (() => {
            const editPromoPct = getPromoDiscountPercent(
              editingProduct.pricePen,
              editingProduct.promoPricePen
            );
            const editEffectivePrice = getEffectivePricePen(
              editingProduct.pricePen,
              editingProduct.promoPricePen
            );
            const editCost = Number(editingProduct.costPen) || 0;
            const editProfit = editEffectivePrice - editCost;
            const editMarginPct =
              editEffectivePrice > 0 ? Math.round((editProfit / editEffectivePrice) * 100) : 0;
            const editImages = editingProduct.images ?? [];
            const editVariants = editingProduct.variants ?? [];

            return (
              <form
                ref={productEditFormRef}
                onSubmit={handleSaveProductForm}
                className="scroll-mt-24 border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE3D9] dark:border-[#282420]">
                  <h3 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                    {isNewProduct ? 'Registrar Nuevo Producto' : `Editando: ${editingProduct.name}`}
                  </h3>

                  {/* Web Catalog Visibility Toggle */}
                  <label className="inline-flex items-center gap-3 text-xs font-medium cursor-pointer select-none">
                    <span className="text-[#5C554E] dark:text-[#B4ADA5]">
                      Mostrar en el catálogo web:
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editingProduct.active}
                      onClick={() =>
                        setEditingProduct({ ...editingProduct, active: !editingProduct.active })
                      }
                      className={`relative inline-flex h-6 w-11 items-center transition-colors cursor-pointer ${
                        editingProduct.active
                          ? 'bg-[#171513] dark:bg-[#C5A065]'
                          : 'bg-[#D8CEC0] dark:bg-[#342F2A]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 bg-white dark:bg-[#141210] transition-transform ${
                          editingProduct.active ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <span className="font-semibold text-[#171513] dark:text-[#F4F1EC] w-14">
                      {editingProduct.active ? 'Visible' : 'Oculto'}
                    </span>
                  </label>
                </div>

                {/* Section A: General Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
                  <div>
                    <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">Nombre del Producto</label>
                    <input
                      ref={productNameInputRef}
                      required
                      value={editingProduct.name}
                      onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                      className="w-full px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">SKU Base</label>
                    <input
                      required
                      value={editingProduct.sku}
                      onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                      className="w-full px-3 py-2 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">Tipo Principal</label>
                    <select
                      value={editingProduct.productType || variantOptions.types[0]}
                      onChange={(e) => setEditingProduct({ ...editingProduct, productType: e.target.value })}
                      className="w-full px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    >
                      {variantOptions.types.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">Inspiración / Línea</label>
                    <input
                      required
                      value={editingProduct.inspiredBy}
                      onChange={(e) => setEditingProduct({ ...editingProduct, inspiredBy: e.target.value })}
                      className="w-full px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">Categoría</label>
                    <select
                      value={editingProduct.category || variantOptions.categories[0] || 'Unisex'}
                      onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value as PerfumeCategory })}
                      className="w-full px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    >
                      {Array.from(
                        new Set([
                          ...variantOptions.categories,
                          ...(editingProduct.category ? [editingProduct.category] : []),
                        ])
                      ).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">Familia Olfativa</label>
                    <select
                      value={editingProduct.olfactiveFamily || variantOptions.olfactiveFamilies[0] || 'Amaderado'}
                      onChange={(e) => setEditingProduct({ ...editingProduct, olfactiveFamily: e.target.value as OlfactiveFamily })}
                      className="w-full px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    >
                      {Array.from(
                        new Set([
                          ...variantOptions.olfactiveFamilies,
                          ...(editingProduct.olfactiveFamily ? [editingProduct.olfactiveFamily] : []),
                        ])
                      ).map((family) => (
                        <option key={family} value={family}>
                          {family}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">Concentración</label>
                    <input
                      required
                      value={editingProduct.concentration}
                      onChange={(e) => setEditingProduct({ ...editingProduct, concentration: e.target.value })}
                      className="w-full px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">Volumen base (ml)</label>
                    <input
                      required
                      type="number"
                      min={5}
                      max={500}
                      value={editingProduct.volumeMl}
                      onChange={(e) => setEditingProduct({ ...editingProduct, volumeMl: Number(e.target.value) })}
                      className="w-full px-3 py-2 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                  </div>
                </div>

                {/* Section B: Cost, Sale Price & Promo Price (with live discount %) */}
                <div className="p-4 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#EAE3D9] dark:border-[#282420] space-y-3 text-xs">
                  <p className="font-semibold text-[#171513] dark:text-[#F4F1EC]">
                    Estructura de Costos y Precios (S/)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
                    <div>
                      <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">
                        Costo por Producto (S/)
                      </label>
                      <input
                        required
                        type="number"
                        min={0}
                        step="0.5"
                        value={editingProduct.costPen ?? 0}
                        onChange={(e) => setEditingProduct({ ...editingProduct, costPen: Number(e.target.value) })}
                        className="w-full px-3 py-2 font-mono-tabular bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">
                        Precio de Venta (S/)
                      </label>
                      <input
                        required
                        type="number"
                        min={1}
                        step="0.5"
                        value={editingProduct.pricePen}
                        onChange={(e) => setEditingProduct({ ...editingProduct, pricePen: Number(e.target.value) })}
                        className="w-full px-3 py-2 font-mono-tabular bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">
                        Precio de Promoción (S/)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={editingProduct.promoPricePen ?? 0}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            promoPricePen: e.target.value ? Number(e.target.value) : 0,
                          })
                        }
                        placeholder="0 = sin promoción"
                        className="w-full px-3 py-2 font-mono-tabular bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824]"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-[#665E56] dark:text-[#A9A29A]">
                        Stock {editVariants.length > 0 ? '(Suma variantes)' : '(Unidades)'}
                      </label>
                      <input
                        required
                        type="number"
                        min={0}
                        disabled={editVariants.length > 0}
                        value={
                          editVariants.length > 0
                            ? editVariants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
                            : editingProduct.stock
                        }
                        onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                        className="w-full px-3 py-2 font-mono-tabular bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824] disabled:opacity-65"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1 pt-1 font-mono-tabular">
                    {editPromoPct > 0 ? (
                      <span className="font-semibold text-[#8C6834] dark:text-[#C5A065]">
                        Rebaja promocional: -{editPromoPct}% respecto al Precio de Venta ({formatPen(editingProduct.pricePen)} → {formatPen(editEffectivePrice)})
                      </span>
                    ) : (
                      <span className="text-[#787067] dark:text-[#9A938B]">
                        Sin promoción activa (registra un Precio de Promoción menor al Precio de Venta para calcular % de rebaja)
                      </span>
                    )}
                    <span className="text-[#5C554E] dark:text-[#B4ADA5]">
                      Utilidad bruta: {formatPen(editProfit)} ({editMarginPct}%)
                    </span>
                  </div>
                </div>

                {/* Section C: Product Images Manager (Maximum 3 Images) */}
                <div className="p-4 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#EAE3D9] dark:border-[#282420] space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[#171513] dark:text-[#F4F1EC] flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-[#8C6834] dark:text-[#C5A065]" />
                      Imágenes del Producto ({editImages.length} / 3 máximo)
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[11px] text-[#787067] dark:text-[#9A938B]">
                        La primera imagen se muestra como portada en el catálogo.
                      </span>
                      <button
                        type="button"
                        onClick={() => setAdminImageFitWidth((prev) => !prev)}
                        className="px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 border border-[#D8CEC0] dark:border-[#342F2A] bg-white dark:bg-[#181613] text-[#171513] dark:text-[#F4F1EC] hover:border-[#8C6834] dark:hover:border-[#C5A065] cursor-pointer"
                      >
                        {adminImageFitWidth ? 'Ajuste: Al ancho' : 'Ajuste: Recorte 4:3'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                    {editImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="border border-[#D8CEC0] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-2 space-y-2"
                      >
                        <div
                          className={
                            adminImageFitWidth
                              ? 'w-full overflow-hidden bg-[#EFE9DF] dark:bg-[#221F1B] flex items-center justify-center'
                              : 'aspect-[4/3] overflow-hidden bg-[#EFE9DF] dark:bg-[#221F1B]'
                          }
                        >
                          <img
                            src={imgUrl}
                            alt={`Imagen ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className={
                              adminImageFitWidth
                                ? 'w-full h-auto max-h-64 object-contain block'
                                : 'w-full h-full object-cover'
                            }
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          {idx === 0 ? (
                            <span className="font-semibold text-[#8C6834] dark:text-[#C5A065]">
                              Portada principal
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleMakePrimaryImage(idx)}
                              className="inline-flex items-center gap-1 text-[#5C554E] dark:text-[#B4ADA5] hover:text-[#8C6834] cursor-pointer"
                            >
                              <Star className="w-3 h-3" />
                              Hacer portada
                            </button>
                          )}
                          {editImages.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveProductImage(idx)}
                              className="text-[#8C837A] hover:text-red-600 cursor-pointer"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {editImages.length < 3 ? (
                    <div className="space-y-3 pt-2">
                      {/* Local Folder Upload Control */}
                      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white dark:bg-[#181613] border border-dashed border-[#C5A065]/70">
                        <div>
                          <p className="font-medium text-[#171513] dark:text-[#F4F1EC]">
                            Cargar imágenes desde carpeta local
                          </p>
                          <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">
                            JPG, PNG o WebP (se optimizan automáticamente · puedes subir hasta {3 - editImages.length}{' '}
                            {3 - editImages.length === 1 ? 'imagen más' : 'imágenes más'}).
                          </p>
                        </div>
                        <input
                          ref={localFileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          multiple={3 - editImages.length > 1}
                          onChange={handleUploadLocalImages}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={uploadingLocalImage}
                          onClick={() => localFileInputRef.current?.click()}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingLocalImage ? 'Optimizando imagen...' : 'Seleccionar desde PC / Carpeta'}
                        </button>
                      </div>

                      {localImageError && (
                        <p className="text-xs text-red-600 dark:text-red-400">{localImageError}</p>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 opacity-60">
                        <div className="flex gap-2">
                          <select
                            value={selectedPresetUrl}
                            disabled
                            aria-disabled="true"
                            onChange={(e) => setSelectedPresetUrl(e.target.value)}
                            className="flex-1 px-2.5 py-2 bg-[#F3EFE9] dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824] text-[#787067] dark:text-[#9A938B] cursor-not-allowed"
                          >
                            {PRODUCT_IMAGE_PRESETS.map((preset) => (
                              <option key={preset.url} value={preset.url}>
                                {preset.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            title="Opción desactivada"
                            className="px-3.5 py-2 font-medium border border-[#D8CEC0] dark:border-[#2C2824] text-[#787067] dark:text-[#9A938B] whitespace-nowrap cursor-not-allowed"
                          >
                            + Foto Galería
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            value={customImageUrl}
                            disabled
                            aria-disabled="true"
                            onChange={(e) => setCustomImageUrl(e.target.value)}
                            placeholder="Importar desde URL (desactivado)"
                            className="flex-1 px-2.5 py-2 bg-[#F3EFE9] dark:bg-[#191714] border border-[#D8CEC0] dark:border-[#2C2824] text-[#787067] dark:text-[#9A938B] cursor-not-allowed"
                          />
                          <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            title="Opción desactivada"
                            className="px-3.5 py-2 font-medium border border-[#D8CEC0] dark:border-[#2C2824] text-[#787067] dark:text-[#9A938B] whitespace-nowrap cursor-not-allowed"
                          >
                            + URL
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#787067] dark:text-[#9A938B] pt-1">
                      Límite de 3 imágenes alcanzado. Presiona "Quitar" en alguna imagen si deseas cargar otra desde tu carpeta local.
                    </p>
                  )}
                </div>

                {/* Section D: Product Variants Manager (TAMAÑO & TIPO) */}
                <div className="p-4 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#EAE3D9] dark:border-[#282420] space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#171513] dark:text-[#F4F1EC]">
                        Variantes del Producto ({editVariants.length})
                      </p>
                      <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">
                        Configura presentaciones por Tipo (Perfume, Crema, Para Carro, Envases) y Tamaño (30ml, 50ml, 100ml) con su propio costo, precio y promoción.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddVariantRow}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Agregar Variante
                    </button>
                  </div>

                  {editVariants.length > 0 && (
                    <div className="space-y-2.5">
                      {editVariants.map((variant, idx) => {
                        const varDiscount = getPromoDiscountPercent(
                          variant.pricePen,
                          variant.promoPricePen
                        );
                        return (
                          <div
                            key={variant.id}
                            className="p-3 bg-white dark:bg-[#181613] border border-[#D8CEC0] dark:border-[#2C2824] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2.5 items-end"
                          >
                            <div className="lg:col-span-2">
                              <label className="block mb-1 text-[11px] text-[#787067]">Tipo</label>
                              <select
                                value={variant.type}
                                onChange={(e) => handleUpdateVariantRow(idx, { type: e.target.value })}
                                className="w-full px-2 py-1.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                              >
                                {Array.from(new Set([...variantOptions.types, variant.type])).map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="lg:col-span-2">
                              <label className="block mb-1 text-[11px] text-[#787067]">Tamaño</label>
                              <select
                                value={variant.size}
                                onChange={(e) => handleUpdateVariantRow(idx, { size: e.target.value })}
                                className="w-full px-2 py-1.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                              >
                                {Array.from(new Set([...variantOptions.sizes, variant.size])).map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="lg:col-span-2">
                              <label className="block mb-1 text-[11px] text-[#787067]">SKU</label>
                              <input
                                value={variant.sku}
                                onChange={(e) => handleUpdateVariantRow(idx, { sku: e.target.value })}
                                className="w-full px-2 py-1.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                              />
                            </div>
                            <div className="lg:col-span-1">
                              <label className="block mb-1 text-[11px] text-[#787067]">Costo S/</label>
                              <input
                                type="number"
                                min={0}
                                step="0.5"
                                value={variant.costPen}
                                onChange={(e) =>
                                  handleUpdateVariantRow(idx, { costPen: Number(e.target.value) })
                                }
                                className="w-full px-2 py-1.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                              />
                            </div>
                            <div className="lg:col-span-2">
                              <label className="block mb-1 text-[11px] text-[#787067]">P. Venta S/</label>
                              <input
                                type="number"
                                min={1}
                                step="0.5"
                                value={variant.pricePen}
                                onChange={(e) =>
                                  handleUpdateVariantRow(idx, { pricePen: Number(e.target.value) })
                                }
                                className="w-full px-2 py-1.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                              />
                            </div>
                            <div className="lg:col-span-1">
                              <label className="block mb-1 text-[11px] text-[#787067]">
                                Promo {varDiscount > 0 ? `(-${varDiscount}%)` : 'S/'}
                              </label>
                              <input
                                type="number"
                                min={0}
                                step="0.5"
                                value={variant.promoPricePen ?? 0}
                                onChange={(e) =>
                                  handleUpdateVariantRow(idx, {
                                    promoPricePen: e.target.value ? Number(e.target.value) : 0,
                                  })
                                }
                                className="w-full px-2 py-1.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                              />
                            </div>
                            <div className="lg:col-span-1">
                              <label className="block mb-1 text-[11px] text-[#787067]">Stock</label>
                              <input
                                type="number"
                                min={0}
                                value={variant.stock}
                                onChange={(e) =>
                                  handleUpdateVariantRow(idx, { stock: Number(e.target.value) })
                                }
                                className="w-full px-2 py-1.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                              />
                            </div>
                            <div className="lg:col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleRemoveVariantRow(idx)}
                                aria-label="Eliminar variante"
                                className="p-2 text-[#8C837A] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section E: Olfactive Notes & Description */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                  <input
                    required
                    placeholder="Notas de Salida"
                    value={editingProduct.topNotes}
                    onChange={(e) => setEditingProduct({ ...editingProduct, topNotes: e.target.value })}
                    className="px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                  <input
                    required
                    placeholder="Notas de Corazón"
                    value={editingProduct.heartNotes}
                    onChange={(e) => setEditingProduct({ ...editingProduct, heartNotes: e.target.value })}
                    className="px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                  <input
                    required
                    placeholder="Notas de Fondo"
                    value={editingProduct.baseNotes}
                    onChange={(e) => setEditingProduct({ ...editingProduct, baseNotes: e.target.value })}
                    className="px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                </div>

                <textarea
                  required
                  rows={2}
                  placeholder="Descripción detallada del producto (mín. 10 caracteres)..."
                  value={editingProduct.description}
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                />

                <div className="flex gap-2.5">
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
                  >
                    Guardar Producto en Firestore
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="px-4 py-2.5 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            );
          })()}

          {/* Inventory Table */}
          <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613]">
            <div className="p-4 border-b border-[#EAE3D9] dark:border-[#282420] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
                <label
                  htmlFor="admin-inventory-product-search"
                  className="text-xs font-semibold text-[#171513] dark:text-[#F4F1EC] whitespace-nowrap"
                >
                  Nombres de Producto
                </label>
                <div className="relative flex-1 max-w-md min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-[#8C837A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-inventory-product-search"
                    type="text"
                    value={inventoryProductSearch}
                    onChange={(e) => setInventoryProductSearch(e.target.value)}
                    placeholder="Buscar por nombre de producto o SKU..."
                    className="w-full pl-8 pr-8 py-2 text-xs bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC] placeholder:text-[#8C837A] focus:outline-none focus:border-[#9C7640] dark:focus:border-[#C5A065]"
                  />
                  {inventoryProductSearch && (
                    <button
                      type="button"
                      onClick={() => setInventoryProductSearch('')}
                      aria-label="Limpiar búsqueda de productos"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C837A] hover:text-[#171513] dark:hover:text-[#F4F1EC] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <span className="text-[11px] font-mono-tabular text-[#787067] dark:text-[#9A938B] whitespace-nowrap">
                {filteredInventoryProducts.length} de {products.length} productos
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EAE3D9] dark:border-[#282420] text-[#787067] dark:text-[#9A938B]">
                  <tr>
                    <th className="py-3 px-4">Producto</th>
                    <th className="py-3 px-4">Tipo / Variantes</th>
                    <th className="py-3 px-4 text-right">Costo</th>
                    <th className="py-3 px-4 text-right">P. Venta</th>
                    <th className="py-3 px-4 text-right">P. Promo</th>
                    <th className="py-3 px-4 text-right">Stock</th>
                    <th className="py-3 px-4 text-center">Catálogo Web</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0] dark:divide-[#24201C]">
                  {filteredInventoryProducts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 px-4 text-center text-xs text-[#787067] dark:text-[#9A938B]">
                        <p>No se encontraron productos que coincidan con "{inventoryProductSearch}".</p>
                        {inventoryProductSearch && (
                          <button
                            type="button"
                            onClick={() => setInventoryProductSearch('')}
                            className="mt-2.5 px-3 py-1.5 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-[#8C6834] dark:hover:border-[#C5A065] cursor-pointer"
                          >
                            Limpiar búsqueda
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredInventoryProducts.map((p) => {
                      const imgs = getProductImages(p);
                      const promoPct = getPromoDiscountPercent(p.pricePen, p.promoPricePen);
                      const varCount = p.variants?.length ?? 0;

                      return (
                        <tr key={p.id} className={!p.active ? 'opacity-65' : ''}>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={imgs[0] || p.imageUrl}
                                alt={p.name}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 object-contain bg-[#EFE9DF] dark:bg-[#221F1B] shrink-0"
                              />
                              <div>
                                <p className="font-medium text-[#171513] dark:text-[#F4F1EC]">{p.name}</p>
                                <p className="text-[11px] font-mono-tabular text-[#787067] dark:text-[#9A938B]">
                                  {p.sku} · {imgs.length}/3 fotos
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#5C554E] dark:text-[#B4ADA5]">
                            <p>{p.productType || 'Perfume'}</p>
                            <p className="text-[11px] text-[#787067] dark:text-[#9A938B]">
                              {varCount > 0 ? `${varCount} variantes` : `${p.volumeMl} ml`}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular text-[#665E56] dark:text-[#A9A29A]">
                            {formatPen(p.costPen ?? 0)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC]">
                            {formatPen(p.pricePen)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular">
                            {promoPct > 0 && p.promoPricePen ? (
                              <div>
                                <span className="font-semibold text-[#8C6834] dark:text-[#C5A065]">
                                  {formatPen(p.promoPricePen)}
                                </span>
                                <span className="block text-[11px] text-[#8C6834] dark:text-[#C5A065]">
                                  -{promoPct}%
                                </span>
                              </div>
                            ) : (
                              <span className="text-[#8C837A]">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular">{p.stock}</td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => toggleProductVisibility(p)}
                              title={p.active ? 'Ocultar del catálogo web' : 'Mostrar en el catálogo web'}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium border transition-colors cursor-pointer ${
                                p.active
                                  ? 'border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#F4F1EC]'
                                  : 'border-[#D8CEC0] dark:border-[#342F2A] text-[#8C837A]'
                              }`}
                            >
                              {p.active ? (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  Visible
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  Oculto
                                </>
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                            <button
                              onClick={() => openEditProduct(p)}
                              className="text-[#8C6834] dark:text-[#C5A065] hover:underline cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              onClick={() => deleteProductById(p.id)}
                              aria-label={`Eliminar ${p.name}`}
                              className="text-[#8C837A] hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Real-Time Shipment Control & Administrable Ciudad / Región Shipping Tariffs */}
      {tab === 'pedidos' && (
        <div className="space-y-8">
          {/* Administrable Ciudad / Región & Shipping Rates */}
          <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC] flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
                  Ciudades / Regiones y Tarifas de Envío (S/)
                </h2>
                <p className="mt-1 text-xs text-[#665E56] dark:text-[#A9A29A]">
                  Administra las ciudades o regiones habilitadas en el checkout y el valor del envío en Soles (envío gratis automático desde S/ 150).
                </p>
              </div>
              <button
                type="button"
                disabled={savingZones || zoneDrafts.length === 0}
                onClick={handleSaveShippingZones}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingZones ? 'Guardando tarifas...' : 'Guardar Tarifas de Envío'}
              </button>
            </div>

            <div className="overflow-x-auto border border-[#EAE3D9] dark:border-[#282420]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#EAE3D9] dark:border-[#282420] bg-[#FAF8F5] dark:bg-[#11100E] text-[#787067] dark:text-[#9A938B]">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Ciudad / Región</th>
                    <th className="py-2.5 px-3 font-medium">Valor de Envío (S/)</th>
                    <th className="py-2.5 px-3 font-medium">Días estimados</th>
                    <th className="py-2.5 px-3 font-medium text-right">Quitar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0] dark:divide-[#24201C]">
                  {zoneDrafts.map((zone, idx) => (
                    <tr key={zone.id}>
                      <td className="py-2 px-3">
                        <input
                          value={zone.name}
                          onChange={(e) => handleUpdateZoneDraft(idx, { name: e.target.value })}
                          className="w-full min-w-[180px] px-2.5 py-1.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={0}
                          max={500}
                          step="0.5"
                          value={zone.shippingPen}
                          onChange={(e) =>
                            handleUpdateZoneDraft(idx, { shippingPen: Number(e.target.value) })
                          }
                          className="w-28 px-2.5 py-1.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={zone.estimatedDays ?? 2}
                          onChange={(e) =>
                            handleUpdateZoneDraft(idx, { estimatedDays: Number(e.target.value) })
                          }
                          className="w-24 px-2.5 py-1.5 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          disabled={zoneDrafts.length <= 1}
                          onClick={() => handleRemoveZoneDraft(idx)}
                          aria-label={`Eliminar ${zone.name}`}
                          className="p-1.5 text-[#8C837A] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form
              onSubmit={handleAddZoneDraft}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs pt-1"
            >
              <input
                value={newZoneName}
                onChange={(e) => setNewZoneName(e.target.value)}
                placeholder="Nueva Ciudad / Región (ej. Ica, Huancayo, Tacna)"
                className="sm:col-span-6 px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
              />
              <input
                type="number"
                min={0}
                max={500}
                step="0.5"
                value={newZoneCost}
                onChange={(e) => setNewZoneCost(e.target.value)}
                placeholder="Tarifa S/"
                aria-label="Tarifa de envío en Soles"
                className="sm:col-span-2 px-3 py-2 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
              />
              <input
                type="number"
                min={1}
                max={30}
                value={newZoneDays}
                onChange={(e) => setNewZoneDays(e.target.value)}
                placeholder="Días"
                aria-label="Días estimados de entrega"
                className="sm:col-span-2 px-3 py-2 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
              />
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 font-medium border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar
              </button>
            </form>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC] flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
              Gestión de Pedidos y Envíos en Tiempo Real
            </h2>
            {orders.length === 0 ? (
              <p className="text-sm text-[#665E56] dark:text-[#A9A29A] p-8 border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613]">
                Aún no hay pedidos registrados.
              </p>
            ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono-tabular text-sm font-semibold text-[#171513] dark:text-[#F4F1EC]">
                        {order.orderNumber} · {order.customerName}
                      </p>
                      <p className="text-xs text-[#665E56] dark:text-[#A9A29A]">
                        Guía {order.trackingCode} · {order.district}, {order.city} · {formatPen(order.totalPen)}
                      </p>
                      {(order.yapeOperationNumber || order.paymentSecurityCode) && (
                        <p className="text-[11px] font-mono-tabular text-[#8C6834] dark:text-[#C5A065] mt-0.5">
                          {order.paymentBank}
                          {order.yapeOperationNumber ? ` · Nro. Operación: ${order.yapeOperationNumber}` : ''}
                          {order.paymentSecurityCode ? ` · Cód. Seguridad: ${order.paymentSecurityCode}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-semibold text-[#8C6834] dark:text-[#C5A065]">
                        {ORDER_STATUS_META[order.status].label}
                      </span>
                      {order.paymentReceiptImage && (
                        <button
                          type="button"
                          onClick={() =>
                            setReceiptPreviewOrder({
                              orderNumber: order.orderNumber,
                              customerName: order.customerName,
                              paymentMethod: order.paymentMethod,
                              paymentBank: order.paymentBank,
                              imageUrl: order.paymentReceiptImage!,
                              fileName: order.paymentReceiptName,
                            })
                          }
                          title="Ver comprobante de transferencia adjunto"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#8C6834] dark:border-[#C5A065] text-[#8C6834] dark:text-[#C5A065] hover:bg-[#8C6834] hover:text-white dark:hover:bg-[#C5A065] dark:hover:text-[#141210] transition-colors cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          Ver comprobante
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => exportOrderReceiptPdf(order)}
                        title={`Descargar ${order.invoiceType} en PDF`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] hover:border-[#8C6834] dark:hover:border-[#C5A065] hover:text-[#8C6834] dark:hover:text-[#C5A065] transition-colors cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        PDF
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                    <input
                      value={orderLocations[order.id] ?? order.currentLocation}
                      onChange={(e) =>
                        setOrderLocations((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      placeholder="Ubicación actual del envío..."
                      className="md:col-span-5 px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                    <input
                      value={orderNotes[order.id] ?? ''}
                      onChange={(e) =>
                        setOrderNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      placeholder="Nota opcional (ej. Courier motorizado asignado)"
                      className="md:col-span-4 px-3 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                    />
                    <select
                      value={order.status}
                      onChange={(e) =>
                        updateOrderShipment(
                          order,
                          e.target.value as OrderStatus,
                          orderLocations[order.id] ?? order.currentLocation,
                          orderNotes[order.id] ?? ''
                        )
                      }
                      className="md:col-span-3 px-3 py-2 font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
                    >
                      <option value="confirmado">Confirmado</option>
                      <option value="preparando">En Preparación</option>
                      <option value="despachado">Despachado</option>
                      <option value="en_ruta">En Ruta de Entrega</option>
                      <option value="entregado">Entregado</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>
      )}

      {/* TAB 4: Users & Roles */}
      {tab === 'usuarios' && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
            Gestión de Usuarios y Seguridad 2FA
          </h2>
          <div className="overflow-x-auto border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EAE3D9] dark:border-[#282420] text-[#787067] dark:text-[#9A938B]">
                <tr>
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Correo Electrónico</th>
                  <th className="py-3 px-4">Ciudad / Región</th>
                  <th className="py-3 px-4">2FA TOTP</th>
                  <th className="py-3 px-4 text-right">Rol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE0] dark:divide-[#24201C]">
                {allUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 px-4 font-medium">{u.displayName}</td>
                    <td className="py-3 px-4 text-[#5C554E] dark:text-[#B4ADA5]">{u.email}</td>
                    <td className="py-3 px-4 text-[#5C554E] dark:text-[#B4ADA5]">{u.city || 'Lima'}</td>
                    <td className="py-3 px-4">{u.twoFactorEnabled ? 'Protegido' : 'Pendiente'}</td>
                    <td className="py-3 px-4 text-right">
                      <select
                        value={u.role}
                        onChange={(e) => updateUserRole(u, e.target.value as 'customer' | 'admin')}
                        className="px-2.5 py-1 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] cursor-pointer"
                      >
                        <option value="customer">Cliente</option>
                        <option value="admin">Administrador</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: Push Offers & Campaigns */}
      {tab === 'ofertas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleCreatePromo}
            className="lg:col-span-5 border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
              Nueva Notificación Push de Oferta
            </h2>
            <input
              required
              placeholder="Título de la campaña (ej. Edición Nocturna 20%)"
              value={promoTitle}
              onChange={(e) => setPromoTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
            />
            <textarea
              required
              rows={3}
              placeholder="Mensaje personalizado para clientes suscritos..."
              value={promoMessage}
              onChange={(e) => setPromoMessage(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
            />
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <select
                value={promoFamily}
                onChange={(e) => setPromoFamily(e.target.value as 'Todas' | OlfactiveFamily)}
                className="px-2.5 py-2 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
              >
                <option value="Todas">Todas</option>
                {variantOptions.olfactiveFamilies.map((family) => (
                  <option key={family} value={family}>
                    {family}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="CUPON20"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                className="px-2.5 py-2 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
              />
              <input
                required
                type="number"
                min={1}
                max={80}
                value={promoPercent}
                onChange={(e) => setPromoPercent(Number(e.target.value))}
                className="px-2.5 py-2 font-mono-tabular bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
            >
              Publicar y Enviar Alerta Push
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-2xl font-semibold">Campañas Registradas</h2>
            {promotions.map((promo) => (
              <div
                key={promo.id}
                className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold">{promo.title}</p>
                  <p className="text-xs text-[#665E56] dark:text-[#A9A29A]">{promo.message}</p>
                  <p className="mt-1 text-[11px] font-mono-tabular text-[#8C6834] dark:text-[#C5A065]">
                    {promo.discountCode} · -{promo.discountPercent}% · Segmento: {promo.targetFamily}
                  </p>
                </div>
                <button
                  onClick={() => togglePromotionActive(promo)}
                  className="px-3 py-1.5 text-xs border border-[#D8CEC0] dark:border-[#342F2A] whitespace-nowrap cursor-pointer"
                >
                  {promo.active ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: Live Support Chat Inbox */}
      {tab === 'soporte' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] divide-y divide-[#EAE3D9] dark:divide-[#282420]">
            <div className="p-4 text-xs font-semibold flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#8C6834] dark:text-[#C5A065]" />
              Conversaciones Activas ({chatThreads.length})
            </div>
            {chatThreads.length === 0 ? (
              <p className="p-5 text-xs text-[#665E56] dark:text-[#A9A29A]">
                Sin conversaciones abiertas por el momento.
              </p>
            ) : (
              chatThreads.map((th) => (
                <button
                  key={th.id}
                  onClick={() => setSelectedThreadId(th.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    selectedThreadId === th.id ? 'bg-[#FAF8F5] dark:bg-[#221F1B]' : ''
                  }`}
                >
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold">{th.userName}</span>
                    {th.unreadByAdmin > 0 && (
                      <span className="font-mono-tabular text-[#8C6834] dark:text-[#C5A065]">
                        {th.unreadByAdmin} nuevos
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#665E56] dark:text-[#A9A29A] truncate">{th.lastMessage}</p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8 border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] flex flex-col h-[460px]">
            {!selectedThreadId ? (
              <div className="flex-1 flex items-center justify-center text-xs text-[#665E56] dark:text-[#A9A29A]">
                Selecciona una conversación a la izquierda para responder en vivo.
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {threadMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.senderRole === 'support' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[80%] px-3.5 py-2.5 text-xs ${
                          m.senderRole === 'support'
                            ? 'bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210]'
                            : 'bg-[#F2ECE3] dark:bg-[#24201C]'
                        }`}
                      >
                        <p className="opacity-75 mb-0.5 font-medium">{m.senderName}</p>
                        <p>{m.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={handleSendAdminReply}
                  className="p-3.5 border-t border-[#EAE3D9] dark:border-[#282420] flex gap-2"
                >
                  <input
                    value={adminReply}
                    onChange={(e) => setAdminReply(e.target.value)}
                    placeholder="Responder al cliente en tiempo real..."
                    className="flex-1 px-3 py-2 text-xs bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Responder
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 8: Reclamos Registrados (Libro de Reclamaciones Virtual — Indecopi) */}
      {tab === 'reclamos' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#171513] dark:text-[#F4F1EC] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
                Reclamos Registrados — Libro de Reclamaciones Virtual
              </h2>
              <p className="text-xs text-[#665E56] dark:text-[#A9A29A]">
                Selecciona un reclamo en la tabla izquierda para revisar su plazo máximo de 15 días hábiles, grabar la respuesta y enviarla al correo del cliente.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(['ALL', 'PENDIENTE', 'FINALIZAR Y RESOLVER', 'ANULADO'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setComplaintFilterStatus(statusKey)}
                  className={`px-3 py-1.5 font-medium border transition-colors cursor-pointer ${
                    complaintFilterStatus === statusKey
                      ? 'bg-[#171513] text-[#FAF8F5] border-[#171513] dark:bg-[#C5A065] dark:text-[#141210] dark:border-[#C5A065]'
                      : 'border-[#D8CEC0] dark:border-[#342F2A] text-[#5C554E] dark:text-[#A9A29A]'
                  }`}
                >
                  {statusKey === 'ALL' ? `Todos (${complaints.length})` : COMPLAINT_STATUS_META[statusKey].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* COLUMNA IZQUIERDA: Tabla de reclamos almacenados en la base de datos */}
            <div className="lg:col-span-6 border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EAE3D9] dark:border-[#282420] bg-[#FAF8F5] dark:bg-[#141210] text-[#787067] dark:text-[#9A938B]">
                    <tr>
                      <th className="py-3 px-3">N° Hoja</th>
                      <th className="py-3 px-3">Fecha</th>
                      <th className="py-3 px-3">Consumidor</th>
                      <th className="py-3 px-3">Tipo</th>
                      <th className="py-3 px-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0] dark:divide-[#24201C]">
                    {filteredComplaints.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 px-4 text-center text-[#665E56] dark:text-[#A9A29A]">
                          No hay reclamos registrados para el filtro seleccionado.
                        </td>
                      </tr>
                    ) : (
                      filteredComplaints.map((item) => {
                        const isSelected = selectedComplaint?.id === item.id;
                        const statusMeta = COMPLAINT_STATUS_META[item.status] || COMPLAINT_STATUS_META.PENDIENTE;
                        return (
                          <tr
                            key={item.id}
                            onClick={() => setSelectedComplaintId(item.id)}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#F5EFE6] dark:bg-[#26211B]'
                                : 'hover:bg-[#FAF8F5] dark:hover:bg-[#1E1B18]'
                            }`}
                          >
                            <td className="py-3 px-3 font-mono-tabular font-semibold text-[#171513] dark:text-[#F4F1EC] whitespace-nowrap">
                              {item.complaintCode}
                            </td>
                            <td className="py-3 px-3 font-mono-tabular text-[#5C554E] dark:text-[#A9A29A] whitespace-nowrap">
                              {formatDateOnlyPe(item.registeredDateIso)}
                            </td>
                            <td className="py-3 px-3">
                              <p className="font-medium text-[#171513] dark:text-[#F4F1EC] line-clamp-1">
                                {item.consumerFullName}
                              </p>
                              <p className="text-[11px] text-[#787067] dark:text-[#9A938B] line-clamp-1">
                                {item.email}
                              </p>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap font-medium text-[#5C554E] dark:text-[#B4ADA5]">
                              {item.complaintKind}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 text-[10px] font-semibold border ${statusMeta.badgeClass}`}
                              >
                                {statusMeta.shortLabel}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* COLUMNA DERECHA: Detalle del reclamo seleccionado, fechas y gestión de respuesta */}
            <div className="lg:col-span-6 border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 space-y-5">
              {!selectedComplaint ? (
                <div className="py-16 text-center space-y-2 text-xs text-[#665E56] dark:text-[#A9A29A]">
                  <CalendarClock className="w-8 h-8 mx-auto text-[#8C6834] dark:text-[#C5A065] opacity-80" />
                  <p className="font-semibold text-sm text-[#171513] dark:text-[#F4F1EC]">
                    Selecciona un reclamo de la tabla izquierda
                  </p>
                  <p>
                    Aquí verás la Fecha del Reclamo, la Fecha máxima de atención (15 días hábiles) y podrás registrar y enviar la respuesta formal al cliente.
                  </p>
                </div>
              ) : (
                <>
                  {/* Header del registro seleccionado */}
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EAE3D9] dark:border-[#282420]">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#8C6834] dark:text-[#C5A065] font-semibold">
                        Hoja de Reclamación · {selectedComplaint.complaintKind} ({selectedComplaint.assetType})
                      </p>
                      <h3 className="font-mono-tabular text-xl font-semibold text-[#171513] dark:text-[#F4F1EC] mt-0.5">
                        N° {selectedComplaint.complaintCode}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => exportComplaintSheetPdf(selectedComplaint)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8CEC0] dark:border-[#342F2A] text-[#171513] dark:text-[#F4F1EC] cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      Hoja PDF
                    </button>
                  </div>

                  {/* FECHA DEL RECLAMO Y FECHA MÁXIMA DE ATENCIÓN (15 DÍAS HÁBILES) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#E6DFD5] dark:border-[#2C2824]">
                      <p className="text-[11px] uppercase tracking-wider text-[#787067] dark:text-[#9A938B]">
                        Fecha del Reclamo
                      </p>
                      <p className="mt-1 font-mono-tabular text-base font-semibold text-[#171513] dark:text-[#F4F1EC]">
                        {formatDateOnlyPe(selectedComplaint.registeredDateIso)}
                      </p>
                    </div>
                    <div className="p-3.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#C5A065]/60">
                      <p className="text-[11px] uppercase tracking-wider text-[#8C6834] dark:text-[#C5A065]">
                        Fecha Máxima de Atención (15 días hábiles)
                      </p>
                      <p className="mt-1 font-mono-tabular text-base font-semibold text-[#8C6834] dark:text-[#C5A065]">
                        {formatDateOnlyPe(selectedComplaint.deadlineDateIso)}
                      </p>
                    </div>
                  </div>

                  {/* Datos del consumidor y detalle */}
                  <div className="space-y-3 text-xs bg-[#FAF8F5] dark:bg-[#11100E] border border-[#EAE3D9] dark:border-[#282420] p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <p>
                        <span className="text-[#787067] dark:text-[#9A938B]">Consumidor:</span>{' '}
                        <strong className="text-[#171513] dark:text-[#F4F1EC]">
                          {selectedComplaint.consumerFullName}
                        </strong>
                      </p>
                      <p>
                        <span className="text-[#787067] dark:text-[#9A938B]">Documento:</span>{' '}
                        <strong className="font-mono-tabular">
                          {selectedComplaint.docType} {selectedComplaint.docNumber}
                        </strong>
                      </p>
                      <p>
                        <span className="text-[#787067] dark:text-[#9A938B]">Correo:</span>{' '}
                        <strong className="font-mono-tabular">{selectedComplaint.email}</strong>
                      </p>
                      <p>
                        <span className="text-[#787067] dark:text-[#9A938B]">Teléfono:</span>{' '}
                        <strong className="font-mono-tabular">{selectedComplaint.phone}</strong>
                      </p>
                      <p className="sm:col-span-2">
                        <span className="text-[#787067] dark:text-[#9A938B]">Domicilio:</span>{' '}
                        {selectedComplaint.consumerAddress}
                      </p>
                    </div>

                    {selectedComplaint.isMinor && (
                      <div className="pt-2 border-t border-[#E6DFD5] dark:border-[#2C2824]">
                        <p className="font-semibold text-[#8C6834] dark:text-[#C5A065]">
                          Apoderado / Padre o Madre (Menor de edad):
                        </p>
                        <p className="mt-0.5">
                          {selectedComplaint.guardianFullName} · {selectedComplaint.guardianDocType}{' '}
                          <span className="font-mono-tabular">{selectedComplaint.guardianDocNumber}</span>
                          {selectedComplaint.guardianPhone ? ` · Tel: ${selectedComplaint.guardianPhone}` : ''}
                        </p>
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#E6DFD5] dark:border-[#2C2824] space-y-1.5">
                      <p>
                        <span className="text-[#787067] dark:text-[#9A938B]">Bien contratado:</span>{' '}
                        <strong>{selectedComplaint.assetType}</strong>
                        {selectedComplaint.claimedAmountPen && selectedComplaint.claimedAmountPen > 0
                          ? ` · Monto: ${formatPen(selectedComplaint.claimedAmountPen)}`
                          : ''}
                      </p>
                      <p>
                        <span className="text-[#787067] dark:text-[#9A938B]">Descripción:</span>{' '}
                        {selectedComplaint.assetDescription}
                      </p>
                      <p className="pt-1">
                        <span className="text-[#787067] dark:text-[#9A938B] block">Detalle de los hechos:</span>
                        <span className="block mt-0.5 whitespace-pre-wrap text-[#171513] dark:text-[#F4F1EC]">
                          {selectedComplaint.detail}
                        </span>
                      </p>
                      <p className="pt-1">
                        <span className="text-[#787067] dark:text-[#9A938B] block">Pedido del consumidor:</span>
                        <span className="block mt-0.5 whitespace-pre-wrap text-[#171513] dark:text-[#F4F1EC]">
                          {selectedComplaint.consumerRequest}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Gestión de Estado y Respuesta */}
                  <div className="space-y-4 pt-2 border-t border-[#EAE3D9] dark:border-[#282420] text-xs">
                    <div>
                      <label
                        htmlFor="admin-complaint-status"
                        className="block mb-1.5 font-semibold text-[#171513] dark:text-[#F4F1EC]"
                      >
                        Estado de Atención del Reclamo
                      </label>
                      <select
                        id="admin-complaint-status"
                        value={complaintStatusDraft}
                        onChange={(e) => {
                          setComplaintStatusDraft(e.target.value as ComplaintStatus);
                          setComplaintFeedback(null);
                        }}
                        className="w-full px-3.5 py-2.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] font-medium text-[#171513] dark:text-[#F4F1EC]"
                      >
                        <option value="PENDIENTE">PENDIENTE</option>
                        <option value="FINALIZAR Y RESOLVER">FINALIZAR Y RESOLVER</option>
                        <option value="ANULADO">ANULADO</option>
                      </select>
                    </div>

                    {/* Campo de texto amplio RESPUESTA visible al elegir FINALIZAR Y RESOLVER o ANULADO */}
                    {(complaintStatusDraft === 'FINALIZAR Y RESOLVER' ||
                      complaintStatusDraft === 'ANULADO') && (
                      <div>
                        <label
                          htmlFor="admin-complaint-response"
                          className="block mb-1.5 font-semibold text-[#171513] dark:text-[#F4F1EC]"
                        >
                          RESPUESTA al reclamo seleccionado <span className="text-red-600">*</span>
                        </label>
                        <textarea
                          id="admin-complaint-response"
                          rows={6}
                          maxLength={3000}
                          value={complaintResponseDraft}
                          onChange={(e) => setComplaintResponseDraft(e.target.value)}
                          placeholder="Redacta aquí la respuesta formal, acciones adoptadas o sustento de anulación que será grabada y remitida al correo del consumidor..."
                          className="w-full px-3.5 py-2.5 bg-[#FAF8F5] dark:bg-[#11100E] border border-[#D8CEC0] dark:border-[#2C2824] text-[#171513] dark:text-[#F4F1EC]"
                        />
                      </div>
                    )}

                    {/* Confirmación previa de envío de correo si ya se remitió */}
                    {selectedComplaint.responseSentAt && (
                      <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Respuesta enviada a <strong>{selectedComplaint.email}</strong> el{' '}
                          <span className="font-mono-tabular">
                            {formatDatePe(selectedComplaint.responseSentAt)}
                          </span>
                          {selectedComplaint.responseEmailRef
                            ? ` · Ref. ${selectedComplaint.responseEmailRef}`
                            : ''}
                        </span>
                      </div>
                    )}

                    {complaintFeedback && (
                      <div
                        className={`p-3 border text-xs ${
                          complaintFeedback.type === 'error'
                            ? 'bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-900 text-red-800 dark:text-red-300'
                            : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                        }`}
                      >
                        {complaintFeedback.message}
                      </div>
                    )}

                    {/* Dos botones obligatorios: GRABAR RESPUESTA y ENVIAR RESPUESTA */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        disabled={complaintActionBusy !== null}
                        onClick={handleSaveComplaintResponse}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {complaintActionBusy === 'save' ? 'Grabando...' : 'GRABAR RESPUESTA'}
                      </button>

                      <button
                        type="button"
                        disabled={
                          complaintActionBusy !== null ||
                          (complaintStatusDraft !== 'FINALIZAR Y RESOLVER' &&
                            complaintStatusDraft !== 'ANULADO') ||
                          complaintResponseDraft.trim().length < 5
                        }
                        onClick={handleSendComplaintResponse}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide border border-[#171513] dark:border-[#C5A065] text-[#171513] dark:text-[#C5A065] hover:bg-[#FAF8F5] dark:hover:bg-[#221F1B] disabled:opacity-45 cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {complaintActionBusy === 'send' ? 'Enviando...' : 'ENVIAR RESPUESTA'}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: Automated Daily Backups */}
      {tab === 'respaldos' && (
        <div className="space-y-6">
          <div className="border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
                <Database className="w-5 h-5 text-[#8C6834] dark:text-[#C5A065]" />
                Sistema de Respaldo Automatizado Diario
              </h2>
              <p className="text-xs text-[#665E56] dark:text-[#A9A29A]">
                {backupPolicy?.policy || 'Respaldo automatizado diario a las 03:00 PET (UTC-5)'} · Retención:{' '}
                {backupPolicy?.retentionDays || 30} días · {backupPolicy?.encryption || 'SHA-256'}
              </p>
              {backupPolicy?.nextScheduledAt && (
                <p className="text-xs font-mono-tabular text-[#8C6834] dark:text-[#C5A065]">
                  Próxima ejecución automática: {formatDatePe(backupPolicy.nextScheduledAt)}
                </p>
              )}
            </div>

            <button
              disabled={exportingBackup}
              onClick={() => handleRunBackup('manual')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#171513] text-[#FAF8F5] dark:bg-[#C5A065] dark:text-[#141210] whitespace-nowrap cursor-pointer"
            >
              <Package className="w-4 h-4" />
              {exportingBackup ? 'Empaquetando...' : 'Ejecutar y Descargar Respaldo'}
            </button>
          </div>

          <div className="overflow-x-auto border border-[#E6DFD5] dark:border-[#2C2824] bg-white dark:bg-[#181613]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EAE3D9] dark:border-[#282420] text-[#787067] dark:text-[#9A938B]">
                <tr>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Productos</th>
                  <th className="py-3 px-4">Pedidos</th>
                  <th className="py-3 px-4">Usuarios</th>
                  <th className="py-3 px-4">Ejecutado por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE0] dark:divide-[#24201C]">
                {backups.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 px-4 text-center text-[#665E56] dark:text-[#A9A29A]">
                      Ejecuta el primer respaldo para iniciar la bitácora verificada en Firestore.
                    </td>
                  </tr>
                ) : (
                  backups.map((b) => (
                    <tr key={b.id}>
                      <td className="py-3 px-4">{formatDatePe(b.createdAt)}</td>
                      <td className="py-3 px-4">{b.backupType === 'automatico_diario' ? 'Automático Diario' : 'Manual'}</td>
                      <td className="py-3 px-4 font-mono-tabular">{b.productsCount}</td>
                      <td className="py-3 px-4 font-mono-tabular">{b.ordersCount}</td>
                      <td className="py-3 px-4 font-mono-tabular">{b.usersCount}</td>
                      <td className="py-3 px-4 text-[#665E56] dark:text-[#A9A29A]">{b.triggeredBy}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {receiptPreviewOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Comprobante de transferencia ${receiptPreviewOrder.orderNumber}`}
          onClick={() => setReceiptPreviewOrder(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-[#181613] border border-[#E6DFD5] dark:border-[#2C2824] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#171513] dark:text-[#F4F1EC]">
                  Comprobante de Transferencia · {receiptPreviewOrder.orderNumber}
                </h3>
                <p className="text-xs text-[#665E56] dark:text-[#A9A29A] mt-0.5">
                  {receiptPreviewOrder.customerName} · {receiptPreviewOrder.paymentMethod} ({receiptPreviewOrder.paymentBank})
                  {receiptPreviewOrder.fileName ? ` · ${receiptPreviewOrder.fileName}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPreviewOrder(null)}
                aria-label="Cerrar comprobante"
                className="p-1.5 text-[#665E56] hover:text-[#171513] dark:text-[#A9A29A] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#FAF8F5] dark:bg-[#11100E] border border-[#E6DFD5] dark:border-[#2C2824] p-2">
              <img
                src={receiptPreviewOrder.imageUrl}
                alt={`Comprobante de transferencia ${receiptPreviewOrder.orderNumber}`}
                className="w-full max-h-[72vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
