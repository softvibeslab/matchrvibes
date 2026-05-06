import Constants from 'expo-constants';
import { Lead, SwipeAction, SwipeResponse, MatchItem, ChatMessage, DashboardData } from './types';

const BASE =
  (process.env.EXPO_PUBLIC_BACKEND_URL as string | undefined) ||
  (Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL as string | undefined) ||
  '';

function url(path: string) {
  return `${BASE}${path}`;
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status}: ${text}`);
  }
  return (await res.json()) as T;
}

export const api = {
  async listLeads(query?: string): Promise<Lead[]> {
    const q = query && query.length ? query : 'exclude_swiped=true';
    const res = await fetch(url(`/api/leads?${q}`));
    return handle<Lead[]>(res);
  },
  async getLead(id: string): Promise<Lead> {
    const res = await fetch(url(`/api/leads/${id}`));
    return handle<Lead>(res);
  },
  async refreshAIAnalysis(leadId: string): Promise<{ ok: boolean; ai: boolean; ai_analysis: Lead['ai_analysis']; error?: string }> {
    const res = await fetch(url(`/api/leads/${leadId}/refresh_ai_analysis`), { method: 'POST' });
    return handle(res);
  },
  async swipe(leadId: string, action: SwipeAction): Promise<SwipeResponse> {
    const res = await fetch(url('/api/swipes'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lead_id: leadId, action }),
    });
    return handle<SwipeResponse>(res);
  },
  async listMatches(): Promise<MatchItem[]> {
    const res = await fetch(url('/api/matches'));
    return handle<MatchItem[]>(res);
  },
  async getMatch(matchId: string): Promise<{ match_id: string; lead: Lead; matched_at: string }> {
    const res = await fetch(url(`/api/matches/${matchId}`));
    return handle(res);
  },
  async getChat(matchId: string): Promise<{ match_id: string; messages: ChatMessage[] }> {
    const res = await fetch(url(`/api/chats/${matchId}`));
    return handle(res);
  },
  async sendMessage(matchId: string, text: string): Promise<{ ok: boolean; message: ChatMessage }> {
    const res = await fetch(url(`/api/chats/${matchId}/messages`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, sender: 'broker' }),
    });
    return handle(res);
  },
  async getSuggestions(matchId: string): Promise<{ suggestions: string[]; ai?: boolean }> {
    const res = await fetch(url(`/api/chats/${matchId}/suggestions`));
    return handle(res);
  },
  async getDashboard(): Promise<DashboardData> {
    const res = await fetch(url('/api/dashboard'));
    return handle<DashboardData>(res);
  },
  async resetDemo(): Promise<{ ok: boolean }> {
    const res = await fetch(url('/api/reset'), { method: 'POST' });
    return handle(res);
  },
  async seed(): Promise<{ seeded: number }> {
    const res = await fetch(url('/api/seed'), { method: 'POST' });
    return handle(res);
  },
  // Boost
  async getBoostPlans(): Promise<{ plans: Record<string, { label: string; price_usd: number; duration_hours: number; multiplier: number }> }> {
    const res = await fetch(url('/api/boost/plans'));
    return handle(res);
  },
  async boostLead(leadId: string, tier: 'spotlight' | 'premium' | 'elite'): Promise<{ ok: boolean; boost: any }> {
    const res = await fetch(url(`/api/leads/${leadId}/boost`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier }),
    });
    return handle(res);
  },
  async getActiveBoosts(): Promise<{ active: any[] }> {
    const res = await fetch(url('/api/boost/active'));
    return handle(res);
  },
  // Notifications
  async getHotLeadNotifications(): Promise<{ notifications: any[]; count: number }> {
    const res = await fetch(url('/api/notifications/hot_leads?min_score=90'));
    return handle(res);
  },
  async dismissNotification(leadId: string): Promise<{ ok: boolean }> {
    const res = await fetch(url('/api/notifications/dismiss'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lead_id: leadId }),
    });
    return handle(res);
  },
  async registerPushToken(token: string, platform: 'ios' | 'android' | 'web'): Promise<{ ok: boolean }> {
    const res = await fetch(url('/api/notifications/register_push'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, platform }),
    });
    return handle(res);
  },
};

export function formatCurrency(n: number): string {
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `$${m.toFixed(m >= 10 ? 0 : 1)}M`;
  }
  if (n >= 1_000) {
    return `$${Math.round(n / 1_000)}K`;
  }
  return `$${n}`;
}

export function timeAgo(iso?: string | null, locale: 'es' | 'en' | 'fr' | 'de' = 'es'): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  const diffMs = Date.now() - then;
  const m = Math.floor(diffMs / 60000);
  if (m < 1) {
    return { es: 'ahora', en: 'just now', fr: "à l'instant", de: 'gerade eben' }[locale];
  }
  if (m < 60) {
    return { es: `hace ${m}m`, en: `${m}m ago`, fr: `il y a ${m}m`, de: `vor ${m}m` }[locale];
  }
  const h = Math.floor(m / 60);
  if (h < 24) {
    return { es: `hace ${h}h`, en: `${h}h ago`, fr: `il y a ${h}h`, de: `vor ${h}h` }[locale];
  }
  const d = Math.floor(h / 24);
  return { es: `hace ${d}d`, en: `${d}d ago`, fr: `il y a ${d}j`, de: `vor ${d}T` }[locale];
}
