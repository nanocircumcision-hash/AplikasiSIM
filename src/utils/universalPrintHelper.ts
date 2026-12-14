/**
 * Nano Circumcision Clinic Management System
 * Universal Bulletproof Document Print Engine
 * 
 * Solves document printing failure across:
 * - Informed Consent (1 Sheet & 3 Sheets A4)
 * - Official Invoices (1 Sheet A4 & Thermal POS 58/80mm)
 * - Official Circumcision Certificates (A4)
 * - Employee Payroll Slips (A4 / Half A4)
 * - Financial & Stock Reports
 * 
 * Supports:
 * 1. Isolated Iframe Print (clean, instant, zero background interference)
 * 2. Standalone New Tab with Auto-Print & PDF Download
 * 3. Direct In-Page Print Isolation with automatic cleanup
 */

export type PrintPaperSize = 'A4' | 'A4-Landscape' | 'F4' | 'POS-58' | 'POS-80';

export interface PrintOptions {
  title?: string;
  paperSize?: PrintPaperSize;
  clinicName?: string;
  autoPrint?: boolean;
  documentType?: 'standard' | 'consent';
}

/**
 * Universal Standalone Print CSS for all clinic documents.
 * Emulates Tailwind styles and enforces crisp print typography & exact paper margins.
 */
