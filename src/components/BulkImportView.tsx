import { useState } from 'react';

interface BulkImportViewProps {
  onImportText: (rawText: string) => void;
  onBack: () => void;
}

export function BulkImportView({ onImportText, onBack }: BulkImportViewProps) {
  const [raw, setRaw] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onImportText(raw);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          ورود گروهی مشتریان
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
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-6">
          هر خط را به این ترتیب وارد کنید (با ویرگول یا Tab جدا شده؛ قابل کپی مستقیم از اکسل):
          <br />
          نام شرکت، صنعت، شهر، موبایل، نام، نام خانوادگی، نیاز
        </p>

        <textarea
          rows={8}
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder="شرکت نمونه، رستوران، تهران، 09123456789، علی، رضایی، تأمین مواد اولیه"
          className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
        />

        <button
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          وارد کن
        </button>
      </form>
    </div>
  );
}
