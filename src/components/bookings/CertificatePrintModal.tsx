import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Calendar, Eye, EyeOff, Printer, RotateCcw, SlidersHorizontal, X } from 'lucide-react';

export interface CertificatePrintData {
  patientName: string;
  rmNumber?: string;
  bookingNumber?: string;
  bookingDate?: string; // Format YYYY-MM-DD (tanggal jadwal khitan)
  packageName?: string;
  doctorName?: string;
}

interface CertificatePrintModalProps {
  data: CertificatePrintData | null;
  isOpen: boolean;
  onClose: () => void;
}

interface PrintOffsetCalibration {
  nameTopMm: number;
  nameLeftMm: number;
  dateTopMm: number;
  dateLeftMm: number;
}

const DEFAULT_CALIBRATION: PrintOffsetCalibration = {
  nameTopMm: 0,
  nameLeftMm: 0,
  dateTopMm: 0,
  dateLeftMm: 0,
};

const CALIBRATION_STORAGE_KEY = 'nano_cert_print_offset_v1';
const CERTIFICATE_GUIDE_IMAGE = '/assets/aistudio/Sertifikat_Baru_VIP_BKL_ff7b4ee2.png';

interface NameFitPreset {
  printPt: number;
  lineHeight: number;
  testWhiteSpace: 'nowrap' | 'normal';
}

// Konversi akurat 1pt (0.352778mm) ke px layar berdasarkan lebar kanvas A4 (297mm)
const ptToScreenPx = (pt: number, canvasWidthPx: number): number =>
  (pt * 0.352778 / 297) * canvasWidthPx;

// Urutan prioritas otomatis: 1 baris besar (36pt -> 32pt -> 28pt), lalu otomatis 2 baris besar seimbang (28pt -> 24pt -> 20pt -> 17pt)
const NAME_FIT_PRESETS: NameFitPreset[] = [
  { printPt: 36, lineHeight: 1.08, testWhiteSpace: 'nowrap' },
  { printPt: 32, lineHeight: 1.08, testWhiteSpace: 'nowrap' },
  { printPt: 28, lineHeight: 1.08, testWhiteSpace: 'nowrap' },
  { printPt: 28, lineHeight: 1.05, testWhiteSpace: 'normal' },
  { printPt: 24, lineHeight: 1.05, testWhiteSpace: 'normal' },
  { printPt: 20, lineHeight: 1.05, testWhiteSpace: 'normal' },
  { printPt: 17, lineHeight: 1.04, testWhiteSpace: 'normal' },
];

function estimateInitialPresetIdx(name: string): number {
  const trimmed = name.trim();
  if (!trimmed) return 0;
  const upperCount = (trimmed.match(/[A-Z]/g) || []).length;
  const weightedLen = trimmed.length + upperCount * 0.22;
  if (weightedLen <= 21) return 0;
  if (weightedLen <= 24) return 1;
  if (weightedLen <= 28) return 2;
  if (weightedLen <= 40) return 3;
  if (weightedLen <= 52) return 4;
  return 5;
}

