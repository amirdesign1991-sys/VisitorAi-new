import type { BusinessTypeKey, LeadRecord, ProductProfile } from '../types';
import { formatFaNumber, getStages, scoreLead, toJalali } from '../constants';

interface LeadRowProps {
  lead: LeadRecord;
  product: ProductProfile;
  businessType?: BusinessTypeKey;
  extraMeta?: string;
  onOpen: (id: string) => void;
}

export function LeadRow({ lead, product, businessType, extraMeta, onOpen }: LeadRowProps) {
  const stages = getStages(businessType);
  const { score } = scoreLead(lead, product);

  const stageColor =
    lead.stage === 'won'
      ? 'text-emerald-700 dark:text-emerald-400'
      : lead.stage === 'lost'
        ? 'text-slate-500 dark:text-slate-400'
        : lead.stage === 'talk'
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-teal-700 dark:text-teal-400';

  return (
    <button
      type="button"
      onClick={() => onOpen(lead.id)}
      className="w-full text-right bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3.5 transition-colors hover:border-teal-600/50 dark:hover:border-teal-400/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
          {lead.name}
        </span>
        <span className="font-num text-sm font-semibold text-teal-700 dark:text-teal-400 shrink-0">
          امتیاز {formatFaNumber(score)}
        </span>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-600 dark:text-slate-400">
        <span className={`font-medium ${stageColor}`}>{stages[lead.stage] || ''}</span>
        {lead.industry && (
          <>
            <span aria-hidden="true">·</span>
            <span>{lead.industry}</span>
          </>
        )}
        {lead.city && (
          <>
            <span aria-hidden="true">·</span>
            <span>{lead.city}</span>
          </>
        )}
        {extraMeta && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-num">{extraMeta}</span>
          </>
        )}
        {lead.optout ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-red-700 dark:text-red-400 font-medium">عدم تماس</span>
          </>
        ) : lead.follow ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-num">پیگیری {toJalali(lead.follow)}</span>
          </>
        ) : null}
      </div>
    </button>
  );
}
