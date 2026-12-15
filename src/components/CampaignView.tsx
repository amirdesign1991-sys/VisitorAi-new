import { useEffect, useMemo, useState } from 'react';
import type { CampaignChannel, LeadRecord, ProductProfile } from '../types';
import {
  CARRIER_LABELS,
  cleanSocialHandle,
  DEFAULT_TEMPLATE,
  detectIranCarrier,
  extractMobile,
  formatFaNumber,
  renderSmsText,
  scoreLead,
  SMS_DAILY_CAP,
  todayISO,
  toInstagramUrl,
  toTelegramUrl,
  toWhatsAppPhone,
} from '../constants';

interface CampaignViewProps {
  leads: LeadRecord[];
  product: ProductProfile;
  template?: string;
  sending: boolean;
  aiBusy: boolean;
  onSaveTemplate: (tpl: string) => void;
  onAutoSendSms: (items: Array<{ id: string; text: string }>, tpl: string) => Promise<void>;
  onAutoSendWhatsApp: (
    items: Array<{ id: string; phone: string; text: string }>,
    tpl: string,
  ) => Promise<void>;
  onMarkManualSent: (leadId: string, sentText: string, channel: CampaignChannel) => void;
  onPersonalizeBatch: (
    leadsBatch: LeadRecord[],
    channel: CampaignChannel,
  ) => Promise<Record<string, string>>;
  onNotify: (message: string) => void;
}

type CarrierFilter = 'all' | 'irancell' | 'mci';

const CHANNEL_TABS: Array<{ key: CampaignChannel; label: string }> = [
  { key: 'whatsapp', label: 'واتساپ' },
  { key: 'sms', label: 'پیامک (ایرانسل / همراه اول)' },
  { key: 'telegram', label: 'تلگرام' },
  { key: 'instagram', label: 'اینستاگرام' },
];

