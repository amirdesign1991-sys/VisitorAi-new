import { useEffect, useState } from 'react';
import type { LeadKind, LeadRecord, LeadSize, LeadStage, ProductProfile } from '../types';
import {
  CARRIER_LABELS,
  detectIranCarrier,
  extractMobile,
  formatFaNumber,
  getBusinessConfig,
  getStages,
  KINDS,
  parseNumberInput,
  SIZES,
  scoreLead,
  todayISO,
  toInstagramUrl,
  toJalali,
  toTelegramUrl,
  toWhatsAppPhone,
} from '../constants';
import { JalaliDatePicker } from './JalaliDatePicker';

interface LeadDetailViewProps {
  lead: LeadRecord;
  isSaved: boolean;
  product: ProductProfile;
  aiBusy: boolean;
  onBack: () => void;
  onSaveLead: (lead: LeadRecord) => Promise<void>;
  onDeleteLead: (id: string) => Promise<void>;
  onAnalyzeLead: (lead: LeadRecord) => Promise<void>;
  onAskObjection: (lead: LeadRecord, objection: string) => Promise<void>;
  onCopySuccess: (ok: boolean) => void;
}

export function LeadDetailView({
  lead,
  isSaved,
  product,
  aiBusy,
  onBack,
  onSaveLead,
  onDeleteLead,
  onAnalyzeLead,
  onAskObjection,
  onCopySuccess,
}: LeadDetailViewProps) {
  const [form, setForm] = useState<LeadRecord>(lead);
  const [amountInput, setAmountInput] = useState(lead.amount ? String(lead.amount) : '');
  const [newNote, setNewNote] = useState('');
  const [objection, setObjection] = useState('');
  const [armedDelete, setArmedDelete] = useState(false);

  useEffect(() => {
    setForm(lead);
    setAmountInput(lead.amount ? String(lead.amount) : '');
    setNewNote('');
    setArmedDelete(false);
  }, [lead]);

  const stages = getStages(product.type);
  const bizCfg = getBusinessConfig(product.type);
  const mobile09 = extractMobile(form.phone);
  const carrier = detectIranCarrier(form.phone);
  const waNumber = toWhatsAppPhone(form.phone);
  const tgUrl = toTelegramUrl(form);
  const igUrl = toInstagramUrl(form);

  const buildUpdatedLead = (): LeadRecord => {
    const noteText = newNote.trim();
    const notes = noteText
      ? [{ d: todayISO(), t: noteText }, ...(form.notes || [])].slice(0, 100)
      : form.notes || [];
    return {
      ...form,
      name: form.name.trim(),
      industry: form.industry.trim(),
      city: form.city.trim(),
      contact: form.contact.trim(),
      family: (form.family || '').trim(),
      phone: form.phone.trim(),
      telegram: (form.telegram || '').trim(),
      instagram: (form.instagram || '').trim(),
      need: form.need.trim(),
      amount: parseNumberInput(amountInput),
      notes,
    };
  };

  const sc = scoreLead(buildUpdatedLead(), product);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = buildUpdatedLead();
    setNewNote('');
    await onSaveLead(updated);
  };

  const handleDeleteClick = async () => {
    if (!armedDelete) {
      setArmedDelete(true);
      return;
    }
    await onDeleteLead(lead.id);
  };

  const handleAnalyzeClick = async () => {
    const updated = buildUpdatedLead();
    setNewNote('');
    await onAnalyzeLead(updated);
  };

  const handleObjectionClick = async () => {
    const updated = buildUpdatedLead();
    setNewNote('');
    await onAskObjection(updated, objection);
  };

  const copyMessage = async (msg: string) => {
    try {
      await navigator.clipboard.writeText(msg);
      onCopySuccess(true);
    } catch {
      onCopySuccess(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#161c24] text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          بازگشت به مشتریان
        </button>

        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold font-num text-teal-700 dark:text-teal-400">
            امتیاز {formatFaNumber(sc.score)} از ۱۰۰
          </span>
          {sc.reasons.length > 0 && (
            <>
              <span className="text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {sc.reasons.join('، ')}
              </span>
            </>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isSaved ? form.name || 'ویرایش مشتری' : 'مشتری جدید'}
          </h2>

          {!form.optout && (
            <div className="flex flex-wrap items-center gap-2">
              {mobile09 && (
                <a
                  href={`sms:${mobile09}${
                    form.ai?.message ? `?body=${encodeURIComponent(form.ai.message)}` : ''
                  }`}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium whitespace-nowrap"
                >
                  پیامک ({CARRIER_LABELS[carrier]})
                </a>
              )}
              {waNumber && (
                <a
                  href={`https://wa.me/${waNumber}${
                    form.ai?.message ? `?text=${encodeURIComponent(form.ai.message)}` : ''
                  }`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold whitespace-nowrap"
                >
                  واتساپ
                </a>
              )}
              {tgUrl && (
                <a
                  href={tgUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold whitespace-nowrap"
                >
                  تلگرام
                </a>
              )}
              {igUrl && (
                <a
                  href={igUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold whitespace-nowrap"
                >
                  اینستاگرام
                </a>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="lead-name"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              نام مشتری (شرکت، اداره، فروشگاه یا شخص)
            </label>
            <input
              id="lead-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <div>
            <label
              htmlFor="lead-kind"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              نوع مشتری
            </label>
            <select
              id="lead-kind"
              value={form.kind || 'company'}
              onChange={(e) => setForm({ ...form, kind: e.target.value as LeadKind })}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            >
              {Object.entries(KINDS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="lead-industry"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              صنعت یا صنف
            </label>
            <input
              id="lead-industry"
              type="text"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <div>
            <label
              htmlFor="lead-city"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              شهر
            </label>
            <input
              id="lead-city"
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <div>
            <label
              htmlFor="lead-contact"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              نام تصمیم‌گیرنده
            </label>
            <input
              id="lead-contact"
              type="text"
              value={form.contact}
              onChange={(e) => setForm({ ...form, contact: e.target.value })}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <div>
            <label
              htmlFor="lead-family"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              نام خانوادگی
            </label>
            <input
              id="lead-family"
              type="text"
              value={form.family || ''}
              onChange={(e) => setForm({ ...form, family: e.target.value })}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="lead-phone"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              تلفن تجاری {mobile09 ? `(${CARRIER_LABELS[carrier]})` : ''}
            </label>
            <input
              id="lead-phone"
              type="text"
              dir="ltr"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="09123456789"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm font-code text-left focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <div>
            <label
              htmlFor="lead-telegram"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              آیدی تلگرام
            </label>
            <input
              id="lead-telegram"
              type="text"
              dir="ltr"
              value={form.telegram || ''}
              onChange={(e) => setForm({ ...form, telegram: e.target.value })}
              placeholder="@username"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm font-code text-left focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <div>
            <label
              htmlFor="lead-instagram"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              پیج اینستاگرام
            </label>
            <input
              id="lead-instagram"
              type="text"
              dir="ltr"
              value={form.instagram || ''}
              onChange={(e) => setForm({ ...form, instagram: e.target.value })}
              placeholder="@page_name"
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm font-code text-left focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="lead-need"
            className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
          >
            نیاز و وضعیت مشتری
          </label>
          <textarea
            id="lead-need"
            rows={2}
            value={form.need}
            onChange={(e) => setForm({ ...form, need: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="lead-size"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              اندازه
            </label>
            <select
              id="lead-size"
              value={form.size}
              onChange={(e) => setForm({ ...form, size: e.target.value as LeadSize })}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            >
              {Object.entries(SIZES).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="lead-stage"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              مرحله
            </label>
            <select
              id="lead-stage"
              value={form.stage}
              onChange={(e) => setForm({ ...form, stage: e.target.value as LeadStage })}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            >
              {Object.entries(stages).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <JalaliDatePicker
            id="lead-follow"
            label="تاریخ پیگیری بعدی"
            value={form.follow}
            onChange={(iso) => setForm({ ...form, follow: iso })}
          />

          <div>
            <label
              htmlFor="lead-amount"
              className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
            >
              مبلغ {bizCfg.w} (تومان)
            </label>
            <input
              id="lead-amount"
              type="text"
              dir="ltr"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm font-num text-left focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
          </div>

          <JalaliDatePicker
            id="lead-end"
            label="تاریخ پایان قرارداد"
            value={form.end || ''}
            onChange={(iso) => setForm({ ...form, end: iso })}
          />
        </div>

        <div>
          <label
            htmlFor="lead-note"
            className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
          >
            یادداشت جدید
          </label>
          <textarea
            id="lead-note"
            rows={2}
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="نتیجه تماس یا مذاکره"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
          />
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={Boolean(form.optout)}
            onChange={(e) => setForm({ ...form, optout: e.target.checked })}
            className="w-4 h-4 accent-[#0b6e63]"
          />
          <span>درخواست کرده تماس نگیریم (عدم تماس)</span>
        </label>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ذخیره
          </button>
          {isSaved && (
            <button
              type="button"
              onClick={handleDeleteClick}
              className="px-4 py-2.5 rounded-lg border border-red-300 dark:border-red-900/60 bg-white dark:bg-[#161c24] hover:bg-red-50 dark:hover:bg-red-950/30 text-red-700 dark:text-red-400 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {armedDelete ? 'برای حذف دوباره بزنید' : 'حذف'}
            </button>
          )}
        </div>
      </form>

      {isSaved && !form.optout && (
        <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              فروشنده هوشمند
            </h3>
            <button
              type="button"
              disabled={aiBusy}
              onClick={handleAnalyzeClick}
              className="px-4 py-2 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-55 cursor-pointer"
            >
              {aiBusy ? 'در حال پردازش…' : 'تحلیل نیاز و پیام اختصاصی'}
            </button>
          </div>

          {form.ai && (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-7">
                {form.ai.analysis}
              </div>

              <div>
                <label
                  htmlFor="ai-msg"
                  className="block text-sm text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  پیام پیشنهادی (قبل از ارسال بازبینی کنید)
                </label>
                <textarea
                  id="ai-msg"
                  rows={3}
                  value={form.ai.message}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      ai: { ...form.ai!, message: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyMessage(form.ai?.message || '')}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1117] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  کپی پیام
                </button>
                {mobile09 && (
                  <a
                    href={`sms:${mobile09}?body=${encodeURIComponent(form.ai.message)}`}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium whitespace-nowrap"
                  >
                    ارسال پیامک ({CARRIER_LABELS[carrier]})
                  </a>
                )}
                {waNumber && (
                  <a
                    href={`https://wa.me/${waNumber}?text=${encodeURIComponent(form.ai.message)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    ارسال در واتساپ
                  </a>
                )}
                {tgUrl && (
                  <a
                    href={tgUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void copyMessage(form.ai?.message || '')}
                    className="px-3.5 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    کپی و باز کردن تلگرام
                  </a>
                )}
                {igUrl && (
                  <a
                    href={igUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void copyMessage(form.ai?.message || '')}
                    className="px-3.5 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    کپی و باز کردن اینستاگرام
                  </a>
                )}
              </div>
            </div>
          )}

          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label
              htmlFor="lead-objection"
              className="block text-sm text-slate-600 dark:text-slate-400"
            >
              اعتراض یا سؤال مشتری
            </label>
            <textarea
              id="lead-objection"
              rows={2}
              value={objection}
              onChange={(e) => setObjection(e.target.value)}
              placeholder="مثلاً: قیمت شما بالاست"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
            <button
              type="button"
              disabled={aiBusy}
              onClick={handleObjectionClick}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1117] hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-55 cursor-pointer"
            >
              {aiBusy ? 'در حال پردازش…' : 'پیشنهاد پاسخ'}
            </button>

            {form.reply && (
              <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-7 pt-2">
                {form.reply}
              </div>
            )}
          </div>
        </section>
      )}

      {(form.notes || []).length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">تاریخچه</h3>
          <div className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
            {(form.notes || []).map((note, idx) => (
              <div key={`${note.d}-${idx}`} className="px-4 py-3 space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400 font-num">
                  {toJalali(note.d)}
                </div>
                <div className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {note.t}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
