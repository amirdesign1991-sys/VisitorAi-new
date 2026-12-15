import { useState } from 'react';
import type { DiscoverCategory, DiscoveredPlace } from '../types';
import { CATS, formatFaNumber } from '../constants';

interface DiscoverViewProps {
  searching: boolean;
  results: DiscoveredPlace[];
  lastCity: string;
  lastCategory: DiscoverCategory;
  onSearch: (category: DiscoverCategory, city: string) => Promise<void>;
  onAddAll: (places: DiscoveredPlace[], category: DiscoverCategory, city: string) => void;
  onBack: () => void;
}

export function DiscoverView({
  searching,
  results,
  lastCity,
  lastCategory,
  onSearch,
  onAddAll,
  onBack,
}: DiscoverViewProps) {
  const [category, setCategory] = useState<DiscoverCategory>(lastCategory);
  const [city, setCity] = useState(lastCity);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onSearch(category, city);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          یافتن خودکار مشتری
        </h2>
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#161c24] text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          بازگشت
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="discover-cat"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              صنف
            </label>
            <select
              id="discover-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as DiscoverCategory)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            >
              {Object.entries(CATS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="discover-city"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              شهر (دقیق، مثل تهران)
            </label>
            <input
              id="discover-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="تهران"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={searching}
            className="px-5 py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-55 cursor-pointer"
          >
            {searching ? 'در حال جست‌وجو…' : 'پیدا کن'}
          </button>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            منبع: © مشارکت‌کنندگان OpenStreetMap (ODbL). فقط کسب‌وکارهای دارای شماره ثبت‌شده؛ پوشش کامل نیست.
          </p>
        </div>
      </form>

      {results.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300 font-num">
              {formatFaNumber(results.length)} نتیجه یافت شد
            </span>
            <button
              type="button"
              onClick={() => onAddAll(results, category, city)}
              className="px-4 py-2 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              افزودن {formatFaNumber(results.length)} مورد به مشتریان
            </button>
          </div>

          <div className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
            {results.map((item) => (
              <div
                key={item.phone}
                className="px-4 py-3 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                    {item.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {item.mobile ? 'موبایل (قابل ارسال پیامک)' : 'تلفن ثابت (پیامک ندارد)'}
                  </div>
                </div>
                <span
                  dir="ltr"
                  className="font-code text-sm text-slate-700 dark:text-slate-300 shrink-0"
                >
                  {item.phone}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
