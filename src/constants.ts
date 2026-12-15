import type {
  BusinessTypeKey,
  DiscoverCategory,
  LeadKind,
  LeadRecord,
  LeadSize,
  LeadStage,
  ProductProfile,
  ScoreResult,
} from './types';

export interface BusinessTypeConfig {
  t: string;
  n: string;
  d: string;
  p: string;
  c: string;
  i: string;
  w: string;
  rule: string;
}

export const TYPES: Record<BusinessTypeKey, BusinessTypeConfig> = {
  goods: {
    t: 'تولیدی و پخش کالا',
    n: 'نام محصول',
    d: 'مزایا و مشخصات',
    p: 'قیمت',
    c: 'ظرفیت تأمین',
    i: 'سوپرمارکت، رستوران',
    w: 'سفارش',
    rule: '',
  },
  law: {
    t: 'وکیل و دفتر حقوقی',
    n: 'خدمت حقوقی (مثلاً مشاوره قرارداد شرکتی)',
    d: 'تخصص و سوابق واقعی',
    p: 'حق‌الوکاله یا تعرفه مشاوره',
    c: 'ظرفیت پذیرش پرونده',
    i: 'پیمانکاری، بازرگانی، استارتاپ',
    w: 'قرارداد',
    rule: 'نتیجه پرونده را تضمین نکن، لحن رسمی و غیرتبلیغاتی داشته باش و محرمانگی و شأن حرفه وکالت را رعایت کن.',
  },
  acc: {
    t: 'حسابدار و مؤسسه حسابداری',
    n: 'خدمت (مثلاً حسابداری ماهانه و مالیاتی)',
    d: 'تخصص و دامنه خدمات',
    p: 'تعرفه ماهانه یا پروژه‌ای',
    c: 'تعداد شرکت قابل پذیرش',
    i: 'تولیدی، بازرگانی، پیمانکاری',
    w: 'قرارداد',
    rule: 'وعده کاهش غیرقانونی مالیات یا نتیجه قطعی نده.',
  },
  svc: {
    t: 'شرکت خدماتی با قرارداد سازمانی',
    n: 'خدمت (مثلاً پشتیبانی شبکه، نظافت، تأمین نیرو)',
    d: 'دامنه خدمات و سطح تعهد',
    p: 'مبلغ یا تعرفه قرارداد',
    c: 'ظرفیت اجرا',
    i: 'اداره، بیمارستان، مجتمع',
    w: 'قرارداد',
    rule: '',
  },
  agency: {
    t: 'مشاور، آژانس و فریلنسر',
    n: 'خدمت',
    d: 'تخصص و نمونه‌کار واقعی',
    p: 'تعرفه',
    c: 'ظرفیت پروژه',
    i: 'فروشگاه اینترنتی، کلینیک',
    w: 'قرارداد',
    rule: '',
  },
  guild: {
    t: 'اصناف، فروشگاه و تعمیرات',
    n: 'کالا یا خدمت',
    d: 'مزیت‌ها',
    p: 'قیمت یا اجرت',
    c: 'توان تأمین و محدوده سرویس',
    i: 'مجتمع مسکونی، رستوران، شرکت',
    w: 'سفارش',
    rule: '',
  },
  other: {
    t: 'سایر مشاغل',
    n: 'کالا یا خدمت',
    d: 'توضیح و مزیت‌ها',
    p: 'قیمت یا تعرفه',
    c: 'ظرفیت',
    i: 'گروه مشتری هدف',
    w: 'قرارداد',
    rule: 'برای حرفه‌های پزشکی و تنظیم‌شده ادعای درمان یا تضمین نتیجه نکن.',
  },
};

export function getBusinessConfig(type?: BusinessTypeKey): BusinessTypeConfig {
  return TYPES[type || 'goods'] || TYPES.goods;
}

export function getStages(type?: BusinessTypeKey): Record<LeadStage, string> {
  const wonWord = getBusinessConfig(type).w;
  return {
    new: 'جدید',
    contacted: 'تماس گرفته شد',
    talk: 'مذاکره',
    won: `${wonWord} بسته شد`,
    lost: 'ناموفق',
  };
}

export const KINDS: Record<LeadKind, string> = {
  company: 'شرکت خصوصی',
  gov: 'اداره و سازمان دولتی',
  shop: 'صنف و فروشگاه',
  person: 'شخص',
};

