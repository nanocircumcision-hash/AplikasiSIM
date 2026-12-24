/**
 * Shared local date & 24-hour time helpers for clinic scheduling.
 * Avoids UTC shifts from toISOString().split('T')[0] (especially WIB 00:00-06:59)
 * and prevents AM/PM ambiguity everywhere in the UI.
 */

const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * Returns YYYY-MM-DD in the user's local timezone (with optional day offset).
 */
export function getLocalTodayDate(offsetDays = 0): string {
  const d = new Date();
  if (offsetDays !== 0) {
    d.setDate(d.getDate() + offsetDays);
  }
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Returns current local time in strict 24-hour HH:mm format (00:00 - 23:59).
 */
export function getLocalNowTime(): string {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * Normalizes any time string (including "1:30 PM", "13.45", "08:00:00", "7:5")
 * into strict 24-hour HH:mm format (00-23 : 00-59).
 */
export function normalizeTime24h(raw?: string | null, fallback = ''): string {
  if (!raw) return fallback;
  const trimmed = String(raw).trim();
  if (!trimmed) return fallback;

  const lower = trimmed.toLowerCase();
  const isPM = /\bpm\b/.test(lower);
  const isAM = /\bam\b/.test(lower);

  const match = lower.match(/(\d{1,2})\s*[:.]\s*(\d{1,2})/);
  if (match) {
    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (Number.isNaN(h) || Number.isNaN(m) || m < 0 || m > 59) return fallback;
    if (isPM && h >= 1 && h < 12) h += 12;
    else if (isAM && h === 12) h = 0;
    if (h < 0 || h > 23) return fallback;
    return `${pad2(h)}:${pad2(m)}`;
  }

  const hourOnly = lower.match(/^(\d{1,2})$/);
  if (hourOnly) {
    let h = parseInt(hourOnly[1], 10);
    if (isPM && h >= 1 && h < 12) h += 12;
    else if (isAM && h === 12) h = 0;
    if (h >= 0 && h <= 23) return `${pad2(h)}:00`;
  }

  return fallback;
}

/**
 * Formats a time string strictly as 24-hour HH:mm (never AM/PM).
 */
export function formatTime24h(raw?: string | null, withWib = false): string {
  const normalized = normalizeTime24h(raw, '');
  if (!normalized) return raw ? String(raw).trim() : '-';
  return withWib ? `${normalized} WIB` : normalized;
}

/**
 * Returns whole-day difference between `dateStr` and `referenceDateStr` (default local today).
 * Negative values mean overdue / in the past.
 */
export function getDayDiff(dateStr?: string | null, referenceDateStr?: string): number {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return 0;
  const ref = referenceDateStr || getLocalTodayDate();
  const targetMs = new Date(`${dateStr.slice(0, 10)}T00:00:00`).getTime();
  const refMs = new Date(`${ref.slice(0, 10)}T00:00:00`).getTime();
  if (Number.isNaN(targetMs) || Number.isNaN(refMs)) return 0;
  return Math.round((targetMs - refMs) / 86400000);
}
