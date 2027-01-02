// Adds up the collection for Home, Players and Insights, with the desktop app's
// rules: gain counts only cards with both a cost and a value.
import { gradeLabel } from '../sync/cardModel';

const round2 = (n) => Math.round(n * 100) / 100;
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const copies = (c) => Number(c.quantity) || 1;
export const lineValue = (c) => (num(c.marketValue) ? c.marketValue * copies(c) : 0);

/** Change since the PC's last price update, for one card: { diff, pct } or null. */
export function cardChange(c) {
  if (!num(c.marketValue) || !num(c.previousValue) || c.previousValue <= 0 || c.previousValue === c.marketValue) return null;
  const diff = c.marketValue - c.previousValue;
  return { diff: round2(diff), pct: round2((diff / c.previousValue) * 100) };
}

export function summary(cards) {
  let value = 0, count = 0, cost = 0, costedValue = 0, before = 0, after = 0, priced = 0;
  for (const c of cards) {
    const q = copies(c);
    count += q;
    if (!num(c.marketValue)) continue;
    priced += 1;
    value += c.marketValue * q;
    if (num(c.purchasePrice)) { cost += c.purchasePrice * q; costedValue += c.marketValue * q; }
    if (num(c.previousValue) && c.previousValue > 0) { before += c.previousValue * q; after += c.marketValue * q; }
  }
  const gain = costedValue - cost;
  return {
    value: round2(value), count, entries: cards.length, unpriced: cards.length - priced,
    cost: round2(cost), gain: round2(gain), gainPct: cost > 0 ? round2((gain / cost) * 100) : null,
    change: before > 0 ? { diff: round2(after - before), pct: round2(((after - before) / before) * 100) } : null,
  };
}

/** Cards whose price moved most since the last update, biggest % first. */
export const movers = (cards, n = 8) => cards.map((card) => ({ card, change: cardChange(card) })).filter((m) => m.change)
  .sort((a, b) => Math.abs(b.change.pct) - Math.abs(a.change.pct)).slice(0, n);

export const mostValuable = (cards, n = 8) => cards.filter((c) => num(c.marketValue)).sort((a, b) => lineValue(b) - lineValue(a)).slice(0, n);

/** Groups cards, adding up value, copies and gain; most valuable first. */
export function buckets(cards, keyOf) {
  const map = new Map();
  for (const c of cards) {
    const label = keyOf(c);
    if (!map.has(label)) map.set(label, []);
    map.get(label).push(c);
  }
  const total = cards.reduce((n, c) => n + lineValue(c), 0);
  return [...map].map(([label, list]) => {
    const s = summary(list);
    return { label, cards: list, ...s, share: total > 0 ? round2((s.value / total) * 100) : 0 };
  }).sort((a, b) => b.value - a.value || b.count - a.count || a.label.localeCompare(b.label));
}

const CATEGORY = { sports: 'Sports', pokemon: 'Pokémon', other: 'Other' };
export const byCategory = (cards) => buckets(cards, (c) => (CATEGORY[c.category] ? c.category : 'other')).map((b) => ({ ...b, key: b.label, label: CATEGORY[b.label] }));
export const byGrade = (cards) => buckets(cards, gradeLabel);
export const bySet = (cards) => buckets(cards, (c) => [c.year, c.set].filter(Boolean).join(' ') || 'No set');
export const byYearBought = (cards) => buckets(cards, (c) => (/^\d{4}/.test(c.purchaseDate || '') ? c.purchaseDate.slice(0, 4) : 'No date'));
export const binders = (cards) => [...new Set(cards.map((c) => c.binder?.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));

const playerKey = (name) => String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
/** Every player or Pokémon; the spelling used most often names the group. */
export function players(cards) {
  return buckets(cards.filter((c) => playerKey(c.name)), (c) => playerKey(c.name)).map((b) => {
    const names = new Map();
    for (const c of b.cards) names.set(c.name.trim(), (names.get(c.name.trim()) || 0) + 1);
    return { ...b, key: b.label, label: [...names].sort((x, y) => y[1] - x[1])[0][0] };
  });
}

/** Cards with a cost and a value, best and worst return. */
export function performers(cards, n = 5) {
  const list = cards.filter((c) => num(c.purchasePrice) && c.purchasePrice > 0 && num(c.marketValue)).map((card) => ({
    card, gain: round2((card.marketValue - card.purchasePrice) * copies(card)), roi: round2(((card.marketValue - card.purchasePrice) / card.purchasePrice) * 100),
  })).sort((a, b) => b.roi - a.roi);
  return { best: list.filter((p) => p.gain > 0).slice(0, n), worst: list.filter((p) => p.gain < 0).reverse().slice(0, n) };
}
