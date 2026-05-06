import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  Dimensions,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { colors, fonts, radius, shadow, scoreColor, urgencyColor } from '../../src/theme';
import { useI18n, localizeUrgency, localizePropertyType, LANG_FLAGS } from '../../src/i18n';
import { useFilters } from '../../src/filterStore';
import { api, formatCurrency } from '../../src/api';
import { Lead } from '../../src/types';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const SWIPE_THRESHOLD = SCREEN_W * 0.28;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang } = useI18n();
  const { hasActive, toQuery, reset: resetFilters } = useFilters();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [matchLead, setMatchLead] = useState<Lead | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const stampOpacity = useSharedValue(0);

  const cardWidth = Math.min(SCREEN_W - 24, 420);
  const cardHeight = SCREEN_H - 220 - insets.top - insets.bottom;

  const fetchLeads = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.listLeads(toQuery());
      setLeads(data);
    } catch (e) {
      console.warn('fetchLeads error', e);
    } finally {
      setLoading(false);
    }
  }, [toQuery]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const resetCard = () => {
    translateX.value = withSpring(0, { damping: 18, stiffness: 150 });
    translateY.value = withSpring(0, { damping: 18, stiffness: 150 });
    stampOpacity.value = withTiming(0, { duration: 180 });
  };

  const popTop = () => {
    setLeads((prev) => prev.slice(1));
    translateX.value = 0;
    translateY.value = 0;
    stampOpacity.value = 0;
  };

  const handleAction = async (action: 'like' | 'dislike' | 'superlike') => {
    const top = leads[0];
    if (!top) return;
    // animate away
    const dir = action === 'dislike' ? -1 : 1;
    translateX.value = withTiming(dir * SCREEN_W * 1.3, { duration: 260 });
    translateY.value = withTiming(action === 'superlike' ? -SCREEN_H : 40, { duration: 260 });
    stampOpacity.value = withTiming(1, { duration: 120 });

    try {
      const res = await api.swipe(top.id, action);
      setTimeout(() => {
        popTop();
        if (res.matched && res.match_id) {
          setMatchLead(top);
          setMatchId(res.match_id);
        }
      }, 270);
    } catch (e) {
      console.warn('swipe error', e);
      resetCard();
    }
  };

  const fireAction = (a: 'like' | 'dislike' | 'superlike') => {
    handleAction(a);
  };

  const gestureHandler = Gesture.Pan()
    .onUpdate((ev) => {
      translateX.value = ev.translationX;
      translateY.value = ev.translationY;
      stampOpacity.value = Math.min(Math.abs(ev.translationX) / SWIPE_THRESHOLD, 1);
    })
    .onEnd((ev) => {
      if (ev.translationX > SWIPE_THRESHOLD) {
        translateX.value = withTiming(SCREEN_W * 1.3, { duration: 220 });
        translateY.value = withTiming(ev.translationY, { duration: 220 });
        runOnJS(fireAction)('like');
      } else if (ev.translationX < -SWIPE_THRESHOLD) {
        translateX.value = withTiming(-SCREEN_W * 1.3, { duration: 220 });
        translateY.value = withTiming(ev.translationY, { duration: 220 });
        runOnJS(fireAction)('dislike');
      } else if (ev.translationY < -SWIPE_THRESHOLD * 1.4) {
        runOnJS(fireAction)('superlike');
      } else {
        translateX.value = withSpring(0, { damping: 18, stiffness: 150 });
        translateY.value = withSpring(0, { damping: 18, stiffness: 150 });
        stampOpacity.value = withTiming(0, { duration: 180 });
      }
    });

  const topCardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(translateX.value, [-SCREEN_W, 0, SCREEN_W], [-14, 0, 14], Extrapolation.CLAMP);
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotate}deg` },
      ],
    };
  });

  const likeStampStyle = useAnimatedStyle(() => ({
    opacity: translateX.value > 0 ? stampOpacity.value : 0,
  }));
  const dislikeStampStyle = useAnimatedStyle(() => ({
    opacity: translateX.value < 0 ? stampOpacity.value : 0,
  }));

  const currentLead = leads[0];
  const nextLead = leads[1];
  const afterLead = leads[2];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]} testID="home-screen">
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.brandWrap}>
          <View style={styles.brandDot}>
            <Ionicons name="flash" size={16} color={colors.accent} />
          </View>
          <View>
            <Text style={styles.brandName} testID="app-title">
              LeadMatch
            </Text>
            <Text style={styles.brandTag}>{t('curated_for_you')}</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/language')}
            testID="btn-language"
          >
            <Text style={styles.langCode}>{LANG_FLAGS[lang]}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/filters')}
            testID="btn-filters"
          >
            <Ionicons name="options-outline" size={22} color={colors.primary} />
            {hasActive && <View style={styles.iconBadge} testID="filters-active-dot" />}
          </TouchableOpacity>
        </View>
      </View>

      {/* Card Stack */}
      <View style={styles.stackWrap}>
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : !currentLead ? (
          <EmptyState onReset={async () => { await api.resetDemo(); fetchLeads(); }} t={t} />
        ) : (
          <>
            {afterLead && (
              <View
                style={[
                  styles.cardBase,
                  {
                    width: cardWidth,
                    height: cardHeight,
                    transform: [{ scale: 0.9 }, { translateY: 24 }],
                    opacity: 0.55,
                  },
                ]}
                pointerEvents="none"
              >
                <CardContent lead={afterLead} lang={lang} t={t} compact />
              </View>
            )}
            {nextLead && (
              <View
                style={[
                  styles.cardBase,
                  {
                    width: cardWidth,
                    height: cardHeight,
                    transform: [{ scale: 0.95 }, { translateY: 12 }],
                    opacity: 0.8,
                  },
                ]}
                pointerEvents="none"
              >
                <CardContent lead={nextLead} lang={lang} t={t} compact />
              </View>
            )}
            <GestureDetector gesture={gestureHandler}>
              <Animated.View
                style={[styles.cardBase, { width: cardWidth, height: cardHeight }, topCardStyle]}
                testID="lead-card-top"
              >
                <Pressable
                  onPress={() => router.push(`/lead/${currentLead.id}`)}
                  style={{ flex: 1 }}
                  testID="lead-card-tap"
                >
                  <CardContent lead={currentLead} lang={lang} t={t} />
                  <Animated.View style={[styles.stampLeft, likeStampStyle]} pointerEvents="none">
                    <Text style={styles.stampTextLike}>LIKE</Text>
                  </Animated.View>
                  <Animated.View style={[styles.stampRight, dislikeStampStyle]} pointerEvents="none">
                    <Text style={styles.stampTextNope}>NOPE</Text>
                  </Animated.View>
                </Pressable>
              </Animated.View>
            </GestureDetector>
          </>
        )}
      </View>

      {/* Action Buttons */}
      {!loading && currentLead && (
        <View style={[styles.actions, { paddingBottom: 84 + insets.bottom }]} pointerEvents="box-none">
          <ActionButton
            testID="btn-dislike"
            onPress={() => handleAction('dislike')}
            size={62}
            bg="#FFFFFF"
            ring="#FEE2E2"
          >
            <Ionicons name="close" size={32} color={colors.dislike} />
          </ActionButton>
          <ActionButton
            testID="btn-superlike"
            onPress={() => handleAction('superlike')}
            size={54}
            bg={colors.primary}
            ring="#E0E7FF"
          >
            <Ionicons name="star" size={24} color={colors.accent} />
          </ActionButton>
          <ActionButton
            testID="btn-like"
            onPress={() => handleAction('like')}
            size={62}
            bg="#FFFFFF"
            ring="#D1FAE5"
          >
            <Ionicons name="heart" size={32} color={colors.secondary} />
          </ActionButton>
        </View>
      )}

      {/* Match Overlay */}
      {matchLead && matchId && (
        <MatchOverlay
          lead={matchLead}
          matchId={matchId}
          onClose={() => {
            setMatchLead(null);
            setMatchId(null);
          }}
          onChat={() => {
            const id = matchId;
            setMatchLead(null);
            setMatchId(null);
            router.push(`/chat/${id}`);
          }}
          t={t}
        />
      )}
    </View>
  );
}

function CardContent({
  lead,
  lang,
  t,
  compact = false,
}: {
  lead: Lead;
  lang: 'es' | 'en' | 'fr' | 'de';
  t: (k: string) => string;
  compact?: boolean;
}) {
  const img = lead.headshot;
  return (
    <View style={styles.cardInner}>
      {Platform.OS === 'web' ? (
        <View
          style={[
            StyleSheet.absoluteFillObject,
            {
              backgroundImage: `url(${img})`,
              backgroundSize: 'cover',
              backgroundPosition: '50% 30%',
              backgroundRepeat: 'no-repeat',
            } as any,
          ]}
        />
      ) : (
        <Image source={{ uri: img }} style={styles.cardImage} resizeMode="cover" />
      )}
      {/* Top dark fade to integrate chips */}
      <LinearGradient
        colors={['rgba(15,23,42,0.55)', 'rgba(15,23,42,0.18)', 'transparent']}
        locations={[0, 0.5, 1]}
        style={styles.topFade}
        pointerEvents="none"
      />
      {/* Top badges */}
      <View style={styles.topRow}>
        <View style={[styles.sourceChip]}>
          <Ionicons name="radio-outline" size={12} color="#FFF" style={{ marginRight: 4 }} />
          <Text style={styles.chipText}>{lead.source}</Text>
        </View>
        <View style={[styles.urgencyChip, { backgroundColor: urgencyColor(lead.urgency) }]}>
          <Ionicons name="flame" size={12} color="#FFF" style={{ marginRight: 4 }} />
          <Text style={styles.chipText}>{localizeUrgency(lead.urgency, lang)}</Text>
        </View>
      </View>
      {/* Bottom gradient + info */}
      <LinearGradient
        colors={['transparent', 'rgba(15,23,42,0.45)', 'rgba(15,23,42,0.92)']}
        locations={[0, 0.55, 1]}
        style={styles.gradient}
      >
        <View style={{ padding: 20 }}>
          <View style={styles.nameRow}>
            <Image source={{ uri: lead.headshot }} style={styles.avatar} />
            <View style={{ flex: 1 }}>
              <Text style={styles.leadName} numberOfLines={1}>
                {lead.name.split(' ').slice(0, 2).join(' ')}, {lead.age}
              </Text>
              <Text style={styles.leadMeta} numberOfLines={1}>
                <Ionicons name="location-outline" size={11} color="#CBD5E1" />{' '}
                {lead.desired_zones.slice(0, 2).join(' · ')}
              </Text>
            </View>
            <View style={[styles.scoreBadge, { borderColor: scoreColor(lead.score) }]}>
              <Text style={[styles.scoreNumber, { color: scoreColor(lead.score) }]}>{lead.score}</Text>
              <Text style={styles.scoreMax}>/100</Text>
            </View>
          </View>

          {!compact && (
            <>
              <View style={styles.budgetRow}>
                <Ionicons name="cash-outline" size={14} color={colors.accentLight} />
                <Text style={styles.budgetText}>
                  {formatCurrency(lead.budget_min)} - {formatCurrency(lead.budget_max)}
                </Text>
                <View style={styles.dotDivider} />
                <Ionicons name="home-outline" size={14} color="#CBD5E1" />
                <Text style={styles.propertyText}>{localizePropertyType(lead.property_type, lang)}</Text>
              </View>

              <View style={styles.scoreBarWrap}>
                <View style={[styles.scoreBar, { width: `${lead.score}%`, backgroundColor: scoreColor(lead.score) }]} />
              </View>
            </>
          )}
        </View>
      </LinearGradient>
    </View>
  );
}

function ActionButton({
  children,
  onPress,
  size,
  bg,
  ring,
  testID,
}: {
  children: React.ReactNode;
  onPress: () => void;
  size: number;
  bg: string;
  ring: string;
  testID?: string;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      testID={testID}
      style={[
        styles.actionBtn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          borderColor: ring,
        },
      ]}
    >
      {children}
    </TouchableOpacity>
  );
}

function EmptyState({ onReset, t }: { onReset: () => void; t: (k: string) => string }) {
  return (
    <View style={styles.empty} testID="empty-state">
      <View style={styles.emptyIcon}>
        <Ionicons name="sparkles" size={36} color={colors.accent} />
      </View>
      <Text style={styles.emptyTitle}>{t('no_more_leads')}</Text>
      <Text style={styles.emptySub}>{t('no_more_leads_sub')}</Text>
      <TouchableOpacity style={styles.emptyBtn} onPress={onReset} testID="btn-reset-demo">
        <Ionicons name="refresh" size={16} color="#FFF" />
        <Text style={styles.emptyBtnText}>{t('reset_demo')}</Text>
      </TouchableOpacity>
    </View>
  );
}

function MatchOverlay({
  lead,
  matchId,
  onClose,
  onChat,
  t,
}: {
  lead: Lead;
  matchId: string;
  onClose: () => void;
  onChat: () => void;
  t: (k: string) => string;
}) {
  return (
    <View style={styles.matchOverlay} testID="match-overlay">
      <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.matchCard}>
        <View style={styles.matchPhotos}>
          <Image source={{ uri: lead.headshot }} style={styles.matchPhoto} />
          <View style={styles.matchBadge}>
            <Ionicons name="heart" size={22} color="#FFF" />
          </View>
          <Image source={{ uri: lead.property_photos[0] }} style={styles.matchPhoto} />
        </View>
        <Text style={styles.matchTitle}>{t('it_is_a_match')}</Text>
        <Text style={styles.matchSubtitle}>{t('match_subtitle')}</Text>
        <TouchableOpacity style={styles.matchBtnPrimary} onPress={onChat} testID="btn-start-chat">
          <Ionicons name="chatbubbles" size={18} color={colors.primary} />
          <Text style={styles.matchBtnPrimaryText}>{t('start_chat')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.matchBtnSecondary} onPress={onClose} testID="btn-keep-swiping">
          <Text style={styles.matchBtnSecondaryText}>{t('keep_swiping')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
  },
  brandWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandDot: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontFamily: fonts.heading,
    fontSize: 18,
    color: colors.primary,
    letterSpacing: -0.3,
  },
  brandTag: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: -2,
  },
  headerRight: { flexDirection: 'row', gap: 10 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  iconBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
    borderWidth: 1.5,
    borderColor: '#FFF',
  },
  langCode: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: colors.primary,
    letterSpacing: 1,
  },

  stackWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 6,
  },
  cardBase: {
    position: 'absolute',
    borderRadius: radius.xxl,
    backgroundColor: '#FFF',
    ...shadow.strong,
  },
  cardInner: {
    flex: 1,
    borderRadius: radius.xxl,
    overflow: 'hidden',
    backgroundColor: colors.primary,
  },
  cardImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  topFade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 110,
  },
  topRow: {
    position: 'absolute',
    top: 18,
    left: 18,
    right: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sourceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15,23,42,0.65)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  urgencyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    color: '#FFF',
    letterSpacing: 0.3,
  },
  gradient: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  leadName: {
    fontFamily: fonts.heading,
    fontSize: 22,
    color: '#FFF',
    letterSpacing: -0.4,
  },
  leadMeta: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: '#E2E8F0',
    marginTop: 1,
  },
  scoreBadge: {
    minWidth: 52,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
    borderWidth: 1.5,
    backgroundColor: 'rgba(15,23,42,0.6)',
  },
  scoreNumber: { fontFamily: fonts.bodyBold, fontSize: 16 },
  scoreMax: { fontFamily: fonts.body, fontSize: 10, color: '#CBD5E1', marginLeft: 1 },
  budgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  budgetText: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: colors.accentLight,
    letterSpacing: -0.3,
  },
  dotDivider: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#94A3B8',
    marginHorizontal: 4,
  },
  propertyText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: '#E2E8F0',
  },
  scoreBarWrap: {
    marginTop: 12,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
  },
  scoreBar: { height: 4, borderRadius: 2 },

  stampLeft: {
    position: 'absolute',
    top: 60,
    left: 24,
    borderWidth: 4,
    borderColor: colors.secondary,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    transform: [{ rotate: '-18deg' }],
  },
  stampRight: {
    position: 'absolute',
    top: 60,
    right: 24,
    borderWidth: 4,
    borderColor: colors.dislike,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    transform: [{ rotate: '18deg' }],
  },
  stampTextLike: {
    fontFamily: fonts.bodyBold,
    fontSize: 26,
    color: colors.secondary,
    letterSpacing: 3,
  },
  stampTextNope: {
    fontFamily: fonts.bodyBold,
    fontSize: 26,
    color: colors.dislike,
    letterSpacing: 3,
  },

  actions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
  },
  actionBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    ...shadow.card,
  },

  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontFamily: fonts.heading,
    fontSize: 22,
    color: colors.primary,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptySub: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.full,
  },
  emptyBtnText: { fontFamily: fonts.bodyBold, color: '#FFF', fontSize: 14 },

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
  matchPhotos: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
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
    ...shadow.card,
  },
  matchTitle: {
    fontFamily: fonts.heading,
    fontSize: 28,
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
  matchBtnPrimaryText: {
    fontFamily: fonts.bodyBold,
    fontSize: 15,
    color: colors.primary,
  },
  matchBtnSecondary: {
    alignSelf: 'stretch',
    paddingVertical: 10,
    alignItems: 'center',
  },
  matchBtnSecondaryText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.textSecondary,
  },
});
