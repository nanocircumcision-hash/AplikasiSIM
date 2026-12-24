import React, { useState, useEffect, useRef } from 'react';
import { Clock, X, Check } from 'lucide-react';
import { normalizeTime24h } from '../../utils/dateTimeHelper';

interface TimePicker24hProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  allowEmpty?: boolean;
  placeholder?: string;
  className?: string;
  label?: string;
}

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

// Outer ring: 12, 1, 2, ..., 11 (pagi/siang)
const OUTER_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
// Inner ring: 00, 13, 14, ..., 23 (setelah jam 12 lanjut 13, 14 dst)
const INNER_HOURS = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const DIAL_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

const QUICK_PRESETS = [
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '19:00',
  '20:00',
];

export const TimePicker24h: React.FC<TimePicker24hProps> = ({
  value,
  onChange,
  disabled = false,
  required = false,
  allowEmpty = false,
  placeholder = '--:--',
  className = '',
  label = 'Pilih Jam (Format 24 Jam)',
}) => {
  const normalized = normalizeTime24h(value, allowEmpty ? '' : '08:00');
  const [hourStr, minuteStr] = normalized ? normalized.split(':') : ['', ''];

  const [isDialOpen, setIsDialOpen] = useState(false);
  const [dialMode, setDialMode] = useState<'hour' | 'minute'>('hour');
  const [draftHour, setDraftHour] = useState<number>(normalized ? Number(hourStr) : 8);
  const [draftMinute, setDraftMinute] = useState<number>(normalized ? Number(minuteStr) : 0);
  const dialRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isDialOpen) {
      const n = normalizeTime24h(value, '08:00');
      const [h, m] = n.split(':').map(Number);
      setDraftHour(Number.isFinite(h) ? h : 8);
      setDraftMinute(Number.isFinite(m) ? m : 0);
      setDialMode('hour');
    }
  }, [isDialOpen, value]);

  const handleSelectHour = (nextH: string) => {
    if (disabled) return;
    if (!nextH) {
      onChange('');
      return;
    }
    const nextM = minuteStr || '00';
    onChange(`${nextH}:${nextM}`);
  };

  const handleSelectMinute = (nextM: string) => {
    if (disabled) return;
    if (!nextM) {
      onChange('');
      return;
    }
    const nextH = hourStr || '08';
    onChange(`${nextH}:${nextM}`);
  };

  const commitDraft = (h = draftHour, m = draftMinute) => {
    onChange(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    setIsDialOpen(false);
  };

  const getHandAngle = () => {
    if (dialMode === 'hour') {
      return (draftHour % 12) * 30;
    }
    return draftMinute * 6;
  };

  const isInnerHour = draftHour === 0 || draftHour >= 13;
  const handRadius = dialMode === 'hour' ? (isInnerHour ? 60 : 94) : 94;

  const angleRad = ((getHandAngle() - 90) * Math.PI) / 180;
  const center = 128;
  const tipX = center + Math.cos(angleRad) * handRadius;
  const tipY = center + Math.sin(angleRad) * handRadius;

  return (
    <div className={`relative w-full ${className}`}>
      <div
        className={`flex items-center gap-1 w-full rounded-xl border transition-all ${
          disabled
            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
            : 'bg-white border-slate-300 focus-within:ring-2 focus-within:ring-sky-500 focus-within:border-sky-500'
        } px-2 py-1.5`}
      >
        <select
          aria-label="Jam (00-23)"
          disabled={disabled}
          required={required}
          value={hourStr}
          onChange={(e) => handleSelectHour(e.target.value)}
          className="flex-1 min-w-0 bg-transparent text-xs font-mono font-black text-slate-900 focus:outline-none cursor-pointer disabled:cursor-not-allowed text-center py-0.5"
        >
          {allowEmpty && <option value="">{placeholder === '--:--' ? '--' : placeholder}</option>}
          {HOURS_24.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>

        <span className="text-xs font-black text-slate-500 select-none">:</span>

        <select
          aria-label="Menit (00-59)"
          disabled={disabled}
          required={required}
          value={minuteStr}
          onChange={(e) => handleSelectMinute(e.target.value)}
          className="flex-1 min-w-0 bg-transparent text-xs font-mono font-black text-slate-900 focus:outline-none cursor-pointer disabled:cursor-not-allowed text-center py-0.5"
        >
          {allowEmpty && <option value="">--</option>}
          {MINUTES_60.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        {allowEmpty && normalized && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Kosongkan jam"
            className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
          </button>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsDialOpen(true)}
          title="Pilih dengan Jam Analog 24-Jam (00–23)"
          className="p-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0 transition-colors"
        >
          <Clock className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Modal Jam Analog 24-Jam (setelah 12 lanjut 13, 14 ... 23, 00) */}
      {isDialOpen && (
        <div
          className="fixed inset-0 z-[90] bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-3"
          onClick={() => setIsDialOpen(false)}
        >
          <div
            ref={dialRef}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-xs shadow-2xl border border-slate-200 overflow-hidden"
          >
            {/* Header Display */}
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  {label}
                </div>
                <div className="flex items-baseline gap-1 mt-0.5 font-mono">
                  <button
                    type="button"
                    onClick={() => setDialMode('hour')}
                    className={`text-2xl font-black px-2 py-0.5 rounded-lg cursor-pointer transition-colors ${
                      dialMode === 'hour'
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {String(draftHour).padStart(2, '0')}
                  </button>
                  <span className="text-xl font-black text-slate-400">:</span>
                  <button
                    type="button"
                    onClick={() => setDialMode('minute')}
                    className={`text-2xl font-black px-2 py-0.5 rounded-lg cursor-pointer transition-colors ${
                      dialMode === 'minute'
                        ? 'bg-sky-500 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {String(draftMinute).padStart(2, '0')}
                  </button>
                  <span className="text-[10px] font-sans font-bold text-slate-400 ml-1">
                    WIB
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDialOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Helper */}
            <div className="px-4 pt-3 pb-1 flex items-center justify-between text-[10px] font-bold text-slate-500">
              <span>
                {dialMode === 'hour'
                  ? 'Lingkar luar: 01–12 • Lingkar dalam: 13–23 & 00'
                  : 'Pilih menit kelipatan 5 atau atur presisi di bawah'}
              </span>
            </div>

            {/* Analog 24-Hour Clock Face */}
            <div className="flex justify-center py-2">
              <div className="relative w-64 h-64 rounded-full bg-slate-100 border border-slate-200 select-none">
                {/* Clock Hand SVG */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 256 256">
                  <line
                    x1={center}
                    y1={center}
                    x2={tipX}
                    y2={tipY}
                    stroke="#0284c7"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <circle cx={center} cy={center} r="4.5" fill="#0284c7" />
                  <circle cx={tipX} cy={tipY} r="15" fill="#0284c7" fillOpacity="0.18" />
                </svg>

                {dialMode === 'hour' ? (
                  <>
                    {/* Outer Ring: 01 - 12 */}
                    {OUTER_HOURS.map((h, i) => {
                      const angle = ((i * 30 - 90) * Math.PI) / 180;
                      const x = center + Math.cos(angle) * 94;
                      const y = center + Math.sin(angle) * 94;
                      const isActive = draftHour === h;
                      return (
                        <button
                          key={`outer-${h}`}
                          type="button"
                          onClick={() => {
                            setDraftHour(h);
                            setDialMode('minute');
                          }}
                          style={{ left: `${x - 16}px`, top: `${y - 16}px` }}
                          className={`absolute w-8 h-8 rounded-full text-xs font-mono font-black flex items-center justify-center cursor-pointer transition-all ${
                            isActive
                              ? 'bg-sky-600 text-white shadow-sm scale-110'
                              : 'text-slate-800 hover:bg-sky-100'
                          }`}
                        >
                          {String(h).padStart(2, '0')}
                        </button>
                      );
                    })}

                    {/* Inner Ring: 00, 13 - 23 */}
                    {INNER_HOURS.map((h, i) => {
                      const angle = ((i * 30 - 90) * Math.PI) / 180;
                      const x = center + Math.cos(angle) * 60;
                      const y = center + Math.sin(angle) * 60;
                      const isActive = draftHour === h;
                      return (
                        <button
                          key={`inner-${h}`}
                          type="button"
                          onClick={() => {
                            setDraftHour(h);
                            setDialMode('minute');
                          }}
                          style={{ left: `${x - 14}px`, top: `${y - 14}px` }}
                          className={`absolute w-7 h-7 rounded-full text-[11px] font-mono font-black flex items-center justify-center cursor-pointer transition-all ${
                            isActive
                              ? 'bg-sky-600 text-white shadow-sm scale-110'
                              : 'text-slate-600 hover:bg-sky-100 hover:text-sky-900'
                          }`}
                        >
                          {String(h).padStart(2, '0')}
                        </button>
                      );
                    })}
                  </>
                ) : (
                  DIAL_MINUTES.map((m, i) => {
                    const angle = ((i * 30 - 90) * Math.PI) / 180;
                    const x = center + Math.cos(angle) * 94;
                    const y = center + Math.sin(angle) * 94;
                    const isActive = draftMinute === m;
                    return (
                      <button
                        key={`min-${m}`}
                        type="button"
                        onClick={() => {
                          setDraftMinute(m);
                          commitDraft(draftHour, m);
                        }}
                        style={{ left: `${x - 16}px`, top: `${y - 16}px` }}
                        className={`absolute w-8 h-8 rounded-full text-xs font-mono font-black flex items-center justify-center cursor-pointer transition-all ${
                          isActive
                            ? 'bg-sky-600 text-white shadow-sm scale-110'
                            : 'text-slate-800 hover:bg-sky-100'
                        }`}
                      >
                        {String(m).padStart(2, '0')}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Quick Presets */}
            <div className="px-4 pb-3">
              <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                Jam Populer (24 Jam)
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {QUICK_PRESETS.map((preset) => {
                  const [ph, pm] = preset.split(':').map(Number);
                  const active = draftHour === ph && draftMinute === pm;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => commitDraft(ph, pm)}
                      className={`py-1 rounded-lg text-[11px] font-mono font-bold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-sky-50 hover:border-sky-300'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
              {allowEmpty ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setIsDialOpen(false);
                  }}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Kosongkan
                </button>
              ) : (
                <span className="text-[10px] font-bold text-slate-400">
                  Format 24-Jam (Tanpa AM/PM)
                </span>
              )}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsDialOpen(false)}
                  className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => commitDraft()}
                  className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-black flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Terapkan</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
