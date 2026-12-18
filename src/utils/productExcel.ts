import writeXlsxFile, { type Row, type Sheet } from 'write-excel-file/browser';
import readXlsxFile, { type CellValue, type SheetData } from 'read-excel-file/browser';
import type {
  OlfactiveFamily,
  PerfumeCategory,
  Product,
  ProductVariant,
} from '../types';
import { isAllowedProductImageSrc } from './imageUpload';

export const PRODUCT_SHEET_NAME = 'Productos';
export const VARIANT_SHEET_NAME = 'Variantes';
export const GUIDE_SHEET_NAME = 'Instrucciones';
export const EXISTING_IMAGE_PLACEHOLDER = '(imagen-actual)';
export const DEFAULT_FALLBACK_IMAGE = '/assets/aistudio/Emblema_dorado_de_Aromi_di_Lusso_34497b52.png';
export const MAX_EXCEL_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_EXCEL_CELL_CHARS = 30000;

export const VALID_CATEGORIES: PerfumeCategory[] = [
  'Masculino',
  'Femenino',
  'Unisex',
  'Extrait',
];

export const VALID_FAMILIES: OlfactiveFamily[] = [
  'Amaderado',
  'Cítrico',
  'Floral',
  'Oriental',
  'Aromático',
];

export const PRODUCT_COLUMNS = [
  { key: 'id', width: 24 },
  { key: 'sku', width: 18 },
  { key: 'name', width: 28 },
  { key: 'inspiredBy', width: 32 },
  { key: 'productType', width: 16 },
  { key: 'category', width: 14 },
  { key: 'olfactiveFamily', width: 16 },
  { key: 'costPen', width: 12 },
  { key: 'pricePen', width: 12 },
  { key: 'promoPricePen', width: 14 },
  { key: 'originalPricePen', width: 16 },
  { key: 'volumeMl', width: 12 },
  { key: 'concentration', width: 26 },
  { key: 'stock', width: 10 },
  { key: 'description', width: 46 },
  { key: 'topNotes', width: 28 },
  { key: 'heartNotes', width: 28 },
  { key: 'baseNotes', width: 28 },
  { key: 'featured', width: 11 },
  { key: 'active', width: 11 },
  { key: 'imageUrl', width: 36 },
  { key: 'imageUrl2', width: 30 },
  { key: 'imageUrl3', width: 30 },
] as const;

export const VARIANT_COLUMNS = [
  { key: 'productId', width: 24 },
  { key: 'productSku', width: 18 },
  { key: 'variantId', width: 20 },
  { key: 'sku', width: 18 },
  { key: 'size', width: 14 },
  { key: 'type', width: 16 },
  { key: 'costPen', width: 12 },
  { key: 'pricePen', width: 12 },
  { key: 'promoPricePen', width: 14 },
  { key: 'stock', width: 10 },
] as const;

export interface ParsedExcelProductRow {
  rowNumber: number;
  product: Product;
  isUpdate: boolean;
}

export interface ExcelImportIssue {
  sheet: string;
  rowNumber: number;
  severity: 'error' | 'warning';
  message: string;
}

export interface ProductExcelImportResult {
  items: ParsedExcelProductRow[];
  issues: ExcelImportIssue[];
  totalVariants: number;
  createdCount: number;
  updatedCount: number;
}

function headerCell(value: string) {
  return {
    value,
    fontWeight: 'bold' as const,
    backgroundColor: '#171513',
    color: '#F4F1EC',
  };
}

function formatImageForExcelCell(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/') || trimmed.length > MAX_EXCEL_CELL_CHARS) {
    return EXISTING_IMAGE_PLACEHOLDER;
  }
  return trimmed;
}

function normalizeLookup(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function slugifyProductId(input: string): string {
  const base = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || `prod-${Date.now()}`;
}

function sanitizeId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
}

function sanitizeSku(raw: string, fallback: string): string {
  const clean = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_\-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  if (clean.length >= 2) return clean;
  return fallback.slice(0, 40);
}

function cellToString(val: CellValue | unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '';
  if (typeof val === 'boolean') return val ? 'SI' : 'NO';
  if (val instanceof Date) return val.toISOString();
  return String(val).trim();
}

