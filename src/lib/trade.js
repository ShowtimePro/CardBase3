// From the desktop app (src/lib/trade.ts): keep the two the same.
const round2 = (n) => Math.round(n * 100) / 100;
/** Within this % either way, a trade counts as fair. */
export const FAIR_PCT = 5;
const sum = (items) => items.reduce((s, i) => s + (i.value ?? 0) * i.quantity, 0);

export function tradeTotals(give, get, cashGive = 0, cashGet = 0) {
  const g = round2(sum(give) + cashGive);
  const r = round2(sum(get) + cashGet);
  const diff = round2(r - g);
  const base = Math.max(g, r);
  const off = base > 0 ? (Math.abs(diff) / base) * 100 : 0;
  return {
    give: g, get: r, diff, pct: g > 0 ? round2((diff / g) * 100) : null,
    verdict: off <= FAIR_PCT ? 'fair' : diff > 0 ? 'favours-you' : 'favours-them',
    unpriced: [...give, ...get].filter((i) => i.value === undefined).length,
  };
}