function formatCertificateDateIndo(dateStr?: string): string {
  const fallback = new Date();
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    return fallback.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  try {
    const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const CertificatePrintModal: React.FC<CertificatePrintModalProps> = ({
  data,
  isOpen,
  onClose,
}) => {
  const todayIso = getLocalTodayIso();
  const [customName, setCustomName] = useState<string>('');
  const [selectedIsoDate, setSelectedIsoDate] = useState<string>(todayIso);
  const [customDateText, setCustomDateText] = useState<string>(() => formatCertificateDateIndo(todayIso));
  // Default true: kertas fisik sudah berdesain, sehingga saat print hanya mencetak Nama & Tanggal
  const [preprintedPaperOnly, setPreprintedPaperOnly] = useState<boolean>(true);
  const [showDesignGuideInPreview, setShowDesignGuideInPreview] = useState<boolean>(true);
  const [showCalibration, setShowCalibration] = useState<boolean>(false);
  const [canvasWidthPx, setCanvasWidthPx] = useState<number>(880);
  const [namePresetIdx, setNamePresetIdx] = useState<number>(0);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLDivElement | null>(null);
  const nameSpanRef = useRef<HTMLSpanElement | null>(null);
  const [calibration, setCalibration] = useState<PrintOffsetCalibration>(() => {
    try {
      const saved = localStorage.getItem(CALIBRATION_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_CALIBRATION, ...JSON.parse(saved) };
      }
    } catch {
      // ignore storage error
    }
    return DEFAULT_CALIBRATION;
  });

  useEffect(() => {
    if (isOpen && data) {
      // Default selalu tanggal hari ini (actual lokal) saat mencetak sertifikat
      const actualTodayIso = getLocalTodayIso();
      setCustomName(data.patientName || '');
      setSelectedIsoDate(actualTodayIso);
      setCustomDateText(formatCertificateDateIndo(actualTodayIso));
    }
  }, [isOpen, data]);

  useEffect(() => {
    try {
      localStorage.setItem(CALIBRATION_STORAGE_KEY, JSON.stringify(calibration));
    } catch {
      // ignore storage error
    }
  }, [calibration]);

  useEffect(() => {
    const handleAfterPrint = () => {
      document.body.classList.remove('is-printing-nano-certificate');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('is-printing-nano-certificate');
    };
  }, []);

  const displayName = (customName || data?.patientName || '').trim();

  // Hitung ukuran font & baris otomatis dengan pengukuran piksel langsung agar nama panjang tidak pernah terpotong saat cetak
  useLayoutEffect(() => {
    if (!isOpen || !data) return;
    const canvasEl = canvasRef.current;
    const nameEl = nameRef.current;
    const spanEl = nameSpanRef.current;
    if (!canvasEl || !nameEl || !spanEl) return;

    const measureBestPreset = () => {
      const canvasWidth = canvasEl.clientWidth;
      const canvasHeight = canvasEl.clientHeight || canvasWidth * (210 / 297);
      if (!canvasWidth || !canvasHeight || !nameEl.clientWidth) {
        setNamePresetIdx(estimateInitialPresetIdx(displayName));
        return;
      }

      setCanvasWidthPx(canvasWidth);

      // Ruang vertikal aman antara judul "SERTIFIKAT" dan garis nama (~12.8% tinggi sertifikat)
      const maxHeightPx = canvasHeight * 0.128;
      const boxWidthPx = nameEl.clientWidth;
      const safeSingleLineWidthPx = boxWidthPx * 0.94;
      let chosenIdx = NAME_FIT_PRESETS.length - 1;

      for (let i = 0; i < NAME_FIT_PRESETS.length; i += 1) {
        const preset = NAME_FIT_PRESETS[i];
        const pxSize = ptToScreenPx(preset.printPt, canvasWidth);
        nameEl.style.fontSize = `${pxSize}px`;
        nameEl.style.lineHeight = `${preset.lineHeight}`;
        nameEl.style.whiteSpace = preset.testWhiteSpace;

        if (preset.testWhiteSpace === 'nowrap') {
          const textWidthPx = spanEl.getBoundingClientRect().width;
          const fitsWidth = textWidthPx <= safeSingleLineWidthPx;
          const fitsHeight = nameEl.scrollHeight <= maxHeightPx;
          if (fitsWidth && fitsHeight) {
            chosenIdx = i;
            break;
          }
        } else {
          const fitsWidth = nameEl.scrollWidth <= boxWidthPx + 2;
          const fitsHeight = nameEl.scrollHeight <= maxHeightPx;
          if (fitsWidth && fitsHeight) {
            chosenIdx = i;
            break;
          }
        }
      }

      const finalPreset = NAME_FIT_PRESETS[chosenIdx];
      const finalPx = ptToScreenPx(finalPreset.printPt, canvasWidth);
      nameEl.style.fontSize = `${finalPx}px`;
      nameEl.style.lineHeight = `${finalPreset.lineHeight}`;
      // Selalu izinkan wrap normal pada tampilan akhir agar perbedaan metrik font printer tidak pernah memotong teks
      nameEl.style.whiteSpace = 'normal';
      nameEl.style.setProperty('--cert-name-print-size', `${finalPreset.printPt}pt`);
      nameEl.style.setProperty('--cert-name-line-height', `${finalPreset.lineHeight}`);
      setNamePresetIdx(chosenIdx);
    };

    measureBestPreset();
    const rafId = window.requestAnimationFrame(() => measureBestPreset());

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => measureBestPreset());
      observer.observe(canvasEl);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => measureBestPreset()).catch(() => {});
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
    };
  }, [displayName, isOpen, data]);

  if (!isOpen || !data) return null;

  const activeNamePreset = NAME_FIT_PRESETS[namePresetIdx] || NAME_FIT_PRESETS[0];
  const nameScreenFontPx = ptToScreenPx(activeNamePreset.printPt, canvasWidthPx);
  const dateScreenFontPx = ptToScreenPx(20, canvasWidthPx);

  const handleDatePickerChange = (iso: string) => {
    setSelectedIsoDate(iso);
    setCustomDateText(formatCertificateDateIndo(iso));
  };

  const handleUseTodayDate = () => {
    const nowIso = getLocalTodayIso();
    setSelectedIsoDate(nowIso);
    setCustomDateText(formatCertificateDateIndo(nowIso));
  };

  const handleUseScheduleDate = () => {
    const schedIso =
      data.bookingDate && /^\d{4}-\d{2}-\d{2}/.test(data.bookingDate)
        ? data.bookingDate.slice(0, 10)
        : getLocalTodayIso();
    setSelectedIsoDate(schedIso);
    setCustomDateText(formatCertificateDateIndo(schedIso));
  };

  const updateOffset = (key: keyof PrintOffsetCalibration, delta: number) => {
    setCalibration((prev) => ({
      ...prev,
      [key]: Number((prev[key] + delta).toFixed(1)),
    }));
  };

  const handlePrintNow = () => {
    document.body.classList.add('is-printing-nano-certificate');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('is-printing-nano-certificate');
      }, 1200);
    }, 80);
  };

  const modalContent = (
    <div className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto nano-certificate-modal-overlay">
      {/* Atur ukuran kertas print khusus sertifikat: A4 Landscape tanpa margin */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }
        }
      `}</style>

      <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[95vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden my-auto nano-certificate-modal-card">
        {/* Header Modal (Disembunyikan saat print via .no-print) */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-900 text-white shrink-0 no-print">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black uppercase tracking-wide text-white">
                Pratinjau Cetak Sertifikat Khitan
              </h2>
              <p className="text-[11px] text-slate-300 font-medium">
                {data.patientName}
                {data.rmNumber ? ` • RM: ${data.rmNumber}` : ''}
                {data.bookingNumber ? ` • ${data.bookingNumber}` : ''}
                {' • A4 Landscape'}
                {preprintedPaperOnly ? ' (Cetak Nama & Tanggal Saja)' : ' (Cetak Dengan Desain)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintNow}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider shadow-xs cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Print Sekarang</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              title="Tutup Pratinjau"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Bar Kontrol Cepat Nama, Tanggal & Mode Kertas Berdesain (Disembunyikan saat print via .no-print) */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 text-xs shrink-0 no-print">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Nama Anak di Sertifikat
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Nama lengkap anak..."
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="w-full sm:w-48">
              <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Teks Tanggal Sertifikat
              </label>
              <input
                type="text"
                value={customDateText}
                onChange={(e) => setCustomDateText(e.target.value)}
                placeholder="5 Desember 2026"
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-bold text-blue-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-lg px-2 py-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="date"
                  value={selectedIsoDate}
                  onChange={(e) => handleDatePickerChange(e.target.value)}
                  className="text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
                  aria-label="Pilih Tanggal Sertifikat"
                />
              </div>

              {data.bookingDate && (
                <button
                  type="button"
                  onClick={handleUseScheduleDate}
                  className="px-2.5 py-1.5 bg-white hover:bg-sky-50 text-sky-800 border border-sky-200 rounded-lg font-bold cursor-pointer whitespace-nowrap"
                  title="Gunakan tanggal jadwal pasien"
                >
                  Tgl Jadwal
                </button>
              )}

              <button
                type="button"
                onClick={handleUseTodayDate}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-bold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                title="Gunakan tanggal hari ini"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Hari Ini</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={preprintedPaperOnly}
                  onChange={(e) => setPreprintedPaperOnly(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span>Kertas Sudah Berdesain (Print Nama &amp; Tanggal Saja)</span>
              </label>

              <button
                type="button"
                onClick={() => setShowDesignGuideInPreview((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold cursor-pointer whitespace-nowrap"
              >
                {showDesignGuideInPreview ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                    <span>Simulasi Kertas Putih</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-sky-600" />
                    <span>Tampilkan Panduan Desain</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowCalibration((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold cursor-pointer whitespace-nowrap ${
                showCalibration
                  ? 'bg-sky-50 border-sky-300 text-sky-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Geser Posisi (mm)</span>
            </button>
          </div>

          {showCalibration && (
            <div className="p-2.5 bg-white border border-sky-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-black text-slate-800 uppercase tracking-wider text-[10.5px]">
                  Posisi Nama:
                </span>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateOffset('nameTopMm', -1)}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded font-bold cursor-pointer"
                  >
                    ↑ Naik
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOffset('nameTopMm', 1)}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded font-bold cursor-pointer"
                  >
                    ↓ Turun
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOffset('nameLeftMm', -1)}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded font-bold cursor-pointer"
                  >
                    ← Kiri
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOffset('nameLeftMm', 1)}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded font-bold cursor-pointer"
                  >
                    Kanan →
                  </button>
                  <span className="text-[11px] font-mono text-slate-500 ml-1">
                    ({calibration.nameLeftMm >= 0 ? `+${calibration.nameLeftMm}` : calibration.nameLeftMm}mm,{' '}
                    {calibration.nameTopMm >= 0 ? `+${calibration.nameTopMm}` : calibration.nameTopMm}mm)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="font-black text-blue-700 uppercase tracking-wider text-[10.5px]">
                  Posisi Tanggal:
                </span>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateOffset('dateTopMm', -1)}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded font-bold cursor-pointer"
                  >
                    ↑ Naik
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOffset('dateTopMm', 1)}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded font-bold cursor-pointer"
                  >
                    ↓ Turun
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOffset('dateLeftMm', -1)}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded font-bold cursor-pointer"
                  >
                    ← Kiri
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOffset('dateLeftMm', 1)}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded font-bold cursor-pointer"
                  >
                    Kanan →
                  </button>
                  <span className="text-[11px] font-mono text-slate-500 ml-1">
                    ({calibration.dateLeftMm >= 0 ? `+${calibration.dateLeftMm}` : calibration.dateLeftMm}mm,{' '}
                    {calibration.dateTopMm >= 0 ? `+${calibration.dateTopMm}` : calibration.dateTopMm}mm)
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCalibration(DEFAULT_CALIBRATION)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold cursor-pointer"
              >
                Reset Posisi
              </button>
            </div>
          )}
        </div>

        {/* Area Preview Sertifikat (Saat print dengan preprintedPaperOnly=true, hanya teks Nama & Tanggal yang tercetak) */}
        <div className="flex-1 overflow-y-auto bg-slate-200/80 p-3 sm:p-6 flex items-center justify-center print:p-0 print:bg-white print:overflow-visible">
          <div className="w-full max-w-[920px] shadow-xl rounded-lg overflow-hidden border border-slate-300 bg-white print:max-w-none print:shadow-none print:rounded-none print:border-none">
            <div
              ref={canvasRef}
              id="nano-certificate-print-area"
              className={`nano-certificate-canvas ${preprintedPaperOnly ? 'nano-certificate-print-text-only' : ''}`}
            >
              {/* Gambar Desain Sertifikat (Panduan visual di preview; otomatis disembunyikan saat print jika mode kertas berdesain aktif) */}
              <img
                src={CERTIFICATE_GUIDE_IMAGE}
                alt="Panduan Desain Sertifikat Klinik Nano"
                className={`nano-certificate-bg transition-opacity duration-150 print:opacity-100 ${
                  showDesignGuideInPreview ? 'opacity-100' : 'opacity-0'
                }`}
              />

              {/* Teks Dinamis 1: Nama Anak (Cooper Black, Bold, Hitam, ukuran & 1-2 baris otomatis) */}
              <div
                ref={nameRef}
                className="nano-certificate-name"
                style={
                  {
                    fontSize: `${nameScreenFontPx}px`,
                    lineHeight: activeNamePreset.lineHeight,
                    whiteSpace: 'normal',
                    '--cert-name-print-size': `${activeNamePreset.printPt}pt`,
                    '--cert-name-line-height': `${activeNamePreset.lineHeight}`,
                    marginTop: `${calibration.nameTopMm}mm`,
                    marginLeft: `${calibration.nameLeftMm}mm`,
                  } as React.CSSProperties
                }
              >
                <span ref={nameSpanRef}>{displayName}</span>
              </div>

              {/* Teks Dinamis 2: Tanggal (Serif, Biru #4472C4, 20pt saat print) */}
              <div
                className="nano-certificate-date"
                style={{
                  fontSize: `${dateScreenFontPx}px`,
                  marginTop: `${calibration.dateTopMm}mm`,
                  marginLeft: `${calibration.dateLeftMm}mm`,
                }}
              >
                {customDateText}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Modal (Disembunyikan saat print via .no-print) */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0 no-print">
          <p className="text-[11px] text-slate-600">
            {preprintedPaperOnly
              ? 'Mode Kertas Berdesain aktif: saat klik Print Sekarang, gambar desain disembunyikan dan hanya Nama Anak & Tanggal yang dicetak di atas kertas sertifikat Anda.'
              : 'Mode Cetak Penuh aktif: gambar desain sertifikat ikut tercetak bersama Nama Anak & Tanggal.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handlePrintNow}
              className="inline-flex items-center gap-2 px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Sekarang</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