function cellToNumber(val: CellValue | unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const raw = cellToString(val).replace(/S\/|\s|,/gi, '');
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function cellToBoolean(val: CellValue | unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  const normalized = normalizeLookup(cellToString(val));
  if (!normalized) return fallback;
  if (['si', 'yes', 'true', '1', 'activo', 'visible'].includes(normalized)) return true;
  if (['no', 'false', '0', 'inactivo', 'oculto'].includes(normalized)) return false;
  return fallback;
}

function resolveCategory(
  raw: string,
  allowedCategories: string[] = VALID_CATEGORIES
): PerfumeCategory | null {
  const trimmed = raw.trim().slice(0, 60);
  if (trimmed.length < 2) return null;
  const target = normalizeLookup(trimmed);
  const match = allowedCategories.find((cat) => normalizeLookup(cat) === target);
  return match ?? trimmed;
}

function resolveFamily(raw: string, allowedFamilies: string[] = VALID_FAMILIES): OlfactiveFamily | null {
  const trimmed = raw.trim().slice(0, 60);
  if (trimmed.length < 2) return null;
  const target = normalizeLookup(trimmed);
  const match = allowedFamilies.find((fam) => normalizeLookup(fam) === target);
  return match ?? trimmed;
}

function isRowEmpty(row: unknown[]): boolean {
  return !row || row.every((cell) => cellToString(cell) === '');
}

/**
 * Builds the 3-sheet Excel workbook structure (Productos, Variantes, Instrucciones)
 * matching all fields of the Firestore `products` collection.
 */
export function buildProductsExcelSheets(products: Product[]): Sheet<never>[] {
  const productRows: Row[] = [
    PRODUCT_COLUMNS.map((col) => headerCell(col.key)),
    ...products.map((p): Row => {
      const imgs =
        Array.isArray(p.images) && p.images.length > 0
          ? p.images
          : p.imageUrl
            ? [p.imageUrl]
            : [];
      const totalStock =
        Array.isArray(p.variants) && p.variants.length > 0
          ? p.variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
          : Number(p.stock) || 0;

      return [
        { type: String, value: p.id },
        { type: String, value: p.sku },
        { type: String, value: p.name },
        { type: String, value: p.inspiredBy },
        { type: String, value: p.productType || 'Perfume' },
        { type: String, value: p.category },
        { type: String, value: p.olfactiveFamily },
        { type: Number, value: Number(p.costPen ?? 0) },
        { type: Number, value: Number(p.pricePen) },
        { type: Number, value: Number(p.promoPricePen ?? 0) },
        { type: Number, value: Number(p.originalPricePen ?? 0) },
        { type: Number, value: Number(p.volumeMl) },
        { type: String, value: p.concentration },
        { type: Number, value: totalStock },
        { type: String, value: p.description },
        { type: String, value: p.topNotes },
        { type: String, value: p.heartNotes },
        { type: String, value: p.baseNotes },
        { type: String, value: p.featured ? 'SI' : 'NO' },
        { type: String, value: p.active ? 'SI' : 'NO' },
        { type: String, value: formatImageForExcelCell(imgs[0] || p.imageUrl) },
        { type: String, value: formatImageForExcelCell(imgs[1]) },
        { type: String, value: formatImageForExcelCell(imgs[2]) },
      ];
    }),
  ];

  const variantRows: Row[] = [VARIANT_COLUMNS.map((col) => headerCell(col.key))];
  for (const p of products) {
    if (!Array.isArray(p.variants) || p.variants.length === 0) continue;
    for (const v of p.variants) {
      variantRows.push([
        { type: String, value: p.id },
        { type: String, value: p.sku },
        { type: String, value: v.id },
        { type: String, value: v.sku },
        { type: String, value: v.size },
        { type: String, value: v.type },
        { type: Number, value: Number(v.costPen ?? 0) },
        { type: Number, value: Number(v.pricePen) },
        { type: Number, value: Number(v.promoPricePen ?? 0) },
        { type: Number, value: Number(v.stock) },
      ]);
    }
  }

  const guideRows: Row[] = [
    [
      headerCell('Hoja'),
      headerCell('Campo / Columna'),
      headerCell('Obligatorio'),
      headerCell('Formato y Reglas (Firestore: products)'),
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'id' },
      { type: String, value: 'Opcional' },
      {
        type: String,
        value:
          'ID único del producto (solo letras, números, guion y guion bajo). Si coincide con un producto existente, lo actualiza; si se deja vacío, se genera automáticamente.',
      },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'sku' },
      { type: String, value: 'Sí' },
      { type: String, value: 'Código SKU del producto (2 a 40 caracteres, solo letras, números, - o _).' },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'name / inspiredBy' },
      { type: String, value: 'Sí' },
      { type: String, value: 'Nombre del producto e inspiración olfativa (2 a 120 caracteres).' },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'productType' },
      { type: String, value: 'Opcional' },
      { type: String, value: 'Tipo de producto (ej. Perfume, Crema, Para Carro, Envases). Por defecto: Perfume.' },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'category' },
      { type: String, value: 'Sí' },
      {
        type: String,
        value: `Ejemplos base: ${VALID_CATEGORIES.join(' | ')}. También acepta categorías personalizadas (2 a 60 caracteres) administradas en Inventario.`,
      },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'olfactiveFamily' },
      { type: String, value: 'Sí' },
      {
        type: String,
        value: `Ejemplos base: ${VALID_FAMILIES.join(' | ')}. También acepta familias olfativas personalizadas (2 a 60 caracteres) administradas en Inventario.`,
      },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'costPen / pricePen / promoPricePen / originalPricePen' },
      { type: String, value: 'pricePen Sí' },
      { type: String, value: 'Montos en Soles (PEN). pricePen debe ser mayor a 0 y hasta 10000. promoPricePen en 0 desactiva promoción.' },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'volumeMl / concentration / stock' },
      { type: String, value: 'Sí' },
      {
        type: String,
        value:
          'volumeMl entre 5 y 500. Si el producto tiene filas en la hoja Variantes, el stock total se recalcula automáticamente como la suma de sus variantes.',
      },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'description / topNotes / heartNotes / baseNotes' },
      { type: String, value: 'Sí' },
      { type: String, value: 'Descripción (10 a 1000 caracteres) y notas olfativas (2 a 200 caracteres cada una).' },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'featured / active' },
      { type: String, value: 'Sí' },
      { type: String, value: 'Valores permitidos: SI o NO. active=SI muestra el producto en la tienda web.' },
    ],
    [
      { type: String, value: PRODUCT_SHEET_NAME },
      { type: String, value: 'imageUrl / imageUrl2 / imageUrl3' },
      { type: String, value: 'Opcional' },
      {
        type: String,
        value: `Hasta 3 imágenes (ruta /... o https://...). Si un producto existente tiene fotos locales cargadas, aparece "${EXISTING_IMAGE_PLACEHOLDER}" para conservarlas sin sobrescribirlas.`,
      },
    ],
    [
      { type: String, value: VARIANT_SHEET_NAME },
      { type: String, value: 'productId / productSku' },
      { type: String, value: 'Sí (uno de ambos)' },
      {
        type: String,
        value:
          'Enlaza cada variante con su producto en la hoja Productos. Puedes agregar hasta 20 variantes por producto (tamaños, tipos, precios y stock independientes).',
      },
    ],
    [
      { type: String, value: VARIANT_SHEET_NAME },
      { type: String, value: 'variantId / sku / size / type / costPen / pricePen / promoPricePen / stock' },
      { type: String, value: 'Sí (variantId opcional)' },
      { type: String, value: 'Define el tamaño (ej. 30ml, 50ml, 100ml), tipo (ej. Perfume, Crema), SKU, precios y stock de cada variante.' },
    ],
  ];

  return [
    {
      sheet: PRODUCT_SHEET_NAME,
      data: productRows,
      columns: PRODUCT_COLUMNS.map((c) => ({ width: c.width })),
      stickyRowsCount: 1,
    },
    {
      sheet: VARIANT_SHEET_NAME,
      data: variantRows,
      columns: VARIANT_COLUMNS.map((c) => ({ width: c.width })),
      stickyRowsCount: 1,
    },
    {
      sheet: GUIDE_SHEET_NAME,
      data: guideRows,
      columns: [{ width: 16 }, { width: 38 }, { width: 16 }, { width: 88 }],
      stickyRowsCount: 1,
    },
  ];
}

