import type {
  CampaignChannel,
  CampaignSendResult,
  DiscoverCategory,
  DiscoveredPlace,
  LeadRecord,
  ProductProfile,
} from './types';

export class ClientApiError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(75000),
    });
  } catch {
    throw new ClientApiError('network');
  }

  const json = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new ClientApiError(json.error || 'network');
  }
  return json;
}

export const api = {
  discoverLeads: (category: DiscoverCategory, city: string) =>
    request<{ results: DiscoveredPlace[] }>('POST', '/api/discover', { category, city }),

  sendSmsCampaign: (items: Array<{ id: string; phone: string; text: string }>) =>
    request<{ results: CampaignSendResult[] }>('POST', '/api/send', {
      approved: true,
      items,
    }),

  sendWhatsAppCampaign: (items: Array<{ id: string; phone: string; text: string }>) =>
    request<{ results: CampaignSendResult[] }>('POST', '/api/whatsapp/send', {
      approved: true,
      items,
    }),

  aiMarket: (product: ProductProfile) =>
    request<{ text: string }>('POST', '/api/ai', {
      mode: 'market',
      product,
    }),

  aiAnalyzeLead: (product: ProductProfile, lead: LeadRecord) =>
    request<{ analysis: string; message: string }>('POST', '/api/ai', {
      mode: 'analyze',
      product,
      lead,
    }),

  aiObjection: (product: ProductProfile, lead: LeadRecord, objection: string) =>
    request<{ text: string }>('POST', '/api/ai', {
      mode: 'objection',
      product,
      lead,
      objection,
    }),

  aiBatchPersonalize: (
    product: ProductProfile,
    leads: LeadRecord[],
    channel: CampaignChannel,
  ) =>
    request<{ items: Array<{ id: string; message: string }> }>('POST', '/api/ai', {
      mode: 'batch',
      product,
      leads,
      channel,
    }),
};
