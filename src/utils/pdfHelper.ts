import html2pdf from 'html2pdf.js';

export interface PdfExportOptions {
  filename?: string;
  margin?: number | [number, number, number, number];
  orientation?: 'portrait' | 'landscape';
  format?: 'a4' | 'a5' | 'letter' | [number, number];
  scale?: number;
  cloneWidth?: string;
  cloneMaxWidth?: string;
  autoThermalHeight?: boolean;
}

const MODERN_COLOR_FN_REGEX = /(oklch|oklab|color-mix|color\s*\()/i;

let cachedCtx: CanvasRenderingContext2D | null = null;
const getResolverCtx = (): CanvasRenderingContext2D | null => {
  if (typeof document === 'undefined') return null;
  if (!cachedCtx) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    cachedCtx = canvas.getContext('2d', { willReadFrequently: true });
  }
  return cachedCtx;
};

/**
 * Resolves any CSS color string (including oklch, oklab, color-mix, color(srgb ...))
 * into a standard rgb()/rgba() string supported by html2canvas 1.x.
 */
export const resolveCssColorToRgba = (rawColor: string): string => {
  if (!rawColor || !MODERN_COLOR_FN_REGEX.test(rawColor)) {
    return rawColor;
  }
  const ctx = getResolverCtx();
  if (!ctx) return '#0f172a';

  try {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    ctx.fillStyle = rawColor;
    ctx.fillRect(0, 0, 1, 1);
    const data = ctx.getImageData(0, 0, 1, 1).data;
    const [r, g, b, a] = data;
    if (a === 0) return 'rgba(0, 0, 0, 0)';
    if (a === 255) return `rgb(${r}, ${g}, ${b})`;
    return `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`;
  } catch {
    return '#0f172a';
  }
};

const clampByte = (val: number) => Math.max(0, Math.min(255, Math.round(val * 255)));

const linearToSrgb = (c: number) => {
  const clamped = Math.max(0, Math.min(1, c));
  return clamped <= 0.0031308
    ? 12.92 * clamped
    : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
};

const oklabNumbersToRgba = (L: number, a: number, b: number, alpha = 1): string => {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  const r = clampByte(linearToSrgb(rLin));
  const g = clampByte(linearToSrgb(gLin));
  const bl = clampByte(linearToSrgb(bLin));

  if (alpha >= 0.999) return `rgb(${r}, ${g}, ${bl})`;
  return `rgba(${r}, ${g}, ${bl}, ${Math.max(0, Math.min(1, Number(alpha.toFixed(3))))})`;
};

const parseAlphaPart = (alphaRaw?: string): number => {
  if (!alphaRaw) return 1;
  const trimmed = alphaRaw.trim();
  if (trimmed === 'none') return 0;
  if (trimmed.endsWith('%')) return parseFloat(trimmed) / 100;
  const num = parseFloat(trimmed);
  return Number.isFinite(num) ? num : 1;
};

/**
 * Replaces oklch(...), oklab(...), and unsupported color-mix(...) tokens in CSS text
 * so html2canvas's CSS parser never throws on Tailwind CSS v4 stylesheets.
 */
export const sanitizeCssTextForHtml2Canvas = (cssText: string): string => {
  if (!cssText) return cssText;

  let sanitized = cssText.replace(/oklch\(\s*([^)]+)\s*\)/gi, (_full, inner: string) => {
    try {
      const [coordsPart, alphaPart] = inner.split('/');
      const parts = coordsPart.trim().split(/\s+/);
      if (parts.length < 3) return '#0f172a';
      const L = parts[0].endsWith('%') ? parseFloat(parts[0]) / 100 : parseFloat(parts[0]);
      const C = parts[1] === 'none' ? 0 : parseFloat(parts[1]);
      let H = 0;
      if (parts[2] !== 'none') {
        H = parseFloat(parts[2]);
        if (parts[2].endsWith('rad')) H = (H * 180) / Math.PI;
        else if (parts[2].endsWith('turn')) H = H * 360;
        else if (parts[2].endsWith('grad')) H = H * 0.9;
      }
      if (!Number.isFinite(L) || !Number.isFinite(C) || !Number.isFinite(H)) return '#0f172a';
      const rad = (H * Math.PI) / 180;
      return oklabNumbersToRgba(L, C * Math.cos(rad), C * Math.sin(rad), parseAlphaPart(alphaPart));
    } catch {
      return '#0f172a';
    }
  });

  sanitized = sanitized.replace(/oklab\(\s*([^)]+)\s*\)/gi, (_full, inner: string) => {
    try {
      const [coordsPart, alphaPart] = inner.split('/');
      const parts = coordsPart.trim().split(/\s+/);
      if (parts.length < 3) return '#0f172a';
      const L = parts[0].endsWith('%') ? parseFloat(parts[0]) / 100 : parseFloat(parts[0]);
      const a = parts[1] === 'none' ? 0 : parseFloat(parts[1]);
      const b = parts[2] === 'none' ? 0 : parseFloat(parts[2]);
      if (!Number.isFinite(L) || !Number.isFinite(a) || !Number.isFinite(b)) return '#0f172a';
      return oklabNumbersToRgba(L, a, b, parseAlphaPart(alphaPart));
    } catch {
      return '#0f172a';
    }
  });

  // Replace nested color-mix(...) expressions safely (already inlined on cloned nodes)
  let prev = '';
  while (prev !== sanitized && /color-mix\(/i.test(sanitized)) {
    prev = sanitized;
    sanitized = sanitized.replace(/color-mix\([^()]*\)/gi, 'transparent');
  }

  // Fallback any remaining unsupported CSS Color Level 4 color(...) syntax
  sanitized = sanitized.replace(/\bcolor\(\s*(?:srgb|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz)[^)]*\)/gi, '#0f172a');

  return sanitized;
};