export const getUniversalPrintCss = (
  paperSize: PrintPaperSize = 'A4',
  documentType: 'standard' | 'consent' = 'standard'
): string => {
  const isConsent = documentType === 'consent';
  const pageMarginRule = 
    paperSize === 'A4-Landscape'
      ? '@page { size: A4 landscape; margin: 8mm 10mm 8mm 10mm; }'
      : paperSize === 'F4'
      ? (isConsent
          ? '@page { size: 215mm 330mm portrait; margin: 15mm 20mm; }'
          : '@page { size: 215mm 330mm portrait; margin: 9mm 12mm 10mm 12mm; }')
      : paperSize === 'POS-58'
      ? '@page { size: 58mm auto; margin: 2mm 2mm 2mm 2mm; }'
      : paperSize === 'POS-80'
      ? '@page { size: 80mm auto; margin: 3mm 3mm 3mm 3mm; }'
      : (isConsent
          ? '@page { size: A4 portrait; margin: 15mm 20mm; }'
          : '@page { size: A4 portrait; margin: 8mm 10mm 8mm 10mm; }');

  return `
    ${pageMarginRule}

    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: ${paperSize.startsWith('POS') ? '11px' : '11px'};
      line-height: 1.35;
    }

    /* Screen UI for standalone view */
    @media screen {
      body {
        background: #f1f5f9 !important;
        padding: 20px;
        min-height: 100vh;
      }
      .screen-container {
        max-width: ${paperSize === 'A4-Landscape' ? '297mm' : paperSize === 'F4' ? '215mm' : paperSize.startsWith('POS') ? '82mm' : '210mm'};
        margin: 0 auto;
        background: #ffffff;
        box-shadow: none;
        border: none;
        border-radius: 0;
        overflow: visible;
      }
    }

    .no-print {
      display: none !important;
    }

    @media screen {
      .screen-toolbar {
        position: sticky;
        top: 0;
        z-index: 9999;
        background: #0f172a;
        color: #ffffff;
        padding: 10px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.2);
        margin-bottom: 20px;
        border-radius: 8px;
      }
      .screen-toolbar .btn {
        padding: 8px 16px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 800;
        cursor: pointer;
        border: none;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      .btn-print {
        background: #0284c7;
        color: #ffffff;
      }
      .btn-print:hover {
        background: #0369a1;
      }
      .btn-close {
        background: #334155;
        color: #ffffff;
      }
      .btn-close:hover {
        background: #475569;
      }
    }

    @media print {
      body {
        padding: 0 !important;
        margin: 0 !important;
        background: #ffffff !important;
      }
      .screen-toolbar {
        display: none !important;
      }
      .screen-container {
        max-width: 100% !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        outline: none !important;
      }
    }

    /* Multi-page Sheet Pagination */
    .consent-sheet-page {
      display: block !important;
      background: #ffffff !important;
      color: #000000 !important;
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 auto !important;
      padding: 3mm 6mm !important;
      box-sizing: border-box !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
      border: none !important;
      box-shadow: none !important;
      position: relative !important;
    }

    .consent-sheet-page:not(:last-child) {
      page-break-after: always !important;
      break-after: page !important;
    }

    .consent-sheet-page:last-child {
      page-break-after: avoid !important;
      break-after: avoid !important;
    }

    .consent-1page, .invoice-a4-page {
      display: block !important;
      background: #ffffff !important;
      color: #000000 !important;
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 auto !important;
      padding: 0 !important;
      box-sizing: border-box !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
      page-break-after: avoid !important;
      break-after: avoid !important;
      border: none !important;
      box-shadow: none !important;
      overflow: visible !important;
    }

    /* POS Thermal Printing (58mm / 80mm) */
    .thermal-58, .thermal-80 {
      font-family: "Courier New", Courier, monospace !important;
      background: #ffffff !important;
      color: #000000 !important;
      margin: 0 auto !important;
      padding: 2mm !important;
      page-break-inside: avoid !important;
      break-inside: avoid !important;
      page-break-after: avoid !important;
      break-after: avoid !important;
      border: none !important;
      box-shadow: none !important;
    }
    .thermal-58 {
      width: 54mm !important;
      max-width: 54mm !important;
      font-size: 10px !important;
      line-height: 1.25 !important;
    }
    .thermal-80 {
      width: 76mm !important;
      max-width: 76mm !important;
      font-size: 11px !important;
      line-height: 1.3 !important;
    }

    /* Kop Surat & Clinic Logo */
    .print-kop-logo, img.print-kop-logo {
      max-height: 52px !important;
      max-width: 68px !important;
      height: 52px !important;
      width: auto !important;
      object-fit: contain !important;
      display: inline-block !important;
    }

    /* Informed Consent Kop Surat: keep tight without extra spacing */
    .consent-kop-header {
      display: flex !important;
      align-items: center !important;
      gap: 14px !important;
      padding-bottom: 8px !important;
      margin-bottom: 0 !important;
      border-bottom: 2px solid #0f172a !important;
    }
    .consent-kop-header h1 {
      font-size: 17px !important;
      line-height: 1.15 !important;
      margin: 0 !important;
    }
    .consent-kop-header h2 {
      font-size: 11px !important;
      line-height: 1.2 !important;
      margin: 2px 0 0 0 !important;
    }
    .consent-kop-header p {
      font-size: 10.5px !important;
      line-height: 1.25 !important;
      margin: 1px 0 0 0 !important;
    }

    /* Informed Consent F4 / Legal Body Typography & Proper Spacing (Body Only) */
    .consent-body-1page {
      margin-top: 12px !important;
      font-size: 12.5px !important;
      line-height: 1.65 !important;
      color: #0f172a !important;
    }
    .consent-body-p1 {
      margin-top: 14px !important;
      font-size: 13.5px !important;
      line-height: 1.75 !important;
      color: #0f172a !important;
    }
    .consent-body-p2 {
      margin-top: 18px !important;
      font-size: 14px !important;
      line-height: 1.85 !important;
      color: #0f172a !important;
    }
    .consent-body-p3 {
      margin-top: 12px !important;
      font-size: 12.5px !important;
      line-height: 1.55 !important;
      color: #0f172a !important;
    }
    .consent-doc-title {
      text-align: center !important;
      margin: 12px 0 14px 0 !important;
    }
    .consent-doc-title h3 {
      font-size: 16px !important;
      font-weight: 900 !important;
      margin: 0 !important;
      letter-spacing: 0.04em !important;
      text-transform: uppercase !important;
    }
    .consent-doc-title p {
      font-size: 11.5px !important;
      margin: 4px 0 0 0 !important;
    }
    .consent-box {
      border: 1px solid #0f172a !important;
      border-radius: 3px !important;
      padding: 12px 14px !important;
      margin: 12px 0 14px 0 !important;
    }
    .consent-section-heading {
      font-size: 12px !important;
      font-weight: 900 !important;
      text-transform: uppercase !important;
      border-bottom: 1px solid #cbd5e1 !important;
      padding-bottom: 4px !important;
      margin-bottom: 8px !important;
    }
    .consent-ol {
      list-style-type: decimal !important;
      padding-left: 22px !important;
      margin: 8px 0 !important;
    }
    .consent-ol > li {
      display: list-item !important;
      margin-bottom: 7px !important;
    }
    .consent-ol-p1 {
      list-style-type: decimal !important;
      padding-left: 24px !important;
      margin: 10px 0 !important;
    }
    .consent-ol-p1 > li {
      display: list-item !important;
      margin-bottom: 9px !important;
    }
    .consent-ul {
      list-style-type: disc !important;
      padding-left: 22px !important;
      margin-top: 5px !important;
      margin-bottom: 4px !important;
    }
    .consent-ul > li {
      display: list-item !important;
      margin-bottom: 3px !important;
    }
    .consent-paragraphs > p {
      margin: 0 0 14px 0 !important;
      text-align: justify !important;
    }
    .consent-kv-grid {
      row-gap: 7px !important;
      column-gap: 10px !important;
      padding-left: 12px !important;
      margin-bottom: 14px !important;
    }
    .consent-kv-grid-compact {
      row-gap: 4px !important;
      column-gap: 8px !important;
      padding-left: 12px !important;
    }
    .consent-anamnesis-block {
      margin-top: 14px !important;
      padding-top: 10px !important;
      border-top: 1px solid #cbd5e1 !important;
    }
    .consent-table {
      font-size: 12px !important;
      margin-top: 6px !important;
      margin-bottom: 10px !important;
    }
    .consent-table td {
      padding: 6px 8px !important;
      border: 1px solid #0f172a !important;
    }
    .consent-sig-table td {
      border: none !important;
    }

    /* Universal Anti-Cutoff & Wrapping Protection for Informed Consent (F4 & A4) */
    .consent-sheet-page,
    .consent-1page,
    .consent-kop-header,
    .consent-box,
    .consent-kv-grid,
    .consent-kv-grid-compact,
    .consent-paragraphs,
    .consent-ol,
    .consent-ol-p1,
    .consent-table {
      max-width: 100% !important;
      overflow-wrap: break-word !important;
      word-wrap: break-word !important;
    }

    .consent-kop-header,
    .consent-doc-title,
    .consent-box,
    .consent-paragraphs > p,
    .consent-ol > li,
    .consent-ol-p1 > li,
    .consent-anamnesis-block,
    .prescription-box,
    .consent-sig-block,
    .consent-sig-table {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }

    /* Proportional A4 Scaling (210mm x 297mm, margin 15mm 20mm) */
    body.print-a4 .consent-sheet-page,
    body.print-a4 .consent-1page {
      padding: 0 !important;
      width: 100% !important;
      max-width: 100% !important;
    }
    body.print-a4 .consent-kop-header {
      gap: 11px !important;
      padding-bottom: 6px !important;
    }
    body.print-a4 .print-kop-logo,
    body.print-a4 img.print-kop-logo {
      max-height: 44px !important;
      height: 44px !important;
      max-width: 56px !important;
    }
    body.print-a4 .consent-kop-header h1 {
      font-size: 15px !important;
      line-height: 1.15 !important;
    }
    body.print-a4 .consent-kop-header h2 {
      font-size: 10px !important;
    }
    body.print-a4 .consent-kop-header p {
      font-size: 9.5px !important;
      line-height: 1.25 !important;
    }
    body.print-a4 .consent-doc-title {
      margin: 8px 0 9px 0 !important;
    }
    body.print-a4 .consent-doc-title h3 {
      font-size: 14px !important;
      line-height: 1.25 !important;
    }
    body.print-a4 .consent-doc-title p {
      font-size: 10.5px !important;
      margin-top: 2px !important;
    }
    body.print-a4 .consent-body-1page {
      margin-top: 8px !important;
      font-size: 11px !important;
      line-height: 1.48 !important;
    }
    body.print-a4 .consent-box {
      padding: 8px 10px !important;
      margin: 8px 0 10px 0 !important;
      font-size: 10.5px !important;
      line-height: 1.4 !important;
    }
    body.print-a4 .consent-section-heading {
      font-size: 10.5px !important;
      padding-bottom: 3px !important;
      margin-bottom: 5px !important;
    }
    body.print-a4 .consent-ol {
      padding-left: 18px !important;
      margin: 6px 0 !important;
    }
    body.print-a4 .consent-ol > li {
      margin-bottom: 4.5px !important;
    }
    body.print-a4 .consent-body-p1 {
      margin-top: 8px !important;
      font-size: 11.4px !important;
      line-height: 1.48 !important;
    }
    body.print-a4 .consent-ol-p1 {
      padding-left: 20px !important;
      margin: 6px 0 !important;
    }
    body.print-a4 .consent-ol-p1 > li {
      margin-bottom: 5px !important;
    }
    body.print-a4 .consent-ul {
      padding-left: 18px !important;
      margin-top: 3px !important;
      margin-bottom: 2px !important;
    }
    body.print-a4 .consent-ul > li {
      margin-bottom: 1.5px !important;
    }
    body.print-a4 .consent-body-p2 {
      margin-top: 10px !important;
      font-size: 12px !important;
      line-height: 1.62 !important;
    }
    body.print-a4 .consent-kv-grid {
      row-gap: 4px !important;
      column-gap: 8px !important;
      padding-left: 8px !important;
      margin-bottom: 10px !important;
      font-size: 11.8px !important;
      line-height: 1.5 !important;
    }
    body.print-a4 .consent-paragraphs > p {
      margin: 0 0 10px 0 !important;
      font-size: 12px !important;
      line-height: 1.62 !important;
    }
    body.print-a4 .consent-body-p3 {
      margin-top: 6px !important;
      font-size: 10.6px !important;
      line-height: 1.38 !important;
    }
    body.print-a4 .consent-kv-grid-compact {
      row-gap: 2px !important;
      column-gap: 6px !important;
      padding-left: 8px !important;
      font-size: 10.6px !important;
      line-height: 1.36 !important;
    }
    body.print-a4 .consent-anamnesis-block {
      margin-top: 8px !important;
      padding-top: 6px !important;
    }
    body.print-a4 .consent-table {
      font-size: 10.3px !important;
      margin-top: 4px !important;
      margin-bottom: 6px !important;
      table-layout: fixed !important;
    }
    body.print-a4 .consent-table td {
      padding: 3.5px 6px !important;
      width: auto !important;
      word-break: break-word !important;
    }
    body.print-a4 .consent-rx-cell {
      height: 112px !important;
      padding: 8px 12px !important;
    }
    body.print-a4 .consent-rx-inner {
      min-height: 92px !important;
    }
    body.print-a4 .consent-rx-lines {
      gap: 19px !important;
      padding-top: 14px !important;
    }
    body.print-a4 .consent-sig-table {
      margin-top: 10px !important;
    }
    body.print-a4 .consent-sig-cell {
      height: 82px !important;
      padding: 4px !important;
    }
    body.print-a4 .consent-sig-space {
      height: 42px !important;
    }
    body.print-a4 .consent-p2-sig {
      margin-top: 24px !important;
    }
    body.print-a4 .consent-p2-sig-space {
      height: 54px !important;
    }
    body.print-a4 .consent-p3-sig {
      margin-top: 10px !important;
    }
    body.print-a4 .consent-p3-sig-space {
      height: 38px !important;
    }

    /* Proportional F4 / Legal Table Safety (215mm x 330mm, margin 15mm 20mm) */
    body.print-f4 .consent-sheet-page,
    body.print-f4 .consent-1page {
      padding: 0 !important;
    }
    body.print-f4 .consent-table {
      table-layout: fixed !important;
    }
    body.print-f4 .consent-table td {
      width: auto !important;
      word-break: break-word !important;
    }

    /* Common Layout & Grid Emulation */
    .flex { display: flex !important; }
    .inline-flex { display: inline-flex !important; }
    .inline-block { display: inline-block !important; }
    .flex-col { flex-direction: column !important; }
    .flex-wrap { flex-wrap: wrap !important; }
    .flex-1 { flex: 1 1 0% !important; }
    .items-center { align-items: center !important; }
    .items-start { align-items: flex-start !important; }
    .items-end { align-items: flex-end !important; }
    .items-baseline { align-items: baseline !important; }
    .justify-between { justify-content: space-between !important; }
    .justify-center { justify-content: center !important; }
    .justify-end { justify-content: flex-end !important; }
    .gap-1 { gap: 4px !important; }
    .gap-1\.5 { gap: 6px !important; }
    .gap-2 { gap: 8px !important; }
    .gap-3 { gap: 12px !important; }
    .gap-4 { gap: 16px !important; }
    .gap-6 { gap: 24px !important; }
    .gap-x-3 { column-gap: 12px !important; }
    .gap-y-1 { row-gap: 4px !important; }
    .shrink-0 { flex-shrink: 0 !important; }

    .space-y-1 > :not(:first-child) { margin-top: 4px !important; }
    .space-y-1\.5 > :not(:first-child) { margin-top: 6px !important; }
    .space-y-2 > :not(:first-child) { margin-top: 8px !important; }
    .space-y-2\.5 > :not(:first-child) { margin-top: 10px !important; }
    .space-y-3 > :not(:first-child) { margin-top: 12px !important; }
    .space-y-4 > :not(:first-child) { margin-top: 16px !important; }
    .divide-x > :not(:first-child) { border-left: 1px solid #cbd5e1 !important; }

    .pr-2 { padding-right: 8px !important; }
    .pr-3 { padding-right: 12px !important; }
    .pr-4 { padding-right: 16px !important; }
    .pl-1 { padding-left: 4px !important; }
    .pl-2 { padding-left: 8px !important; }
    .pl-3 { padding-left: 12px !important; }
    .pl-4 { padding-left: 16px !important; }
    .pl-5 { padding-left: 20px !important; }
    .pl-6 { padding-left: 24px !important; }
    .px-2 { padding-left: 8px !important; padding-right: 8px !important; }
    .py-0\.5 { padding-top: 2px !important; padding-bottom: 2px !important; }
    .py-1\.5 { padding-top: 6px !important; padding-bottom: 6px !important; }
    .py-2 { padding-top: 8px !important; padding-bottom: 8px !important; }
    .py-2\.5 { padding-top: 10px !important; padding-bottom: 10px !important; }
    .pb-1 { padding-bottom: 4px !important; }
    .pt-1\.5 { padding-top: 6px !important; }
    .pt-2 { padding-top: 8px !important; }
    .pt-3 { padding-top: 12px !important; }
    .ml-2 { margin-left: 8px !important; }
    .mr-1\.5 { margin-right: 6px !important; }
    .mt-1 { margin-top: 4px !important; }
    .mt-1\.5 { margin-top: 6px !important; }
    .mt-2 { margin-top: 8px !important; }
    .mt-3 { margin-top: 12px !important; }
    .mt-4 { margin-top: 16px !important; }
    .mt-5 { margin-top: 20px !important; }
    .mb-1\.5 { margin-bottom: 6px !important; }
    .mb-2 { margin-bottom: 8px !important; }
    .mb-4 { margin-bottom: 16px !important; }
    .my-1\.5 { margin-top: 6px !important; margin-bottom: 6px !important; }
    .my-3 { margin-top: 12px !important; margin-bottom: 12px !important; }
    .my-4 { margin-top: 16px !important; margin-bottom: 16px !important; }
    .my-5 { margin-top: 20px !important; margin-bottom: 20px !important; }

    .w-4 { width: 16px !important; }
    .h-4 { height: 16px !important; }
    .w-36 { width: 144px !important; }
    .w-40 { width: 160px !important; }

    .print-kop { display: flex !important; }
    .grid { display: grid !important; }
    .grid-cols-2, .sm\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
    .grid-cols-3, .md\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }
    .grid-cols-4, .lg\:grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)) !important; }
    .grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)) !important; }
    .col-span-3 { grid-column: span 3 / span 3 !important; }
    .col-span-4 { grid-column: span 4 / span 4 !important; }
    .col-span-5 { grid-column: span 5 / span 5 !important; }
    .col-span-7 { grid-column: span 7 / span 7 !important; }
    .col-span-8 { grid-column: span 8 / span 8 !important; }
    .col-span-9 { grid-column: span 9 / span 9 !important; }
    .col-span-12 { grid-column: span 12 / span 12 !important; }
    .p-3 { padding: 8px !important; }
    .p-4 { padding: 10px !important; }
    .p-5 { padding: 12px !important; }

    /* Tables */
    table {
      width: 100% !important;
      border-collapse: collapse !important;
      page-break-inside: auto !important;
      font-size: 11px !important;
    }
    tr {
      page-break-inside: avoid !important;
      page-break-after: auto !important;
    }
    th, td {
      padding: 4px 6px !important;
      vertical-align: middle !important;
    }
    thead {
      display: table-header-group !important;
    }
    tfoot {
      display: table-footer-group !important;
    }

    /* Text Formatting */
    .text-center { text-align: center !important; }
    .text-right { text-align: right !important; }
    .text-left { text-align: left !important; }
    .text-justify { text-align: justify !important; }
    .font-bold { font-weight: 700 !important; }
    .font-black { font-weight: 900 !important; }
    .font-semibold { font-weight: 600 !important; }
    .font-medium { font-weight: 500 !important; }
    .italic { font-style: italic !important; }
    .underline { text-decoration: underline !important; }
    .underline-offset-4 { text-underline-offset: 4px !important; }
    .font-mono { font-family: "Courier New", Courier, monospace !important; }
    .uppercase { text-transform: uppercase !important; }
    .lowercase { text-transform: lowercase !important; }
    .capitalize { text-transform: capitalize !important; }
    .tracking-wider { letter-spacing: 0.05em !important; }
    .tracking-wide { letter-spacing: 0.025em !important; }
    .tracking-tight { letter-spacing: -0.025em !important; }
    .truncate { overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; }
    .whitespace-pre-line { white-space: pre-line !important; }
    .leading-none { line-height: 1 !important; }
    .leading-tight { line-height: 1.25 !important; }
    .leading-snug { line-height: 1.375 !important; }
    .leading-normal { line-height: 1.5 !important; }
    .leading-relaxed { line-height: 1.65 !important; }
    .leading-3\.5 { line-height: 14px !important; }

    /* Borders & Lines */
    .border { border: 1px solid #0f172a !important; }
    .border-2 { border: 2px solid #0f172a !important; }
    .border-b { border-bottom: 1px solid #0f172a !important; }
    .border-b-2 { border-bottom: 2px solid #0f172a !important; }
    .border-t { border-top: 1px solid #0f172a !important; }
    .border-t-2 { border-top: 2px solid #0f172a !important; }
    .border-l { border-left: 1px solid #0f172a !important; }
    .border-r { border-right: 1px solid #0f172a !important; }
    .border-dashed { border-style: dashed !important; }
    .border-dotted { border-style: dotted !important; }
    .border-slate-900, .border-slate-950, .border-black { border-color: #000000 !important; }
    .border-slate-400 { border-color: #94a3b8 !important; }
    .border-slate-300 { border-color: #cbd5e1 !important; }
    .border-slate-200 { border-color: #e2e8f0 !important; }
    .rounded-xs { border-radius: 2px !important; }
    .rounded-sm { border-radius: 4px !important; }
    .rounded { border-radius: 4px !important; }
    .rounded-lg { border-radius: 6px !important; }
    .rounded-xl { border-radius: 8px !important; }
    .rounded-2xl { border-radius: 10px !important; }
    .rounded-full { border-radius: 9999px !important; }

    /* Doctor Prescription Box Print Enforcement */
    .prescription-box,
    .resep-box {
      border: 2.5px solid #000000 !important;
      border-radius: 4px !important;
      box-sizing: border-box !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      background-color: #ffffff !important;
    }

    /* Force outer page containers to never have outline borders in print */
    .consent-sheet-page, .consent-1page, .invoice-a4-page, .screen-container {
      border: none !important;
      outline: none !important;
      box-shadow: none !important;
    }

    /* Colors: High Contrast Print Mode */
    .bg-white { background-color: #ffffff !important; }
    .bg-slate-50 { background-color: #f8fafc !important; }
    .bg-slate-100 { background-color: #f1f5f9 !important; }
    .bg-emerald-50 { background-color: #ecfdf5 !important; }
    .bg-amber-50 { background-color: #fffbeb !important; }
    .bg-rose-50 { background-color: #fff1f2 !important; }
    .border-emerald-200 { border-color: #a7f3d0 !important; }
    .border-amber-200 { border-color: #fde68a !important; }
    .border-rose-200 { border-color: #fecdd3 !important; }
    .bg-slate-900 { background-color: #0f172a !important; color: #ffffff !important; }
    .text-white { color: #ffffff !important; }
    .text-slate-950 { color: #020617 !important; }
    .text-slate-900 { color: #0f172a !important; }
    .text-slate-800 { color: #1e293b !important; }
    .text-slate-700 { color: #334155 !important; }
    .text-slate-600 { color: #475569 !important; }
    .text-slate-500 { color: #64748b !important; }
    .text-slate-400 { color: #94a3b8 !important; }
    .text-slate-300 { color: #cbd5e1 !important; }
    .text-sky-300 { color: #7dd3fc !important; }
    .text-sky-700 { color: #0369a1 !important; }
    .text-sky-800 { color: #075985 !important; }
    .text-sky-900 { color: #0c4a6e !important; }
    .text-emerald-400 { color: #34d399 !important; }
    .text-emerald-600 { color: #059669 !important; }
    .text-emerald-700 { color: #047857 !important; }
    .text-emerald-800 { color: #065f46 !important; }
    .text-emerald-900 { color: #064e3b !important; }
    .text-amber-300 { color: #fcd34d !important; }
    .text-amber-700 { color: #b45309 !important; }
    .text-amber-800 { color: #92400e !important; }
    .text-rose-300 { color: #fda4af !important; }
    .text-rose-400 { color: #fb7185 !important; }
    .text-rose-600 { color: #e11d48 !important; }
    .text-rose-700 { color: #be123c !important; }
    .text-rose-900 { color: #881337 !important; }

    /* Checkbox & Radio boxes in print */
    input[type="checkbox"], input[type="radio"] {
      accent-color: #0f172a !important;
    }
  `;
};

