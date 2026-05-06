import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { colors, fonts, radius, shadow } from '../../src/theme';
import { useI18n } from '../../src/i18n';
import { api } from '../../src/api';
import { Lead } from '../../src/types';

type Tier = 'spotlight' | 'premium' | 'elite';

const ICON: Record<Tier, keyof typeof Ionicons.glyphMap> = {
  spotlight: 'flash',
  premium: 'flame',
  elite: 'star',
};

const COLOR: Record<Tier, string> = {
  spotlight: '#3B82F6',
  premium: '#F59E0B',
  elite: '#D4AF37',
};

const FEATURES: Record<Tier, string[]> = {
  spotlight: ['Top 24 horas', 'x2 visibilidad', 'Badge azul'],
  premium: ['7 días destacado', 'x3.5 visibilidad', 'Badge naranja', 'Prioridad búsqueda'],
  elite: ['30 días en top', 'x6 visibilidad', 'Badge gold', 'Prioridad búsqueda', 'Concierge dedicado'],
};

export default function BoostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useI18n();

  const [lead, setLead] = useState<Lead | null>(null);
  const [plans, setPlans] = useState<any>(null);
  const [selected, setSelected] = useState<Tier>('premium');
  const [activating, setActivating] = useState(false);
  const [activated, setActivated] = useState<any | null>(null);

  useEffect(() => {
    (async () => {
      if (!id) return;
      try {
        const [l, p] = await Promise.all([api.getLead(String(id)), api.getBoostPlans()]);
        setLead(l);
        setPlans(p.plans);
      } catch (e) {
        console.warn(e);
      }
    })();
  }, [id]);

  const activate = async () => {
    if (!lead || activating) return;
    setActivating(true);
    try {
      const res = await api.boostLead(lead.id, selected);
      setActivated(res.boost);
    } catch (e) {
      console.warn(e);
    } finally {
      setActivating(false);
    }
  };

  if (!lead || !plans) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (activated) {
    return (
      <View style={[styles.successWrap, { paddingTop: insets.top }]} testID="boost-success">
        <LinearGradient colors={[colors.primary, colors.primaryDark]} style={StyleSheet.absoluteFill} />
        <TouchableOpacity
          style={[styles.successClose, { top: insets.top + 12 }]}
          onPress={() => router.back()}
          testID="btn-close-boost-success"
        >
          <Ionicons name="close" size={22} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.successContent}>
          <View style={styles.successIcon}>
            <Ionicons name="rocket" size={42} color={colors.accent} />
          </View>
          <Text style={styles.successTitle}>{t('boost_activated')}</Text>
          <Text style={styles.successSubtitle}>
            {plans[selected].label} · {plans[selected].multiplier}x
          </Text>
          <View style={styles.successCard}>
            <Image source={{ uri: lead.headshot }} style={styles.successAvatar} />
            <View style={{ flex: 1 }}>
              <Text style={styles.successLeadName}>{lead.name.split(' ').slice(0, 2).join(' ')}</Text>
              <Text style={styles.successLeadMeta}>
                Score {lead.score}/100 · {lead.desired_zones[0]}
              </Text>
            </View>
            <Ionicons name="checkmark-circle" size={28} color={colors.secondary} />
          </View>
          <Text style={styles.successDemoNote}>
            DEMO · Pago simulado, no se cobró tarjeta.
          </Text>
          <TouchableOpacity
            style={styles.successBtn}
            onPress={() => router.back()}
            testID="btn-boost-done"
          >
            <Text style={styles.successBtnText}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]} testID="boost-screen">
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()} testID="btn-close-boost">
          <Ionicons name="close" size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('boost_lead')}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130 }}>
        {/* Hero pitch */}
        <View style={styles.heroBox}>
          <LinearGradient colors={[colors.primary, colors.primaryLight]} style={StyleSheet.absoluteFill} />
          <View style={styles.heroIcon}>
            <Ionicons name="rocket" size={28} color={colors.accent} />
          </View>
          <Text style={styles.heroTitle}>{t('boost_title')}</Text>
          <Text style={styles.heroSub}>{t('boost_subtitle')}</Text>
          <View style={styles.heroLeadRow}>
            <Image source={{ uri: lead.headshot }} style={styles.heroLeadAvatar} />
            <View>
              <Text style={styles.heroLeadName}>{lead.name.split(' ').slice(0, 2).join(' ')}</Text>
              <Text style={styles.heroLeadMeta}>Score {lead.score}/100</Text>
            </View>
          </View>
        </View>

        <Text style={styles.choose}>{t('boost_choose')}</Text>

        {(['spotlight', 'premium', 'elite'] as Tier[]).map((tier) => {
          const plan = plans[tier];
          const isSel = selected === tier;
          const tag = tier === 'premium' ? t('most_popular') : tier === 'elite' ? t('best_value') : null;
          return (
            <TouchableOpacity
              key={tier}
              style={[styles.planCard, isSel && { borderColor: COLOR[tier], borderWidth: 2 }]}
              onPress={() => setSelected(tier)}
              activeOpacity={0.85}
              testID={`boost-plan-${tier}`}
            >
              {tag && (
                <View style={[styles.planTag, { backgroundColor: COLOR[tier] }]}>
                  <Text style={styles.planTagText}>{tag}</Text>
                </View>
              )}
              <View style={styles.planTop}>
                <View style={[styles.planIcon, { backgroundColor: COLOR[tier] + '15' }]}>
                  <Ionicons name={ICON[tier]} size={22} color={COLOR[tier]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.planLabel}>{t(`${tier}_label`)}</Text>
                  <Text style={styles.planPitch} numberOfLines={2}>
                    {t(`${tier}_pitch`)}
                  </Text>
                </View>
                <View style={styles.planPriceWrap}>
                  <Text style={[styles.planPrice, { color: COLOR[tier] }]}>${plan.price_usd}</Text>
                  <Text style={styles.planPriceUnit}>USD</Text>
                </View>
              </View>
              <View style={styles.planFeatures}>
                {FEATURES[tier].map((f) => (
                  <View key={f} style={styles.featureRow}>
                    <Ionicons name="checkmark-circle" size={14} color={COLOR[tier]} />
                    <Text style={styles.featureText}>{f}</Text>
                  </View>
                ))}
              </View>
              {isSel && (
                <View style={[styles.selectedDot, { backgroundColor: COLOR[tier] }]}>
                  <Ionicons name="checkmark" size={14} color="#FFF" />
                </View>
              )}
            </TouchableOpacity>
          );
        })}

        <View style={styles.demoBox}>
          <Ionicons name="information-circle" size={16} color={colors.accentDark} />
          <Text style={styles.demoText}>
            DEMO · No se procesa pago real. La activación queda registrada en tu workspace.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          style={[styles.activateBtn, { backgroundColor: COLOR[selected] }]}
          onPress={activate}
          disabled={activating}
          testID="btn-activate-boost"
        >
          {activating ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Ionicons name="rocket" size={18} color="#FFF" />
              <Text style={styles.activateBtnText}>
                {t('boost_activate')} · ${plans[selected].price_usd}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  title: { fontFamily: fonts.headingMedium, fontSize: 18, color: colors.primary },

  heroBox: {
    borderRadius: radius.xxl,
    overflow: 'hidden',
    padding: 22,
    marginBottom: 24,
    ...shadow.card,
  },
  heroIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: 'rgba(212,175,55,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  heroTitle: { fontFamily: fonts.heading, fontSize: 22, color: '#FFF', letterSpacing: -0.5 },
  heroSub: { fontFamily: fonts.body, fontSize: 13, color: '#CBD5E1', lineHeight: 19, marginTop: 6 },
  heroLeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  heroLeadAvatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: colors.accent },
  heroLeadName: { fontFamily: fonts.headingMedium, fontSize: 14, color: '#FFF' },
  heroLeadMeta: { fontFamily: fonts.body, fontSize: 11, color: '#94A3B8', marginTop: 1 },

  choose: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: colors.textMuted,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  planCard: {
    backgroundColor: '#FFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
    ...shadow.soft,
  },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planLabel: { fontFamily: fonts.headingMedium, fontSize: 15, color: colors.primary },
  planPitch: { fontFamily: fonts.body, fontSize: 11, color: colors.textSecondary, marginTop: 2, lineHeight: 16 },
  planPriceWrap: { alignItems: 'flex-end' },
  planPrice: { fontFamily: fonts.heading, fontSize: 26, letterSpacing: -1 },
  planPriceUnit: { fontFamily: fonts.body, fontSize: 9, color: colors.textMuted, letterSpacing: 1 },
  planFeatures: { marginTop: 12, gap: 4 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  featureText: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
  planTag: {
    position: 'absolute',
    top: -10,
    right: 14,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
    zIndex: 5,
  },
  planTagText: { fontFamily: fonts.bodyBold, fontSize: 9, color: '#FFF', letterSpacing: 1 },
  selectedDot: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  demoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.accent + '15',
    borderWidth: 1,
    borderColor: colors.accent + '40',
    padding: 12,
    borderRadius: radius.md,
    marginTop: 8,
  },
  demoText: { flex: 1, fontFamily: fonts.body, fontSize: 11, color: colors.primary, lineHeight: 16 },

  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  activateBtn: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.full,
    ...shadow.card,
  },
  activateBtnText: { fontFamily: fonts.bodyBold, fontSize: 15, color: '#FFF', letterSpacing: 0.3 },

  // Success
  successWrap: { flex: 1 },
  successClose: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  successContent: { flex: 1, padding: 30, justifyContent: 'center' },
  successIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(212,175,55,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(212,175,55,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 22,
  },
  successTitle: { fontFamily: fonts.heading, fontSize: 28, color: '#FFF', textAlign: 'center', letterSpacing: -0.6 },
  successSubtitle: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.accent, textAlign: 'center', marginTop: 6 },
  successCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: radius.lg,
    padding: 14,
    marginTop: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  successAvatar: { width: 50, height: 50, borderRadius: 25, borderWidth: 2, borderColor: colors.accent },
  successLeadName: { fontFamily: fonts.headingMedium, fontSize: 16, color: '#FFF' },
  successLeadMeta: { fontFamily: fonts.body, fontSize: 12, color: '#94A3B8', marginTop: 2 },
  successDemoNote: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 18,
    letterSpacing: 0.5,
  },
  successBtn: {
    height: 52,
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  successBtnText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.primary },
});
