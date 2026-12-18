import { describe, expect, it } from 'vitest';
import writeXlsxFile from 'write-excel-file/node';
import readXlsxFile from 'read-excel-file/node';
import {
  buildProductsExcelSheets,
  EXISTING_IMAGE_PLACEHOLDER,
  getSampleTemplateProducts,
  parseProductsExcelFile,
  parseProductsFromSheets,
  PRODUCT_SHEET_NAME,
  VARIANT_SHEET_NAME,
} from './productExcel';
import type { Product } from '../types';

describe('productExcel (.xlsx export & import with variants)', () => {
  it('round-trips products and multiple variants through a real .xlsx binary buffer', async () => {
    const sampleProducts = getSampleTemplateProducts();
    const sheets = buildProductsExcelSheets(sampleProducts);
    expect(sheets.map((s) => s.sheet)).toEqual([
      'Productos',
      'Variantes',
      'Instrucciones',
    ]);

    const buffer = await writeXlsxFile(sheets).toBuffer();
    expect(buffer.byteLength).toBeGreaterThan(1000);

    const readBackSheets = await readXlsxFile(buffer);
    const parsed = parseProductsFromSheets(readBackSheets, []);

    expect(parsed.issues.filter((i) => i.severity === 'error')).toHaveLength(0);
    expect(parsed.items).toHaveLength(2);
    expect(parsed.createdCount).toBe(2);
    expect(parsed.updatedCount).toBe(0);
    expect(parsed.totalVariants).toBe(4);

    const first = parsed.items[0].product;
    expect(first.id).toBe('oud-imperiale-ejemplo');
    expect(first.sku).toBe('ADL-EJ-001');
    expect(first.category).toBe('Unisex');
    expect(first.olfactiveFamily).toBe('Amaderado');
    expect(first.variants).toHaveLength(2);
    expect(first.stock).toBe(35); // 15 + 20 summed from variants

    const second = parsed.items[1].product;
    expect(second.variants).toHaveLength(2);
    expect(second.variants?.[1].type).toBe('Crema');
    expect(second.variants?.[1].promoPricePen).toBe(75);
    expect(second.stock).toBe(28); // 18 + 10 summed from variants
  });

  it('preserves existing local base64 images via (imagen-actual) placeholder on re-import', async () => {
    const fakeDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
    const existing: Product[] = [
      {
        ...getSampleTemplateProducts()[0],
        imageUrl: fakeDataUrl,
        images: [fakeDataUrl, '/assets/aistudio/Emblema_dorado_de_Aromi_di_Lusso_34497b52.png'],
      },
    ];

    const sheets = buildProductsExcelSheets(existing);
    const productDataRow = sheets[0].data[1];
    const imageCell = productDataRow[20];
    expect(imageCell && typeof imageCell === 'object' && 'value' in imageCell ? imageCell.value : imageCell).toBe(
      EXISTING_IMAGE_PLACEHOLDER
    );

    const buffer = await writeXlsxFile(sheets).toBuffer();
    const readBackSheets = await readXlsxFile(buffer);
    const parsed = parseProductsFromSheets(readBackSheets, existing);

    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].isUpdate).toBe(true);
    expect(parsed.updatedCount).toBe(1);
    expect(parsed.items[0].product.imageUrl).toBe(fakeDataUrl);
    expect(parsed.items[0].product.images).toEqual([
      fakeDataUrl,
      '/assets/aistudio/Emblema_dorado_de_Aromi_di_Lusso_34497b52.png',
    ]);
  });

  it('links variants by productSku even when productId is left blank, accepts custom categories, and reports invalid rows cleanly', () => {
    const parsed = parseProductsFromSheets(
      [
        {
          sheet: PRODUCT_SHEET_NAME,
          data: [
            ['id', 'sku', 'name', 'category', 'olfactiveFamily', 'pricePen', 'stock', 'active'],
            ['', 'ADL-SKU-99', 'Ambra Nobile', 'Nicho', 'Oriental', 180, 5, 'SI'],
            ['', 'BAD', 'Producto Invalido', 'X', 'Floral', 120, 10, 'SI'],
          ],
        },
        {
          sheet: VARIANT_SHEET_NAME,
          data: [
            ['productId', 'productSku', 'sku', 'size', 'type', 'costPen', 'pricePen', 'promoPricePen', 'stock'],
            ['', 'ADL-SKU-99', 'ADL-SKU-99-50', '50ml', 'Perfume', 45, 130, 0, 7],
            ['', 'ADL-SKU-99', 'ADL-SKU-99-100', '100ml', 'Perfume', 65, 180, 155, 13],
          ],
        },
      ],
      [],
      undefined,
      ['Unisex', 'Masculino', 'Femenino', 'Extrait', 'Nicho']
    );

    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].product.sku).toBe('ADL-SKU-99');
    expect(parsed.items[0].product.category).toBe('Nicho');
    expect(parsed.items[0].product.variants).toHaveLength(2);
    expect(parsed.items[0].product.stock).toBe(20); // 7 + 13
    expect(parsed.issues.some((i) => i.severity === 'error' && i.rowNumber === 3)).toBe(true);
  });

  it('rejects non-.xlsx file extensions before parsing', async () => {
    const badFile = new File(['hello'], 'catalogo.csv', { type: 'text/csv' });
    const result = await parseProductsExcelFile(badFile, []);
    expect(result.items).toHaveLength(0);
    expect(result.issues[0]?.severity).toBe('error');
    expect(result.issues[0]?.message).toContain('.xlsx');
  });
});
