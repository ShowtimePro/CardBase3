import { cardSummary } from '../src/sync/cardModel';
import { sortCards } from '../src/sync/syncCore';

// Made-up cards only.
describe('what the PC knows about a card', () => {
  const card = { id: 's1', name: 'Made-up Rookie', gradeCompany: 'PSA', gradeValue: '9', certNumber: '11112222', quantity: 1 };

  it('shows a drop in value with a minus sign', () => {
    expect(cardSummary({ ...card, marketValue: 80, previousValue: 100 })).toEqual(['Worth $80.00', '−$20.00 (−20.0%) since the last price update']);
  });

  it('says "1 sale" and skips an unreadable price date', () => {
    expect(cardSummary({ ...card, marketValue: 5, marketUpdatedAt: '2026-12-01T12:00:00Z', marketCount: 1 })[1]).toMatch(/^Priced .+ from 1 sale$/);
    expect(cardSummary({ ...card, marketValue: 5, marketUpdatedAt: 'not a date' })).toEqual(['Worth $5.00']);
  });

  it('shows the cost of an unpriced card', () => {
    expect(cardSummary({ ...card, purchasePrice: 12.5 })).toEqual(['Not priced yet: the PC prices it at its next price update.', 'Cost $12.50 each']);
  });

  it('shows PSA population without "higher" when PSA gave none', () => {
    expect(cardSummary({ ...card, psaPop: { cert: '11112222', total: 1234, higher: null } })).toContain('PSA pop 1,234');
    expect(cardSummary({ ...card, psaPop: { cert: '99990000', total: 1234, higher: 0 } }).some((l) => l.startsWith('PSA pop'))).toBe(false);
  });
});

describe('sorting My Cards', () => {
  const cards = [
    { id: 'a', name: 'Made-up Star', year: '2021', marketValue: 10, quantity: 3 },
    { id: 'b', name: 'Made-up Star', year: '2019' },
    { id: 'c', name: 'Another Made-up', marketValue: 25 },
  ];

  it('by value: total for all copies, unpriced last', () => {
    expect(sortCards(cards, 'value').map((c) => c.id)).toEqual(['a', 'c', 'b']);
  });

  it('by name: then by year', () => {
    expect(sortCards(cards, 'name').map((c) => c.id)).toEqual(['c', 'b', 'a']);
  });

  it('newest keeps the order given, and doesn’t change the list', () => {
    expect(sortCards(cards, 'newest')).toBe(cards);
    sortCards(cards, 'value');
    expect(cards.map((c) => c.id)).toEqual(['a', 'b', 'c']);
  });
});
