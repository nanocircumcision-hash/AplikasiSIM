import { generateElementPdfBlob, triggerBlobDownload, PdfExportOptions } from './pdfHelper';

export interface WhatsAppReceiptShareParams {
  clinicName: string;
  guardianName?: string;
  patientName: string;
  rmNumber?: string;
  receiptNumber?: string;
  dateFormatted: string;
  packageName: string;
  methodName?: string;
  packageCategory?: string;
  scheduledDateFormatted?: string;
  scheduledTime?: string;
  totalAmountFormatted: string;
  dpAmountFormatted: string;
  remainingAmountFormatted: string;
  statusLabel: string;
  cashierName: string;
  patientPhone?: string;
  pdfFilename: string;
}

export interface ShareReceiptResult {
  success: boolean;
  sharedDirectPdf?: boolean;
  cancelled?: boolean;
  pdfDownloaded: boolean;
  whatsappOpened: boolean;
  popupBlocked?: boolean;
  waUrl?: string;
  filename?: string;
  error?: string;
}

/**
 * Normalizes Indonesian phone numbers to international WhatsApp format (e.g. 0812... -> 62812...).
 */
export const normalizeWhatsAppPhone = (rawPhone?: string): string => {
  if (!rawPhone) return '';
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
};

/**
 * Builds a concise pre-filled WhatsApp summary showing only:
 * - Wali pasien
 * - Terjadwal sunat
 * - Jumlah DP (status)
 * - Metode yang dipilih
 */
export const buildReceiptWhatsAppMessage = (params: WhatsAppReceiptShareParams): string => {
  const waliDisplay = params.guardianName?.trim() || `Wali ${params.patientName}`;
  const metodeDisplay = params.methodName?.trim() || params.packageName;
  const jadwalDisplay = params.scheduledDateFormatted
    ? `${params.scheduledDateFormatted}${params.scheduledTime ? `, ${params.scheduledTime} WIB` : ''}`
    : 'Menunggu konfirmasi';
  const cleanStatus = params.statusLabel.replace(/^STATUS:\s*/i, '').trim();

  return [
    `Wali Pasien: *${waliDisplay}*`,
    `Terjadwal Sunat: *${jadwalDisplay}*`,
    `Jumlah DP: *${params.dpAmountFormatted}* (${cleanStatus})`,
    `Metode: *${metodeDisplay}*`,
  ].join('\n');
};

/**
 * Generates a browser-compatible WhatsApp Web share link using encodeURIComponent.
 * Uses https://api.whatsapp.com/send so users can open directly via WhatsApp Web in browser.
 */
export const buildWhatsAppShareUrl = (message: string, rawPhone?: string): string => {
  const normalizedPhone = normalizeWhatsAppPhone(rawPhone);
  const encodedText = encodeURIComponent(message);
  if (normalizedPhone.length >= 10) {
    return `https://api.whatsapp.com/send?phone=${normalizedPhone}&text=${encodedText}`;
  }
  return `https://api.whatsapp.com/send?text=${encodedText}`;
};

