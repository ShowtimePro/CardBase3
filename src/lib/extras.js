// Works out what the Watchlist, Alerts, Sales and Grading screens show, with the
// desktop app's rules (src/lib/targets.ts, market.ts and grading.ts there).
const round2 = (n) => Math.round(n * 100) / 100;
const num = (v) => typeof v === 'number' && Number.isFinite(v);

/** "Close" means within this % above the target. */
const CLOSE_PCT = 10;
const ORDER = { hit: 0, close: 1, above: 2, unpriced: 3, none: 4 };

/** The watchlist with each card's buy target (its newest "drops to" alert), buys first. */
export function watchRows(watchlist, alerts) {
  return watchlist.map((item) => {
    const alert = alerts.filter((a) => a.kind === 'watch' && a.targetId === item.id && a.direction === 'below' && num(a.price))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0];
    const target = alert ? alert.price : null;
    const value = num(item.value) ? item.value : null;
    const gapPct = target && value !== null ? round2(((value - target) / target) * 100) : null;
    const status = target === null ? 'none' : value === null ? 'unpriced' : value <= target ? 'hit' : gapPct !== null && gapPct <= CLOSE_PCT ? 'close' : 'above';
    const change = value !== null && num(item.previousValue) && item.previousValue > 0 && item.previousValue !== value
      ? { diff: round2(value - item.previousValue), pct: round2(((value - item.previousValue) / item.previousValue) * 100) } : null;
    return { item, target, value, gapPct, status, change };
  }).sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.gapPct ?? Infinity) - (b.gapPct ?? Infinity));
}

/** Alerts with today's value: the ones that went off (newest first), then the ones still waiting. */
export function alertRows(alerts, cards, watchlist) {
  const values = new Map([...cards.map((c) => [`card:${c.id}`, c.marketValue]), ...watchlist.map((w) => [`watch:${w.id}`, w.value])]);
  const rows = alerts.filter((a) => num(a.price)).map((a) => ({ alert: a, value: values.get(`${a.kind}:${a.targetId}`) }));
  return {
    hit: rows.filter((r) => r.alert.triggeredAt).sort((a, b) => String(b.alert.triggeredAt).localeCompare(String(a.alert.triggeredAt))),
    waiting: rows.filter((r) => !r.alert.triggeredAt),
  };
}

export const saleProceeds = (s) => round2((s.price || 0) * (s.quantity || 1) - (s.fees || 0));
/** Null when the card had no cost. */
export const saleProfit = (s) => (num(s.cost) ? round2(saleProceeds(s) - s.cost * (s.quantity || 1)) : null);
export const saleYears = (sales) => [...new Set(sales.map((s) => String(s.date || '').slice(0, 4)).filter((y) => /^\d{4}$/.test(y)))].sort().reverse();
export function salesSummary(sales) {
  const costed = sales.filter((s) => num(s.cost));
  return {
    count: sales.reduce((n, s) => n + (s.quantity || 1), 0),
    proceeds: round2(sales.reduce((n, s) => n + saleProceeds(s), 0)),
    fees: round2(sales.reduce((n, s) => n + (s.fees || 0), 0)),
    profit: costed.length ? round2(costed.reduce((n, s) => n + saleProfit(s), 0)) : null,
    noCost: sales.length - costed.length,
  };
}

/** Days a batch has been out, or took. */
export function daysOut(batch, today) {
  const ms = Date.parse(`${batch.returnedAt || today}T00:00:00Z`) - Date.parse(`${batch.sentAt}T00:00:00Z`);
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 86_400_000)) : null;
}

/** The value history's points in the last `days` (all when null), oldest first. */
export function historyRange(history, days, now = Date.now()) {
  const from = days === null ? '' : new Date(now - days * 86_400_000).toISOString().slice(0, 10);
  return history.filter((h) => num(h.value) && typeof h.date === 'string' && h.date >= from).sort((a, b) => a.date.localeCompare(b.date));
}
