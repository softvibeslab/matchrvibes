import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { colors, fonts, radius, shadow } from '../src/theme';
import { useI18n, LANG_LABELS, LANG_FLAGS, Lang } from '../src/i18n';

const OPTIONS: { code: Lang; native: string }[] = [
  { code: 'es', native: 'Español' },
  { code: 'en', native: 'English' },
  { code: 'fr', native: 'Français' },
  { code: 'de', native: 'Deutsch' },
];

export default function LanguageScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, lang, setLang } = useI18n();

  return (
    <View style={[styles.container, { paddingTop: insets.top + 8 }]} testID="language-screen">
      <View style={styles.header}>
        <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()} testID="btn-close-language">
          <Ionicons name="close" size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('change_language')}</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.list}>
        {OPTIONS.map((o) => {
          const active = lang === o.code;
          return (
            <TouchableOpacity
              key={o.code}
              style={[styles.row, active && styles.rowActive]}
              activeOpacity={0.85}
              onPress={() => {
                setLang(o.code);
                setTimeout(() => router.back(), 220);
              }}
              testID={`lang-${o.code}`}
            >
              <View style={styles.flag}>
                <Text style={styles.flagText}>{LANG_FLAGS[o.code]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{o.native}</Text>
                <Text style={styles.rowSub}>{LANG_LABELS[o.code]}</Text>
              </View>
              {active && <Ionicons name="checkmark-circle" size={22} color={colors.secondary} />}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.footer}>
        <View style={styles.tipBox}>
          <Ionicons name="information-circle" size={18} color={colors.accent} />
          <Text style={styles.tipText}>
            {t('tagline')}
          </Text>
        </View>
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
    paddingHorizontal: 16,
    paddingBottom: 16,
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
  list: { padding: 20, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    backgroundColor: '#FFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  rowActive: { borderColor: colors.secondary, borderWidth: 2 },
  flag: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flagText: { fontFamily: fonts.bodyBold, color: colors.accent, fontSize: 13, letterSpacing: 1 },
  rowTitle: { fontFamily: fonts.headingMedium, fontSize: 16, color: colors.primary },
  rowSub: { fontFamily: fonts.body, fontSize: 12, color: colors.textMuted, marginTop: 1 },
  footer: { padding: 20 },
  tipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.accent + '15',
    borderWidth: 1,
    borderColor: colors.accent + '40',
    padding: 14,
    borderRadius: radius.md,
  },
  tipText: { flex: 1, fontFamily: fonts.body, fontSize: 12, color: colors.primary, lineHeight: 18 },
});
