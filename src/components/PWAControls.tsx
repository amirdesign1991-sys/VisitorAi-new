import { useState } from 'react';
import { Download, Share2, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onInstalled?: () => void;
}

export function PWAInstallButton({ compact = false, onInstalled }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    const accepted = await install();
    if (accepted && onInstalled) {
      onInstalled();
    }
  };

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        className={`flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
          compact
            ? 'px-3 py-2 text-xs bg-teal-50 dark:bg-teal-950/50 text-[#0b6e63] dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-950'
            : 'w-full px-3.5 py-2.5 text-sm bg-teal-50 dark:bg-teal-950/50 text-[#0b6e63] dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-950'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{compact ? 'نصب اپ' : 'نصب اپلیکیشن'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            compact
              ? 'px-3 py-2 text-xs bg-teal-50 dark:bg-teal-950/50 text-[#0b6e63] dark:text-teal-300 border border-teal-200 dark:border-teal-800'
              : 'w-full px-3.5 py-2.5 text-sm bg-teal-50 dark:bg-teal-950/50 text-[#0b6e63] dark:text-teal-300 border border-teal-200 dark:border-teal-800'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{compact ? 'نصب در آیفون' : 'نصب روی آیفون و آیپد'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  نصب Visitor Ai روی آیفون
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="بستن"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-sm text-slate-600 dark:text-slate-300 space-y-2.5 list-decimal list-inside leading-6">
                <li>
                  در مرورگر Safari دکمه <strong>اشتراک‌گذاری (Share)</strong> را لمس کنید.
                </li>
                <li>
                  صفحه را به پایین بکشید و گزینه <strong>Add to Home Screen</strong> را بزنید.
                </li>
                <li>
                  در بالا گزینه <strong>Add</strong> را انتخاب کنید تا آیکون برنامه روی گوشی نصب شود.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold cursor-pointer"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

interface ShareAppButtonProps {
  compact?: boolean;
  onNotify?: (message: string) => void;
}

export function ShareAppButton({ compact = false, onNotify }: ShareAppButtonProps) {
  const handleShare = async () => {
    const shareUrl = window.location.origin;
    const shareData = {
      title: 'Visitor Ai',
      text: 'اپلیکیشن هوشمند فروش و مدیریت مشتریان Visitor Ai را باز و روی گوشی نصب کنید:',
      url: shareUrl,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify?.('لینک اپلیکیشن کپی شد و آماده اشتراک‌گذاری است.');
    } catch {
      onNotify?.('کپی لینک ممکن نشد؛ آدرس صفحه را از نوار مرورگر کپی کنید.');
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      aria-label="اشتراک‌گذاری اپلیکیشن"
      className={
        compact
          ? 'p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50 cursor-pointer'
          : 'w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap cursor-pointer'
      }
    >
      <Share2 className="w-4 h-4 shrink-0" />
      {!compact && <span>اشتراک‌گذاری برنامه</span>}
    </button>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-lg"
    >
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      <span>حالت آفلاین — دسترسی به فایل‌های ذخیره‌شده</span>
    </div>
  );
}