export async function exportProductsToExcel(
  products: Product[],
  fileName?: string
): Promise<void> {
  const sheets = buildProductsExcelSheets(products);
  const resolvedName =
    fileName || `AROMI-DI-LUSSO-Productos-${new Date().toISOString().slice(0, 10)}.xlsx`;
  await writeXlsxFile(sheets).toFile(resolvedName);
}

export function getSampleTemplateProducts(): Product[] {
  return [
    {
      id: 'oud-imperiale-ejemplo',
      sku: 'ADL-EJ-001',
      name: 'Oud Imperiale (Ejemplo)',
      inspiredBy: 'Inspirado en Oud Wood · Alta Perfumería',
      productType: 'Perfume',
      category: 'Unisex',
      olfactiveFamily: 'Amaderado',
      costPen: 58,
      pricePen: 189,
      promoPricePen: 159,
      originalPricePen: 219,
      volumeMl: 100,
      concentration: 'Extrait de Parfum 35%',
      stock: 35,
      imageUrl: DEFAULT_FALLBACK_IMAGE,
      images: [DEFAULT_FALLBACK_IMAGE],
      variants: [
        {
          id: 'var-ej-001-50',
          sku: 'ADL-EJ-001-50',
          size: '50ml',
          type: 'Perfume',
          costPen: 38,
          pricePen: 129,
          promoPricePen: 109,
          stock: 15,
        },
        {
          id: 'var-ej-001-100',
          sku: 'ADL-EJ-001-100',
          size: '100ml',
          type: 'Perfume',
          costPen: 58,
          pricePen: 189,
          promoPricePen: 159,
          stock: 20,
        },
      ],
      description:
        'Fragancia amaderada de alta concentración elaborada con aceites esenciales de Grasse, ideal para uso diario o noche.',
      topNotes: 'Cardamomo, Pimienta rosa, Bergamota',
      heartNotes: 'Madera de Oud, Sándalo, Vetiver',
      baseNotes: 'Haba tonka, Ámbar, Vainilla',
      featured: true,
      active: true,
    },
    {
      id: 'rosa-velluto-ejemplo',
      sku: 'ADL-EJ-002',
      name: 'Rosa Velluto (Ejemplo)',
      inspiredBy: 'Inspirado en Delina · Alta Perfumería',
      productType: 'Perfume',
      category: 'Femenino',
      olfactiveFamily: 'Floral',
      costPen: 54,
      pricePen: 179,
      promoPricePen: 0,
      volumeMl: 100,
      concentration: 'Extrait de Parfum 32%',
      stock: 28,
      imageUrl: DEFAULT_FALLBACK_IMAGE,
      images: [DEFAULT_FALLBACK_IMAGE],
      variants: [
        {
          id: 'var-ej-002-100',
          sku: 'ADL-EJ-002-100',
          size: '100ml',
          type: 'Perfume',
          costPen: 54,
          pricePen: 179,
          stock: 18,
        },
        {
          id: 'var-ej-002-crema',
          sku: 'ADL-EJ-002-CRM',
          size: '200ml',
          type: 'Crema',
          costPen: 28,
          pricePen: 89,
          promoPricePen: 75,
          stock: 10,
        },
      ],
      description:
        'Aroma floral sofisticado con pétalos de rosa turca, lichi fresco y fondo cremoso de almizcle blanco y cachemira.',
      topNotes: 'Lichi, Ruibarbo, Bergamota',
      heartNotes: 'Rosa turca, Peonía, Vainilla',
      baseNotes: 'Almizcle blanco, Cachemira, Cedro',
      featured: false,
      active: true,
    },
  ];
}