/**
 * Copies resolved rgb/rgba colors from the live DOM element tree onto the cloned tree
 * so opacity modifiers (bg-slate-100/70, border-slate-300) remain pixel-accurate.
 */
const inlineResolvedColorsOnClone = (liveRoot: HTMLElement, cloneRoot: HTMLElement): void => {
  const liveNodes: HTMLElement[] = [liveRoot];
  const cloneNodes: HTMLElement[] = [cloneRoot];

  const liveWalker = document.createTreeWalker(liveRoot, NodeFilter.SHOW_ELEMENT);
  const cloneWalker = document.createTreeWalker(cloneRoot, NodeFilter.SHOW_ELEMENT);

  while (liveWalker.nextNode() && cloneWalker.nextNode()) {
    const lNode = liveWalker.currentNode as HTMLElement;
    const cNode = cloneWalker.currentNode as HTMLElement;
    if (lNode.classList?.contains('no-print')) continue;
    liveNodes.push(lNode);
    cloneNodes.push(cNode);
  }

  for (let i = 0; i < liveNodes.length && i < cloneNodes.length; i++) {
    const lEl = liveNodes[i];
    const cEl = cloneNodes[i];
    const cs = window.getComputedStyle(lEl);

    cEl.style.color = resolveCssColorToRgba(cs.color);
    cEl.style.backgroundColor = resolveCssColorToRgba(cs.backgroundColor);
    cEl.style.borderTopColor = resolveCssColorToRgba(cs.borderTopColor);
    cEl.style.borderRightColor = resolveCssColorToRgba(cs.borderRightColor);
    cEl.style.borderBottomColor = resolveCssColorToRgba(cs.borderBottomColor);
    cEl.style.borderLeftColor = resolveCssColorToRgba(cs.borderLeftColor);
    cEl.style.outlineColor = resolveCssColorToRgba(cs.outlineColor);

    if (cs.boxShadow && MODERN_COLOR_FN_REGEX.test(cs.boxShadow)) {
      cEl.style.boxShadow = 'none';
    }
  }
};

export const triggerBlobDownload = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    try {
      document.body.removeChild(link);
    } catch {
      // Ignore removal error
    }
    URL.revokeObjectURL(url);
  }, 1500);
};

/**
 * Generates a PDF Blob & File from a targeted DOM element (`elementId`) using scale 2.
 */
