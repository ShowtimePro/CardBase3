import { emptyLocal, rowsToPush, sortedCards, totals } from '../src/sync/syncCore';
import { collectionKey, PREVIEW, previewCollection } from '../src/sync/preview';

describe('browser preview', () => {
  it('is off in the phone app', () => {
    expect(PREVIEW).toBe(false);
    expect(collectionKey(PREVIEW)).toBe('cardbase.collection.v1');
  });
  it('keeps real cards apart from what an older preview saved', () => {
    expect(collectionKey(true)).not.toBe(collectionKey(false));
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
