import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createSupabase } from './supabase';
import * as core from './syncCore';
import { actionRows, addAction, markSent, parseActions, settle, toSend, withActions } from './actions';
import { applyExtras, emptyExtras, parseExtras, SECTIONS } from './extras';
import { collectionKey, PREVIEW, previewCollection, previewExtras } from './preview';

const DATA_KEY = collectionKey(PREVIEW);
const EXTRAS_KEY = 'cardbase.extras.v1';
const ACTIONS_KEY = 'cardbase.phoneActions.v1';
const ACTIONS_UNREADABLE_KEY = 'cardbase.phoneActions.unreadable.v1';
const CONFIG_KEY = 'cardbase.cloud.config.v1';
const SESSION_KEY = 'cardbase.session.v1';
// Copies kept instead of being written over: saved data that couldn't be
// read, and the cards of a previous account when a different one signs in.
const UNREADABLE_KEY = 'cardbase.collection.unreadable.v1';
const PREVIOUS_OWNER_KEY = 'cardbase.collection.previous-owner.v1';

const UNREADABLE_MESSAGE = 'Couldn’t read the cards saved on this phone, so nothing is being saved or synced right now. Close and reopen the app.';

const readJson = async (key) => {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

// No config means no sync.
const readConfig = async () => core.checkConfig(await readJson(CONFIG_KEY));

/** Loads the saved collection. `ok: false` means it is there but couldn't be read. */
async function loadCollection() {
  let raw;
  try {
    raw = await AsyncStorage.getItem(DATA_KEY);
  } catch {
    return { ok: false };
  }
  try {
    return { ok: true, local: core.parseSaved(raw) };
  } catch {
    await AsyncStorage.setItem(UNREADABLE_KEY, raw).catch(() => undefined);
    return { ok: false };
  }
}

// Browsers have no secure store, so there the sign-in is kept in the browser's own storage for this page.
const secrets = PREVIEW
  ? { get: (k) => AsyncStorage.getItem(k), set: (k, v) => AsyncStorage.setItem(k, v), remove: (k) => AsyncStorage.removeItem(k) }
  : { get: (k) => SecureStore.getItemAsync(k), set: (k, v) => SecureStore.setItemAsync(k, v), remove: (k) => SecureStore.deleteItemAsync(k) };

/** Changes to the watchlist, alerts and sales that the PC hasn't applied yet. Unreadable ones are set aside, not written over. */
async function loadActions() {
  const raw = await AsyncStorage.getItem(ACTIONS_KEY).catch(() => null);
  try {
    return parseActions(raw);
  } catch {
    await AsyncStorage.setItem(ACTIONS_UNREADABLE_KEY, raw).catch(() => undefined);
    return [];
  }
}

const session = {
  load: async () => {
    try {
      const raw = await secrets.get(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  save: (s) => secrets.set(SESSION_KEY, JSON.stringify(s)),
  clear: () => secrets.remove(SESSION_KEY),
};

const supabase = createSupabase({
  getConfig: readConfig,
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
  const [storageError, setStorageError] = useState(null);
  const [extras, setExtras] = useState(emptyExtras);
  const extrasRef = useRef(extras);
  const [actions, setActions] = useState([]);
  const actionsRef = useRef(actions);
  const localRef = useRef(null);
  const busy = useRef(false);
  // True when the saved collection couldn't be read: nothing is saved or synced.
  const unreadable = useRef(false);
  // True in a browser that isn't connected: the cards are made up, so nothing is saved or synced.
  const samples = useRef(false);
  const [showingSamples, setShowingSamples] = useState(false);
  // Goes up whenever the project or account changes; a sync that started
  // before that throws its result away.
  const generation = useRef(0);
  const syncRef = useRef(null);

  const commitExtras = useCallback((next) => {
    extrasRef.current = next;
    setExtras(next);
    if (samples.current) return;
    // Only a copy of what the PC sent, so a failed save just means fetching it again.
    AsyncStorage.setItem(EXTRAS_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  const commitActions = useCallback((next) => {
    if (next === actionsRef.current) return;
    actionsRef.current = next;
    setActions(next);
    if (samples.current) return;
    AsyncStorage.setItem(ACTIONS_KEY, JSON.stringify(next)).catch((e) => setError(`Couldn’t save your change on this phone: ${e.message}`));
  }, []);

  const commit = useCallback((next) => {
    localRef.current = next;
    setLocal(next);
    if (unreadable.current || samples.current) return;
    AsyncStorage.setItem(DATA_KEY, JSON.stringify(next))
      .catch((e) => setError(`Couldn’t save your cards on this phone: ${e.message}`));
  }, []);

  /** Opens the real saved collection, or the made-up one in a browser that isn't connected. */
  const open = useCallback(async (useSamples) => {
    let saved;
    let more;
    if (useSamples) {
      saved = previewCollection(core.emptyLocal());
      more = previewExtras(emptyExtras());
    } else {
      const loaded = await loadCollection();
      unreadable.current = !loaded.ok;
      setStorageError(loaded.ok ? null : UNREADABLE_MESSAGE);
      saved = loaded.ok ? loaded.local : core.emptyLocal();
      more = parseExtras(await AsyncStorage.getItem(EXTRAS_KEY).catch(() => null), saved.owner);
    }
    const queued = useSamples ? [] : await loadActions();
    samples.current = useSamples;
    setShowingSamples(useSamples);
    localRef.current = saved;
    extrasRef.current = more;
    setExtras(more);
    actionsRef.current = queued;
    setActions(queued);
    setLocal(saved);
  }, []);

  useEffect(() => {
    (async () => {
      const cfg = await readConfig();
      await open(PREVIEW && !cfg);
      setConfig(cfg);
      const s = await session.load();
      setAccount(s ? s.user : null);
    })();
  }, [open]);

  const sync = useCallback(async () => {
    if (busy.current || !localRef.current || unreadable.current || samples.current) return;
    const cfg = await readConfig();
    const s = await session.load();
    const owner = core.ownerOf(cfg, s?.user);
    if (!owner || busy.current) return;
    busy.current = true;
    setSyncing(true);
    const started = generation.current;
    try {
      const checked = core.forOwner(localRef.current, owner);
      if (checked.reset) {
        // Different project or account: keep a copy of the old cards, send none of them.
        await AsyncStorage.setItem(PREVIOUS_OWNER_KEY, JSON.stringify(localRef.current));
      }
      if (checked.local !== localRef.current) commit(checked.local);
      const snapshot = localRef.current;
      const rows = core.rowsToPush(snapshot);
      if (rows.length) await supabase.push(rows, s.user.id);
      if (generation.current !== started) return;
      const sending = toSend(actionsRef.current, owner);
      let notSent = null; // doesn't stop the cards from coming in
      if (sending.length) {
        await supabase.pushActions(actionRows(sending), s.user.id)
          .then((r) => { if (!r.missing && generation.current === started) commitActions(markSent(actionsRef.current, sending)); }, (e) => { notSent = e; });
      }
      if (generation.current !== started) return;
      // The PC's lists before the cards: once it says a sale is done, its new card count is already there to pull.
      const have = extrasRef.current.owner === owner ? extrasRef.current : emptyExtras(owner);
      const more = await supabase.pullExtras(core.pullSince(have));
      const pulled = await supabase.pull(core.pullSince(snapshot));
      if (generation.current !== started || localRef.current.owner !== owner) return;
      const lists = applyExtras(have, more);
      commit(core.finishSync(localRef.current, rows, snapshot, pulled));
      commitExtras(lists);
      commitActions(settle(actionsRef.current, lists.sections.done));
      if (notSent) throw notSent;
      setError(null);
    } catch (e) {
      if (generation.current !== started) return;
      setError(e.message);
      if (/sign in again/i.test(e.message)) setAccount(null);
    } finally {
      busy.current = false;
      setSyncing(false);
      // The account changed mid-sync: sync again for the new one.
      if (generation.current !== started) setTimeout(() => syncRef.current?.(), 0);
    }
  }, [commit, commitExtras, commitActions]);
  syncRef.current = sync;

  // Sync when the app opens, comes back to the front, and every 2 minutes while open.
  useEffect(() => {
    if (!local || !account) return undefined;
    sync();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') sync(); });
    const every = setInterval(sync, 2 * 60_000);
    return () => { sub.remove(); clearInterval(every); };
  }, [Boolean(local), account?.id, sync]); // eslint-disable-line react-hooks/exhaustive-deps

  // Changes waiting for the PC, for the account whose cards these are.
  const waiting = useMemo(() => (showingSamples ? actions : actions.filter((a) => a.owner === local?.owner)), [actions, local?.owner, showingSamples]);
  const shown = useMemo(() => withActions({ sections: extras.sections, cards: local ? core.sortedCards(local) : [] }, waiting), [extras, local, waiting]);

  const value = useMemo(() => ({
    ready: Boolean(local),
    showingSamples,
    cards: shown.cards,
    extras: { missing: extras.missing, ...Object.fromEntries(SECTIONS.map((k) => [k, shown.sections[k] || []])) },
    waitingCount: waiting.length,
    // Watchlist, alerts and sales belong to an account, so changing them needs one.
    canEdit: showingSamples || Boolean(account && local?.owner),
    /** Makes a change the PC will apply (see actions.js). */
    act(action) {
      commitActions(addAction(actionsRef.current, action, samples.current ? 'samples' : localRef.current.owner));
      setTimeout(sync, 0);
    },
    pendingCount: local ? Object.keys(local.pending).length : 0,
    lastSyncAt: local?.lastSyncAt || null,
    config,
    account,
    syncing,
    error: storageError || error,
    storageError,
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
    async pair(raw) {
      const next = core.checkConfig(raw);
      if (!next) throw new Error('That isn’t a CardBase pairing code.');
      const prev = await readConfig();
      if (prev && prev.url !== next.url) {
        generation.current++;
        await session.clear();
        setAccount(null);
      }
      await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(next));
      if (samples.current) await open(false);
      setConfig(next);
    },
    async unpair() {
      generation.current++;
      await supabase.signOut().catch(() => undefined);
      await AsyncStorage.removeItem(CONFIG_KEY);
      setConfig(null);
      setAccount(null);
      if (PREVIEW) await open(true);
    },
    async signIn(email, password) {
      const user = await supabase.signIn(email, password);
      generation.current++;
      // Signing in pulls the whole cloud copy again. If it is a different
      // account, the next sync starts over for it (see forOwner).
      commit({ ...localRef.current, cursor: null });
      commitExtras({ ...extrasRef.current, cursor: null });
      setAccount(user);
    },
    async signOut() {
      generation.current++;
      await supabase.signOut();
      setAccount(null);
    },
  }), [local, extras, shown, waiting, commitActions, config, account, syncing, error, storageError, sync, commit, commitExtras, open, showingSamples]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
