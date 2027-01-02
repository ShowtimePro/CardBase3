import { sortCards } from '../src/sync/syncCore';

// Made-up cards only.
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
