import React from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

const INDO_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

interface MonthPeriodPickerProps {
  value: string; // YYYY-MM
  onChange: (value: string) => void;
  label?: string;
  variant?: 'toolbar' | 'field';
  className?: string;
}

export const MonthPeriodPicker: React.FC<MonthPeriodPickerProps> = ({
  value,
  onChange,
  label,
  variant = 'toolbar',
  className = '',
}) => {
  const now = new Date();
  const fallbackYear = now.getFullYear();
  const fallbackMonth = now.getMonth() + 1;

  const match = (value || '').match(/^(\d{4})-(\d{2})$/);
  const year = match ? Number(match[1]) : fallbackYear;
  const month = match ? Number(match[2]) : fallbackMonth;

  const minYear = Math.min(2024, year - 1);
  const maxYear = Math.max(fallbackYear + 2, year + 1);
  const years: number[] = [];
  for (let y = minYear; y <= maxYear; y++) {
    years.push(y);
  }

  const formatPeriod = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;

  const handleStepMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    onChange(formatPeriod(d.getFullYear(), d.getMonth() + 1));
  };

  if (variant === 'field') {
    return (
      <div className={`flex items-center gap-1.5 ${className}`}>
        <select
          aria-label="Pilih bulan"
          value={month}
          onChange={(e) => onChange(formatPeriod(year, Number(e.target.value)))}
          className="flex-1 min-w-0 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
        >
          {INDO_MONTHS.map((mName, idx) => (
            <option key={mName} value={idx + 1}>
              {mName}
            </option>
          ))}
        </select>
        <select
          aria-label="Pilih tahun"
          value={year}
          onChange={(e) => onChange(formatPeriod(Number(e.target.value), month))}
          className="w-24 px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 ${className}`}
    >
      <Calendar className="w-4 h-4 text-slate-400 shrink-0 ml-0.5" />
      {label && (
        <span className="text-[11px] font-bold text-slate-500 pl-0.5">{label}</span>
      )}
      <button
        type="button"
        onClick={() => handleStepMonth(-1)}
        className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
        title="Bulan sebelumnya"
        aria-label="Bulan sebelumnya"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <select
        aria-label="Pilih bulan"
        value={month}
        onChange={(e) => onChange(formatPeriod(year, Number(e.target.value)))}
        className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer pr-0.5"
      >
        {INDO_MONTHS.map((mName, idx) => (
          <option key={mName} value={idx + 1}>
            {mName}
          </option>
        ))}
      </select>
      <select
        aria-label="Pilih tahun"
        value={year}
        onChange={(e) => onChange(formatPeriod(Number(e.target.value), month))}
        className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => handleStepMonth(1)}
        className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
        title="Bulan berikutnya"
        aria-label="Bulan berikutnya"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
