export type BusinessTypeKey =
  | 'goods'
  | 'law'
  | 'acc'
  | 'svc'
  | 'agency'
  | 'guild'
  | 'other';

export type LeadStage = 'new' | 'contacted' | 'talk' | 'won' | 'lost';

export type LeadKind = 'company' | 'gov' | 'shop' | 'person';

export type LeadSize = 'small' | 'mid' | 'large';

export type MemberRole = 'owner' | 'sales';

export type CampaignChannel = 'whatsapp' | 'sms' | 'telegram' | 'instagram';

export type DiscoverCategory =
  | 'supermarket'
  | 'restaurant'
  | 'clinic'
  | 'lawyer'
  | 'accountant'
  | 'company'
  | 'government'
  | 'hardware'
  | 'car_repair'
  | 'hotel';

export type AppView =
  | 'home'
  | 'campaign'
  | 'product'
  | 'leads'
  | 'find'
  | 'import'
  | 'lead'
  | 'report'
  | 'team';

export interface ProductProfile {
  type?: BusinessTypeKey;
  name?: string;
  desc?: string;
  price?: string;
  capacity?: string;
  terms?: string;
  industries?: string;
  cities?: string;
}

export interface LeadNote {
  d: string;
  t: string;
}

export interface LeadAI {
  analysis: string;
  message: string;
}

export interface LeadRecord {
  id: string;
  workspaceId?: string;
  ownerId?: string;
  name: string;
  kind?: LeadKind;
  industry: string;
  city: string;
  contact: string;
  family?: string;
  phone: string;
  telegram?: string;
  instagram?: string;
  need: string;
  size: LeadSize;
  stage: LeadStage;
  follow: string;
  amount: number;
  end?: string;
  optout?: boolean;
  sentAt?: string;
  notes: LeadNote[];
  ai?: LeadAI;
  reply?: string;
}

export interface WorkspaceDoc {
  id: string;
  ownerId: string;
  name: string;
  plan: number;
  product?: ProductProfile;
  market?: string;
  tpl?: string;
  usage?: Record<string, string[]>;
}

export interface WorkspaceMember {
  uid: string;
  email?: string;
  displayName?: string;
  role: MemberRole;
}

export interface WorkspaceInvite {
  id: string;
  workspaceId: string;
  workspaceName: string;
  email: string;
  role: 'sales';
  createdBy: string;
}

export interface SettingsRecord {
  product?: ProductProfile;
  market?: string;
  tpl?: string;
}

export interface AppStateResponse {
  records: Record<string, SettingsRecord | LeadRecord>;
  plan: number;
  usage: Record<string, string[]>;
}

export interface DiscoveredPlace {
  name: string;
  phone: string;
  mobile: boolean;
}

export interface CampaignSendResult {
  id: string;
  status: 'sent' | 'failed' | 'unknown' | 'skipped' | 'cap';
}

export interface ScoreResult {
  score: number;
  reasons: string[];
}
