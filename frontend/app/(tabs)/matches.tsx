import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';

import { colors, fonts, radius, shadow, scoreColor } from '../../src/theme';
import { useI18n, localizeUrgency } from '../../src/i18n';
import { api, formatCurrency, timeAgo } from '../../src/api';
import { MatchItem } from '../../src/types';

const { width } = Dimensions.get('window');
const CARD_W = (width - 48) / 2;

export default function MatchesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, lang } = useI18n();
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const data = await api.listMatches();
      setMatches(data);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const renderCard = ({ item }: { item: MatchItem }) => {
    const img = item.lead.property_photos[0] || item.lead.headshot;
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/chat/${item.match_id}`)}
        activeOpacity={0.85}
        testID={`match-card-${item.lead.id}`}
      >
        <Image source={{ uri: img }} style={styles.cardImg} />
        <LinearGradient
          colors={['transparent', 'rgba(15,23,42,0.92)']}
          locations={[0.3, 1]}
          style={StyleSheet.absoluteFill}
        />
        {item.action === 'superlike' && (
          <View style={styles.superBadge}>
            <Ionicons name="star" size={10} color={colors.primary} />
            <Text style={styles.superText}>SUPER</Text>
          </View>
        )}
        <View style={styles.scoreDot}>
          <Text style={[styles.scoreDotText, { color: scoreColor(item.lead.score) }]}>
            {item.lead.score}
          </Text>
        </View>
        <View style={styles.cardFooter}>
          <Image source={{ uri: item.lead.headshot }} style={styles.cardAvatar} />
          <Text style={styles.cardName} numberOfLines={1}>
            {item.lead.name.split(' ')[0]}
          </Text>
          <Text style={styles.cardBudget} numberOfLines={1}>
            {formatCurrency(item.lead.budget_min)}-{formatCurrency(item.lead.budget_max)}
          </Text>
          <Text style={styles.cardZone} numberOfLines={1}>
            {item.lead.desired_zones[0]}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]} testID="matches-screen">
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{t('matches')}</Text>
          <Text style={styles.subtitle}>
            {matches.length} {t('matched').toLowerCase()}
          </Text>
        </View>
        <View style={styles.headerBadge}>
          <Ionicons name="heart" size={14} color={colors.secondary} />
          <Text style={styles.headerBadgeText}>{matches.length}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : matches.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="heart-outline" size={36} color={colors.accent} />
          </View>
          <Text style={styles.emptyTitle}>{t('no_matches')}</Text>
          <Text style={styles.emptySub}>{t('no_matches_sub')}</Text>
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => router.replace('/')}
            testID="btn-go-home"
          >
            <Ionicons name="flash" size={16} color="#FFF" />
            <Text style={styles.emptyBtnText}>{t('go_to_home')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={matches}
          renderItem={renderCard}
          keyExtractor={(m) => m.match_id}
          numColumns={2}
          columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 130, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          testID="matches-list"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  title: { fontFamily: fonts.heading, fontSize: 28, color: colors.primary, letterSpacing: -0.5 },
  subtitle: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  headerBadgeText: { fontFamily: fonts.bodyBold, color: colors.secondaryDark, fontSize: 12 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card: {
    width: CARD_W,
    aspectRatio: 3 / 4,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.primary,
    ...shadow.card,
  },
  cardImg: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  cardFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 12,
  },
  cardAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.8)',
    marginBottom: 8,
  },
  cardName: {
    fontFamily: fonts.heading,
    fontSize: 16,
    color: '#FFF',
    letterSpacing: -0.3,
  },
  cardBudget: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.accentLight,
    marginTop: 2,
  },
  cardZone: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: '#E2E8F0',
    marginTop: 1,
  },
  superBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.accent,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    zIndex: 5,
  },
  superText: {
    fontFamily: fonts.bodyBold,
    fontSize: 9,
    color: colors.primary,
    letterSpacing: 0.5,
  },
  scoreDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(15,23,42,0.85)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    zIndex: 5,
  },
  scoreDotText: { fontFamily: fonts.bodyBold, fontSize: 12 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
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
});
