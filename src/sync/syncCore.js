// The phone's side of sync. The phone keeps every card locally and marks
// the ones it changed as pending until they reach the cloud. Order: send
// pending changes, then pull everything newer than the cursor.
export const OVERLAP_MS = 2 * 60_000;

export const emptyLocal = () => ({ cards: {}, pending: {}, cursor: null, lastSyncAt: null });

export function pullSince(local) {
  if (!local.cursor) return undefined;
  return new Date(new Date(local.cursor).getTime() - OVERLAP_MS).toISOString();
}

export function addCard(local, card) {
  return { ...local, cards: { ...local.cards, [card.id]: card }, pending: { ...local.pending, [card.id]: true } };
}

export function updateCard(local, id, patch) {
  if (!local.cards[id]) return local;
  return { ...local, cards: { ...local.cards, [id]: { ...local.cards[id], ...patch } }, pending: { ...local.pending, [id]: true } };
}

export function removeCard(local, id) {
  const cards = { ...local.cards };
  delete cards[id];
  return { ...local, cards, pending: { ...local.pending, [id]: true } };
}

export function rowsToPush(local, now = new Date()) {
  const at = now.toISOString();
  return Object.keys(local.pending).map((id) => (local.cards[id]
    ? { id, data: local.cards[id], deleted: false, modified_at: at }
    : { id, data: {}, deleted: true, modified_at: at }));
}

/** Clears the pending marks for rows that were sent (unless changed again meanwhile). */
export function afterPush(local, sent, snapshot) {
  const pending = { ...local.pending };
  for (const r of sent) {
    const same = JSON.stringify(local.cards[r.id] ?? null) === JSON.stringify(snapshot.cards[r.id] ?? null);
    if (same) delete pending[r.id];
  }
  return { ...local, pending };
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

/** Reads the code the desktop app shows under Settings → Phone sync. */
export function parsePairingCode(text) {
  try {
    const j = JSON.parse(text);
    if (j && j.cardbase === 1 && /^https:\/\//.test(j.url) && typeof j.key === 'string' && j.key) return { url: j.url, key: j.key };
  } catch {
    // not ours
  }
  return null;
}
