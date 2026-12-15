import { useMemo, useState } from 'react';
import { Columns3, List, Search } from 'lucide-react';
import type { AppView, LeadRecord, LeadStage, ProductProfile } from '../types';
import { formatFaNumber, getStages, normalizeFa, scoreLead, toJalali } from '../constants';
import { LeadRow } from './LeadRow';

interface LeadsViewProps {
  leads: LeadRecord[];
  product: ProductProfile;
  onNavigate: (view: AppView) => void;
  onOpenLead: (id: string) => void;
  onNewLead: () => void;
  onQuickStageChange: (lead: LeadRecord, nextStage: LeadStage) => Promise<void>;
}

export function LeadsView({
  leads,
  product,
  onNavigate,
  onOpenLead,
  onNewLead,
  onQuickStageChange,
}: LeadsViewProps) {
  const [filter, setFilter] = useState<'all' | LeadStage>('all');
  const [query, setQuery] = useState('');
  const [displayMode, setDisplayMode] = useState<'list' | 'kanban'>('list');

  const stages = getStages(product.type);

  const searchedLeads = useMemo(() => {
    const q = normalizeFa(query);
    return [...leads]
      .filter((l) => {
        if (!q) return true;
        return (
          normalizeFa(l.name).includes(q) ||
          normalizeFa(l.industry).includes(q) ||
          normalizeFa(l.city).includes(q) ||
          normalizeFa(l.contact).includes(q) ||
          normalizeFa(l.phone).includes(q)
        );
      })
      .sort((a, b) => scoreLead(b, product).score - scoreLead(a, product).score);
  }, [leads, query, product]);

  const filteredLeads = useMemo(
    () => searchedLeads.filter((l) => (filter === 'all' ? true : l.stage === filter)),
    [searchedLeads, filter],
  );

  const filterTabs: Array<['all' | LeadStage, string]> = [
    ['all', 'همه'],
    ...(Object.entries(stages) as Array<[LeadStage, string]>),
  ];

  const stageList = Object.entries(stages) as Array<[LeadStage, string]>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('find')}
            className="px-4 py-2 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            یافتن خودکار
          </button>
          <button
            type="button"
            onClick={onNewLead}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#161c24] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            افزودن دستی
          </button>
          <button
            type="button"
            onClick={() => onNavigate('import')}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#161c24] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ورود گروهی
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جست‌وجوی نام، شهر، صنف…"
              className="w-full min-h-[40px] pr-9 pl-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161c24] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <div className="flex items-center p-1 bg-slate-200/70 dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setDisplayMode('list')}
              aria-label="نمای فهرست"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                displayMode === 'list'
                  ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('kanban')}
              aria-label="نمای برد کانبان"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                displayMode === 'kanban'
                  ? 'bg-white dark:bg-slate-800 text-teal-700 dark:text-teal-300 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Columns3 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {displayMode === 'list' ? (
        <>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            {filterTabs.map(([key, label]) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-num">
            نمایش {formatFaNumber(filteredLeads.length)} مورد
          </div>

          {filteredLeads.length > 0 ? (
            <div className="space-y-2">
              {filteredLeads.map((lead) => (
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
            <div className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-8 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                مشتری‌ای با این شرایط پیدا نشد.
              </p>
              <button
                type="button"
                onClick={onNewLead}
                className="px-4 py-2 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                افزودن اولین مشتری
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 items-start">
          {stageList.map(([stageKey, stageLabel]) => {
            const colLeads = searchedLeads.filter((l) => l.stage === stageKey);
            return (
              <div
                key={stageKey}
                className="bg-slate-100/80 dark:bg-[#12171f] border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {stageLabel}
                  </span>
                  <span className="text-xs font-num text-slate-500 dark:text-slate-400">
                    {formatFaNumber(colLeads.length)}
                  </span>
                </div>

                {colLeads.length > 0 ? (
                  <div className="space-y-2">
                    {colLeads.map((lead) => {
                      const sc = scoreLead(lead, product);
                      return (
                        <div
                          key={lead.id}
                          className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-lg p-3 space-y-2"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenLead(lead.id)}
                            className="w-full text-right cursor-pointer group"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-300 truncate">
                                {lead.name}
                              </span>
                              <span className="text-xs font-num font-semibold text-teal-700 dark:text-teal-400 shrink-0">
                                {formatFaNumber(sc.score)}
                              </span>
                            </div>
                            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                              {[lead.industry, lead.city].filter(Boolean).join(' · ') || 'بدون دسته‌بندی'}
                              {lead.follow ? ` · ${toJalali(lead.follow)}` : ''}
                            </div>
                          </button>

                          <select
                            aria-label={`تغییر مرحله ${lead.name}`}
                            value={lead.stage}
                            onChange={(e) =>
                              void onQuickStageChange(lead, e.target.value as LeadStage)
                            }
                            className="w-full h-8 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0d1117] text-xs text-slate-700 dark:text-slate-300 focus:outline-none focus:border-teal-600"
                          >
                            {stageList.map(([k, lbl]) => (
                              <option key={k} value={k}>
                                {lbl}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
                    خالی
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
