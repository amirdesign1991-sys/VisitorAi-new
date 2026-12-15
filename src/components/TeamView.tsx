import { useState } from 'react';
import type { MemberRole, WorkspaceDoc, WorkspaceInvite, WorkspaceMember } from '../types';
import { PWAInstallButton, ShareAppButton } from './PWAControls';

interface TeamViewProps {
  workspace: WorkspaceDoc;
  role: MemberRole;
  currentUid: string;
  members: WorkspaceMember[];
  sentInvites: WorkspaceInvite[];
  incomingInvites: WorkspaceInvite[];
  onRenameWorkspace: (name: string) => Promise<void>;
  onInviteMember: (email: string) => Promise<void>;
  onCancelInvite: (inviteId: string) => Promise<void>;
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onNotify: (message: string) => void;
}

export function TeamView({
  workspace,
  role,
  currentUid,
  members,
  sentInvites,
  incomingInvites,
  onRenameWorkspace,
  onInviteMember,
  onCancelInvite,
  onAcceptInvite,
  onRemoveMember,
  onNotify,
}: TeamViewProps) {
  const [wsName, setWsName] = useState(workspace.name);
  const [inviteEmail, setInviteEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const isOwner = role === 'owner';

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wsName.trim() || busy) return;
    setBusy(true);
    try {
      await onRenameWorkspace(wsName.trim());
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || busy) return;
    setBusy(true);
    try {
      await onInviteMember(inviteEmail.trim());
      setInviteEmail('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {incomingInvites.length > 0 && (
        <section className="bg-white dark:bg-[#161c24] border border-teal-600/50 dark:border-teal-400/50 rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            دعوت‌نامه‌های دریافتی برای پیوستن به تیم
          </h2>
          <div className="space-y-2">
            {incomingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2 border-t border-slate-200 dark:border-slate-800 first:border-t-0"
              >
                <div className="text-sm text-slate-800 dark:text-slate-200">
                  دعوت به فضای کار <strong>{inv.workspaceName}</strong> به‌عنوان کارشناس فروش
                </div>
                <button
                  type="button"
                  onClick={() => void onAcceptInvite(inv)}
                  className="px-4 py-2 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  پذیرش و ورود به تیم
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            تنظیمات فضای کار
          </h2>
          <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
            نقش شما: {isOwner ? 'مالک فضای کار' : 'کارشناس فروش'}
          </span>
        </div>

        <form onSubmit={handleRename} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={wsName}
            disabled={!isOwner}
            onChange={(e) => setWsName(e.target.value)}
            placeholder="نام شرکت یا تیم فروش"
            className="flex-1 min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm disabled:opacity-60 focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
          />
          {isOwner && (
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-55 cursor-pointer"
            >
              ذخیره نام
            </button>
          )}
        </form>
      </section>

      <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          اعضای تیم فروش
        </h2>

        {isOwner && (
          <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              dir="ltr"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@gmail.com"
              className="flex-1 min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] text-slate-900 dark:text-slate-100 text-sm text-left focus:outline-none focus:border-teal-600 dark:focus:border-teal-400"
            />
            <button
              type="submit"
              disabled={busy || !inviteEmail.trim()}
              className="px-4 py-2.5 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold whitespace-nowrap shrink-0 disabled:opacity-55 cursor-pointer"
            >
              دعوت همکار با ایمیل گوگل
            </button>
          </form>
        )}

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
          {members.length > 0 ? (
            members.map((m) => (
              <div
                key={m.uid}
                className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {m.displayName || m.email || m.uid}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {m.role === 'owner' ? 'مالک' : 'کارشناس فروش'}
                    {m.email ? ` · ${m.email}` : ''}
                  </div>
                </div>
                {isOwner && m.uid !== currentUid && (
                  <button
                    type="button"
                    onClick={() => void onRemoveMember(m.uid)}
                    className="text-xs text-red-700 dark:text-red-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    حذف عضو
                  </button>
                )}
              </div>
            ))
          ) : (
            <div className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">
              اطلاعات اعضا فقط برای مالک فضای کار قابل مشاهده است.
            </div>
          )}
        </div>

        {isOwner && sentInvites.length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              دعوت‌نامه‌های در انتظار پذیرش
            </h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
              {sentInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm"
                >
                  <span dir="ltr" className="text-slate-700 dark:text-slate-300 truncate">
                    {inv.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onCancelInvite(inv.id)}
                    className="text-xs text-slate-500 hover:text-red-600 dark:hover:text-red-400 whitespace-nowrap cursor-pointer"
                  >
                    لغو دعوت
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          نصب و اشتراک‌گذاری اپلیکیشن
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-6">
          این برنامه به‌صورت اپلیکیشن قابل نصب (PWA) آماده شده است. لینک زیر را برای همکاران بفرستید تا روی گوشی یا کامپیوتر نصب کنند.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <PWAInstallButton compact onInstalled={() => onNotify('Visitor Ai روی دستگاه شما نصب شد.')} />
          <div className="min-w-[180px]">
            <ShareAppButton onNotify={onNotify} />
          </div>
        </div>
      </section>
    </div>
  );
}
