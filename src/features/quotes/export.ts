import type { Quote, QuoteItem } from './types';
import { categoryDefinition } from './categories';
export async function exportQuote(quote: Quote, items: QuoteItem[]) {
  const { Workbook } = await import('exceljs');
  const book = new Workbook();
  book.creator = 'HPI PartList';
  book.created = new Date();
  const sheet = book.addWorksheet('Repuestos');
  sheet.columns = [
    { width: 8 },
    { width: 25 },
    { width: 58 },
    { width: 14 },
    { width: 12 },
    { width: 35 },
    { width: 25 },
  ];
  sheet.mergeCells('A1:G1');
  sheet.getCell('A1').value = quote.list_code + ' - ' + quote.title;
  sheet.getCell('A1').font = { bold: true, size: 16 };
  sheet.addRow([
    'Referencia',
    quote.reference,
    'Revisión',
    Number(quote.revision),
    'Fecha',
    new Date().toLocaleDateString('es-PE'),
  ]);
  sheet.addRow(['Observaciones', quote.notes]);
  sheet.addRow([]);
  sheet.addRow(['Ítem', 'N/P', 'Descripción', 'Cantidad', 'Unidad', 'Observaciones', 'Categoría']);
  for (const [index, item] of items.entries()) {
    const category = categoryDefinition(item.category);
    const row = sheet.addRow([
      index + 1,
      String(item.part_number),
      String(item.description),
      Number(item.quantity),
      String(item.unit),
      String(item.notes),
      category?.label || 'Sin categoría',
    ]);
    if (category) {
      row.getCell(7).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: category.color },
      };
      row.getCell(7).font = { bold: true, color: { argb: 'FF26343D' } };
    }
  }
  sheet.getRow(5).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF123C50' } };
  sheet.getColumn(2).numFmt = '@';
  sheet.getColumn(4).numFmt = 'General';
  sheet.views = [{ state: 'frozen', ySplit: 5 }];
  sheet.autoFilter = { from: 'A5', to: `G${5 + items.length}` };
  sheet.eachRow((row, index) => {
    row.alignment = { vertical: 'top', wrapText: true };
    if (index > 5) row.height = 34;
  });
  const buffer = await book.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  );
  const filename = (quote.list_code + ' - ' + quote.title)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .slice(0, 180)
    .replace(/[. ]+$/, '');
  const link = document.createElement('a');
  link.href = url;
  link.download = filename + '.xlsx';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
