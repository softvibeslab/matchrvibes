export type Urgency = 'Alta' | 'Media' | 'Baja';

export type AIAnalysis = {
  executive_summary: string;
  strengths: string[];
  objections: string[];
  recommendations: string[];
  intent_level: number;
};

export type Lead = {
  id: string;
  name: string;
  age: number;
  headshot: string;
  property_photos: string[];
  budget_min: number;
  budget_max: number;
  location: string;
  desired_zones: string[];
  property_type: string;
  timeline: string;
  score: number;
  urgency: Urgency;
  source: string;
  bio: string;
  ai_analysis: AIAnalysis;
};

export type SwipeAction = 'like' | 'dislike' | 'superlike';

export type SwipeResponse = {
  matched: boolean;
  match_id?: string | null;
  lead_id: string;
};

export type MatchItem = {
  match_id: string;
  matched_at: string;
  action: string;
  lead: Lead;
  last_message?: string | null;
  last_message_at?: string | null;
  unread_count: number;
};

export type ChatMessage = {
  id: string;
  match_id: string;
  sender: 'broker' | 'lead';
  text: string;
  timestamp: string;
};

export type DashboardData = {
  total_leads: number;
  swipes_total: number;
  week_swipes: number;
  likes: number;
  superlikes: number;
  dislikes: number;
  matches_total: number;
  messages_sent: number;
  conversion_rate: number;
  hot_leads: Partial<Lead>[];
  chart: { day: string; count: number }[];
};
