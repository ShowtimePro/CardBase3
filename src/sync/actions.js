// Changes made on the phone to what the PC owns: the watchlist, price alerts and
// sales. Each is kept on the phone, sent as its own `phone:…` row in
// cardbase_extras, and shown at once as if done. The PC applies it and lists its
// id under 'done'; then it's dropped here, because the PC's own copy has it.
// Shape of a change: { id, owner, at, sent, action: { type, … } }. The desktop app's
// src/lib/phoneActions.ts reads `action`: change both together.
const rand = () => Math.random().toString(36).slice(2, 12).padEnd(10, '0');
export const newId = (now = Date.now()) => `${now.toString(36)}-${rand()}`;

/** The time never goes backwards, so the PC applies changes in the order they were made. */
export function addAction(list, action, owner, now = new Date()) {
  const last = list.length ? Date.parse(list[list.length - 1].at) : 0;
  const at = new Date(Math.max(now.getTime(), last + 1)).toISOString();
  return [...list, { id: `phone:${newId(now.getTime())}`, owner, at, sent: false, action }];
}
export const toSend = (list, owner) => list.filter((a) => a.owner === owner && !a.sent);
export const actionRows = (list) => list.map((a) => ({ id: a.id, data: { at: a.at, action: a.action } }));
export const markSent = (list, sent) => { const ids = new Set(sent.map((a) => a.id)); return list.map((a) => (ids.has(a.id) ? { ...a, sent: true } : a)); };
/** Drops what the PC has applied. */
export function settle(list, done) {
  const ids = new Set((done || []).map((d) => d.id));
  return list.some((a) => ids.has(a.id)) ? list.filter((a) => !ids.has(a.id)) : list;
}

/** Reads the saved changes. Throws if they're there but can't be read: they may not have been sent yet. */
export function parseActions(raw) {
  if (raw === null || raw === undefined) return [];
  const j = JSON.parse(raw);
  if (!Array.isArray(j)) throw new Error('Saved changes are not in the expected format');
  return j.filter((a) => a && typeof a.id === 'string' && a.action && typeof a.action === 'object');
}

/** What to show: the PC's lists and the cards, with the waiting changes on top (marked `waiting`). */
export function withActions({ sections, cards }, list) {
  if (!list.length) return { sections, cards };
  let { watchlist = [], alerts = [], sales = [] } = sections;
  const undone = new Set(list.filter((a) => a.action.type === 'undoSale').map((a) => a.action.id));
  for (const { at, action: a } of list) {
    if (a.type === 'addWatch') {
      if (!watchlist.some((w) => w.id === a.watch.id)) watchlist = [{ ...a.watch, addedAt: at, waiting: true }, ...watchlist];
    } else if (a.type === 'removeWatch') {
      watchlist = watchlist.filter((w) => w.id !== a.id);
      alerts = alerts.filter((x) => x.targetId !== a.id);
    } else if (a.type === 'setTarget') {
      alerts = alerts.filter((x) => !(x.kind === 'watch' && x.targetId === a.watchId && x.direction === 'below'));
      if (a.alert) alerts = [{ ...a.alert, createdAt: at, waiting: true }, ...alerts];
    } else if (a.type === 'addAlert') {
      if (!alerts.some((x) => x.id === a.alert.id)) alerts = [{ ...a.alert, createdAt: at, waiting: true }, ...alerts];
    } else if (a.type === 'removeAlert') {
      alerts = alerts.filter((x) => x.id !== a.id);
    } else if (a.type === 'undoSale') {
      sales = sales.filter((s) => s.id !== a.id);
    } else if (a.type === 'addSale' && !undone.has(a.sale.id)) {
      const s = a.sale;
      if (!sales.some((x) => x.id === s.id)) sales = [{ ...s, waiting: true }, ...sales];
      // `had` is how many there were when it was sold: if the PC's new count is already here, it isn't taken off twice.
      cards = cards.flatMap((c) => {
        if (c.id !== s.cardId) return [c];
        const left = Math.min(Number(c.quantity) || 1, (Number(a.had) || 1) - s.quantity);
        return left > 0 ? [{ ...c, quantity: left }] : [];
      });
    }
  }
  return { sections: { ...sections, watchlist, alerts, sales }, cards };
}
