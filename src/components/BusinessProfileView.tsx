import { useEffect, useState } from 'react';
import type { BusinessTypeKey, ProductProfile } from '../types';
import { getBusinessConfig, TYPES } from '../constants';

interface BusinessProfileViewProps {
  product: ProductProfile;
  marketAnalysis?: string;
  aiBusy: boolean;
  onSaveProduct: (product: ProductProfile) => void;
  onDiscoverMarket: (product: ProductProfile) => Promise<void>;
}

export function BusinessProfileView({
  product,
  marketAnalysis,
  aiBusy,
  onSaveProduct,
  onDiscoverMarket,
}: BusinessProfileViewProps) {
  const [form, setForm] = useState<ProductProfile>({
    type: product.type || 'goods',
    name: product.name || '',
    desc: product.desc || '',
    price: product.price || '',
    capacity: product.capacity || '',
    terms: product.terms || '',
    industries: product.industries || '',
    cities: product.cities || '',
  });

  useEffect(() => {
    setForm({
      type: product.type || 'goods',
      name: product.name || '',
      desc: product.desc || '',
      price: product.price || '',
      capacity: product.capacity || '',
      terms: product.terms || '',
      industries: product.industries || '',
      cities: product.cities || '',
    });
  }, [product]);

  const cfg = getBusinessConfig(form.type);

  const updateField = <K extends keyof ProductProfile>(key: K, value: ProductProfile[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleTypeChange = (nextType: BusinessTypeKey) => {
    const next = { ...form, type: nextType };
    setForm(next);
    onSaveProduct(next);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProduct(form);
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          مشخصات کسب‌وکار و بازار هدف
        </h2>

        <div>
          <label
            htmlFor="biz-type"
            className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
          >
            نوع کسب‌وکار
          </label>
          <select
            id="biz-type"
            value={form.type || 'goods'}
            onChange={(e) => handleTypeChange(e.target.value as BusinessTypeKey)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
          >
            {Object.entries(TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v.t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="biz-name"
            className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
          >
            {cfg.n}
          </label>
          <input
            id="biz-name"
            type="text"
            value={form.name || ''}
            onChange={(e) => updateField('name', e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
          />
        </div>

        <div>
          <label
            htmlFor="biz-desc"
            className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
          >
            {cfg.d}
          </label>
          <textarea
            id="biz-desc"
            rows={3}
            value={form.desc || ''}
            onChange={(e) => updateField('desc', e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="biz-price"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              {cfg.p}
            </label>
            <input
              id="biz-price"
              type="text"
              value={form.price || ''}
              onChange={(e) => updateField('price', e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <div>
            <label
              htmlFor="biz-capacity"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              {cfg.c}
            </label>
            <input
              id="biz-capacity"
              type="text"
              value={form.capacity || ''}
              onChange={(e) => updateField('capacity', e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="biz-terms"
            className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
          >
            شرایط همکاری و حداکثر تخفیف
          </label>
          <textarea
            id="biz-terms"
            rows={2}
            value={form.terms || ''}
            onChange={(e) => updateField('terms', e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="biz-industries"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              صنایع و اصناف هدف (با ویرگول)
            </label>
            <input
              id="biz-industries"
              type="text"
              placeholder={cfg.i}
              value={form.industries || ''}
              onChange={(e) => updateField('industries', e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <div>
            <label
              htmlFor="biz-cities"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              شهرهای هدف (با ویرگول)
            </label>
            <input
              id="biz-cities"
              type="text"
              placeholder="تهران، کرج"
              value={form.cities || ''}
              onChange={(e) => updateField('cities', e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ذخیره
          </button>
          <button
            type="button"
            disabled={aiBusy}
            onClick={() => onDiscoverMarket(form)}
            className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1117] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-55 cursor-pointer"
          >
            {aiBusy ? 'در حال پردازش…' : 'کشف بازار با هوش مصنوعی'}
          </button>
        </div>
      </form>

      {marketAnalysis && (
        <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            تحلیل بازار هدف
          </h3>
          <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-7">
            {marketAnalysis}
          </div>
        </section>
      )}
    </div>
  );
}