/**
 * Builds a complete standalone HTML document with embedded styles and optional toolbar.
 */
export const buildStandaloneDocumentHtml = (
  contentHtml: string,
  options: PrintOptions = {}
): string => {
  const {
    title = 'Dokumen Resmi Nano Circumcision',
    paperSize = 'A4',
    clinicName = 'Nano Circumcision Clinic',
    documentType = 'standard',
  } = options;

  const css = getUniversalPrintCss(paperSize, documentType);
  const paperClass =
    documentType === 'consent'
      ? (paperSize === 'F4' ? 'print-f4' : 'print-a4')
      : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} - ${clinicName}</title>
  <style>
    ${css}
  </style>
</head>
<body class="${paperClass}">
  <!-- Screen Navigation / Control Toolbar (Hidden when printing) -->
  <div class="screen-toolbar no-print">
    <div style="display: flex; align-items: center; gap: 10px;">
      <span style="font-size: 16px;">🖨️</span>
      <div>
        <strong style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">${title}</strong>
        <div style="font-size: 10px; color: #94a3b8;">Format: ${paperSize} • Siap Cetak Langsung / Simpan PDF</div>
      </div>
    </div>
    <div style="display: flex; align-items: center; gap: 8px;">
      <button class="btn btn-print" onclick="triggerPrintWithPaperClass()">
        <span>Cetak Dokumen / Simpan PDF</span>
      </button>
      <button class="btn btn-close" onclick="window.close()">
        <span>Tutup Halaman</span>
      </button>
    </div>
  </div>

  <div class="screen-container">
    ${contentHtml}
  </div>

  <script>
    var activePaperClass = '${paperClass}';
    function applyPaperClass() {
      if (activePaperClass) {
        document.body.classList.remove('print-a4', 'print-f4');
        document.body.classList.add(activePaperClass);
      }
    }
    function cleanupPaperClass() {
      document.body.classList.remove('print-a4', 'print-f4');
    }
    window.onbeforeprint = applyPaperClass;
    window.onafterprint = cleanupPaperClass;
    function triggerPrintWithPaperClass() {
      applyPaperClass();
      window.print();
    }

    // Automatic print trigger if requested
    window.addEventListener('load', function() {
      // Small timeout to allow images (like clinic logo) to fully render
      setTimeout(function() {
        if (${options.autoPrint !== false}) {
          try {
            triggerPrintWithPaperClass();
          } catch(e) {
            console.warn('Auto print trigger error:', e);
          }
        }
      }, 400);
    });
  </script>
