import { binders, byCategory, byYearBought, movers, performers, players, summary } from '../src/lib/portfolio';
import { amount, money, pct, signedMoney } from '../src/lib/format';
import { tradeTotals } from '../src/lib/trade';
import { worthGrading } from '../src/lib/worth';
import { flipMath } from '../src/lib/flip';
import { soldUrl } from '../src/lib/links';
import { editPatch } from '../src/sync/cardModel';
import { filterKind } from '../src/sync/syncCore';

const c = (id, x) => ({ id, name: 'Made Up', category: 'sports', gradeCompany: 'Raw', quantity: 1, ...x });
const cards = [
  c('a', { marketValue: 100, previousValue: 80, purchasePrice: 50, quantity: 2, binder: 'B', purchaseDate: '2025-01-02' }),
  c('b', { name: 'made  up', marketValue: 30, purchasePrice: 60, category: 'pokemon' }),
  c('c', { name: 'Other One', binder: 'A' }),
];

describe('portfolio', () => {
  it('adds up value, and gain only where a cost and a value are known', () => {
    expect(summary(cards)).toMatchObject({ value: 230, count: 4, unpriced: 1, cost: 160, gain: 70, gainPct: 43.75, change: { diff: 40, pct: 25 } });
    expect(summary([])).toMatchObject({ value: 0, gainPct: null, change: null });
  });
  it('groups players whatever the spacing and case', () => {
    expect(players(cards).map((p) => [p.label, p.count])).toEqual([['Made Up', 3], ['Other One', 1]]);
  });
  it('lists movers, performers, categories, years and binders', () => {
    expect(movers(cards).map((m) => [m.card.id, m.change.pct])).toEqual([['a', 25]]);
    expect(performers(cards)).toMatchObject({ best: [{ gain: 100, roi: 100 }], worst: [{ gain: -30, roi: -50 }] });
    expect(byCategory(cards).map((x) => x.label)).toEqual(['Sports', 'Pokémon']);
    expect(byYearBought(cards).map((x) => x.label).sort()).toEqual(['2025', 'No date']);
    expect(binders(cards)).toEqual(['A', 'B']);
    expect(filterKind(cards, 'unpriced').map((x) => x.id)).toEqual(['c']);
    expect(filterKind(cards, 'no-cost').map((x) => x.id)).toEqual(['c']);
  });
});

describe('tools', () => {
  it('formats and reads amounts', () => {
    expect([money(1234.5), money(1234.5, { short: true }), money(undefined), signedMoney(-5), pct(-2.25), amount('$1,250.50'), amount('x')]).toEqual(['$1,234.50', '$1,235', '—', '−$5.00', '−2.3%', 1250.5, 0]);
  });
  it('judges a trade, and says what has no price', () => {
    expect(tradeTotals([{ value: 100, quantity: 1 }], [{ value: 97, quantity: 1 }]).verdict).toBe('fair');
    expect(tradeTotals([{ value: 100, quantity: 1 }], [{ quantity: 1 }], 0, 150)).toMatchObject({ verdict: 'favours-you', unpriced: 1, diff: 50 });
  });
  it('judges grading like the desktop app', () => {
    // 30% × 300 + 45% × 100 + 15% × 50 + 10% × 40 = 146.50, less 35 and 40
    expect(worthGrading(40, { raw: 40, psa10: 300, psa9: 100, psa8: 50 })).toMatchObject({ expected: 146.5, gain: 71.5, verdict: 'yes' });
    expect(worthGrading(40, undefined).verdict).toBe('unknown');
    expect(worthGrading(40, { psa10: null, psa9: 10 }).note).toBe('No PSA 10 sales found');
  });
  it('works out a flip', () => {
    expect(flipMath({ buyPrice: 50, buyCosts: 0, gradingCost: 0, salePrice: 100, shippingCharged: 0, feePct: 13.25, feeFixed: 0.4, feeOnShipping: true, shippingCost: 5 })).toMatchObject({ fees: 13.65, profit: 31.35 });
  });
  it('builds the sold-listings link', () => {
    const url = new URL(soldUrl(c('x', { year: '2020', set: 'Example', cardNumber: '#5', gradeCompany: 'PSA', gradeValue: '10' })));
    expect(url.searchParams.get('_nkw')).toBe('2020 Example Made Up #5 PSA 10');
    expect(url.searchParams.get('LH_Sold')).toBe('1');
  });
});

describe('what you paid', () => {
  const form = { name: 'Made Up', gradeValue: '', quantity: '1', notes: '', autograph: 'none' };
  const card = c('a', { autograph: 'none', marketValue: 9, purchasePrice: 5 });
  it('can be changed or cleared without touching the value', () => {
    expect(editPatch(card, { ...form, purchasePrice: '5' })).toEqual({});
    expect(editPatch(card, { ...form, purchasePrice: '$1,250.5' })).toEqual({ purchasePrice: 1250.5 });
    expect(editPatch(card, { ...form, purchasePrice: '' })).toEqual({ purchasePrice: undefined });
  });
});