export function CampaignView({
  leads,
  product,
  template,
  sending,
  aiBusy,
  onSaveTemplate,
  onAutoSendSms,
  onAutoSendWhatsApp,
  onMarkManualSent,
  onPersonalizeBatch,
  onNotify,
}: CampaignViewProps) {
  const [channel, setChannel] = useState<CampaignChannel>('whatsapp');
  const [carrierFilter, setCarrierFilter] = useState<CarrierFilter>('all');
  const [tpl, setTpl] = useState(template || DEFAULT_TEMPLATE);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [manualQueue, setManualQueue] = useState<string[]>([]);
  const [customTexts, setCustomTexts] = useState<Record<string, string>>({});

  useEffect(() => {
    setTpl(template || DEFAULT_TEMPLATE);
  }, [template]);

  const today = todayISO();
  const sentToday = leads.filter((l) => l.sentAt === today).length;
  const remainingCap = Math.max(0, SMS_DAILY_CAP - sentToday);

  const eligibleLeads = useMemo(() => {
    const blockedPhones = new Set(
      leads
        .filter((l) => l.sentAt || l.optout)
        .map((l) => extractMobile(l.phone))
        .filter(Boolean),
    );
    const seen = new Set<string>();

    return [...leads]
      .sort((a, b) => scoreLead(b, product).score - scoreLead(a, product).score)
      .filter((l) => {
        if (l.optout || l.sentAt || l.stage !== 'new') return false;

        if (channel === 'instagram') {
          return Boolean(cleanSocialHandle(l.instagram, 'instagram'));
        }

        if (channel === 'telegram') {
          const hasHandle = Boolean(cleanSocialHandle(l.telegram, 'telegram'));
          const mob = extractMobile(l.phone);
          return hasHandle || (Boolean(mob) && !blockedPhones.has(mob));
        }

        const mob = extractMobile(l.phone);
        if (!mob || blockedPhones.has(mob) || seen.has(mob)) return false;
        if (channel === 'sms' && carrierFilter !== 'all') {
          if (detectIranCarrier(mob) !== carrierFilter) return false;
        }
        seen.add(mob);
        return true;
      });
  }, [leads, product, channel, carrierFilter]);

  const batchLeads = useMemo(
    () => eligibleLeads.slice(0, Math.min(remainingCap, 10)),
    [eligibleLeads, remainingCap],
  );

  useEffect(() => {
    setSelectedIds(batchLeads.map((l) => l.id));
  }, [batchLeads]);

  const getMessageForLead = (lead: LeadRecord): string => {
    if (customTexts[lead.id]) return customTexts[lead.id];
    const base = renderSmsText(lead, tpl);
    if (channel === 'sms') return base;
    return base.replace(/\nلغو: ۱۱$/, '');
  };

  const activeQueueLeads = manualQueue
    .map((id) => leads.find((l) => l.id === id))
    .filter((l): l is LeadRecord => Boolean(l && !l.sentAt && !l.optout));

  const currentManualLead = activeQueueLeads[0];

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handlePersonalize = async () => {
    const picked = batchLeads.filter((l) => selectedIds.includes(l.id));
    if (picked.length === 0) return;
    const generated = await onPersonalizeBatch(picked, channel);
    setCustomTexts((prev) => ({ ...prev, ...generated }));
  };

  const handleAutoSend = () => {
    onSaveTemplate(tpl);
    const picked = batchLeads.filter((l) => selectedIds.includes(l.id));
    if (channel === 'whatsapp') {
      const items = picked.map((l) => ({
        id: l.id,
        phone: extractMobile(l.phone),
        text: getMessageForLead(l),
      }));
      void onAutoSendWhatsApp(items, tpl);
      return;
    }
    if (channel === 'sms') {
      const items = picked.map((l) => ({
        id: l.id,
        text: getMessageForLead(l),
      }));
      void onAutoSendSms(items, tpl);
    }
  };

  const handleStartManual = () => {
    onSaveTemplate(tpl);
    const picked = batchLeads
      .filter((l) => selectedIds.includes(l.id))
      .map((l) => l.id)
      .slice(0, remainingCap);
    setManualQueue(picked);
  };

  const handleManualSent = (lead: LeadRecord) => {
    onMarkManualSent(lead.id, getMessageForLead(lead), channel);
    setManualQueue((prev) => prev.filter((id) => id !== lead.id));
  };

  const copyMessage = async (msg: string) => {
    try {
      await navigator.clipboard.writeText(msg);
      onNotify('متن پیام کپی شد و آماده پیست در چت است.');
    } catch {
      onNotify('کپی خودکار انجام نشد؛ متن را دستی کپی کنید.');
    }
  };

  const getContactSummary = (lead: LeadRecord): string => {
    if (channel === 'instagram') {
      const h = cleanSocialHandle(lead.instagram, 'instagram');
      return h ? `@${h}` : '';
    }
    if (channel === 'telegram') {
      const h = cleanSocialHandle(lead.telegram, 'telegram');
      return h ? `@${h}` : extractMobile(lead.phone);
    }
    const mob = extractMobile(lead.phone);
    if (!mob) return '';
    if (channel === 'sms') {
      return `${mob} · ${CARRIER_LABELS[detectIranCarrier(mob)]}`;
    }
    return mob;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          {CHANNEL_TABS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setChannel(key);
                setManualQueue([]);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                channel === key
                  ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {channel === 'sms' && (
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl">
            {(
              [
                ['all', 'همه اپراتورها'],
                ['irancell', 'ایرانسل'],
                ['mci', 'همراه اول'],
              ] as Array<[CarrierFilter, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCarrierFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  carrierFilter === k
                    ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}
      </div>

      <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            قالب پیام {CHANNEL_TABS.find((t) => t.key === channel)?.label}
          </h2>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-num">
            امروز {formatFaNumber(sentToday)} از {formatFaNumber(SMS_DAILY_CAP)} · آماده ارسال:{' '}
            {formatFaNumber(eligibleLeads.length)}
          </div>
        </div>

        <div>
          <label
            htmlFor="campaign-tpl"
            className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
          >
            متن پایه ({'{نام}'}، {'{نام‌خانوادگی}'}، {'{شرکت}'})
          </label>
          <textarea
            id="campaign-tpl"
            rows={3}
            value={tpl}
            onChange={(e) => setTpl(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onSaveTemplate(tpl)}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1117] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            ذخیره متن
          </button>

          {batchLeads.length > 0 && (
            <button
              type="button"
              disabled={aiBusy || selectedIds.length === 0}
              onClick={() => void handlePersonalize()}
              className="px-4 py-2 rounded-lg border border-teal-600/40 dark:border-teal-400/40 text-teal-800 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/30 text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-55 cursor-pointer"
            >
              {aiBusy ? 'در حال نگارش هوشمند…' : 'شخصی‌سازی پیام‌ها با هوش مصنوعی'}
            </button>
          )}
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-6">
          {channel === 'sms' &&
            'با دکمه ارسال با سیم‌کارت، پیامک مستقیماً در گوشی شما روی خط ایرانسل یا همراه اول باز می‌شود.'}
          {channel === 'whatsapp' &&
            'می‌توانید پیام‌ها را مستقیم با اکانت واتساپ متصل خودتان بفرستید یا در صورت اتصال درگاه، گروهی ارسال کنید.'}
          {channel === 'telegram' &&
            'با زدن دکمه تلگرام، متن پیام کپی شده و چت مشتری در تلگرام شما باز می‌شود.'}
          {channel === 'instagram' &&
            'با زدن دکمه اینستاگرام، متن دایرکت کپی شده و پیج مشتری برای ارسال پیام باز می‌شود (در پرونده مشتری آیدی پیج را ثبت کنید).'}
        </p>
      </section>

      {currentManualLead ? (
        <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {currentManualLead.name}
              </h3>
              <span
                dir="ltr"
                className="text-xs font-code text-slate-500 dark:text-slate-400"
              >
                {getContactSummary(currentManualLead)}
              </span>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-num">
              {formatFaNumber(activeQueueLeads.length)} نفر در صف
            </span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0d1117] border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
            {getMessageForLead(currentManualLead)}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {channel === 'whatsapp' && (
              <a
                href={`https://wa.me/${toWhatsAppPhone(
                  currentManualLead.phone,
                )}?text=${encodeURIComponent(getMessageForLead(currentManualLead))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                باز کردن در واتساپ متصل
              </a>
            )}
            {channel === 'sms' && (
              <a
                href={`sms:${extractMobile(currentManualLead.phone)}?body=${encodeURIComponent(
                  getMessageForLead(currentManualLead),
                )}`}
                className="px-4 py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                ارسال با سیم‌کارت (ایرانسل / همراه اول)
              </a>
            )}
            {channel === 'telegram' && (
              <a
                href={toTelegramUrl(currentManualLead)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void copyMessage(getMessageForLead(currentManualLead))}
                className="px-4 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                کپی پیام و باز کردن تلگرام
              </a>
            )}
            {channel === 'instagram' && (
              <a
                href={toInstagramUrl(currentManualLead)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void copyMessage(getMessageForLead(currentManualLead))}
                className="px-4 py-2.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                کپی پیام و باز کردن اینستاگرام
              </a>
            )}
            <button
              type="button"
              onClick={() => handleManualSent(currentManualLead)}
              className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1117] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              ارسال کردم، بعدی
            </button>
            <button
              type="button"
              onClick={() => setManualQueue((prev) => prev.slice(1))}
              className="px-4 py-2.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              رد کردن
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            صف انتخاب مخاطبان
          </h3>

          {batchLeads.length > 0 ? (
            <>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                {batchLeads.map((lead) => {
                  const fullName = [lead.contact, lead.family].filter(Boolean).join(' ');
                  const labelText = [lead.name, fullName].filter(Boolean).join(' · ');
                  return (
                    <div key={lead.id} className="p-3.5 space-y-1.5">
                      <label className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(lead.id)}
                          onChange={() => toggleId(lead.id)}
                          className="w-4 h-4 accent-[#0b6e63]"
                        />
                        <span>{labelText}</span>
                        <span
                          dir="ltr"
                          className="text-xs font-code text-slate-500 dark:text-slate-400 mr-auto"
                        >
                          {getContactSummary(lead)}
                        </span>
                      </label>
                      <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-pre-wrap pr-6">
                        {getMessageForLead(lead)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={sending || selectedIds.length === 0}
                  onClick={handleStartManual}
                  className="px-4 py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-55 cursor-pointer"
                >
                  {channel === 'whatsapp' && 'شروع ارسال با واتساپ متصل'}
                  {channel === 'sms' && 'ارسال با سیم‌کارت (ایرانسل / همراه اول)'}
                  {channel === 'telegram' && 'شروع ارسال در تلگرام'}
                  {channel === 'instagram' && 'شروع ارسال دایرکت اینستاگرام'}
                </button>

                {(channel === 'whatsapp' || channel === 'sms') && (
                  <button
                    type="button"
                    disabled={sending || selectedIds.length === 0}
                    onClick={handleAutoSend}
                    className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1117] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-55 cursor-pointer"
                  >
                    {sending
                      ? 'در حال ارسال…'
                      : channel === 'whatsapp'
                        ? 'ارسال خودکار با درگاه واتساپ'
                        : 'ارسال خودکار با درگاه پیامک'}
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {channel === 'instagram'
                ? 'مشتری جدیدی که پیج اینستاگرام برایش ثبت شده باشد وجود ندارد.'
                : 'مخاطب جدید آماده‌ای برای این کانال وجود ندارد یا سقف امروز پر شده است.'}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
