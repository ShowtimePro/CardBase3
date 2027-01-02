import { emptyLocal, rowsToPush, sortedCards, totals } from '../src/sync/syncCore';
import { PREVIEW, previewCollection } from '../src/sync/preview';

describe('browser preview', () => {
  it('is off in the phone app', () => {
    expect(PREVIEW).toBe(false);
  });
  it('holds made-up cards with nothing to send and no owner', () => {
    const local = previewCollection(emptyLocal());
    const cards = sortedCards(local);
    expect(cards.length).toBeGreaterThan(3);
    expect(cards.every((c) => c.id.startsWith('sample-') && /Sample/.test(c.name))).toBe(true);
    expect(rowsToPush(local)).toEqual([]);
    expect(local.owner).toBeNull();
    expect(totals(cards).value).toBeGreaterThan(0);
  });
});