export async function exportProductsTemplateExcel(): Promise<void> {
  const sheets = buildProductsExcelSheets(getSampleTemplateProducts());
  await writeXlsxFile(sheets).toFile('AROMI-DI-LUSSO-Plantilla-Productos.xlsx');
}

function buildHeaderIndexMap(headerRow: unknown[]): Map<string, number> {
  const map = new Map<string, number>();
  headerRow.forEach((cell, idx) => {
    const key = normalizeLookup(cellToString(cell));
    if (key) {
      map.set(key, idx);
    }
  });
  return map;
}

function getRowCell(row: unknown[], headerMap: Map<string, number>, aliases: string[]): unknown {
  for (const alias of aliases) {
    const idx = headerMap.get(normalizeLookup(alias));
    if (idx !== undefined) {
      return row[idx];
    }
  }
  return undefined;
}

export function parseProductsFromSheets(
  sheets: { sheet: string; data: SheetData }[],
  existingProducts: Product[],
  allowedFamilies: string[] = VALID_FAMILIES,
  allowedCategories: string[] = VALID_CATEGORIES
): ProductExcelImportResult {
  const issues: ExcelImportIssue[] = [];

  if (!sheets || sheets.length === 0) {
    return {
      items: [],
      issues: [
        {
          sheet: PRODUCT_SHEET_NAME,
          rowNumber: 1,
          severity: 'error',
          message: 'El archivo Excel no contiene hojas legibles.',
        },
      ],
      totalVariants: 0,
      createdCount: 0,
      updatedCount: 0,
    };
  }

  const productSheet =
    sheets.find((s) => ['productos', 'products', 'catalogo'].includes(normalizeLookup(s.sheet))) ??
    sheets[0];

  const variantSheet = sheets.find((s) =>
    ['variantes', 'variants'].includes(normalizeLookup(s.sheet))
  );

  const existingById = new Map<string, Product>();
  const existingBySku = new Map<string, Product>();
  for (const p of existingProducts) {
    existingById.set(p.id, p);
    existingBySku.set(p.sku.toUpperCase(), p);
  }

  // 1. Parse Variants sheet first (grouped by normalized productId and productSku)
  const variantsByProductId = new Map<string, ProductVariant[]>();
  const variantsByProductSku = new Map<string, ProductVariant[]>();

  if (variantSheet && variantSheet.data.length > 1) {
    const vHeaderMap = buildHeaderIndexMap(variantSheet.data[0]);
    for (let r = 1; r < variantSheet.data.length; r++) {
      const row = variantSheet.data[r];
      const excelRowNum = r + 1;
      if (isRowEmpty(row)) continue;

      const rawProductId = sanitizeId(
        cellToString(getRowCell(row, vHeaderMap, ['productId', 'product_id', 'idProducto']))
      );
      const rawProductSku = cellToString(
        getRowCell(row, vHeaderMap, ['productSku', 'product_sku', 'skuProducto'])
      ).toUpperCase();

      if (!rawProductId && !rawProductSku) {
        issues.push({
          sheet: variantSheet.sheet,
          rowNumber: excelRowNum,
          severity: 'error',
          message: 'La variante debe indicar "productId" o "productSku" para enlazarse a un producto.',
        });
        continue;
      }

      const size = cellToString(getRowCell(row, vHeaderMap, ['size', 'tamano', 'tamaño'])) || '100ml';
      const type = cellToString(getRowCell(row, vHeaderMap, ['type', 'tipo'])) || 'Perfume';
      const costPen = Math.max(0, Math.min(10000, cellToNumber(getRowCell(row, vHeaderMap, ['costPen', 'costo']), 0)));
      const pricePen = cellToNumber(getRowCell(row, vHeaderMap, ['pricePen', 'precio', 'precioVenta']), 0);
      const promoPricePen = Math.max(
        0,
        Math.min(10000, cellToNumber(getRowCell(row, vHeaderMap, ['promoPricePen', 'precioPromo', 'promo']), 0))
      );
      const stock = Math.max(0, Math.min(100000, Math.floor(cellToNumber(getRowCell(row, vHeaderMap, ['stock']), 0))));

      if (pricePen <= 0 || pricePen > 10000) {
        issues.push({
          sheet: variantSheet.sheet,
          rowNumber: excelRowNum,
          severity: 'error',
          message: `Precio de variante inválido (${pricePen}). Debe ser mayor a 0 y menor o igual a 10000.`,
        });
        continue;
      }

      const rawVarId = cellToString(getRowCell(row, vHeaderMap, ['variantId', 'variant_id', 'id']));
      const rawVarSku = cellToString(getRowCell(row, vHeaderMap, ['sku', 'variantSku', 'skuVariante']));
      const fallbackPrefix = rawProductSku || rawProductId.toUpperCase() || 'VAR';

      const variant: ProductVariant = {
        id: sanitizeId(rawVarId) || `var-${slugifyProductId(`${fallbackPrefix}-${size}-${type}-${r}`).slice(0, 48)}`,
        sku: sanitizeSku(rawVarSku, `${fallbackPrefix}-V${r}`),
        size: size.slice(0, 30),
        type: type.slice(0, 40),
        costPen,
        pricePen,
        stock,
      };
      if (promoPricePen > 0 && promoPricePen < pricePen) {
        variant.promoPricePen = promoPricePen;
      } else if (promoPricePen >= pricePen) {
        issues.push({
          sheet: variantSheet.sheet,
          rowNumber: excelRowNum,
          severity: 'warning',
          message: `La variante "${variant.sku}" tiene promoPricePen (${promoPricePen}) >= pricePen (${pricePen}); se omitió el precio promocional.`,
        });
      }

      if (rawProductId) {
        const list = variantsByProductId.get(rawProductId) ?? [];
        list.push(variant);
        variantsByProductId.set(rawProductId, list);
      } else if (rawProductSku) {
        const list = variantsByProductSku.get(rawProductSku) ?? [];
        list.push(variant);
        variantsByProductSku.set(rawProductSku, list);
      }
    }
  }

  // 2. Parse Products sheet
  if (!productSheet || productSheet.data.length < 2) {
    issues.push({
      sheet: productSheet?.sheet || PRODUCT_SHEET_NAME,
      rowNumber: 1,
      severity: 'error',
      message: 'La hoja "Productos" no contiene filas de datos para importar.',
    });
    return { items: [], issues, totalVariants: 0, createdCount: 0, updatedCount: 0 };
  }

  const headerMap = buildHeaderIndexMap(productSheet.data[0]);
  const requiredCols = ['sku', 'name'];
  for (const col of requiredCols) {
    if (!headerMap.has(col)) {
      issues.push({
        sheet: productSheet.sheet,
        rowNumber: 1,
        severity: 'error',
        message: `Falta la columna obligatoria "${col}" en la cabecera de la hoja "${productSheet.sheet}".`,
      });
    }
  }
  if (issues.some((i) => i.severity === 'error' && i.rowNumber === 1)) {
    return { items: [], issues, totalVariants: 0, createdCount: 0, updatedCount: 0 };
  }

  const parsedItems: ParsedExcelProductRow[] = [];
  const seenIds = new Set<string>();
  const matchedVariantKeys = new Set<string>();

  for (let r = 1; r < productSheet.data.length; r++) {
    const row = productSheet.data[r];
    const excelRowNum = r + 1;
    if (isRowEmpty(row)) continue;

    const rawName = cellToString(getRowCell(row, headerMap, ['name', 'nombre', 'producto']));
    const rawSku = cellToString(getRowCell(row, headerMap, ['sku', 'codigo']));
    const rawId = cellToString(getRowCell(row, headerMap, ['id', 'productId']));

    if (rawName.length < 2) {
      issues.push({
        sheet: productSheet.sheet,
        rowNumber: excelRowNum,
        severity: 'error',
        message: 'El campo "name" es obligatorio y debe tener al menos 2 caracteres.',
      });
      continue;
    }

    const sku = sanitizeSku(rawSku, '');
    if (sku.length < 2) {
      issues.push({
        sheet: productSheet.sheet,
        rowNumber: excelRowNum,
        severity: 'error',
        message: `El campo "sku" de "${rawName}" es obligatorio (mínimo 2 caracteres alfanuméricos).`,
      });
      continue;
    }

    const existingMatch =
      (rawId ? existingById.get(sanitizeId(rawId)) : undefined) ?? existingBySku.get(sku);
    const resolvedId =
      sanitizeId(rawId) || existingMatch?.id || slugifyProductId(`${rawName}-${sku}`);

    if (seenIds.has(resolvedId)) {
      issues.push({
        sheet: productSheet.sheet,
        rowNumber: excelRowNum,
        severity: 'error',
        message: `El ID de producto "${resolvedId}" está duplicado en el archivo Excel.`,
      });
      continue;
    }
    seenIds.add(resolvedId);

    const rawCategory = cellToString(getRowCell(row, headerMap, ['category', 'categoria', 'categoría']));
    const category = resolveCategory(rawCategory, allowedCategories);
    if (!category) {
      issues.push({
        sheet: productSheet.sheet,
        rowNumber: excelRowNum,
        severity: 'error',
        message: `Categoría inválida "${rawCategory}" en "${rawName}". Debe tener entre 2 y 60 caracteres.`,
      });
      continue;
    }

    const rawFamily = cellToString(
      getRowCell(row, headerMap, ['olfactiveFamily', 'familiaOlfativa', 'familia'])
    );
    const olfactiveFamily = resolveFamily(rawFamily, allowedFamilies);
    if (!olfactiveFamily) {
      issues.push({
        sheet: productSheet.sheet,
        rowNumber: excelRowNum,
        severity: 'error',
        message: `Familia olfativa inválida "${rawFamily}" en "${rawName}". Debe tener entre 2 y 60 caracteres.`,
      });
      continue;
    }

    const pricePen = cellToNumber(getRowCell(row, headerMap, ['pricePen', 'precio', 'precioVenta']), 0);
    if (pricePen <= 0 || pricePen > 10000) {
      issues.push({
        sheet: productSheet.sheet,
        rowNumber: excelRowNum,
        severity: 'error',
        message: `El precio de venta (pricePen) de "${rawName}" debe ser mayor a 0 y hasta 10000.`,
      });
      continue;
    }

    const costPen = Math.max(
      0,
      Math.min(10000, cellToNumber(getRowCell(row, headerMap, ['costPen', 'costo']), 0))
    );
    const rawPromo = Math.max(
      0,
      Math.min(10000, cellToNumber(getRowCell(row, headerMap, ['promoPricePen', 'precioPromo']), 0))
    );
    const promoPricePen = rawPromo > 0 && rawPromo < pricePen ? rawPromo : 0;
    if (rawPromo >= pricePen) {
      issues.push({
        sheet: productSheet.sheet,
        rowNumber: excelRowNum,
        severity: 'warning',
        message: `"${rawName}": promoPricePen (${rawPromo}) es mayor o igual a pricePen (${pricePen}); se estableció en 0.`,
      });
    }

    const rawOriginal = Math.max(
      0,
      Math.min(15000, cellToNumber(getRowCell(row, headerMap, ['originalPricePen', 'precioOriginal']), 0))
    );

    const volumeMl = Math.max(
      5,
      Math.min(500, Math.floor(cellToNumber(getRowCell(row, headerMap, ['volumeMl', 'volumen']), 100)))
    );

    const inspiredBy =
      cellToString(getRowCell(row, headerMap, ['inspiredBy', 'inspiracion', 'inspiración'])).slice(0, 120) ||
      'Creación de Atelier';

    const productType =
      cellToString(getRowCell(row, headerMap, ['productType', 'tipoProducto', 'tipo'])).slice(0, 60) ||
      'Perfume';

    const concentration =
      cellToString(getRowCell(row, headerMap, ['concentration', 'concentracion', 'concentración'])).slice(0, 60) ||
      'Extrait de Parfum 30%';

    const rawDescription = cellToString(getRowCell(row, headerMap, ['description', 'descripcion', 'descripción']));
    const description =
      rawDescription.length >= 10
        ? rawDescription.slice(0, 1000)
        : `${rawDescription || rawName} — Alta perfumería AROMI DI LUSSO`.slice(0, 1000);

    const topNotes =
      cellToString(getRowCell(row, headerMap, ['topNotes', 'notasSalida'])).slice(0, 200) ||
      'Bergamota, Cítricos finos';
    const heartNotes =
      cellToString(getRowCell(row, headerMap, ['heartNotes', 'notasCorazon', 'notasCorazón'])).slice(0, 200) ||
      'Acordes aromáticos y florales';
    const baseNotes =
      cellToString(getRowCell(row, headerMap, ['baseNotes', 'notasFondo'])).slice(0, 200) ||
      'Ámbar, Almizcle, Maderas nobles';

    const featured = cellToBoolean(getRowCell(row, headerMap, ['featured', 'destacado']), false);
    const active = cellToBoolean(getRowCell(row, headerMap, ['active', 'activo', 'visible']), true);

    // Resolve up to 3 images, preserving existing local images when placeholder or empty
    const existingImages =
      existingMatch?.images && existingMatch.images.length > 0
        ? existingMatch.images
        : existingMatch?.imageUrl
          ? [existingMatch.imageUrl]
          : [];

    const rawImgCells = [
      cellToString(getRowCell(row, headerMap, ['imageUrl', 'imagen1', 'imagen'])),
      cellToString(getRowCell(row, headerMap, ['imageUrl2', 'imagen2'])),
      cellToString(getRowCell(row, headerMap, ['imageUrl3', 'imagen3'])),
    ];

    const resolvedImages: string[] = [];
    rawImgCells.forEach((cellVal, idx) => {
      if (!cellVal) return;
      if (cellVal === EXISTING_IMAGE_PLACEHOLDER) {
        if (existingImages[idx]) {
          resolvedImages.push(existingImages[idx]);
        }
        return;
      }
      if (isAllowedProductImageSrc(cellVal)) {
        resolvedImages.push(cellVal);
      } else {
        issues.push({
          sheet: productSheet.sheet,
          rowNumber: excelRowNum,
          severity: 'warning',
          message: `Imagen ${idx + 1} ignorada en "${rawName}" por formato de ruta/URL no válido.`,
        });
      }
    });

    const finalImages =
      resolvedImages.length > 0
        ? resolvedImages.slice(0, 3)
        : existingImages.length > 0
          ? existingImages.slice(0, 3)
          : [DEFAULT_FALLBACK_IMAGE];

    // Attach matched variants from Variantes sheet (by productId or productSku)
    const variantsFromId = variantsByProductId.get(resolvedId) ?? [];
    const variantsFromSku = variantsByProductSku.get(sku) ?? [];
    if (variantsFromId.length > 0) matchedVariantKeys.add(`id:${resolvedId}`);
    if (variantsFromSku.length > 0) matchedVariantKeys.add(`sku:${sku}`);

    const combinedVariants = [...variantsFromId, ...variantsFromSku];
    if (combinedVariants.length > 20) {
      issues.push({
        sheet: VARIANT_SHEET_NAME,
        rowNumber: excelRowNum,
        severity: 'warning',
        message: `"${rawName}" supera el máximo de 20 variantes permitidas; se importarán las primeras 20.`,
      });
    }
    const finalVariants = combinedVariants.slice(0, 20);

    const rowStock = Math.max(
      0,
      Math.min(100000, Math.floor(cellToNumber(getRowCell(row, headerMap, ['stock']), 0)))
    );
    const computedStock =
      finalVariants.length > 0
        ? finalVariants.reduce((sum, v) => sum + v.stock, 0)
        : rowStock;

    const product: Product = {
      id: resolvedId,
      sku,
      name: rawName.slice(0, 120),
      inspiredBy,
      productType,
      category,
      olfactiveFamily,
      costPen,
      pricePen,
      promoPricePen,
      volumeMl,
      concentration,
      stock: computedStock,
      imageUrl: finalImages[0],
      images: finalImages,
      variants: finalVariants,
      description,
      topNotes,
      heartNotes,
      baseNotes,
      featured,
      active,
    };

    if (rawOriginal > 0) {
      product.originalPricePen = rawOriginal;
    }

    parsedItems.push({
      rowNumber: excelRowNum,
      product,
      isUpdate: Boolean(existingMatch),
    });
  }

  // Warn about orphan variants that did not match any row in Productos
  for (const [vid, list] of variantsByProductId.entries()) {
    if (!matchedVariantKeys.has(`id:${vid}`)) {
      issues.push({
        sheet: variantSheet?.sheet || VARIANT_SHEET_NAME,
        rowNumber: 1,
        severity: 'warning',
        message: `${list.length} variante(s) con productId="${vid}" no coinciden con ningún producto de la hoja "${productSheet.sheet}" y fueron omitidas.`,
      });
    }
  }
  for (const [vsku, list] of variantsByProductSku.entries()) {
    if (!matchedVariantKeys.has(`sku:${vsku}`)) {
      issues.push({
        sheet: variantSheet?.sheet || VARIANT_SHEET_NAME,
        rowNumber: 1,
        severity: 'warning',
        message: `${list.length} variante(s) con productSku="${vsku}" no coinciden con ningún producto de la hoja "${productSheet.sheet}" y fueron omitidas.`,
      });
    }
  }

  const createdCount = parsedItems.filter((item) => !item.isUpdate).length;
  const updatedCount = parsedItems.filter((item) => item.isUpdate).length;
  const totalVariants = parsedItems.reduce(
    (sum, item) => sum + (item.product.variants?.length ?? 0),
    0
  );

  return {
    items: parsedItems,
    issues,
    totalVariants,
    createdCount,
    updatedCount,
  };
}

export async function parseProductsExcelFile(
  file: File,
  existingProducts: Product[],
  allowedFamilies: string[] = VALID_FAMILIES,
  allowedCategories: string[] = VALID_CATEGORIES
): Promise<ProductExcelImportResult> {
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.xlsx')) {
    return {
      items: [],
      issues: [
        {
          sheet: PRODUCT_SHEET_NAME,
          rowNumber: 1,
          severity: 'error',
          message: 'Formato no permitido. Selecciona un archivo Excel válido con extensión .xlsx.',
        },
      ],
      totalVariants: 0,
      createdCount: 0,
      updatedCount: 0,
    };
  }

  if (file.size > MAX_EXCEL_FILE_BYTES) {
    return {
      items: [],
      issues: [
        {
          sheet: PRODUCT_SHEET_NAME,
          rowNumber: 1,
          severity: 'error',
          message: 'El archivo Excel excede el tamaño máximo permitido (5 MB).',
        },
      ],
      totalVariants: 0,
      createdCount: 0,
      updatedCount: 0,
    };
  }

  const sheets = await readXlsxFile(file);
  return parseProductsFromSheets(sheets, existingProducts, allowedFamilies, allowedCategories);
}