const supportsNativePdfFileShare = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File([''], 'probe.pdf', { type: 'application/pdf' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
};

/**
 * Shares the targeted receipt element directly as a PDF:
 * - Tier 1 (Mobile / Supported Browsers): Uses Web Share API (`navigator.share({ files: [pdfFile], text })`)
 *   so the actual PDF file is sent directly to WhatsApp without extra steps.
 * - Tier 2 (Desktop Browsers / WhatsApp Web): Pre-opens a browser tab synchronously, downloads the PDF file
 *   directly to the computer, copies the caption to clipboard, and opens WhatsApp Web with pre-filled summary
 *   (wali pasien, No. RM, jadwal sunat, metode sunat) ready to attach the downloaded PDF.
 */
export const shareElementPdfToWhatsApp = async (
  elementId: string,
  pdfOptions: PdfExportOptions,
  waParams: WhatsAppReceiptShareParams
): Promise<ShareReceiptResult> => {
  const message = buildReceiptWhatsAppMessage(waParams);
  const waUrl = buildWhatsAppShareUrl(message, waParams.patientPhone);
  const canShareFileDirectly = supportsNativePdfFileShare();

  // Only pre-open WhatsApp Web tab synchronously if browser does NOT support direct PDF file sharing
  let waWindow: Window | null = null;
  if (!canShareFileDirectly) {
    try {
      waWindow = window.open('', '_blank');
      if (waWindow && waWindow.document) {
        waWindow.document.title = 'Menyiapkan Nota PDF & WhatsApp Web...';
        waWindow.document.body.innerHTML = `
          <div style="font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f8fafc;color:#0f172a;text-align:center;padding:24px;">
            <div style="max-width:420px;background:#fff;padding:24px;border-radius:16px;border:1px solid #e2e8f0;box-shadow:0 4px 20px rgba(0,0,0,0.06);">
              <h2 style="margin:0 0 8px;font-size:16px;">Menyiapkan File PDF Invoice DP...</h2>
              <p style="margin:0;font-size:13px;color:#475569;line-height:1.5;">
                File PDF sedang dibuat dan diunduh. Halaman ini akan otomatis dialihkan ke WhatsApp Web.
              </p>
            </div>
          </div>
        `;
      }
    } catch {
      waWindow = null;
    }
  }

  const pdfResult = await generateElementPdfBlob(elementId, pdfOptions);
  if (!pdfResult.success || !pdfResult.blob || !pdfResult.file || !pdfResult.filename) {
    if (waWindow && !waWindow.closed) {
      try {
        waWindow.close();
      } catch {
        // Ignore close error
      }
    }
    return {
      success: false,
      pdfDownloaded: false,
      whatsappOpened: false,
      waUrl,
      error: pdfResult.error || 'Gagal membuat file PDF nota.',
    };
  }

  // Copy chat text to clipboard silently as convenience backup
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(message);
    }
  } catch {
    // Clipboard access optional
  }

  // Tier 1: Direct PDF file share via Web Share API (sends actual PDF file directly to WhatsApp)
  if (canShareFileDirectly) {
    try {
      await navigator.share({
        title: `Invoice DP - ${waParams.patientName}`,
        text: message,
        files: [pdfResult.file],
      });
      return {
        success: true,
        sharedDirectPdf: true,
        pdfDownloaded: false,
        whatsappOpened: true,
        waUrl,
        filename: pdfResult.filename,
      };
    } catch (shareErr: any) {
      if (shareErr?.name === 'AbortError') {
        return {
          success: true,
          cancelled: true,
          pdfDownloaded: false,
          whatsappOpened: false,
          waUrl,
          filename: pdfResult.filename,
        };
      }
      // If navigator.share failed (e.g. desktop transient activation expired), fall through to Tier 2
      console.warn('Direct navigator.share fallback to download + WhatsApp Web:', shareErr);
    }
  }

  // Tier 2: Download PDF locally & open WhatsApp Web in browser
  triggerBlobDownload(pdfResult.blob, pdfResult.filename);

  if (waWindow && !waWindow.closed) {
    try {
      waWindow.opener = null;
      waWindow.location.replace(waUrl);
      return {
        success: true,
        sharedDirectPdf: false,
        pdfDownloaded: true,
        whatsappOpened: true,
        waUrl,
        filename: pdfResult.filename,
      };
    } catch {
      // Fall through to window.open
    }
  }

  try {
    const fallbackTab = window.open(waUrl, '_blank', 'noopener,noreferrer');
    if (fallbackTab) {
      return {
        success: true,
        sharedDirectPdf: false,
        pdfDownloaded: true,
        whatsappOpened: true,
        waUrl,
        filename: pdfResult.filename,
      };
    }
  } catch {
    // Browser blocked pop-up
  }

  return {
    success: true,
    sharedDirectPdf: false,
    pdfDownloaded: true,
    whatsappOpened: false,
    popupBlocked: true,
    waUrl,
    filename: pdfResult.filename,
  };
};
