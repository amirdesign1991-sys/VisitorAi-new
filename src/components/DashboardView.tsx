import type { AppView, LeadRecord, ProductProfile } from '../types';
import { formatFaNumber, getBusinessConfig, scoreLead, todayISO, toJalali } from '../constants';
import { LeadRow } from './LeadRow';

interface DashboardViewProps {
  leads: LeadRecord[];
  product: ProductProfile;
  onNavigate: (view: AppView) => void;
  onOpenLead: (id: string) => void;
}

export function DashboardView({ leads, product, onNavigate, onOpenLead }: DashboardViewProps) {
  const cfg = getBusinessConfig(product.type);
  const today = todayISO();

  const dueLeads = leads.filter(
    (l) => l.follow && l.follow <= today && !l.optout && l.stage !== 'won' && l.stage !== 'lost',
  );
  const wonLeads = leads.filter((l) => l.stage === 'won');
  const wonTotalValue = wonLeads.reduce((sum, l) => sum + (l.amount || 0), 0);

  const sixtyDaysAhead = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
  const renewingSoon = leads
    .filter((l) => l.stage === 'won' && l.end && l.end <= sixtyDaysAhead && !l.optout)
    .sort((a, b) => (a.end || '').localeCompare(b.end || ''));

  const topOpportunities = [...leads]
    .filter((l) => l.stage === 'new' && !l.optout)
    .sort((a, b) => scoreLead(b, product).score - scoreLead(a, product).score)
    .slice(0, 5);

  const kpis: Array<[string, number]> = [
    ['مشتری بالقوه', leads.length],
    ['پیگیری امروز', dueLeads.length],
    [cfg.w, wonLeads.length],
    ['ارزش (تومان)', wonTotalValue],
  ];

  return (
    <div className="space-y-6">
      {!product.name && (
        <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              شروع کار با VISITOR AI
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              برای امتیازدهی دقیق و شخصی‌سازی پیام‌های فروش، ابتدا نوع کسب‌وکار، محصول یا خدمت و بازار هدف خود را تعریف کنید.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('product')}
            className="px-4 py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            تعریف کسب‌وکار
          </button>
        </section>
      )}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map(([label, value]) => (
          <div
            key={label}
            className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-4"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
            <div className="mt-1.5 text-2xl font-bold font-num text-slate-900 dark:text-slate-100">
              {formatFaNumber(value)}
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
          پیگیری‌های سررسیدشده
        </h2>
        {dueLeads.length > 0 ? (
          <div className="space-y-2">
            {dueLeads.map((lead) => (
              <LeadRow
                key={lead.id}
                lead={lead}
                product={product}
                businessType={product.type}
                onOpen={onOpenLead}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-5 text-sm text-slate-500 dark:text-slate-400">
            پیگیری سررسیدشده‌ای برای امروز ثبت نشده است.
          </div>
        )}
      </section>

      {renewingSoon.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            قراردادهای رو به پایان (تمدید)
          </h2>
          <div className="space-y-2">
            {renewingSoon.map((lead) => (
              <LeadRow
                key={lead.id}
                lead={lead}
                product={product}
                businessType={product.type}
                extraMeta={`پایان: ${toJalali(lead.end)}`}
                onOpen={onOpenLead}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            بهترین فرصت‌ها
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('leads')}
            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            مشاهده همه مشتریان
          </button>
        </div>

        {topOpportunities.length > 0 ? (
          <div className="space-y-2">
            {topOpportunities.map((lead) => (
              <LeadRow
                key={lead.id}
                lead={lead}
                product={product}
                businessType={product.type}
                onOpen={onOpenLead}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-sm text-slate-500 dark:text-slate-400">
              هنوز مشتری جدیدی اضافه نشده است.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('find')}
                className="px-3.5 py-2 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                یافتن خودکار مشتری
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
