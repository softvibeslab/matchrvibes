export const colors = {
  primary: '#0F172A',
  primaryLight: '#1E293B',
  primaryDark: '#020617',
  secondary: '#10B981',
  secondaryLight: '#34D399',
  secondaryDark: '#047857',
  accent: '#D4AF37',
  accentLight: '#FCD34D',
  accentDark: '#B45309',
  background: '#F8FAFC',
  card: '#FFFFFF',
  darkSurface: '#0F172A',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textInverse: '#FFFFFF',
  textMuted: '#94A3B8',
  like: '#10B981',
  dislike: '#EF4444',
  superlike: '#3B82F6',
  hotLead: '#F59E0B',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
};

export const fonts = {
  heading: 'Outfit_700Bold',
  headingMedium: 'Outfit_600SemiBold',
  body: 'Manrope_400Regular',
  bodyMedium: 'Manrope_500Medium',
  bodyBold: 'Manrope_700Bold',
  mono: 'SpaceMono-Regular',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  full: 9999,
};

export const shadow = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 8,
  },
  soft: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  strong: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.18,
    shadowRadius: 32,
    elevation: 16,
  },
};

export function urgencyColor(u: string) {
  if (u === 'Alta' || u === 'High' || u === 'Haute' || u === 'Hoch') return '#EF4444';
  if (u === 'Media' || u === 'Medium' || u === 'Moyenne' || u === 'Mittel') return '#F59E0B';
  return '#6366F1';
}

export function scoreColor(score: number) {
  if (score >= 90) return colors.accent;
  if (score >= 80) return colors.secondary;
  if (score >= 70) return '#3B82F6';
  return colors.textMuted;
}
