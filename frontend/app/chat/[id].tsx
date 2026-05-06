import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { colors, fonts, radius, shadow, scoreColor } from '../../src/theme';
import { useI18n } from '../../src/i18n';
import { api, formatCurrency, timeAgo } from '../../src/api';
import { ChatMessage, Lead } from '../../src/types';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { t, lang } = useI18n();
  const [lead, setLead] = useState<Lead | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const listRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [matchRes, chat, sug] = await Promise.all([
        api.getMatch(String(id)),
        api.getChat(String(id)),
        api.getSuggestions(String(id)),
      ]);
      setLead(matchRes.lead);
      setMessages(chat.messages);
      setSuggestions(sug.suggestions);
    } catch (e) {
      console.warn(e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const send = async (text?: string) => {
    const toSend = (text ?? input).trim();
    if (!toSend || !id || sending) return;
    setSending(true);
    setInput('');
    try {
      await api.sendMessage(String(id), toSend);
      const refreshed = await api.getChat(String(id));
      setMessages(refreshed.messages);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (e) {
      console.warn(e);
    } finally {
      setSending(false);
    }
  };

  if (loading || !lead) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container]} testID="chat-screen">
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} testID="btn-chat-back">
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.headerInfo}
          onPress={() => router.push(`/lead/${lead.id}`)}
          testID="btn-chat-profile"
        >
          <Image source={{ uri: lead.headshot }} style={styles.headerAvatar} />
          <View>
            <Text style={styles.headerName}>{lead.name.split(' ').slice(0, 2).join(' ')}</Text>
            <Text style={styles.headerMeta}>
              {formatCurrency(lead.budget_min)}-{formatCurrency(lead.budget_max)} · {lead.desired_zones[0]}
            </Text>
          </View>
        </TouchableOpacity>
        <View style={[styles.scoreChip, { borderColor: scoreColor(lead.score) }]}>
          <Text style={[styles.scoreChipText, { color: scoreColor(lead.score) }]}>{lead.score}</Text>
        </View>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        style={{ flex: 1 }}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <Bubble msg={item} lang={lang} />}
          contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 12 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          testID="chat-messages-list"
        />

        {/* Suggestions */}
        <View style={styles.suggestWrap}>
          <View style={styles.suggestHeader}>
            <Ionicons name="sparkles" size={12} color={colors.accent} />
            <Text style={styles.suggestTitle}>{t('ai_suggestions')}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
            {suggestions.map((s, i) => (
              <TouchableOpacity
                key={i}
                style={styles.suggestChip}
                onPress={() => send(s)}
                testID={`suggestion-${i}`}
              >
                <Text style={styles.suggestChipText} numberOfLines={2}>
                  {s}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Input */}
        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 10 }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t('type_message')}
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            testID="chat-input"
            returnKeyType="send"
            onSubmitEditing={() => send()}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || sending) && { opacity: 0.5 }]}
            onPress={() => send()}
            disabled={!input.trim() || sending}
            testID="btn-send-message"
          >
            {sending ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Ionicons name="send" size={18} color="#FFF" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Bubble({ msg, lang }: { msg: ChatMessage; lang: 'es' | 'en' | 'fr' | 'de' }) {
  const isBroker = msg.sender === 'broker';
  return (
    <View style={[styles.bubbleRow, { alignItems: isBroker ? 'flex-end' : 'flex-start' }]}>
      <View style={[styles.bubble, isBroker ? styles.bubbleBroker : styles.bubbleLead]}>
        <Text style={[styles.bubbleText, isBroker ? { color: '#FFF' } : { color: colors.primary }]}>
          {msg.text}
        </Text>
      </View>
      <Text style={styles.bubbleTime}>{timeAgo(msg.timestamp, lang)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  backBtn: { padding: 4 },
  headerInfo: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
  headerAvatar: { width: 40, height: 40, borderRadius: 20 },
  headerName: { fontFamily: fonts.headingMedium, fontSize: 15, color: colors.primary },
  headerMeta: { fontFamily: fonts.body, fontSize: 11, color: colors.textMuted, marginTop: 1 },
  scoreChip: {
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  scoreChipText: { fontFamily: fonts.bodyBold, fontSize: 12 },

  bubbleRow: { maxWidth: '100%' },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    maxWidth: '82%',
  },
  bubbleLead: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleBroker: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  bubbleText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  bubbleTime: { fontFamily: fonts.body, fontSize: 10, color: colors.textMuted, marginTop: 3, marginHorizontal: 6 },

  suggestWrap: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: '#F1F5F9' },
  suggestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  suggestTitle: {
    fontFamily: fonts.bodyBold,
    fontSize: 10,
    color: colors.textSecondary,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  suggestChip: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    maxWidth: 260,
  },
  suggestChipText: { fontFamily: fonts.body, fontSize: 12, color: colors.primary, lineHeight: 16 },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: '#FFF',
  },
  input: {
    flex: 1,
    height: 44,
    paddingHorizontal: 14,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.primary,
    backgroundColor: colors.background,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.soft,
  },
});
