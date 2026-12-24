import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createSupabase } from './supabase';
import * as core from './syncCore';

const DATA_KEY = 'cardbase.collection.v1';
const CONFIG_KEY = 'cardbase.cloud.config.v1';
const SESSION_KEY = 'cardbase.session.v1';

const readJson = async (key) => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const session = {
  load: async () => {
    try {
      const raw = await SecureStore.getItemAsync(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  save: (s) => SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(s)),
  clear: () => SecureStore.deleteItemAsync(SESSION_KEY),
};

const supabase = createSupabase({
  getConfig: () => readJson(CONFIG_KEY),
  loadSession: session.load,
  saveSession: session.save,
  clearSession: session.clear,
});

const Ctx = createContext(null);
export const useCollection = () => useContext(Ctx);

export function CollectionProvider({ children }) {
  const [local, setLocal] = useState(null);
  const [config, setConfig] = useState(null);
  const [account, setAccount] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);
  const localRef = useRef(null);
  const busy = useRef(false);

  const commit = useCallback((next) => {
    localRef.current = next;
    setLocal(next);
    AsyncStorage.setItem(DATA_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  useEffect(() => {
    (async () => {
      const saved = (await readJson(DATA_KEY)) || core.emptyLocal();
      localRef.current = saved;
      setLocal(saved);
      setConfig(await readJson(CONFIG_KEY));
      const s = await session.load();
      setAccount(s ? s.user : null);
    })();
  }, []);

  const sync = useCallback(async () => {
    if (busy.current || !localRef.current) return;
    if (!(await readJson(CONFIG_KEY)) || !(await session.load())) return;
    busy.current = true;
    setSyncing(true);
    try {
      const snapshot = localRef.current;
      const rows = core.rowsToPush(snapshot);
      if (rows.length) await supabase.push(rows);
      let next = core.afterPush(localRef.current, rows, snapshot);
      const pulled = await supabase.pull(core.pullSince(next));
      next = core.applyPulled(next, pulled).local;
      commit(next);
      setError(null);
    } catch (e) {
      setError(e.message);
      if (/sign in again/i.test(e.message)) setAccount(null);
    } finally {
      busy.current = false;
      setSyncing(false);
    }
  }, [commit]);

  // Sync when the app opens, comes back to the front, and every 2 minutes while open.
  useEffect(() => {
    if (!local || !account) return undefined;
    sync();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') sync(); });
    const every = setInterval(sync, 2 * 60_000);
    return () => { sub.remove(); clearInterval(every); };
  }, [Boolean(local), account?.id, sync]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(() => ({
    ready: Boolean(local),
    cards: local ? core.sortedCards(local) : [],
    pendingCount: local ? Object.keys(local.pending).length : 0,
    lastSyncAt: local?.lastSyncAt || null,
    config,
    account,
    syncing,
    error,
    sync,
    addCard(card) {
      commit(core.addCard(localRef.current, card));
      setTimeout(sync, 0);
    },
    updateCard(id, patch) {
      commit(core.updateCard(localRef.current, id, patch));
      setTimeout(sync, 0);
    },
    removeCard(id) {
      commit(core.removeCard(localRef.current, id));
      setTimeout(sync, 0);
    },
    async pair(next) {
      const prev = await readJson(CONFIG_KEY);
      if (prev && prev.url !== next.url) {
        await session.clear();
        setAccount(null);
        commit({ ...localRef.current, cursor: null });
      }
      await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(next));
      setConfig(next);
    },
    async unpair() {
      await supabase.signOut().catch(() => undefined);
      await AsyncStorage.removeItem(CONFIG_KEY);
      setConfig(null);
      setAccount(null);
    },
    async signIn(email, password) {
      const user = await supabase.signIn(email, password);
      // A new account starts from the whole cloud copy.
      commit({ ...localRef.current, cursor: null });
      setAccount(user);
    },
    async signOut() {
      await supabase.signOut();
      setAccount(null);
    },
  }), [local, config, account, syncing, error, sync, commit]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
