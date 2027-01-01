import { filterCards, sortCards } from '../src/sync/syncCore';
import { gradeLabel } from '../src/sync/cardModel';

const cards = [
  { id: 'a', name: 'Made-up Rookie', year: '2020', set: 'Prizm', cardNumber: '12', gradeCompany: 'PSA', gradeValue: '10', autograph: 'graded', autoGrade: '10', marketValue: 300, quantity: 1, addedAt: '2026-03-01' },
  { id: 'b', name: 'Another Player', year: '2019', set: 'Topps Chrome', gradeCompany: 'Raw', marketValue: 20, quantity: 3, notes: 'PC binder', addedAt: '2026-02-01' },
  { id: 'c', name: 'Charmander', set: 'Base Set', gradeCompany: 'BGS', gradeValue: '9', quantity: 1, certNumber: '0011223344', addedAt: '2026-01-01' },
];

describe('searching My Cards', () => {
  it('matches every word, in any order, across name, set, grade and notes', () => {
    expect(filterCards(cards, 'prizm rookie', gradeLabel).map((c) => c.id)).toEqual(['a']);
    expect(filterCards(cards, 'psa 10', gradeLabel).map((c) => c.id)).toEqual(['a']);
    expect(filterCards(cards, 'auto 10', gradeLabel).map((c) => c.id)).toEqual(['a']);
    expect(filterCards(cards, 'binder', gradeLabel).map((c) => c.id)).toEqual(['b']);
    expect(filterCards(cards, '0011223344', gradeLabel).map((c) => c.id)).toEqual(['c']);
    expect(filterCards(cards, '#12', gradeLabel).map((c) => c.id)).toEqual(['a']);
  });
  it('shows everything with an empty search, and nothing for no match', () => {
    expect(filterCards(cards, '  ')).toBe(cards);
    expect(filterCards(cards, 'nobody')).toEqual([]);
  });
});

describe('sorting My Cards', () => {
  it('by value (whole holding), unpriced last', () => {
    expect(sortCards(cards, 'value').map((c) => c.id)).toEqual(['a', 'b', 'c']);
    // 3 copies at $20 = $60 beats a single $50 card
    expect(sortCards([{ id: 'x', marketValue: 50, quantity: 1 }, { id: 'y', marketValue: 20, quantity: 3 }], 'value').map((c) => c.id)).toEqual(['y', 'x']);
  });
  it('by name, and newest keeps the order given', () => {
    expect(sortCards(cards, 'name').map((c) => c.id)).toEqual(['b', 'c', 'a']);
    expect(sortCards(cards, 'newest')).toBe(cards);
  });
});

import { filterKind } from '../src/sync/syncCore';
describe('showing graded, raw or signed cards', () => {
  it('splits the cards by kind', () => {
    expect(filterKind(cards, 'graded').map((c) => c.id)).toEqual(['a', 'c']);
    expect(filterKind(cards, 'raw').map((c) => c.id)).toEqual(['b']);
    expect(filterKind(cards, 'signed').map((c) => c.id)).toEqual(['a']);
    expect(filterKind(cards, 'all')).toBe(cards);
  });
  it('counts older cards signed by their name, but not a card marked unsigned', () => {
    const older = [{ id: 'o1', name: 'Made-up Rookie Auto' }, { id: 'o2', name: 'Made-up Rookie' }, { id: 'o3', name: 'Made-up Rookie Auto', autograph: 'none' }];
    expect(filterKind(older, 'signed').map((c) => c.id)).toEqual(['o1']);
  });
  it('a card with no grade saved counts as raw', () => {
    expect(filterKind([{ id: 'x' }], 'raw')).toHaveLength(1);
  });
});
