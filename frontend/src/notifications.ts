import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { api } from './api';

export type HotLeadNotification = {
  lead_id: string;
  name: string;
  score: number;
  headshot: string;
  urgency: string;
  budget_min: number;
  budget_max: number;
  zone: string;
  title: string;
  subtitle: string;
};

type Ctx = {
  current: HotLeadNotification | null;
  dismiss: () => void;
  snoozeAll: () => void;
};

const NotificationContext = createContext<Ctx>({
  current: null,
  dismiss: () => {},
  snoozeAll: () => {},
});

const POLL_MS = 25000;

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<HotLeadNotification | null>(null);
  const [snoozedUntil, setSnoozedUntil] = useState<number>(0);
  const intervalRef = useRef<any>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const tick = useCallback(async () => {
    try {
      if (Date.now() < snoozedUntil) return;
      if (current) return;
      const res = await api.getHotLeadNotifications();
      const fresh = (res.notifications || []).filter((n: HotLeadNotification) => !seenIdsRef.current.has(n.lead_id));
      if (fresh.length > 0) {
        setCurrent(fresh[0]);
      }
    } catch (e) {
      // fail silent
    }
  }, [current, snoozedUntil]);

  useEffect(() => {
    // initial small delay so app loads first
    const t1 = setTimeout(tick, 4500);
    intervalRef.current = setInterval(tick, POLL_MS);
    return () => {
      clearTimeout(t1);
      clearInterval(intervalRef.current);
    };
  }, [tick]);

  // Register Expo push token (only on native)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    (async () => {
      try {
        const Notifications = await import('expo-notifications');
        const Device = await import('expo-device');
        if (!(Device as any).isDevice) return;
        const { status: existing } = await (Notifications as any).getPermissionsAsync();
        let final = existing;
        if (existing !== 'granted') {
          const { status } = await (Notifications as any).requestPermissionsAsync();
          final = status;
        }
        if (final !== 'granted') return;
        const tokenObj = await (Notifications as any).getExpoPushTokenAsync();
        const token = tokenObj?.data || '';
        if (token) {
          await api.registerPushToken(token, Platform.OS === 'ios' ? 'ios' : 'android');
        }
      } catch (e) {
        // optional in dev
      }
    })();
  }, []);

  const dismiss = useCallback(() => {
    if (current) {
      seenIdsRef.current.add(current.lead_id);
      // also persist server-side
      api.dismissNotification(current.lead_id).catch(() => {});
    }
    setCurrent(null);
  }, [current]);

  const snoozeAll = useCallback(() => {
    if (current) {
      seenIdsRef.current.add(current.lead_id);
    }
    setCurrent(null);
    setSnoozedUntil(Date.now() + 1000 * 60 * 5);
  }, [current]);

  return React.createElement(
    NotificationContext.Provider,
    { value: { current, dismiss, snoozeAll } },
    children
  );
}

export function useHotLeadNotification() {
  return useContext(NotificationContext);
}