</body>
</html>`;
};

/**
 * Executes bulletproof printing via isolated hidden iframe.
 * If iframe printing fails (due to strict browser sandbox), falls back to direct new tab/window print.
 */
export const executeIsolatedPrint = (
  htmlDocument: string,
  onFallback?: () => void
): boolean => {
  try {
    let printFrame = document.getElementById('nano-universal-print-frame') as HTMLIFrameElement;
    if (!printFrame) {
      printFrame = document.createElement('iframe');
      printFrame.id = 'nano-universal-print-frame';
      printFrame.style.position = 'fixed';
      printFrame.style.top = '-9999px';
      printFrame.style.left = '-9999px';
      printFrame.style.width = '0px';
      printFrame.style.height = '0px';
      printFrame.style.border = 'none';
      printFrame.setAttribute('aria-hidden', 'true');
      document.body.appendChild(printFrame);
    }

    const frameDoc = printFrame.contentWindow?.document;
    if (frameDoc) {
      frameDoc.open();
      frameDoc.write(htmlDocument);
      frameDoc.close();

      setTimeout(() => {
        try {
          printFrame.contentWindow?.focus();
          printFrame.contentWindow?.print();
        } catch (err) {
          console.warn('Iframe print error, activating fallback:', err);
          if (onFallback) {
            onFallback();
          } else {
            openHtmlInNewTab(htmlDocument);
          }
        }
      }, 400);
      return true;
    }
  } catch (err) {
    console.warn('Failed to access print iframe, activating fallback:', err);
  }

  // Fallback if iframe fails
  if (onFallback) {
    onFallback();
  } else {
    openHtmlInNewTab(htmlDocument);
  }
  return false;
};

/**
 * Opens document in a clean standalone browser tab and invokes print dialog.
 */
export const openHtmlInNewTab = (htmlDocument: string): void => {
  try {
    const newTab = window.open('', '_blank');
    if (newTab) {
      newTab.document.open();
      newTab.document.write(htmlDocument);
      newTab.document.close();
      return;
    }
  } catch (err) {
    console.warn('Failed to open tab directly, trying Blob URL:', err);
  }

  // Blob fallback for strict pop-up blockers
  try {
    const blob = new Blob([htmlDocument], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const tab = window.open(url, '_blank');
    if (!tab) {
      // Last resort: standard window.print
      window.print();
    }
  } catch (blobErr) {
    console.warn('Blob fallback failed:', blobErr);
    window.print();
  }
};

/**
 * Clean clone of an element removing any buttons or no-print elements.
 */
export const getCleanElementHtml = (elementId: string): string | null => {
  const elem = document.getElementById(elementId);
  if (!elem) return null;

  const clone = elem.cloneNode(true) as HTMLElement;
  const noPrints = clone.querySelectorAll('.no-print');
  noPrints.forEach((el) => el.remove());

  return clone.innerHTML;
};

/**
 * Master print function:
 * Prints any DOM element (by elementId) cleanly using isolated iframe.
 */
export const printElementById = (
  elementId: string,
  options: PrintOptions = {}
): boolean => {
  const contentHtml = getCleanElementHtml(elementId);
  if (!contentHtml) {
    console.error(`Print element #${elementId} not found`);
    // Fallback to window.print()
    window.print();
    return false;
  }

  const standaloneHtml = buildStandaloneDocumentHtml(contentHtml, {
    ...options,
    autoPrint: false,
  });
  return executeIsolatedPrint(standaloneHtml, () => {
    const fallbackHtml = buildStandaloneDocumentHtml(contentHtml, {
      ...options,
      autoPrint: true,
    });
    openHtmlInNewTab(fallbackHtml);
  });
};

/**
 * Master preview / open in new tab function:
 * Opens any DOM element in a standalone tab with print button & auto-print.
 */
export const openElementInNewTab = (
  elementId: string,
  options: PrintOptions = {}
): void => {
  const contentHtml = getCleanElementHtml(elementId);
  if (!contentHtml) {
    console.error(`Print element #${elementId} not found`);
    window.print();
    return;
  }

  const standaloneHtml = buildStandaloneDocumentHtml(contentHtml, {
    ...options,
    autoPrint: true,
  });
  openHtmlInNewTab(standaloneHtml);
};
