import { triggerBlobDownload } from './pdfHelper';

export type CsvCell = string | number | boolean | null | undefined;

/**
 * Escapes and sanitizes a single CSV cell per RFC 4180 while protecting
 * spreadsheet software from formula injection without altering valid numbers.
 */
export const sanitizeCsvCell = (value: CsvCell): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'Ya' : 'Tidak';
  }

  let str = String(value);
  // Protect against spreadsheet formula injection on text values (keep signed numbers untouched)
  if (/^[=+@\t\r]/.test(str) || (/^-/.test(str) && !/^-\d+(\.\d+)?$/.test(str))) {
    str = `'${str}`;
  }

  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Builds a UTF-8 BOM CSV string ready for Microsoft Excel and Google Sheets.
 */
export const buildCsvContent = (rows: CsvCell[][]): string => {
  const lines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  return '\uFEFF' + lines.join('\r\n');
};

/**
 * Generates and downloads a CSV file directly in the browser.
 */
export const downloadCsv = (
  filename: string,
  rows: CsvCell[][]
): { success: boolean; filename?: string; error?: string } => {
  try {
    const cleanFilename = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    const csvContent = buildCsvContent(rows);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, cleanFilename);
    return { success: true, filename: cleanFilename };
  } catch (err: any) {
    console.error('Error exporting CSV:', err);
    return {
      success: false,
      error: err?.message || 'Gagal mengekspor berkas CSV.',
    };
  }
};
