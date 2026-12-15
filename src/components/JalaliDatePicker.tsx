import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatFaNumber, toEnDigits, toJalali, todayISO } from '../constants';

interface JalaliDatePickerProps {
  id: string;
  label: string;
  value: string; // ISO YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
}

const PERSIAN_WEEKDAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

function getJalaliParts(date: Date): { jy: number; jm: number; jd: number } {
  const parts = new Intl.DateTimeFormat('en-u-ca-persian', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);

  const jy = Number(toEnDigits(parts.find((p) => p.type === 'year')?.value || 1405));
  const jm = Number(toEnDigits(parts.find((p) => p.type === 'month')?.value || 1));
  const jd = Number(toEnDigits(parts.find((p) => p.type === 'day')?.value || 1));
  return { jy, jm, jd };
}

function getMonthGrid(jy: number, jm: number): Array<{ jd: number; iso: string; weekday: number }> {
  // Scan around the Gregorian window corresponding to Jalali year/month
  const approxGregYear = jy + 621;
  const startScan = new Date(Date.UTC(approxGregYear - 1, 2, 15));
  const days: Array<{ jd: number; iso: string; weekday: number }> = [];

  for (let i = 0; i < 420; i++) {
    const d = new Date(startScan.getTime() + i * 86400000);
    const p = getJalaliParts(d);
    if (p.jy === jy && p.jm === jm) {
      const iso = d.toISOString().slice(0, 10);
      // JS getDay(): 0=Sun..6=Sat -> Persian week: 0=Sat, 1=Sun, 2=Mon, 3=Tue, 4=Wed, 5=Thu, 6=Fri
      const weekday = (d.getUTCDay() + 1) % 7;
      days.push({ jd: p.jd, iso, weekday });
    } else if (days.length > 0) {
      break;
    }
  }
  return days;
}

export function JalaliDatePicker({ id, label, value, onChange }: JalaliDatePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const initialParts = useMemo(() => {
    const base = value ? new Date(`${value}T12:00:00Z`) : new Date();
    return getJalaliParts(Number.isNaN(base.getTime()) ? new Date() : base);
  }, [value]);

  const [viewYear, setViewYear] = useState(initialParts.jy);
  const [viewMonth, setViewMonth] = useState(initialParts.jm);

  useEffect(() => {
    if (open) {
      setViewYear(initialParts.jy);
      setViewMonth(initialParts.jm);
    }
  }, [open, initialParts]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const grid = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const leadingBlanks = grid.length > 0 ? grid[0].weekday : 0;
  const today = todayISO();

  const stepMonth = (delta: number) => {
    let nextM = viewMonth + delta;
    let nextY = viewYear;
    if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    } else if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    }
    setViewYear(nextY);
    setViewMonth(nextM);
  };

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor={id} className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5">
        {label}
      </label>

      <div className="flex items-center gap-1.5">
        <button
          id={id}
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex-1 min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-right text-sm font-num flex items-center justify-between gap-2 hover:border-teal-600 dark:hover:border-teal-400 transition-colors cursor-pointer"
        >
          <span className={value ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}>
            {value ? toJalali(value) : 'انتخاب تاریخ شمسی'}
          </span>
          <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
        </button>

        {value && (
          <button
            type="button"
            aria-label="پاک کردن تاریخ"
            onClick={() => onChange('')}
            className="min-h-[42px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-500 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute z-30 mt-1.5 w-72 p-3 rounded-xl bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-700 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="ماه قبل"
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <span className="text-sm font-semibold font-num text-slate-900 dark:text-slate-100">
              {PERSIAN_MONTHS[viewMonth - 1]} {formatFaNumber(viewYear).replace(/٬/g, '')}
            </span>

            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="ماه بعد"
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500 dark:text-slate-400 mb-1.5">
            {PERSIAN_WEEKDAYS.map((w) => (
              <div key={w} className="py-1 font-medium">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} />
            ))}
            {grid.map((cell) => {
              const selected = cell.iso === value;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs font-num transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0b6e63] dark:bg-teal-400 text-white dark:text-[#06201c] font-bold'
                      : isToday
                        ? 'border border-teal-600 dark:border-teal-400 text-teal-700 dark:text-teal-300 font-semibold'
                        : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {formatFaNumber(cell.jd)}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                onChange(today);
                setOpen(false);
              }}
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline cursor-pointer"
            >
              امروز
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              بستن
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