export const SIZES: Record<LeadSize, string> = {
  small: 'کوچک',
  mid: 'متوسط',
  large: 'بزرگ',
};

export const CATS: Record<DiscoverCategory, string> = {
  supermarket: 'سوپرمارکت',
  restaurant: 'رستوران',
  clinic: 'درمانگاه',
  lawyer: 'دفتر وکالت',
  accountant: 'حسابداری',
  company: 'شرکت',
  government: 'اداره دولتی',
  hardware: 'ابزارفروشی',
  car_repair: 'تعمیرگاه خودرو',
  hotel: 'هتل',
};

export interface PlanTier {
  name: string;
  priceLabel: string;
  quota: number;
  audience: string;
}

export const PLANS: PlanTier[] = [
  { name: 'شروع', priceLabel: '۲٫۹ میلیون تومان / ماه', quota: 60, audience: 'برای تیم‌های کوچک و شروع فروش' },
  { name: 'رشد', priceLabel: '۵٫۹ میلیون تومان / ماه', quota: 120, audience: 'برای واحدهای فروش در حال توسعه' },
  { name: 'حرفه‌ای', priceLabel: '۱۱٫۹ میلیون تومان / ماه', quota: 250, audience: 'برای شرکت‌های فعال و پرتراکنش' },
  { name: 'سازمانی', priceLabel: 'توافقی', quota: 0, audience: 'برای سازمان‌ها با نیاز اختصاصی' },
];

export const DEFAULT_TEMPLATE =
  'سلام {نام} {نام‌خانوادگی}، برای همکاری با {شرکت} پیام می‌دهم. فرصت گفت‌وگوی کوتاهی دارید؟';

export const SMS_DAILY_CAP = 30;
export const OPT_OUT_LINE = 'لغو: ۱۱';

export const ERROR_MESSAGES: Record<string, string> = {
  rate_limited: 'تعداد درخواست‌ها زیاد است. کمی بعد دوباره امتحان کنید.',
  quota: 'سهمیه تحلیل هوشمند این ماه تمام شده است.',
  ai_not_configured: 'کلید هوش مصنوعی روی سرور تنظیم نشده است.',
  ai_failed: 'سرویس هوش مصنوعی پاسخ نداد. دوباره امتحان کنید.',
  panel_not_configured: 'درگاه ارسال خودکار پیامک روی سرور تنظیم نشده است؛ از ارسال با سیم‌کارت (ایرانسل / همراه اول) استفاده کنید.',
  whatsapp_not_configured: 'درگاه یا API واتساپ روی سرور تنظیم نشده است؛ از ارسال مستقیم با واتساپ متصل استفاده کنید.',
  search_failed: 'منبع جست‌وجوی OpenStreetMap پاسخ نداد. دوباره امتحان کنید.',
  bad_search: 'نام صنف و شهر (حداقل ۲ حرف معتبر) را درست وارد کنید.',
  record_limit: 'به سقف مجاز تعداد رکورد رسیده‌اید.',
  bad_prompt: 'متن ورودی نامعتبر یا بیش از حد طولانی است.',
  no_lead: 'مشتری انتخاب‌شده یافت نشد. ابتدا مشتری را ذخیره کنید.',
  not_approved: 'تأیید ارسال یا فهرست مخاطبان معتبر نیست.',
  bad_item: 'متن پیام یکی از مخاطبان نامعتبر است.',
  network: 'خطا در ارتباط با سرور. دوباره امتحان کنید.',
};

