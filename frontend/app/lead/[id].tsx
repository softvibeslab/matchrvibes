import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  FlatList,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { colors, fonts, radius, shadow, scoreColor, urgencyColor } from '../../src/theme';
import { useI18n, localizeUrgency, localizePropertyType } from '../../src/i18n';
import { api, formatCurrency } from '../../src/api';
import { Lead } from '../../src/types';

const { width } = Dimensions.get('window');
const GALLERY_H = 420;

export default function LeadDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, lang } = useI18n();
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePhoto, setActivePhoto] = useState(0);
  const [saved, setSaved] = useState(false);
  const [liking, setLiking] = useState(false);
  const [matched, setMatched] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [aiLive, setAiLive] = useState(false);

  useEffect(() => {
    (async () => {
      if (!id) return;
      try {
        const data = await api.getLead(String(id));
        setLead(data);
      } catch (e) {
        console.warn(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const regenerateAI = async () => {
    if (!lead || regenerating) return;
    setRegenerating(true);
    try {
      const res = await api.refreshAIAnalysis(lead.id);
      if (res.ok && res.ai) {
        setLead({ ...lead, ai_analysis: res.ai_analysis });
        setAiLive(true);
      }
    } catch (e) {
      console.warn(e);
    } finally {
      setRegenerating(false);
    }
  };

  const handleLike = async () => {
    if (!lead || liking) return;
    setLiking(true);
    try {
      const res = await api.swipe(lead.id, 'like');
      if (res.matched && res.match_id) {
        setMatched(res.match_id);
      } else {
        router.back();
      }
    } catch (e) {
      console.warn(e);
    } finally {
      setLiking(false);
    }
  };

  if (loading || !lead) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const photos = [lead.headshot, ...lead.property_photos];

  return (
    <View style={styles.container} testID="lead-detail-screen">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        {/* Gallery */}
        <View style={styles.galleryWrap}>
          <FlatList
            data={photos}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(_, i) => String(i)}
            onMomentumScrollEnd={(e) => {
              const i = Math.round(e.nativeEvent.contentOffset.x / width);
              setActivePhoto(i);
            }}
            renderItem={({ item }) => (
              <Image source={{ uri: item }} style={{ width, height: GALLERY_H }} />
            )}
          />
          <LinearGradient
            colors={['rgba(15,23,42,0.85)', 'transparent', 'transparent', 'rgba(15,23,42,0.55)']}
            locations={[0, 0.2, 0.7, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          {/* Header controls */}
          <View style={[styles.galleryHeader, { top: insets.top + 10 }]}>
            <TouchableOpacity
              style={styles.roundBtn}
              onPress={() => router.back()}
              testID="btn-close-detail"
            >
              <Ionicons name="chevron-back" size={22} color="#FFF" />
            </TouchableOpacity>
            <View style={styles.photoDots}>
              {photos.map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.photoDot,
                    i === activePhoto && { backgroundColor: colors.accent, width: 20 },
                  ]}
                />
              ))}
            </View>
            <TouchableOpacity
              style={[styles.roundBtn, saved && { backgroundColor: colors.accent }]}
              onPress={() => setSaved((s) => !s)}
              testID="btn-save-lead"
            >
              <Ionicons
                name={saved ? 'bookmark' : 'bookmark-outline'}
                size={20}
                color={saved ? colors.primary : '#FFF'}
              />
            </TouchableOpacity>
          </View>

          {/* Score Overlay */}
          <View style={styles.scoreFloat}>
            <View style={[styles.scoreRing, { borderColor: scoreColor(lead.score) }]}>
              <Text style={[styles.scoreRingText, { color: scoreColor(lead.score) }]}>
                {lead.score}
              </Text>
              <Text style={styles.scoreRingMax}>/100</Text>
            </View>
            <View style={[styles.urgencyFloat, { backgroundColor: urgencyColor(lead.urgency) }]}>
              <Ionicons name="flame" size={12} color="#FFF" />
              <Text style={styles.urgencyFloatText}>{localizeUrgency(lead.urgency, lang)}</Text>
            </View>
          </View>
        </View>

        {/* Content (overlapping with rounded top) */}
        <View style={styles.sheet}>
          <View style={styles.sheetGrabber} />

          {/* Identity */}
          <View style={styles.idRow}>
            <Image source={{ uri: lead.headshot }} style={styles.idAvatar} />
            <View style={{ flex: 1 }}>
              <Text style={styles.idName}>
                {lead.name}, {lead.age}
              </Text>
              <View style={styles.idMeta}>
                <Ionicons name="location" size={13} color={colors.textSecondary} />
                <Text style={styles.idMetaText}>{lead.location}</Text>
                <View style={styles.dot} />
                <Ionicons name="radio" size={13} color={colors.textSecondary} />
                <Text style={styles.idMetaText}>{lead.source}</Text>
              </View>
            </View>
          </View>

          {/* Budget Hero */}
          <View style={styles.budgetCard}>
            <View style={styles.budgetInner}>
              <Text style={styles.budgetLabel}>{t('budget')}</Text>
              <Text style={styles.budgetValue}>
                {formatCurrency(lead.budget_min)}{'  '}—{'  '}{formatCurrency(lead.budget_max)}
              </Text>
              <View style={styles.budgetMeta}>
                <View style={styles.budgetChip}>
                  <Ionicons name="home" size={12} color={colors.accent} />
                  <Text style={styles.budgetChipText}>
                    {localizePropertyType(lead.property_type, lang)}
                  </Text>
                </View>
                <View style={styles.budgetChip}>
                  <Ionicons name="time" size={12} color={colors.accent} />
                  <Text style={styles.budgetChipText}>{lead.timeline}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Zones */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('zones')}</Text>
            <View style={styles.zoneWrap}>
              {lead.desired_zones.map((z) => (
                <View key={z} style={styles.zoneChip}>
                  <Ionicons name="navigate" size={10} color={colors.primary} />
                  <Text style={styles.zoneChipText}>{z}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Bio */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('about_lead')}</Text>
            <Text style={styles.bio}>{lead.bio}</Text>
          </View>

          {/* AI Analysis - Bloomberg Terminal aesthetic */}
          <View style={styles.aiCard} testID="ai-analysis-section">
            <LinearGradient
              colors={[colors.primary, colors.primaryDark]}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.aiHeader}>
              <View style={styles.aiTitleRow}>
                <View style={styles.aiDot}>
                  <Ionicons name="sparkles" size={14} color={colors.accent} />
                </View>
                <View>
                  <Text style={styles.aiTitle}>{t('ai_analysis')}</Text>
                  <Text style={styles.aiSubtitle}>
                    {aiLive ? t('ai_generated') : 'Powered by LeadMatch Intelligence'}
                  </Text>
                </View>
              </View>
              <View style={styles.aiHeaderActions}>
                <TouchableOpacity
                  style={styles.aiRegenBtn}
                  onPress={regenerateAI}
                  disabled={regenerating}
                  testID="btn-regenerate-ai"
                >
                  {regenerating ? (
                    <ActivityIndicator size="small" color={colors.accent} />
                  ) : (
                    <Ionicons name="refresh" size={14} color={colors.accent} />
                  )}
                </TouchableOpacity>
                <View style={styles.aiLiveBadge}>
                  <View style={styles.aiPulse} />
                  <Text style={styles.aiLiveText}>{aiLive ? 'GEMINI' : 'LIVE'}</Text>
                </View>
              </View>
            </View>

            {/* Intent meter */}
            <View style={styles.intentBlock}>
              <View style={styles.intentHeader}>
                <Text style={styles.intentLabel}>{t('intent_level')}</Text>
                <Text style={styles.intentValue}>{lead.ai_analysis.intent_level}<Text style={styles.intentMax}>/100</Text></Text>
              </View>
              <View style={styles.intentBar}>
                <LinearGradient
                  colors={['#F59E0B', colors.accent, colors.secondary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.intentFill, { width: `${lead.ai_analysis.intent_level}%` }]}
                />
              </View>
              <View style={styles.intentScale}>
                <Text style={styles.intentScaleText}>Cold</Text>
                <Text style={styles.intentScaleText}>Warm</Text>
                <Text style={styles.intentScaleText}>Hot</Text>
              </View>
            </View>

            {/* Summary */}
            <View style={styles.aiSection}>
              <Text style={styles.aiSectionLabel}>◤ {t('executive_summary')}</Text>
              <Text style={styles.aiSummary}>{lead.ai_analysis.executive_summary}</Text>
            </View>

            <View style={styles.aiSeparator} />

            {/* Strengths */}
            <View style={styles.aiSection}>
              <Text style={styles.aiSectionLabel}>✓ {t('strengths')}</Text>
              {lead.ai_analysis.strengths.map((s, i) => (
                <View key={i} style={styles.aiBullet}>
                  <View style={[styles.aiBulletDot, { backgroundColor: colors.secondary }]} />
                  <Text style={styles.aiBulletText}>{s}</Text>
                </View>
              ))}
            </View>

            <View style={styles.aiSeparator} />

            {/* Objections */}
            <View style={styles.aiSection}>
              <Text style={styles.aiSectionLabel}>⚠ {t('objections')}</Text>
              {lead.ai_analysis.objections.map((o, i) => (
                <View key={i} style={styles.aiBullet}>
                  <View style={[styles.aiBulletDot, { backgroundColor: colors.hotLead }]} />
                  <Text style={styles.aiBulletText}>{o}</Text>
                </View>
              ))}
            </View>

            <View style={styles.aiSeparator} />

            {/* Recommendations */}
            <View style={styles.aiSection}>
              <Text style={styles.aiSectionLabel}>→ {t('recommendations')}</Text>
              {lead.ai_analysis.recommendations.map((r, i) => (
                <View key={i} style={styles.aiBullet}>
                  <View style={[styles.aiBulletDot, { backgroundColor: colors.accent }]} />
                  <Text style={styles.aiBulletText}>{r}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Sticky bottom actions */}
      <View style={[styles.stickyBar, { paddingBottom: insets.bottom + 10 }]}>
        <BlurView intensity={60} tint="light" style={StyleSheet.absoluteFill} />
        <View style={styles.stickyInner}>
          <TouchableOpacity style={styles.stickyIconBtn} testID="btn-schedule-call">
            <Ionicons name="call" size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.stickyIconBtn, styles.boostIconBtn]}
            onPress={() => router.push(`/boost/${lead.id}`)}
            testID="btn-boost-lead"
          >
            <Ionicons name="rocket" size={18} color={colors.accent} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.stickyLikeBtn}
            onPress={handleLike}
            disabled={liking}
            testID="btn-like-detail"
          >
            {liking ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <Ionicons name="heart" size={18} color={colors.primary} />
                <Text style={styles.stickyLikeText}>{t('like')}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {matched && (
        <View style={styles.matchOverlay} testID="match-overlay-detail">
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.matchCard}>
            <View style={styles.matchPhotos}>
              <Image source={{ uri: lead.headshot }} style={styles.matchPhoto} />
              <View style={styles.matchBadge}>
                <Ionicons name="heart" size={20} color="#FFF" />
              </View>
              <Image source={{ uri: lead.property_photos[0] }} style={styles.matchPhoto} />
            </View>
            <Text style={styles.matchTitle}>{t('it_is_a_match')}</Text>
            <Text style={styles.matchSubtitle}>{t('match_subtitle')}</Text>
            <TouchableOpacity
              style={styles.matchBtnPrimary}
              onPress={() => {
                const mid = matched;
                setMatched(null);
                router.dismiss();
                router.push(`/chat/${mid}`);
              }}
              testID="btn-match-chat"
            >
              <Ionicons name="chatbubbles" size={18} color={colors.primary} />
              <Text style={styles.matchBtnPrimaryText}>{t('start_chat')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.matchBtnSecondary}
              onPress={() => {
                setMatched(null);
                router.back();
              }}
            >
              <Text style={styles.matchBtnSecondaryText}>{t('keep_swiping')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  galleryWrap: { height: GALLERY_H, backgroundColor: colors.primary },
  galleryHeader: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(15,23,42,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  photoDots: { flexDirection: 'row', gap: 5 },
  photoDot: {
    width: 8,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  scoreFloat: {
    position: 'absolute',
    right: 18,
    bottom: -28,
    alignItems: 'flex-end',
    gap: 8,
  },
  scoreRing: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  scoreRingText: { fontFamily: fonts.heading, fontSize: 22, letterSpacing: -0.5 },
  scoreRingMax: { fontFamily: fonts.body, fontSize: 9, color: colors.textMuted },
  urgencyFloat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    ...shadow.soft,
  },
  urgencyFloatText: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: '#FFF',
    letterSpacing: 0.3,
  },
  sheet: {
    backgroundColor: colors.background,
    marginTop: -24,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 14,
    paddingHorizontal: 20,
  },
  sheetGrabber: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.borderStrong,
    alignSelf: 'center',
    marginBottom: 18,
  },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  idAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    borderColor: '#FFF',
    ...shadow.soft,
  },
  idName: { fontFamily: fonts.heading, fontSize: 22, color: colors.primary, letterSpacing: -0.5 },
  idMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4, flexWrap: 'wrap' },
  idMetaText: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.textMuted },

  budgetCard: {
    backgroundColor: '#FFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadow.soft,
  },
  budgetInner: { padding: 18 },
  budgetLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    color: colors.textMuted,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  budgetValue: {
    fontFamily: fonts.heading,
    fontSize: 30,
    color: colors.primary,
    marginTop: 6,
    letterSpacing: -1,
  },
  budgetMeta: { flexDirection: 'row', gap: 8, marginTop: 12 },
  budgetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primary + '08',
    borderWidth: 1,
    borderColor: colors.primary + '20',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  budgetChipText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.primary },

  section: { marginTop: 22 },
  sectionTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: colors.textMuted,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  zoneWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  zoneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  zoneChipText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.primary },
  bio: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 22,
    color: colors.textSecondary,
  },

  // AI Panel
  aiCard: {
    marginTop: 24,
    borderRadius: radius.xxl,
    padding: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.18)',
    ...shadow.card,
  },
  aiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  aiTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aiHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  aiRegenBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(212,175,55,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiDot: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(212,175,55,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiTitle: { fontFamily: fonts.heading, fontSize: 16, color: '#FFF', letterSpacing: -0.3 },
  aiSubtitle: { fontFamily: fonts.body, fontSize: 10, color: '#94A3B8', marginTop: 1 },
  aiLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(16,185,129,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.35)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  aiPulse: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.secondary },
  aiLiveText: { fontFamily: fonts.bodyBold, fontSize: 9, color: colors.secondary, letterSpacing: 1 },

  intentBlock: {
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 18,
  },
  intentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  intentLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    color: '#94A3B8',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  intentValue: {
    fontFamily: fonts.heading,
    fontSize: 28,
    color: colors.accent,
    letterSpacing: -1,
  },
  intentMax: { fontSize: 14, color: '#94A3B8' },
  intentBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  intentFill: { height: 6, borderRadius: 3 },
  intentScale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  intentScaleText: { fontFamily: fonts.body, fontSize: 9, color: '#64748B', letterSpacing: 0.5 },

  aiSection: { paddingVertical: 4 },
  aiSectionLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: colors.accent,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  aiSummary: { fontFamily: fonts.body, fontSize: 13, color: '#E2E8F0', lineHeight: 20 },
  aiBullet: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 4,
  },
  aiBulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  aiBulletText: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: '#CBD5E1', lineHeight: 20 },
  aiSeparator: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginVertical: 14,
  },

  stickyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Platform.OS === 'ios' ? 'transparent' : 'rgba(255,255,255,0.95)',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    paddingHorizontal: 16,
  },
  stickyInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stickyIconBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.soft,
  },
  boostIconBtn: {
    backgroundColor: colors.primary,
    borderColor: colors.accent,
  },
  stickyLikeBtn: {
    flex: 1,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    ...shadow.card,
  },
  stickyLikeText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.primary },

  matchOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  matchCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFF',
    borderRadius: radius.xxl,
    padding: 24,
    alignItems: 'center',
    ...shadow.strong,
  },
  matchPhotos: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  matchPhoto: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: colors.accent,
  },
  matchBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: -14,
    zIndex: 5,
  },
  matchTitle: {
    fontFamily: fonts.heading,
    fontSize: 26,
    color: colors.primary,
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  matchSubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 22,
  },
  matchBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'stretch',
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: radius.full,
    marginBottom: 10,
  },
  matchBtnPrimaryText: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.primary },
  matchBtnSecondary: { paddingVertical: 10, alignItems: 'center', alignSelf: 'stretch' },
  matchBtnSecondaryText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.textSecondary },
});