export const generateElementPdfBlob = async (
  elementId: string,
  options: PdfExportOptions = {}
): Promise<{ success: boolean; blob?: Blob; file?: File; filename?: string; error?: string }> => {
  const element = document.getElementById(elementId);
  if (!element) {
    const msg = `Elemen nota (#${elementId}) tidak ditemukan untuk dikonversi ke PDF.`;
    console.error(msg);
    return { success: false, error: msg };
  }

  // Strip .no-print on a temporary live-synced clone after resolving computed rgb colors
  const clone = element.cloneNode(true) as HTMLElement;
  inlineResolvedColorsOnClone(element, clone);
  clone.querySelectorAll('.no-print').forEach((el) => el.remove());

  // Reveal elements explicitly marked for PDF capture (e.g. Kop Surat & Signature blocks)
  clone.querySelectorAll<HTMLElement>('[data-pdf-show]').forEach((el) => {
    const displayMode = el.getAttribute('data-pdf-show') || 'block';
    el.classList.remove('hidden');
    el.style.display = displayMode;
  });

  // Prevent wide tables inside overflow-x-auto / overflow-hidden from clipping horizontally
  clone.querySelectorAll<HTMLElement>('.overflow-x-auto, .overflow-hidden').forEach((el) => {
    el.style.overflow = 'visible';
    el.style.overflowX = 'visible';
  });

  const defaultMaxWidth = options.orientation === 'landscape' ? '281mm' : '210mm';

  // Enforce crisp white print sheet styling on clone without affecting visible UI
  clone.style.background = '#ffffff';
  clone.style.color = '#0f172a';
  clone.style.width = options.cloneWidth ?? '100%';
  clone.style.maxWidth = options.cloneMaxWidth ?? defaultMaxWidth;
  clone.style.margin = '0 auto';
  clone.style.boxSizing = 'border-box';
  clone.style.boxShadow = 'none';

  const defaultFilename = `Dokumen_${new Date().toISOString().slice(0, 10)}.pdf`;
  const cleanFilename = options.filename
    ? options.filename.endsWith('.pdf')
      ? options.filename
      : `${options.filename}.pdf`
    : defaultFilename;

  let resolvedFormat: 'a4' | 'a5' | 'letter' | [number, number] = options.format ?? 'a4';
  if (options.autoThermalHeight && Array.isArray(resolvedFormat)) {
    const rect = element.getBoundingClientRect();
    const ratio = rect.width > 0 ? rect.height / rect.width : 1.8;
    const widthMm = resolvedFormat[0] || 80;
    const estimatedHeightMm = Math.max(resolvedFormat[1] || 140, Math.ceil(widthMm * ratio) + 18);
    resolvedFormat = [widthMm, estimatedHeightMm];
  }

  const pdfConfig = {
    margin: options.margin ?? [8, 8, 8, 8],
    filename: cleanFilename,
    image: { type: 'jpeg', quality: 0.98 },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
    html2canvas: {
      scale: options.scale ?? 2,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      logging: false,
      scrollY: 0,
      onclone: (clonedDoc: Document) => {
        try {
          // Sanitize inline <style> blocks
          clonedDoc.querySelectorAll('style').forEach((styleTag) => {
            if (styleTag.textContent && MODERN_COLOR_FN_REGEX.test(styleTag.textContent)) {
              styleTag.textContent = sanitizeCssTextForHtml2Canvas(styleTag.textContent);
            }
          });

          // Replace external Vite/Tailwind v4 stylesheets with sanitized inline CSS
          const linkTags = Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'));
          if (linkTags.length > 0 && typeof document !== 'undefined') {
            const collectedRules: string[] = [];
            for (const sheet of Array.from(document.styleSheets)) {
              try {
                const rules = Array.from(sheet.cssRules || []);
                collectedRules.push(rules.map((r) => r.cssText).join('\n'));
              } catch {
                // Cross-origin stylesheet, skip safely
              }
            }
            if (collectedRules.length > 0) {
              const sanitizedStyle = clonedDoc.createElement('style');
              sanitizedStyle.textContent = sanitizeCssTextForHtml2Canvas(collectedRules.join('\n'));
              clonedDoc.head.appendChild(sanitizedStyle);
              linkTags.forEach((lnk) => lnk.remove());
            }
          }
        } catch (cloneErr) {
          console.warn('Non-fatal stylesheet sanitization warning:', cloneErr);
        }
      },
    },
    jsPDF: {
      unit: 'mm',
      format: resolvedFormat,
      orientation: options.orientation ?? 'portrait',
    },
  };

  try {
    if (typeof html2pdf !== 'function') {
      throw new Error('Library konversi PDF (html2pdf.js) gagal dimuat.');
    }
    const blob: Blob = await (html2pdf as any)()
      .set(pdfConfig)
      .from(clone)
      .outputPdf('blob');
    const file = new File([blob], cleanFilename, { type: 'application/pdf' });
    return { success: true, blob, file, filename: cleanFilename };
  } catch (err: any) {
    console.error('Error generating PDF with html2pdf:', err);
    return {
      success: false,
      error: err?.message || 'Gagal membuat file PDF dari elemen nota.',
    };
  }
};

/**
 * Downloads a targeted DOM element as a crisp PDF file directly in the browser.
 * Only exports the element with `elementId` (ignoring surrounding sidebar, modal chrome, and .no-print nodes).
 */
export const downloadElementAsPdf = async (
  elementId: string,
  options: PdfExportOptions = {}
): Promise<{ success: boolean; filename?: string; error?: string }> => {
  const result = await generateElementPdfBlob(elementId, options);
  if (!result.success || !result.blob || !result.filename) {
    return { success: false, error: result.error };
  }
  triggerBlobDownload(result.blob, result.filename);
  return { success: true, filename: result.filename };
};
