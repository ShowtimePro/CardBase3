import { cardAutograph } from './cardModel';

// The phone's side of sync. The phone keeps every card locally and marks
// the ones it changed as pending until they reach the cloud. Order: send
// pending changes, then pull everything newer than the cursor.
export const OVERLAP_MS = 2 * 60_000;

// pending[id] holds the time of the phone's latest edit to that card; it is
// sent as modified_at. `owner` is the project + account the cards belong to.
export const emptyLocal = (owner = null) => ({ cards: {}, pending: {}, cursor: null, lastSyncAt: null, owner });

export function pullSince(local) {
  if (!local.cursor) return undefined;
  return new Date(new Date(local.cursor).getTime() - OVERLAP_MS).toISOString();
}

export function addCard(local, card, now = new Date()) {
  return { ...local, cards: { ...local.cards, [card.id]: card }, pending: { ...local.pending, [card.id]: now.toISOString() } };
}

export function updateCard(local, id, patch, now = new Date()) {
  if (!local.cards[id]) return local;
  return { ...local, cards: { ...local.cards, [id]: { ...local.cards[id], ...patch } }, pending: { ...local.pending, [id]: now.toISOString() } };
}

export function removeCard(local, id, now = new Date()) {
  const cards = { ...local.cards };
  delete cards[id];
  return { ...local, cards, pending: { ...local.pending, [id]: now.toISOString() } };
}

export function rowsToPush(local, now = new Date()) {
  // Older saves marked pending cards with `true`; those go up with the send time.
  const when = (id) => (typeof local.pending[id] === 'string' ? local.pending[id] : now.toISOString());
  return Object.keys(local.pending).map((id) => (local.cards[id]
    ? { id, data: local.cards[id], deleted: false, modified_at: when(id) }
    : { id, data: {}, deleted: true, modified_at: when(id) }));
}

/** Clears the pending marks for rows that were sent (unless changed again meanwhile). */
export function afterPush(local, sent, snapshot) {
  const pending = { ...local.pending };
  for (const r of sent) {
    const same = JSON.stringify(local.cards[r.id] ?? null) === JSON.stringify(snapshot.cards[r.id] ?? null)
      && local.pending[r.id] === snapshot.pending[r.id];
    if (same) delete pending[r.id];
  }
  return { ...local, pending };
}

/**
 * The result of a sync, worked out from the phone's state as it is now
 * (`latest`), so cards added or removed while the sync was running are kept.
 */
export function finishSync(latest, sent, snapshot, pulled, now = new Date()) {
  return applyPulled(afterPush(latest, sent, snapshot), pulled, now).local;
}

export const ownerOf = (config, user) => (config?.url && user?.id ? `${config.url}|${user.id}` : null);

/**
 * Makes sure the saved cards belong to `owner` before anything is sent.
 * Cards saved before any account was used go up to the first one. If the
 * cards belong to a different project or account, none of them (and none
 * of its pending changes) go to the new one: the phone starts again from
 * the new account's cloud copy, and `reset` tells the caller to keep a
 * copy of the old state.
 */
export function forOwner(local, owner) {
  if (local.owner === owner) return { local, reset: false };
  if (!local.owner) return { local: { ...local, owner }, reset: false };
  return { local: emptyLocal(owner), reset: true };
}

/** Reads the saved collection. Throws if it is there but can't be read. */
export function parseSaved(raw) {
  if (raw === null || raw === undefined) return emptyLocal();
  const j = JSON.parse(raw);
  const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (!isMap(j) || !isMap(j.cards) || !isMap(j.pending)) throw new Error('Saved cards are not in the expected format');
  return { cursor: null, lastSyncAt: null, owner: null, ...j };
}

export function applyPulled(local, rows, now = new Date()) {
  const cards = { ...local.cards };
  let cursor = local.cursor;
  let changed = 0;
  for (const row of rows) {
    if (row.updated_at && (!cursor || row.updated_at > cursor)) cursor = row.updated_at;
    if (local.pending[row.id]) continue; // our newer change goes up next sync
    if (row.deleted) {
      if (cards[row.id]) { delete cards[row.id]; changed++; }
    } else if (JSON.stringify(cards[row.id]) !== JSON.stringify({ ...row.data, id: row.id })) {
      cards[row.id] = { ...row.data, id: row.id };
      changed++;
    }
  }
  return { local: { ...local, cards, cursor, lastSyncAt: now.toISOString() }, changed };
}

