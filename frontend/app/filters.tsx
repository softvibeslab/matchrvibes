import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { colors, fonts, radius, shadow } from '../src/theme';
import { useI18n } from '../src/i18n';
import { useFilters } from '../src/filterStore';

const PROPERTY_TYPES = ['Casa', 'Departamento', 'Penthouse', 'Estudio'];
const URGENCIES = ['Alta', 'Media', 'Baja'];
const ZONES = [
  'Polanco', 'Condesa', 'Roma Norte', 'Del Valle', 'Santa Fe',
  'Interlomas', 'Coyoacán', 'San Ángel', 'Lomas de Chapultepec',
  'Bosques', 'Narvarte', 'Tecamachalco',
];
const SOURCES = ['Referral', 'Facebook Ads', 'Website', 'Instagram', 'LinkedIn', 'Google Ads'];
const BUDGETS = [
  { label: '< $1.5M', min: 0, max: 1_500_000 },
  { label: '$1.5M - $3M', min: 1_500_000, max: 3_000_000 },
  { label: '$3M - $6M', min: 3_000_000, max: 6_000_000 },
  { label: '$6M - $12M', min: 6_000_000, max: 12_000_000 },
  { label: '$12M+', min: 12_000_000, max: 100_000_000 },
];

function findBudgetIdx(min?: number, max?: number) {
  if (min == null && max == null) return null;
  const i = BUDGETS.findIndex((b) => b.min === min && b.max === max);
  return i >= 0 ? i : null;
}

export default function FiltersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useI18n();
  const { filters, setFilters, reset, hasActive } = useFilters();

  const [budgetIdx, setBudgetIdx] = useState<number | null>(
    findBudgetIdx(filters.budget_min, filters.budget_max)
  );
  const [propTypes, setPropTypes] = useState<string[]>(filters.property_types || []);
  const [urgencies, setUrgencies] = useState<string[]>(filters.urgencies || []);
  const [zones, setZones] = useState<string[]>(filters.zones || []);
  const [sources, setSources] = useState<string[]>(filters.sources || []);
  const [minScore, setMinScore] = useState<number | null>(filters.min_score ?? null);

  const togglePropType = (p: string) =>
    setPropTypes((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  const toggleUrgency = (u: string) =>
    setUrgencies((prev) => (prev.includes(u) ? prev.filter((x) => x !== u) : [...prev, u]));
  const toggleZone = (z: string) =>
    setZones((prev) => (prev.includes(z) ? prev.filter((x) => x !== z) : [...prev, z]));
  const toggleSource = (s: string) =>
    setSources((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  const resetAll = () => {
    setBudgetIdx(null);
    setPropTypes([]);
    setUrgencies([]);
    setZones([]);
    setSources([]);
    setMinScore(null);
    reset();
  };

  const apply = () => {
    setFilters({
      budget_min: budgetIdx != null ? BUDGETS[budgetIdx].min : undefined,
      budget_max: budgetIdx != null ? BUDGETS[budgetIdx].max : undefined,
      property_types: propTypes.length ? propTypes : undefined,
      urgencies: urgencies.length ? urgencies : undefined,
      zones: zones.length ? zones : undefined,
      sources: sources.length ? sources : undefined,
      min_score: minScore != null ? minScore : undefined,
    });
    router.back();
  };

  const localCount = [
    budgetIdx != null,
    propTypes.length > 0,
    urgencies.length > 0,
    zones.length > 0,
    sources.length > 0,
    minScore != null,
  ].filter(Boolean).length;

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]} testID="filters-screen">
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()} testID="btn-close-filters">
          <Ionicons name="close" size={22} color={colors.primary} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title}>{t('filters')}</Text>
          {localCount > 0 && (
            <Text style={styles.activeCount} testID="filters-active-count">
              {localCount} {t('filters_active').toLowerCase()}
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={resetAll} testID="btn-reset-filters">
          <Text style={styles.resetText}>{t('reset')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130 }}>
        <Section title={t('budget_range')}>
          <View style={styles.chipWrap}>
            {BUDGETS.map((b, i) => (
              <Pill
                key={b.label}
                active={budgetIdx === i}
                label={b.label}
                onPress={() => setBudgetIdx(budgetIdx === i ? null : i)}
                testID={`filter-budget-${i}`}
              />
            ))}
          </View>
        </Section>

        <Section title={t('property_type')}>
          <View style={styles.chipWrap}>
            {PROPERTY_TYPES.map((p) => (
              <Pill
                key={p}
                active={propTypes.includes(p)}
                label={p}
                onPress={() => togglePropType(p)}
                testID={`filter-type-${p}`}
              />
            ))}
          </View>
        </Section>

        <Section title={t('urgency')}>
          <View style={styles.chipWrap}>
            {URGENCIES.map((u) => (
              <Pill
                key={u}
                active={urgencies.includes(u)}
                label={u}
                onPress={() => toggleUrgency(u)}
                testID={`filter-urgency-${u}`}
              />
            ))}
          </View>
        </Section>

        <Section title={t('zones')}>
          <View style={styles.chipWrap}>
            {ZONES.map((z) => (
              <Pill
                key={z}
                active={zones.includes(z)}
                label={z}
                onPress={() => toggleZone(z)}
                testID={`filter-zone-${z}`}
              />
            ))}
          </View>
        </Section>

        <Section title={t('source')}>
          <View style={styles.chipWrap}>
            {SOURCES.map((s) => (
              <Pill
                key={s}
                active={sources.includes(s)}
                label={s}
                onPress={() => toggleSource(s)}
                testID={`filter-source-${s}`}
              />
            ))}
          </View>
        </Section>

        <Section title={`${t('min_score')}${minScore != null ? `: ${minScore}+` : ''}`}>
          <View style={styles.scoreSelector}>
            {[50, 60, 70, 80, 90].map((s) => (
              <TouchableOpacity
                key={s}
                style={[
                  styles.scoreTile,
                  minScore === s && { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
                onPress={() => setMinScore(minScore === s ? null : s)}
                testID={`filter-score-${s}`}
              >
                <Text style={[styles.scoreTileText, minScore === s && { color: '#FFF' }]}>
                  {s}+
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Section>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]}>
        <TouchableOpacity style={styles.applyBtn} onPress={apply} testID="btn-apply-filters">
          <Text style={styles.applyBtnText}>{t('apply')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Pill({
  active,
  label,
  onPress,
  testID,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <TouchableOpacity
      style={[styles.pill, active && styles.pillActive]}
      onPress={onPress}
      activeOpacity={0.75}
      testID={testID}
    >
      {active && <Ionicons name="checkmark" size={13} color="#FFF" style={{ marginRight: 4 }} />}
      <Text style={[styles.pillText, active && { color: '#FFF' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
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
  headerCenter: { alignItems: 'center', flex: 1 },
  title: { fontFamily: fonts.headingMedium, fontSize: 18, color: colors.primary },
  activeCount: { fontFamily: fonts.bodyMedium, fontSize: 11, color: colors.accent, marginTop: 2 },
  resetText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.textSecondary },
  section: { marginBottom: 24 },
  sectionTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.textMuted,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  pillText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.primary },
  scoreSelector: { flexDirection: 'row', gap: 8 },
  scoreTile: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  scoreTileText: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.primary },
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
  applyBtn: {
    height: 52,
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  applyBtnText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.primary },
});
