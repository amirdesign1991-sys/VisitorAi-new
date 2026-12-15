import type { LeadRecord, LeadStage, ProductProfile } from '../types';
import {
  formatFaNumber,
  getBusinessConfig,
  getStages,
  KINDS,
  PLANS,
  scoreLead,
  todayISO,
} from '../constants';

interface ReportViewProps {
  leads: LeadRecord[];
  product: ProductProfile;
  plan: number;
  usage: Record<string, string[]>;
  onSelectPlan: () => void;
}

export function ReportView({
  leads,
  product,
  plan,
  usage,
  onSelectPlan,
}: ReportViewProps) {
  const stages = getStages(product.type);
  const cfg = getBusinessConfig(product.type);
  const total = leads.length;
  const countStage = (stage: LeadStage) => leads.filter((l) => l.stage === stage).length;
  const reached = total - countStage('new');
  const conversion = reached > 0 ? Math.round((countStage('won') / reached) * 100) : 0;

  const month = todayISO().slice(0, 7);
  const usedCount = (usage[month] || []).length;
  const currentPlan = PLANS[plan] || PLANS[0];

  const handleExportCsv = () => {
    const sanitizeCell = (v: unknown) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };

    const headers = [
      'نام',
      'صنعت',
      'شهر',
      'مسئول',
      'تلفن',
      'تلگرام',
      'اینستاگرام',
      'نیاز',
      'مرحله',
      'پیگیری',
      'مبلغ',
      'امتیاز',
      'نوع',
      'پایان قرارداد',
    ];

    const rows = leads.map((l) => [
      l.name,
      l.industry,
      l.city,
      [l.contact, l.family].filter(Boolean).join(' '),
      l.phone,
      l.telegram || '',
      l.instagram || '',
      l.need,
      stages[l.stage],
      l.follow,
      l.amount,
      scoreLead(l, product).score,
      KINDS[l.kind || 'company'],
      l.end || '',
    ]);

    const csv =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(sanitizeCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'visitor-leads.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            گزارش عملکرد فروش
          </h2>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1117] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            خروجی اکسل (CSV)
          </button>
        </div>

        <div className="space-y-3">
          {(Object.entries(stages) as Array<[LeadStage, string]>).map(([key, label]) => {
            const count = countStage(key);
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 dark:text-slate-300">{label}</span>
                  <span className="font-semibold font-num text-slate-900 dark:text-slate-100">
                    {formatFaNumber(count)} ({formatFaNumber(pct)}٪)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#0b6e63] dark:bg-teal-400 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm">
          <span className="text-slate-600 dark:text-slate-400">
            نرخ تبدیل تماس به {cfg.w}
          </span>
          <span className="text-base font-bold font-num text-teal-700 dark:text-teal-400">
            {formatFaNumber(conversion)}٪
          </span>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            اشتراک و سهمیه ماهانه
          </h2>
          <div className="text-sm text-slate-600 dark:text-slate-400 font-num">
            تحلیل‌شده در این ماه:{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {formatFaNumber(usedCount)}
              {currentPlan.quota ? ` از ${formatFaNumber(currentPlan.quota)}` : ''}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PLANS.map((item, idx) => {
            const active = plan === idx;
            return (
              <button
                key={item.name}
                type="button"
                onClick={onSelectPlan}
                className={`text-right p-4 rounded-xl border transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-50/60 dark:bg-teal-950/30 border-[#0b6e63] dark:border-teal-400'
                    : 'bg-white dark:bg-[#161c24] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {item.name}
                  </span>
                  {active && (
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                      فعال
                    </span>
                  )}
                </div>
                <div className="mt-1.5 text-sm font-medium font-num text-slate-800 dark:text-slate-200">
                  {item.priceLabel}
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-num">
                  {item.quota
                    ? `تا ${formatFaNumber(item.quota)} شرکت در ماه`
                    : 'سهمیه توافقی'}
                </div>
                <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {item.audience}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
