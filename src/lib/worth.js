// From the desktop app (worthGrading in src/lib/grading.ts): keep the two the same.
// What a card's PSA grades sell for (gradeCheck) is found on the PC and syncs with the card.
const round2 = (n) => Math.round(n * 100) / 100;
const finite = (n) => typeof n === 'number' && Number.isFinite(n);
export const DEFAULT_WORTH = { gradingFee: 25, shipping: 10, odds: { psa10: 30, psa9: 45, psa8: 15 } };

export function worthGrading(rawValue, check, s = DEFAULT_WORTH) {
  const cost = round2(Math.max(0, s.gradingFee || 0) + Math.max(0, s.shipping || 0));
  const raw = finite(rawValue) && rawValue > 0 ? rawValue : check?.raw ?? null;
  const unknown = (note) => ({ raw, expected: null, cost, gain: null, verdict: 'unknown', note });
  if (!check) return unknown('Not checked yet');
  if (raw === null) return unknown('No raw value yet');
  if (!finite(check.psa10) || !finite(check.psa9)) return unknown(`No ${finite(check.psa10) ? 'PSA 9' : 'PSA 10'} sales found`);
  const p10 = s.odds.psa10 / 100, p9 = s.odds.psa9 / 100, p8 = s.odds.psa8 / 100;
  const expected = p10 * check.psa10 + p9 * check.psa9 + p8 * (check.psa8 ?? raw) + Math.max(0, 1 - p10 - p9 - p8) * raw;
  const gain = round2(expected - cost - raw);
  // Worth it when the expected gain covers the cost again: grading is a gamble and takes months.
  return { raw, expected: round2(expected), cost, gain, verdict: gain >= Math.max(cost, 10) ? 'yes' : gain > 0 ? 'maybe' : 'no', note: finite(check.psa8) ? '' : 'No PSA 8 sales: counted at the raw value' };
}