export function sortedCards(local) {
  return Object.values(local.cards).sort((a, b) => String(b.addedAt || '').localeCompare(String(a.addedAt || '')));
}

export function totals(cards) {
  let value = 0;
  let count = 0;
  for (const c of cards) {
    const q = Number(c.quantity) || 1;
    count += q;
    if (typeof c.marketValue === 'number') value += c.marketValue * q;
  }
  return { value, count };
}

function base64UrlDecode(s) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const t = s.replace(/-/g, '+').replace(/_/g, '/');
  let bits = 0;
  let value = 0;
  let out = '';
  for (const ch of t) {
    const i = chars.indexOf(ch);
    if (i < 0) throw new Error('bad base64');
    value = (value << 6) | i;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((value >> bits) & 0xff);
    }
  }
  return out;
}

/** True for keys meant to be public: sb_publishable_… or a legacy JWT whose role is anon. */
export function isPublicKey(key) {
  if (typeof key !== 'string') return false;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  const parts = key.split('.');
  if (parts.length !== 3 || !parts.every((p) => /^[A-Za-z0-9_-]+$/.test(p))) return false;
  try {
    return JSON.parse(base64UrlDecode(parts[1])).role === 'anon';
  } catch {
    return false;
  }
}

/**
 * Checks a project address and key, wherever they came from. Only an
 * https origin (no user name, path, query or fragment) and a public key
 * pass. Returns the cleaned config or null.
 */
export function checkConfig(c) {
  if (!c || typeof c.url !== 'string' || !isPublicKey(c.key)) return null;
  const m = /^https:\/\/([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)(:\d{1,5})?\/?$/i.exec(c.url.trim());
  if (!m) return null;
  return { url: `https://${m[1].toLowerCase()}${m[2] || ''}`, key: c.key };
}

/** Reads the code the desktop app shows under Settings → Phone sync. */
export function parsePairingCode(text) {
  try {
    const j = JSON.parse(text);
    if (j && j.cardbase === 1) return checkConfig(j);
  } catch {
    // not ours
  }
  return null;
}

/** Cards whose title, grade or notes contain every word typed (any order, any case). */
export function filterCards(cards, query, label = (c) => '') {
  const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return cards;
  return cards.filter((c) => {
    const text = [c.year, c.set, c.name, c.cardNumber ? `#${c.cardNumber}` : '', label(c), c.certNumber, c.notes].filter(Boolean).join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** 'newest' (the default order), 'value' (highest first; unpriced last) or 'name' (A to Z). */
/** 'all', 'graded' (any grader), 'raw', 'signed' (an autograph, graded or not), 'unpriced' or 'no-cost'. */
export function filterKind(cards, kind) {
  if (kind === 'graded') return cards.filter((c) => c.gradeCompany && c.gradeCompany !== 'Raw');
  if (kind === 'raw') return cards.filter((c) => !c.gradeCompany || c.gradeCompany === 'Raw');
  if (kind === 'unpriced') return cards.filter((c) => typeof c.marketValue !== 'number');
  if (kind === 'no-cost') return cards.filter((c) => typeof c.purchasePrice !== 'number');
  // Older cards with no autograph saved count by their words ("Auto" in the name), as on the PC.
  if (kind === 'signed') return cards.filter((c) => cardAutograph(c).autograph !== 'none');
  return cards;
}

export function sortCards(cards, by) {
  if (by === 'value') {
    const v = (c) => (typeof c.marketValue === 'number' ? c.marketValue * (Number(c.quantity) || 1) : -1);
    return [...cards].sort((a, b) => v(b) - v(a));
  }
  if (by === 'name') return [...cards].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')) || String(a.year || '').localeCompare(String(b.year || '')));
  return cards;
}
