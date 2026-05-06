import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, StyleSheet, View, Text, TouchableOpacity, Image, Pressable } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, radius, shadow, scoreColor } from '../../src/theme';
import { useI18n } from '../../src/i18n';
import { useHotLeadNotification } from '../../src/notifications';

function TabIcon({
  name,
  color,
  focused,
}: {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  focused: boolean;
}) {
  return (
    <View style={styles.iconWrap}>
      {focused && <View style={styles.activePill} />}
      <Ionicons name={name} size={focused ? 24 : 22} color={color} />
    </View>
  );
}

function HotLeadBanner() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t } = useI18n();
  const { current, dismiss, snoozeAll } = useHotLeadNotification();

  if (!current) return null;

  return (
    <View style={styles.popupOverlay} testID="hot-lead-popup">
      <Pressable style={StyleSheet.absoluteFill} onPress={snoozeAll} />
      <View style={styles.popupCard}>
        <LinearGradient
          colors={[colors.primary, colors.primaryLight]}
          style={StyleSheet.absoluteFill}
        />
        <TouchableOpacity
          style={styles.popupClose}
          onPress={snoozeAll}
          testID="btn-banner-close"
        >
          <Ionicons name="close" size={18} color="#94A3B8" />
        </TouchableOpacity>

        <View style={styles.popupIconRing}>
          <Image source={{ uri: current.headshot }} style={styles.popupAvatar} />
          <View style={styles.popupFlame}>
            <Ionicons name="flame" size={14} color="#FFF" />
          </View>
        </View>

        <View style={styles.popupKickerRow}>
          <View style={styles.bannerLiveDot} />
          <Text style={styles.popupKicker}>{t('new_hot_lead').toUpperCase()}</Text>
        </View>

        <Text style={styles.popupName} numberOfLines={1}>
          {current.name.split(' ').slice(0, 2).join(' ')}
        </Text>
        <Text style={styles.popupMeta} numberOfLines={1}>
          <Text style={[styles.popupScore, { color: scoreColor(current.score) }]}>
            {current.score}/100
          </Text>
          {current.zone ? `  ·  ${current.zone}` : ''}
        </Text>

        <TouchableOpacity
          style={styles.popupCTA}
          onPress={() => {
            const id = current.lead_id;
            dismiss();
            router.push(`/lead/${id}`);
          }}
          testID="btn-banner-view"
        >
          <Ionicons name="arrow-forward" size={16} color={colors.primary} />
          <Text style={styles.popupCTAText}>{t('view_lead')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.popupSecondary}
          onPress={snoozeAll}
          testID="btn-banner-later"
        >
          <Text style={styles.popupSecondaryText}>{t('later')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useI18n();

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarLabelStyle: {
            fontFamily: fonts.bodyMedium,
            fontSize: 11,
            marginTop: 2,
          },
          tabBarStyle: styles.tabBar,
          tabBarBackground: () =>
            Platform.OS === 'ios' ? (
              <BlurView tint="light" intensity={80} style={StyleSheet.absoluteFill} />
            ) : (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.97)' }]} />
            ),
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('home'),
            tabBarIcon: ({ color, focused }) => (
              <TabIcon name={focused ? 'flash' : 'flash-outline'} color={color} focused={focused} />
            ),
            tabBarButtonTestID: 'tab-home',
          }}
        />
        <Tabs.Screen
          name="matches"
          options={{
            title: t('matches'),
            tabBarIcon: ({ color, focused }) => (
              <TabIcon name={focused ? 'heart' : 'heart-outline'} color={color} focused={focused} />
            ),
            tabBarButtonTestID: 'tab-matches',
          }}
        />
        <Tabs.Screen
          name="chats"
          options={{
            title: t('chat'),
            tabBarIcon: ({ color, focused }) => (
              <TabIcon
                name={focused ? 'chatbubbles' : 'chatbubbles-outline'}
                color={color}
                focused={focused}
              />
            ),
            tabBarButtonTestID: 'tab-chats',
          }}
        />
        <Tabs.Screen
          name="dashboard"
          options={{
            title: t('dashboard'),
            tabBarIcon: ({ color, focused }) => (
              <TabIcon
                name={focused ? 'stats-chart' : 'stats-chart-outline'}
                color={color}
                focused={focused}
              />
            ),
            tabBarButtonTestID: 'tab-dashboard',
          }}
        />
      </Tabs>
      <HotLeadBanner />
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 78,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 22 : 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.06)',
    elevation: 16,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    backgroundColor: Platform.OS === 'ios' ? 'transparent' : undefined,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 30,
  },
  activePill: {
    position: 'absolute',
    top: -8,
    width: 28,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },

  // Hot lead popup
  popupOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15,23,42,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 1000,
    elevation: 1000,
  },
  popupCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: radius.xxl,
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 22,
    overflow: 'hidden',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.35)',
    ...shadow.strong,
  },
  popupClose: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    zIndex: 5,
  },
  popupIconRing: {
    marginBottom: 12,
    position: 'relative',
  },
  popupAvatar: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 3,
    borderColor: colors.accent,
  },
  popupFlame: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.dislike,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
  },
  popupKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  popupKicker: {
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    color: colors.accent,
    letterSpacing: 1.6,
  },
  bannerLiveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.secondary },
  popupName: {
    fontFamily: fonts.heading,
    fontSize: 22,
    color: '#FFF',
    letterSpacing: -0.4,
    marginTop: 6,
    textAlign: 'center',
  },
  popupMeta: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: '#CBD5E1',
    marginTop: 4,
    textAlign: 'center',
  },
  popupScore: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
  },
  popupCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'stretch',
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: radius.full,
    marginTop: 22,
  },
  popupCTAText: {
    fontFamily: fonts.bodyBold,
    fontSize: 14,
    color: colors.primary,
  },
  popupSecondary: {
    paddingVertical: 10,
    marginTop: 4,
  },
  popupSecondaryText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: '#94A3B8',
  },
});