export function toEnDigits(value: unknown): string {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function formatFaNumber(n: number | string | undefined): string {
  return Number(n || 0).toLocaleString('fa-IR');
}

export function parseNumberInput(value: unknown): number {
  return Math.max(0, Number(toEnDigits(value).replace(/[^\d.]/g, '')) || 0);
}

export function todayISO(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function toJalali(isoDate?: string): string {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('fa-IR');
}

export function normalizeFa(value: unknown): string {
  return String(value || '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .trim()
    .toLowerCase();
}

export function splitCsvTerms(value: unknown): string[] {
  return normalizeFa(value)
    .split(/[،,]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function extractMobile(value: unknown): string {
  const cleaned = toEnDigits(value)
    .replace(/[^\d+]/g, '')
    .replace(/^(\+98|0098)/, '0');
  return /^09\d{9}$/.test(cleaned) ? cleaned : '';
}

export function toWhatsAppPhone(value: unknown): string {
  const mob = extractMobile(value);
  return mob ? `98${mob.slice(1)}` : '';
}

export type IranCarrier = 'mci' | 'irancell' | 'rightel' | 'other';

export function detectIranCarrier(phone: unknown): IranCarrier {
  const mob = extractMobile(phone);
  if (!mob) return 'other';
  const p3 = mob.slice(0, 3);
  const p4 = mob.slice(0, 4);
  if (p3 === '091' || p3 === '099') return 'mci'; // همراه اول
  if (p3 === '093' || p3 === '090') return 'irancell'; // ایرانسل
  if (p4 === '0920' || p4 === '0921' || p4 === '0922' || p4 === '0923') return 'rightel';
  return 'other';
}

export const CARRIER_LABELS: Record<IranCarrier, string> = {
  irancell: 'ایرانسل',
  mci: 'همراه اول',
  rightel: 'رایتل',
  other: 'سایر',
};

export function cleanSocialHandle(value: unknown, platform: 'telegram' | 'instagram'): string {
  let s = String(value ?? '').trim();
  if (!s) return '';
  if (platform === 'telegram') {
    s = s.replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '');
  } else {
    s = s.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '');
  }
  s = s.replace(/^@+/, '').split(/[/?#\s]/)[0] || '';
  return /^[a-zA-Z0-9._]{2,64}$/.test(s) ? s : '';
}

export function toTelegramUrl(lead: Pick<LeadRecord, 'telegram' | 'phone'>): string {
  const handle = cleanSocialHandle(lead.telegram, 'telegram');
  if (handle) return `https://t.me/${handle}`;
  const wa = toWhatsAppPhone(lead.phone);
  return wa ? `https://t.me/+${wa}` : '';
}

export function toInstagramUrl(lead: Pick<LeadRecord, 'instagram'>): string {
  const handle = cleanSocialHandle(lead.instagram, 'instagram');
  return handle ? `https://instagram.com/${handle}` : '';
}

export function scoreLead(lead: LeadRecord, product: ProductProfile): ScoreResult {
  const hasMatch = (targets: string | undefined, value: string | undefined) =>
    splitCsvTerms(targets).some((term) => normalizeFa(value).includes(term));

  let score = 0;
  const reasons: string[] = [];

  if (hasMatch(product.industries, lead.industry)) {
    score += 35;
    reasons.push('صنف هدف');
  }
  if (hasMatch(product.cities, lead.city)) {
    score += 20;
    reasons.push('شهر هدف');
  }
  if (toEnDigits(lead.phone).replace(/\D/g, '').length >= 8) {
    score += 20;
    reasons.push('شماره تماس');
  }
  if (lead.need?.trim()) {
    score += 15;
    reasons.push('نیاز مشخص');
  }
  if (lead.size === 'large') {
    score += 10;
    reasons.push('مشتری بزرگ');
  } else if (lead.size === 'mid') {
    score += 5;
  }

  return { score, reasons };
}

export function renderSmsText(lead: LeadRecord, template?: string): string {
  const base = template?.trim() ? template : DEFAULT_TEMPLATE;
  const contactName = lead.contact || (lead.family ? '' : 'مدیر محترم');
  const composed = base
    .replaceAll('{نام}', contactName)
    .replaceAll('{نام‌خانوادگی}', lead.family || '')
    .replaceAll('{شرکت}', lead.name || '')
    .replace(/ {2,}/g, ' ')
    .replace(/ ([،,.])/g, '$1')
    .trim();
  return composed.includes(OPT_OUT_LINE) ? composed : `${composed}\n${OPT_OUT_LINE}`;
}

export function createNewLead(partial: Partial<LeadRecord> = {}): LeadRecord {
  return {
    id: `L${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    kind: 'company',
    industry: '',
    city: '',
    contact: '',
    family: '',
    phone: '',
    need: '',
    size: 'mid',
    stage: 'new',
    follow: '',
    amount: 0,
    end: '',
    optout: false,
    notes: [],
    ...partial,
  };
}
