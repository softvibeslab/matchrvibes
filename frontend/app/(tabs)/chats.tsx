import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';

import { colors, fonts, radius, shadow, scoreColor } from '../../src/theme';
import { useI18n } from '../../src/i18n';
import { api, timeAgo } from '../../src/api';
import { MatchItem } from '../../src/types';

export default function ChatsListScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, lang } = useI18n();
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api.listMatches();
      setMatches(data);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const renderItem = ({ item }: { item: MatchItem }) => {
    const preview = item.last_message ?? t('matched') + ' · ' + timeAgo(item.matched_at, lang);
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => router.push(`/chat/${item.match_id}`)}
        activeOpacity={0.7}
        testID={`chat-row-${item.lead.id}`}
      >
        <Image source={{ uri: item.lead.headshot }} style={styles.avatar} />
        <View style={[styles.statusDot, { backgroundColor: colors.secondary }]} />
        <View style={styles.rowBody}>
          <View style={styles.rowTop}>
            <Text style={styles.name} numberOfLines={1}>
              {item.lead.name.split(' ').slice(0, 2).join(' ')}
            </Text>
            <Text style={styles.time}>{timeAgo(item.last_message_at || item.matched_at, lang)}</Text>
          </View>
          <View style={styles.rowBottom}>
            <Text style={styles.preview} numberOfLines={1}>
              {preview}
            </Text>
            <View style={[styles.scorePill, { borderColor: scoreColor(item.lead.score) }]}>
              <Text style={[styles.scorePillText, { color: scoreColor(item.lead.score) }]}>
                {item.lead.score}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]} testID="chats-screen">
      <View style={styles.header}>
        <Text style={styles.title}>{t('chat')}</Text>
        <Text style={styles.subtitle}>{matches.length} {t('matched').toLowerCase()}</Text>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : matches.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="chatbubbles-outline" size={34} color={colors.accent} />
          </View>
          <Text style={styles.emptyTitle}>{t('no_matches')}</Text>
          <Text style={styles.emptySub}>{t('no_matches_sub')}</Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={() => router.replace('/')} testID="btn-go-home-chat">
            <Ionicons name="flash" size={16} color="#FFF" />
            <Text style={styles.emptyBtnText}>{t('go_to_home')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={matches}
          renderItem={renderItem}
          keyExtractor={(m) => m.match_id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          testID="chats-list"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: 20, paddingVertical: 12 },
  title: { fontFamily: fonts.heading, fontSize: 28, color: colors.primary, letterSpacing: -0.5 },
  subtitle: { fontFamily: fonts.body, fontSize: 13, color: colors.textMuted, marginTop: 2 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#FFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  statusDot: {
    position: 'absolute',
    left: 60,
    top: 56,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFF',
  },
  rowBody: { flex: 1, marginLeft: 12 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontFamily: fonts.headingMedium, fontSize: 16, color: colors.primary, flex: 1 },
  time: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted },
  rowBottom: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 8 },
  preview: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, flex: 1 },
  scorePill: {
    borderWidth: 1.5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  scorePillText: { fontFamily: fonts.bodyBold, fontSize: 11 },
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
