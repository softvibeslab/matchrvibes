import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';

import { colors, fonts, radius, shadow, scoreColor, urgencyColor } from '../../src/theme';
import { useI18n, localizeUrgency } from '../../src/i18n';
import { api, formatCurrency } from '../../src/api';
import { DashboardData, Lead } from '../../src/types';

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, lang } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [boosts, setBoosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, b] = await Promise.all([api.getDashboard(), api.getActiveBoosts()]);
      setData(d);
      setBoosts(b.active || []);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  if (loading || !data) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 40 }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const maxChart = Math.max(1, ...data.chart.map((c) => c.count));

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top + 8 }]}
      contentContainerStyle={{ paddingBottom: 140 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      testID="dashboard-screen"
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{t('welcome_broker')}</Text>
          <Text style={styles.title}>{t('dashboard')}</Text>
        </View>
        <TouchableOpacity
          style={styles.resetBtn}
          onPress={async () => {
            await api.resetDemo();
            load();
          }}
          testID="btn-reset-dashboard"
        >
          <Ionicons name="refresh" size={14} color={colors.primary} />
          <Text style={styles.resetBtnText}>{t('reset')}</Text>
        </TouchableOpacity>
      </View>

      {/* Hero stat card */}
      <View style={styles.heroCard}>
        <LinearGradient
          colors={[colors.primary, colors.primaryLight]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroHeader}>
          <Text style={styles.heroLabel}>{t('conversion')}</Text>
          <View style={styles.heroBadge}>
            <Ionicons name="trending-up" size={12} color={colors.secondary} />
            <Text style={styles.heroBadgeText}>Live</Text>
          </View>
        </View>
        <View style={styles.heroValueRow}>
          <Text style={styles.heroValue}>{data.conversion_rate}</Text>
          <Text style={styles.heroUnit}>%</Text>
        </View>
        <View style={styles.heroFooter}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{data.matches_total}</Text>
            <Text style={styles.heroStatLabel}>{t('total_matches')}</Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{data.likes}</Text>
            <Text style={styles.heroStatLabel}>{t('like')}</Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{data.messages_sent}</Text>
            <Text style={styles.heroStatLabel}>{t('messages_sent')}</Text>
          </View>
        </View>
      </View>

      {/* Active Boosts (monetization) */}
      {boosts.length > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.hotTitleRow}>
              <Ionicons name="rocket" size={16} color={colors.accent} />
              <Text style={styles.sectionTitle}>Boosts activos</Text>
            </View>
            <Text style={styles.linkText}>{boosts.length}</Text>
          </View>
          {boosts.slice(0, 3).map((b, i) => {
            const expiresIn = Math.max(0, Math.floor((new Date(b.expires_at).getTime() - Date.now()) / 60000));
            const days = Math.floor(expiresIn / (60 * 24));
            const hours = Math.floor((expiresIn % (60 * 24)) / 60);
            const remaining = days > 0 ? `${days}d ${hours}h` : `${hours}h ${expiresIn % 60}m`;
            const tierColor = b.tier === 'elite' ? colors.accent : b.tier === 'premium' ? '#F59E0B' : '#3B82F6';
            return (
              <TouchableOpacity
                key={b.id || i}
                style={styles.boostRow}
                onPress={() => router.push(`/lead/${b.lead_id}`)}
                testID={`active-boost-${i}`}
              >
                <View style={[styles.boostIcon, { backgroundColor: tierColor + '15' }]}>
                  <Ionicons
                    name={b.tier === 'elite' ? 'star' : b.tier === 'premium' ? 'flame' : 'flash'}
                    size={16}
                    color={tierColor}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.boostTitle}>{b.plan?.label || b.tier}</Text>
                  <Text style={styles.boostMeta}>
                    {b.plan?.multiplier}x · ${b.plan?.price_usd} USD
                  </Text>
                </View>
                <View style={[styles.boostExpiry, { borderColor: tierColor }]}>
                  <Text style={[styles.boostExpiryText, { color: tierColor }]}>{remaining}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Stat Grid */}
      <View style={styles.statGrid}>
        <StatCard
          icon="eye"
          label={t('week_swipes')}
          value={data.week_swipes}
          accent={colors.primary}
        />
        <StatCard
          icon="people"
          label={t('total_leads')}
          value={data.total_leads}
          accent={colors.accent}
        />
        <StatCard
          icon="star"
          label={t('super_like')}
          value={data.superlikes}
          accent={colors.superlike}
        />
        <StatCard
          icon="close-circle"
          label={t('dislike')}
          value={data.dislikes}
          accent={colors.dislike}
        />
      </View>

      {/* Activity chart */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('activity_7d')}</Text>
          <Ionicons name="analytics-outline" size={16} color={colors.textSecondary} />
        </View>
        <View style={styles.chartCard}>
          <View style={styles.chartBars}>
            {data.chart.map((c, i) => {
              const pct = c.count / maxChart;
              const h = 20 + pct * 100;
              return (
                <View key={i} style={styles.chartCol}>
                  <Text style={styles.chartVal}>{c.count}</Text>
                  <LinearGradient
                    colors={[colors.accent, colors.secondary]}
                    style={[styles.chartBar, { height: h }]}
                  />
                  <Text style={styles.chartDay}>{c.day}</Text>
                </View>
              );
            })}
          </View>
        </View>
      </View>

      {/* Hot Leads */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View style={styles.hotTitleRow}>
            <Ionicons name="flame" size={16} color={colors.hotLead} />
            <Text style={styles.sectionTitle}>{t('hot_leads')}</Text>
          </View>
          <TouchableOpacity onPress={() => router.replace('/')} testID="btn-hot-view-all">
            <Text style={styles.linkText}>{t('view_details')}</Text>
          </TouchableOpacity>
        </View>
        {data.hot_leads.map((lead) => (
          <TouchableOpacity
            key={lead.id}
            style={styles.hotRow}
            onPress={() => router.push(`/lead/${lead.id}`)}
            testID={`hot-lead-${lead.id}`}
          >
            <Image source={{ uri: lead.headshot }} style={styles.hotAvatar} />
            <View style={styles.hotBody}>
              <Text style={styles.hotName} numberOfLines={1}>
                {lead.name?.split(' ').slice(0, 2).join(' ')}
              </Text>
              <Text style={styles.hotZone} numberOfLines={1}>
                {lead.desired_zones?.[0]} · {formatCurrency(lead.budget_min || 0)}-{formatCurrency(lead.budget_max || 0)}
              </Text>
            </View>
            <View style={styles.hotRight}>
              <View
                style={[
                  styles.hotUrgency,
                  { backgroundColor: urgencyColor(lead.urgency || 'Media') + '22' },
                ]}
              >
                <Text
                  style={[
                    styles.hotUrgencyText,
                    { color: urgencyColor(lead.urgency || 'Media') },
                  ]}
                >
                  {localizeUrgency(lead.urgency || 'Media', lang)}
                </Text>
              </View>
              <Text style={[styles.hotScore, { color: scoreColor(lead.score || 50) }]}>
                {lead.score}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: accent + '15' }]}>
        <Ionicons name={icon} size={18} color={accent} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  greeting: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted },
  title: { fontFamily: fonts.heading, fontSize: 28, color: colors.primary, letterSpacing: -0.5 },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FFF',
  },
  resetBtnText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.primary },
  heroCard: {
    marginHorizontal: 20,
    marginTop: 8,
    borderRadius: radius.xxl,
    padding: 22,
    overflow: 'hidden',
    ...shadow.card,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  heroLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: '#CBD5E1',
    letterSpacing: 0.5,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16,185,129,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.3)',
  },
  heroBadgeText: {
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    color: colors.secondary,
    letterSpacing: 0.5,
  },
  heroValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  heroValue: {
    fontFamily: fonts.heading,
    fontSize: 56,
    color: '#FFF',
    letterSpacing: -2,
  },
  heroUnit: {
    fontFamily: fonts.heading,
    fontSize: 28,
    color: colors.accent,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  heroStat: { flex: 1 },
  heroStatValue: {
    fontFamily: fonts.heading,
    fontSize: 20,
    color: '#FFF',
    letterSpacing: -0.5,
  },
  heroStatLabel: { fontFamily: fonts.body, fontSize: 11, color: '#94A3B8', marginTop: 2 },
  heroDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },

  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 14,
    marginTop: 12,
    gap: 10,
    justifyContent: 'space-between',
  },
  statCard: {
    width: '48%',
    backgroundColor: '#FFF',
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: { fontFamily: fonts.heading, fontSize: 22, color: colors.primary, letterSpacing: -0.5 },
  statLabel: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted, marginTop: 1 },

  section: { marginTop: 22, paddingHorizontal: 20 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontFamily: fonts.headingMedium, fontSize: 16, color: colors.primary },
  linkText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.textSecondary },
  hotTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },

  chartCard: {
    backgroundColor: '#FFF',
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  chartBars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 150,
  },
  chartCol: { alignItems: 'center', gap: 4, flex: 1 },
  chartVal: { fontFamily: fonts.bodyBold, fontSize: 10, color: colors.textSecondary },
  chartBar: { width: 22, borderRadius: 6, minHeight: 6 },
  chartDay: { fontFamily: fonts.body, fontSize: 10, color: colors.textMuted, marginTop: 4 },

  hotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
    ...shadow.soft,
  },
  hotAvatar: { width: 42, height: 42, borderRadius: 21 },
  hotBody: { flex: 1, marginLeft: 12 },
  hotName: { fontFamily: fonts.headingMedium, fontSize: 14, color: colors.primary },
  hotZone: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  hotRight: { alignItems: 'flex-end', gap: 4 },
  hotUrgency: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  hotUrgencyText: { fontFamily: fonts.bodyBold, fontSize: 10 },
  hotScore: { fontFamily: fonts.bodyBold, fontSize: 16 },

  // Active boosts
  boostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
    gap: 12,
    ...shadow.soft,
  },
  boostIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boostTitle: { fontFamily: fonts.headingMedium, fontSize: 14, color: colors.primary },
  boostMeta: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted, marginTop: 2 },
  boostExpiry: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  boostExpiryText: { fontFamily: fonts.bodyBold, fontSize: 11, letterSpacing: 0.3 },
});
