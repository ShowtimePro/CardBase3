import { matchCard, MIN_CONFIDENCE } from '../src/recognition/cardMatcher';
import { CARD_CATALOGUE } from '../src/data/cards';

describe('matchCard', () => {
  it('finds the name among unrelated label lines', () => {
    const lines = ['2021 POKEMON SWSH BLACK STAR PROMO', 'CHARIZARD V', '#SWSH050', 'GEM MT 10', '61234567'];
    const result = matchCard(lines, CARD_CATALOGUE);
    expect(result.card.name).toBe('Charizard V');
    expect(result.confidence).toBeGreaterThanOrEqual(MIN_CONFIDENCE);
  });
  it('tolerates OCR slips', () => {
    expect(matchCard(['GENGAR VMAK'], CARD_CATALOGUE).card.name).toBe('Gengar VMAX');
  });
  it('joins a name split over two lines', () => {
    expect(matchCard(['LUGIA', 'VSTAR'], CARD_CATALOGUE).card.name).toBe('Lugia VSTAR');
  });
  it('returns null for text that matches nothing', () => {
    expect(matchCard(['THE QUICK BROWN FOX'], CARD_CATALOGUE)).toBeNull();
  });
});
