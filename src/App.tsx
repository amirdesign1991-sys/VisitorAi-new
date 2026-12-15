import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Briefcase,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Moon,
  Sun,
  Users,
  UserCheck,
} from 'lucide-react';
import { api, ClientApiError } from './api';
import {
  CATS,
  createNewLead,
  ERROR_MESSAGES,
  extractMobile,
  formatFaNumber,
  normalizeFa,
  PLANS,
  toEnDigits,
  todayISO,
} from './constants';
import {
  acceptWorkspaceInvite,
  auth,
  cancelWorkspaceInvite,
  createWorkspaceInvite,
  deleteLeadFromFirestore,
  ensureUserAndWorkspace,
  listMyIncomingInvites,
  listSentInvites,
  listWorkspaceMembers,
  loadWorkspaceLeads,
  removeWorkspaceMember,
  saveLeadToFirestore,
  signInWithGoogle,
  signOutUser,
  updateWorkspaceSettings,
} from './firebase';
import type {
  AppView,
  CampaignChannel,
  DiscoverCategory,
  DiscoveredPlace,
  LeadRecord,
  LeadStage,
  MemberRole,
  ProductProfile,
  WorkspaceDoc,
  WorkspaceInvite,
  WorkspaceMember,
} from './types';
import { DashboardView } from './components/DashboardView';
import { BusinessProfileView } from './components/BusinessProfileView';
import { LeadsView } from './components/LeadsView';
import { DiscoverView } from './components/DiscoverView';
import { BulkImportView } from './components/BulkImportView';
import { LeadDetailView } from './components/LeadDetailView';
import { CampaignView } from './components/CampaignView';
import { ReportView } from './components/ReportView';
import { TeamView } from './components/TeamView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator, PWAInstallButton, ShareAppButton } from './components/PWAControls';

const NAV_ITEMS: Array<{ key: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'home', label: 'داشبورد', icon: LayoutDashboard },
  { key: 'campaign', label: 'کمپین', icon: MessageSquare },
  { key: 'product', label: 'کسب‌وکار', icon: Briefcase },
  { key: 'leads', label: 'مشتریان', icon: Users },
  { key: 'report', label: 'گزارش', icon: BarChart3 },
  { key: 'team', label: 'تیم', icon: UserCheck },
];

const VIEW_TITLES: Record<AppView, string> = {
  home: 'داشبورد فروش',
  campaign: 'کمپین واتساپ، پیامک، تلگرام و اینستاگرام',
  product: 'کسب‌وکار من',
  leads: 'مدیریت مشتریان',
  find: 'یافتن خودکار مشتری',
  import: 'ورود گروهی مشتریان',
  lead: 'پرونده مشتری',
  report: 'گزارش عملکرد و اشتراک',
  team: 'تیم و تنظیمات فضای کار',
};

function VisitorAiApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<AppView>('home');
  const [workspace, setWorkspace] = useState<WorkspaceDoc | null>(null);
  const [role, setRole] = useState<MemberRole>('owner');
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [sentInvites, setSentInvites] = useState<WorkspaceInvite[]>([]);
  const [incomingInvites, setIncomingInvites] = useState<WorkspaceInvite[]>([]);
  const [selectedLead, setSelectedLead] = useState<LeadRecord | null>(null);

  const [aiBusy, setAiBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [sending, setSending] = useState(false);
  const [foundPlaces, setFoundPlaces] = useState<DiscoveredPlace[]>([]);
  const [lastCategory, setLastCategory] = useState<DiscoverCategory>('supermarket');
  const [lastCity, setLastCity] = useState('');

  const [dark, setDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('visitor_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 4200);
  }, []);

  const showError = useCallback(
    (err: unknown) => {
      if (err instanceof ClientApiError) {
        showToast(ERROR_MESSAGES[err.code] || ERROR_MESSAGES.network);
        return;
      }
      showToast(ERROR_MESSAGES.network);
    },
    [showToast],
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('visitor_theme', dark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [dark]);

  const hydrateWorkspace = useCallback(
    async (activeUser: User) => {
      setLoading(true);
      try {
        const { workspace: ws, role: userRole } = await ensureUserAndWorkspace(activeUser);
        setWorkspace(ws);
        setRole(userRole);

        const [wsLeads, incoming] = await Promise.all([
          loadWorkspaceLeads(ws.id),
          activeUser.email ? listMyIncomingInvites(activeUser.email) : Promise.resolve([]),
        ]);
        setLeads(wsLeads);
        setIncomingInvites(incoming);

        if (userRole === 'owner') {
          const [wsMembers, wsInvites] = await Promise.all([
            listWorkspaceMembers(ws.id),
            listSentInvites(activeUser.uid),
          ]);
          setMembers(wsMembers);
          setSentInvites(wsInvites);
        } else {
          setMembers([]);
          setSentInvites([]);
        }
      } catch (err) {
        console.error(err);
        showToast('بارگذاری فضای کار ابری با خطا مواجه شد.');
      } finally {
        setLoading(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        void hydrateWorkspace(currentUser);
      } else {
        setWorkspace(null);
        setLeads([]);
        setLoading(false);
      }
    });
    return unsub;
  }, [hydrateWorkspace]);

  const product: ProductProfile = workspace?.product || {};
  const usage: Record<string, string[]> = workspace?.usage || {};
  const plan: number = workspace?.plan || 0;

  const handleGoogleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch {
      showToast('ورود با حساب گوگل انجام نشد. دوباره امتحان کنید.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setView('home');
    } catch {
      showToast('خروج از حساب انجام نشد.');
    }
  };

  const handleSaveProduct = async (nextProduct: ProductProfile) => {
    if (!workspace) return;
    setWorkspace({ ...workspace, product: nextProduct });
    try {
      await updateWorkspaceSettings(workspace.id, { product: nextProduct });
      showToast('مشخصات کسب‌وکار ذخیره شد.');
    } catch {
      showToast('ذخیره تنظیمات در فضای ابری ناموفق بود.');
    }
  };

  const handleDiscoverMarket = async (currentProduct: ProductProfile) => {
    if (aiBusy || !workspace) return;
    setWorkspace({ ...workspace, product: currentProduct });
    await updateWorkspaceSettings(workspace.id, { product: currentProduct });

    if (!currentProduct.name?.trim()) {
      showToast('ابتدا نام کالا یا خدمت خود را وارد و ذخیره کنید.');
      return;
    }

    setAiBusy(true);
    try {
      const res = await api.aiMarket(currentProduct);
      setWorkspace((prev) => (prev ? { ...prev, product: currentProduct, market: res.text } : prev));
      await updateWorkspaceSettings(workspace.id, {
        product: currentProduct,
        market: res.text,
      });
    } catch (err) {
      showError(err);
    } finally {
      setAiBusy(false);
    }
  };

  const handleOpenLead = (id: string) => {
    const found = leads.find((l) => l.id === id);
    if (!found) return;
    setSelectedLead(found);
    setView('lead');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNewLead = () => {
    setSelectedLead(createNewLead());
    setView('lead');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveLead = async (updated: LeadRecord) => {
    if (!workspace || !user) return;
    if (!updated.name) {
      showToast('نام مشتری را وارد کنید.');
      return;
    }
    const isExisting = leads.some((l) => l.id === updated.id);
    try {
      await saveLeadToFirestore(workspace.id, user.uid, updated, isExisting);
      setLeads((prev) =>
        isExisting ? prev.map((l) => (l.id === updated.id ? updated : l)) : [updated, ...prev],
      );
      setSelectedLead(updated);
      showToast('اطلاعات مشتری در فضای ابری ذخیره شد.');
    } catch {
      showToast('ذخیره مشتری انجام نشد.');
    }
  };

  const handleQuickStageChange = async (lead: LeadRecord, nextStage: LeadStage) => {
    if (!workspace || !user || lead.stage === nextStage) return;
    const updated: LeadRecord = { ...lead, stage: nextStage };
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? updated : l)));
    try {
      await saveLeadToFirestore(workspace.id, user.uid, updated, true);
    } catch {
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? lead : l)));
      showToast('تغییر مرحله ذخیره نشد.');
    }
  };

  const handleDeleteLead = async (id: string) => {
    if (!workspace) return;
    try {
      await deleteLeadFromFirestore(workspace.id, id);
      setLeads((prev) => prev.filter((l) => l.id !== id));
      setSelectedLead(null);
      setView('leads');
      showToast('مشتری حذف شد.');
    } catch {
      showToast('حذف مشتری انجام نشد.');
    }
  };

  const handleAnalyzeLead = async (updated: LeadRecord) => {
    if (aiBusy || !workspace || !user) return;
    if (!updated.name) {
      showToast('نام مشتری را وارد کنید.');
      return;
    }
    if (!product.name?.trim()) {
      showToast('ابتدا در بخش کسب‌وکار، محصول یا خدمت خود را تعریف کنید.');
      return;
    }

    const month = todayISO().slice(0, 7);
    const monthUsed = usage[month] || [];
    const quota = PLANS[plan]?.quota ?? 60;
    if (quota > 0 && !monthUsed.includes(updated.id) && monthUsed.length >= quota) {
      showToast('سهمیه تحلیل هوشمند این ماه به پایان رسیده است.');
      return;
    }

    setAiBusy(true);
    const isExisting = leads.some((l) => l.id === updated.id);
    try {
      await saveLeadToFirestore(workspace.id, user.uid, updated, isExisting);
      setLeads((prev) =>
        isExisting ? prev.map((l) => (l.id === updated.id ? updated : l)) : [updated, ...prev],
      );

      const res = await api.aiAnalyzeLead(product, updated);
      const withAi: LeadRecord = {
        ...updated,
        ai: { analysis: res.analysis, message: res.message },
      };
      await saveLeadToFirestore(workspace.id, user.uid, withAi, true);
      setLeads((prev) => prev.map((l) => (l.id === withAi.id ? withAi : l)));
      setSelectedLead(withAi);

      if (!monthUsed.includes(withAi.id)) {
        const nextUsage = {
          ...usage,
          [month]: [...monthUsed, withAi.id],
        };
        setWorkspace((prev) => (prev ? { ...prev, usage: nextUsage } : prev));
        await updateWorkspaceSettings(workspace.id, { usage: nextUsage });
      }
    } catch (err) {
      showError(err);
    } finally {
      setAiBusy(false);
    }
  };

  const handleAskObjection = async (updated: LeadRecord, objection: string) => {
    if (aiBusy || !workspace || !user) return;
    if (!updated.name) {
      showToast('نام مشتری را وارد کنید.');
      return;
    }
    if (!product.name?.trim()) {
      showToast('ابتدا در بخش کسب‌وکار، محصول یا خدمت خود را تعریف کنید.');
      return;
    }
    if (!objection.trim()) {
      showToast('اعتراض یا سؤال مشتری را بنویسید.');
      return;
    }

    setAiBusy(true);
    try {
      const res = await api.aiObjection(product, updated, objection.trim());
      const withReply: LeadRecord = { ...updated, reply: res.text };
      const isExisting = leads.some((l) => l.id === withReply.id);
      await saveLeadToFirestore(workspace.id, user.uid, withReply, isExisting);
      setLeads((prev) =>
        isExisting ? prev.map((l) => (l.id === withReply.id ? withReply : l)) : [withReply, ...prev],
      );
      setSelectedLead(withReply);
    } catch (err) {
      showError(err);
    } finally {
      setAiBusy(false);
    }
  };

  const handleDiscoverSearch = async (category: DiscoverCategory, city: string) => {
    if (searching) return;
    setLastCategory(category);
    setLastCity(city);
    setSearching(true);
    setFoundPlaces([]);
    try {
      const res = await api.discoverLeads(category, city);
      setFoundPlaces(res.results);
      if (res.results.length === 0) {
        showToast('کسب‌وکاری با شماره تلفن ثبت‌شده در این شهر پیدا نشد.');
      }
    } catch (err) {
      showError(err);
    } finally {
      setSearching(false);
    }
  };

  const handleAddDiscovered = async (
    places: DiscoveredPlace[],
    category: DiscoverCategory,
    city: string,
  ) => {
    if (!workspace || !user) return;
    const existingPhones = new Set(leads.map((l) => toEnDigits(l.phone)));
    const added: LeadRecord[] = [];

    for (const item of places) {
      if (existingPhones.has(item.phone) || leads.length + added.length >= 2000) continue;
      existingPhones.add(item.phone);
      added.push(
        createNewLead({
          name: item.name,
          phone: item.phone,
          industry: CATS[category],
          city: city.trim(),
          kind: category === 'government' ? 'gov' : 'company',
        }),
      );
    }

    try {
      await Promise.all(added.map((l) => saveLeadToFirestore(workspace.id, user.uid, l, false)));
      setLeads((prev) => [...added, ...prev]);
      setFoundPlaces([]);
      setView('leads');
      showToast(`${formatFaNumber(added.length)} مشتری جدید اضافه شد.`);
    } catch {
      showToast('ذخیره مشتریان جدید ناموفق بود.');
    }
  };

  const handleBulkImport = async (rawText: string) => {
    if (!workspace || !user) return;
    let addedCount = 0;
    let skippedCount = 0;
    const seen = new Set(leads.map((l) => `${normalizeFa(l.name)}|${normalizeFa(l.city)}`));
    const created: LeadRecord[] = [];

    rawText.split('\n').forEach((line) => {
      if (!line.trim()) return;
      const parts = line.split(/\t|,|،/).map((x) => x.trim());
      const [
        name = '',
        industry = '',
        city = '',
        phone = '',
        contact = '',
        family = '',
        ...needRest
      ] = parts;
      const key = `${normalizeFa(name)}|${normalizeFa(city)}`;
      if (!name || seen.has(key) || leads.length + created.length >= 2000) {
        skippedCount++;
        return;
      }
      seen.add(key);
      created.push(
        createNewLead({
          name,
          industry,
          city,
          phone,
          contact,
          family,
          need: needRest.join('، '),
        }),
      );
      addedCount++;
    });

    if (created.length > 0) {
      try {
        await Promise.all(created.map((l) => saveLeadToFirestore(workspace.id, user.uid, l, false)));
        setLeads((prev) => [...created, ...prev]);
        setView('leads');
      } catch {
        showToast('ورود گروهی با خطا مواجه شد.');
        return;
      }
    }

    showToast(
      `${formatFaNumber(addedCount)} مورد وارد شد، ${formatFaNumber(skippedCount)} مورد تکراری یا ناقص رد شد.`,
    );
  };

  const handleSaveTemplate = (nextTpl: string) => {
    if (!workspace) return;
    setWorkspace({ ...workspace, tpl: nextTpl });
    void updateWorkspaceSettings(workspace.id, { tpl: nextTpl });
    showToast('متن پیام ذخیره شد.');
  };

  const handlePersonalizeBatch = async (
    leadsBatch: LeadRecord[],
    channel: CampaignChannel,
  ): Promise<Record<string, string>> => {
    if (!product.name?.trim()) {
      showToast('ابتدا در بخش کسب‌وکار، محصول یا خدمت خود را تعریف کنید.');
      return {};
    }
    setAiBusy(true);
    try {
      const res = await api.aiBatchPersonalize(product, leadsBatch, channel);
      const map: Record<string, string> = {};
      res.items.forEach((it) => {
        if (it.id && it.message) map[it.id] = it.message;
      });
      showToast('پیام‌های اختصاصی برای صف تولید شد.');
      return map;
    } catch (err) {
      showError(err);
      return {};
    } finally {
      setAiBusy(false);
    }
  };

  const getChannelPrefix = (ch: CampaignChannel): string => {
    if (ch === 'whatsapp') return 'واتساپ: ';
    if (ch === 'telegram') return 'تلگرام: ';
    if (ch === 'instagram') return 'اینستاگرام: ';
    return 'پیامک: ';
  };

  const applySentLogToLeads = async (
    items: Array<{ id: string; text: string }>,
    results: Array<{ id: string; status: string }>,
    channel: CampaignChannel,
  ) => {
    if (!workspace || !user) return;
    const day = todayISO();
    const prefix = getChannelPrefix(channel);
    const updates: LeadRecord[] = [];

    for (const r of results) {
      if (r.status !== 'sent' && r.status !== 'unknown') continue;
      const existing = leads.find((l) => l.id === r.id);
      const item = items.find((i) => i.id === r.id);
      if (!existing || !item) continue;

      const noteLabel =
        r.status === 'sent'
          ? prefix + item.text
          : `وضعیت ارسال نامشخص: ${item.text}`;

      const updated: LeadRecord = {
        ...existing,
        stage: 'contacted',
        sentAt: day,
        notes: [{ d: day, t: noteLabel }, ...(existing.notes || [])].slice(0, 100),
      };
      updates.push(updated);
    }

    if (updates.length > 0) {
      await Promise.all(updates.map((u) => saveLeadToFirestore(workspace.id, user.uid, u, true)));
      setLeads((prev) => prev.map((l) => updates.find((u) => u.id === l.id) || l));
    }
  };

  const handleAutoSendSms = async (
    items: Array<{ id: string; text: string }>,
    nextTpl: string,
  ) => {
    if (sending || items.length === 0 || !workspace) return;
    setSending(true);
    try {
      await updateWorkspaceSettings(workspace.id, { tpl: nextTpl });
      const payload = items
        .map((it) => {
          const lead = leads.find((l) => l.id === it.id);
          return lead ? { id: it.id, phone: extractMobile(lead.phone), text: it.text } : null;
        })
        .filter((x): x is { id: string; phone: string; text: string } => Boolean(x && x.phone));

      const res = await api.sendSmsCampaign(payload);
      await applySentLogToLeads(items, res.results, 'sms');
      const countStatus = (s: string) =>
        formatFaNumber(res.results.filter((r) => r.status === s).length);
      showToast(
        `ارسال: ${countStatus('sent')}، ناموفق: ${countStatus('failed')}، نامشخص: ${countStatus('unknown')}، ردشده: ${countStatus('skipped')}`,
      );
    } catch (err) {
      showError(err);
    } finally {
      setSending(false);
    }
  };

  const handleAutoSendWhatsApp = async (
    items: Array<{ id: string; phone: string; text: string }>,
    nextTpl: string,
  ) => {
    if (sending || items.length === 0 || !workspace) return;
    setSending(true);
    try {
      await updateWorkspaceSettings(workspace.id, { tpl: nextTpl });
      const res = await api.sendWhatsAppCampaign(items);
      await applySentLogToLeads(items, res.results, 'whatsapp');
      const countStatus = (s: string) =>
        formatFaNumber(res.results.filter((r) => r.status === s).length);
      showToast(
        `واتساپ ارسال شد: ${countStatus('sent')}، ناموفق: ${countStatus('failed')}، نامشخص: ${countStatus('unknown')}، ردشده: ${countStatus('skipped')}`,
      );
    } catch (err) {
      showError(err);
    } finally {
      setSending(false);
    }
  };

  const handleMarkManualSent = (
    leadId: string,
    sentText: string,
    channel: CampaignChannel,
  ) => {
    if (!workspace || !user) return;
    const target = leads.find((l) => l.id === leadId);
    if (!target) return;
    const today = todayISO();
    const prefix = getChannelPrefix(channel);
    const updated: LeadRecord = {
      ...target,
      sentAt: today,
      stage: 'contacted',
      notes: [{ d: today, t: prefix + sentText }, ...(target.notes || [])].slice(0, 100),
    };
    setLeads((prev) => prev.map((l) => (l.id === leadId ? updated : l)));
    void saveLeadToFirestore(workspace.id, user.uid, updated, true).catch(() =>
      showToast('ذخیره وضعیت ارسال ناموفق بود.'),
    );
  };

  const handleRenameWorkspace = async (name: string) => {
    if (!workspace) return;
    await updateWorkspaceSettings(workspace.id, { name });
    setWorkspace({ ...workspace, name });
    showToast('نام فضای کار تغییر کرد.');
  };

  const handleInviteMember = async (email: string) => {
    if (!workspace || !user) return;
    const inv = await createWorkspaceInvite(workspace, user.uid, email);
    setSentInvites((prev) => [inv, ...prev]);
    showToast(`دعوت‌نامه برای ${email} ثبت شد.`);
  };

  const handleCancelInvite = async (inviteId: string) => {
    await cancelWorkspaceInvite(inviteId);
    setSentInvites((prev) => prev.filter((i) => i.id !== inviteId));
    showToast('دعوت‌نامه لغو شد.');
  };

  const handleAcceptInvite = async (invite: WorkspaceInvite) => {
    if (!user) return;
    await acceptWorkspaceInvite(user, invite);
    await hydrateWorkspace(user);
    setView('home');
    showToast(`به فضای کار ${invite.workspaceName} پیوستید.`);
  };

  const handleRemoveMember = async (memberUid: string) => {
    if (!workspace) return;
    await removeWorkspaceMember(workspace.id, memberUid);
    setMembers((prev) => prev.filter((m) => m.uid !== memberUid));
    showToast('عضو تیم حذف شد.');
  };

  const navSectionForView = (v: AppView): AppView => {
    if (v === 'find' || v === 'import' || v === 'lead') return 'leads';
    return v;
  };

  const activeNav = navSectionForView(view);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f8] dark:bg-[#0d1117]">
        <div className="text-sm text-slate-500 dark:text-slate-400">در حال آماده‌سازی…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f6f8] dark:bg-[#0d1117] px-4 py-10">
        <div className="w-full max-w-md bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-xl font-bold tracking-tight text-[#0b6e63] dark:text-teal-400">
              Visitor Ai
            </span>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'حالت روشن' : 'حالت تیره'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div className="space-y-2">
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              دستیار هوشمند فروش B2B
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-7">
              مدیریت مشتریان بالقوه، کشف خودکار کسب‌وکارها، تقویم پیگیری شمسی، کمپین واتساپ و پیامک، و تحلیل نیاز با هوش مصنوعی در فضای ابری امن.
            </p>
          </div>

          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleSignIn()}
            className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-sm font-semibold transition-colors disabled:opacity-55 cursor-pointer"
          >
            {signingIn ? 'در حال ورود…' : 'ورود با حساب گوگل'}
          </button>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
            <PWAInstallButton onInstalled={() => showToast('Visitor Ai روی دستگاه شما نصب شد.')} />
            <ShareAppButton onNotify={showToast} />
          </div>
        </div>

        {toast && (
          <div
            role="status"
            className="mt-4 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm"
          >
            {toast}
          </div>
        )}
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4f6f8] dark:bg-[#0d1117] text-[#121a23] dark:text-[#eef2f6]">
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161c24] sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setView('home')}
            className="text-lg font-bold tracking-tight text-[#0b6e63] dark:text-teal-400 whitespace-nowrap cursor-pointer"
          >
            Visitor Ai
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = activeNav === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/40 text-[#0b6e63] dark:text-teal-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
          <PWAInstallButton onInstalled={() => showToast('Visitor Ai روی دستگاه شما نصب شد.')} />
          <ShareAppButton onNotify={showToast} />

          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            {dark ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
            <span>{dark ? 'حالت روشن' : 'حالت تیره'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-red-700 dark:hover:text-red-400 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>خروج</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161c24] flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden text-base font-bold text-[#0b6e63] dark:text-teal-400 whitespace-nowrap shrink-0">
              Visitor Ai
            </span>
            <span className="lg:hidden text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {VIEW_TITLES[view]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact onInstalled={() => showToast('Visitor Ai روی دستگاه شما نصب شد.')} />
            <ShareAppButton compact onNotify={showToast} />
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'حالت روشن' : 'حالت تیره'}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="خروج"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNewLead}
              className="px-4 py-2 rounded-lg bg-[#0b6e63] hover:bg-[#095a51] dark:bg-teal-400 dark:hover:bg-teal-300 text-white dark:text-[#06201c] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              افزودن مشتری
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {loading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-24 rounded-xl bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-44 rounded-xl bg-white dark:bg-[#161c24] border border-slate-200 dark:border-slate-800 animate-pulse" />
            </div>
          ) : (
            <>
              {view === 'home' && (
                <DashboardView
                  leads={leads}
                  product={product}
                  onNavigate={setView}
                  onOpenLead={handleOpenLead}
                />
              )}
              {view === 'product' && (
                <BusinessProfileView
                  product={product}
                  marketAnalysis={workspace?.market}
                  aiBusy={aiBusy}
                  onSaveProduct={(p) => void handleSaveProduct(p)}
                  onDiscoverMarket={handleDiscoverMarket}
                />
              )}
              {view === 'leads' && (
                <LeadsView
                  leads={leads}
                  product={product}
                  onNavigate={setView}
                  onOpenLead={handleOpenLead}
                  onNewLead={handleNewLead}
                  onQuickStageChange={handleQuickStageChange}
                />
              )}
              {view === 'find' && (
                <DiscoverView
                  searching={searching}
                  results={foundPlaces}
                  lastCity={lastCity}
                  lastCategory={lastCategory}
                  onSearch={handleDiscoverSearch}
                  onAddAll={(places, cat, city) => void handleAddDiscovered(places, cat, city)}
                  onBack={() => setView('leads')}
                />
              )}
              {view === 'import' && (
                <BulkImportView
                  onImportText={(raw) => void handleBulkImport(raw)}
                  onBack={() => setView('leads')}
                />
              )}
              {view === 'lead' && selectedLead && (
                <LeadDetailView
                  lead={selectedLead}
                  isSaved={leads.some((l) => l.id === selectedLead.id)}
                  product={product}
                  aiBusy={aiBusy}
                  onBack={() => setView('leads')}
                  onSaveLead={handleSaveLead}
                  onDeleteLead={handleDeleteLead}
                  onAnalyzeLead={handleAnalyzeLead}
                  onAskObjection={handleAskObjection}
                  onCopySuccess={(ok) =>
                    showToast(
                      ok
                        ? 'پیام در کلیپ‌بورد کپی شد.'
                        : 'کپی خودکار ممکن نشد؛ متن را دستی کپی کنید.',
                    )
                  }
                />
              )}
              {view === 'campaign' && (
                <CampaignView
                  leads={leads}
                  product={product}
                  template={workspace?.tpl}
                  sending={sending}
                  aiBusy={aiBusy}
                  onSaveTemplate={handleSaveTemplate}
                  onAutoSendSms={handleAutoSendSms}
                  onAutoSendWhatsApp={handleAutoSendWhatsApp}
                  onMarkManualSent={handleMarkManualSent}
                  onPersonalizeBatch={handlePersonalizeBatch}
                  onNotify={showToast}
                />
              )}
              {view === 'report' && (
                <ReportView
                  leads={leads}
                  product={product}
                  plan={plan}
                  usage={usage}
                  onSelectPlan={() => showToast('برای تغییر پلن با پشتیبانی تماس بگیرید.')}
                />
              )}
              {view === 'team' && workspace && (
                <TeamView
                  workspace={workspace}
                  role={role}
                  currentUid={user.uid}
                  members={members}
                  sentInvites={sentInvites}
                  incomingInvites={incomingInvites}
                  onRenameWorkspace={handleRenameWorkspace}
                  onInviteMember={handleInviteMember}
                  onCancelInvite={handleCancelInvite}
                  onAcceptInvite={handleAcceptInvite}
                  onRemoveMember={handleRemoveMember}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 inset-x-4 max-w-md mx-auto z-40 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium shadow-lg text-center"
        >
          {toast}
        </div>
      )}

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white dark:bg-[#161c24] border-t border-slate-200 dark:border-slate-800 flex items-center">
        {NAV_ITEMS.map(({ key, label }) => {
          const active = activeNav === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`flex-1 h-full text-[11px] sm:text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'text-[#0b6e63] dark:text-teal-400 font-semibold'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <VisitorAiApp />
    </ErrorBoundary>
  );
}
