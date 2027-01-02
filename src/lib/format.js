/** "$1,234.50"; large amounts drop the cents when `short`. */
export const money = (n, { short = false } = {}) => {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  const digits = short && Math.abs(n) >= 1000 ? 0 : 2;
  return `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
};
export const signedMoney = (n, opts) => (n > 0 ? `+${money(n, opts)}` : money(n, opts));
export const pct = (n) => (typeof n === 'number' && Number.isFinite(n) ? `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}%` : '—');
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
/** What someone typed as an amount: "1,250.50" → 1250.5; anything else → 0. */
export const amount = (text) => { const n = Number(String(text ?? '').replace(/[$,\s]/g, '')); return Number.isFinite(n) && n > 0 ? n : 0; };
/** Today (or `d`) where the phone is, as YYYY-MM-DD. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const day = (iso) => {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(iso)) ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
