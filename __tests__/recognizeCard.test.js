import { recognizeCard } from '../src/recognition/recognizeCard';
import { parsePsaResponse, PsaLookupError } from '../src/services/psaApi';
import { CARD_CATALOGUE } from '../src/data/cards';

const LINES = ['2021 POKEMON SWSH BLACK STAR PROMO', 'CHARIZARD V', '#SWSH050', 'GEM MT 10', '61234567'];
const psaCard = { certNumber: '61234567', name: 'CHARIZARD V', grade: { company: 'PSA', label: 'GEM MT', value: '10' } };

describe('recognizeCard', () => {
  it('uses PSA when a cert number is found and lookup is configured', async () => {
    const lookup = jest.fn().mockResolvedValue(psaCard);
    const result = await recognizeCard({ lines: LINES, catalogue: CARD_CATALOGUE, lookup, psaConfigured: true });
    expect(lookup).toHaveBeenCalledWith('61234567');
    expect(result.source).toBe('psa');
    expect(result.needsReview).toBe(false);
  });

  it('does not look up a BGS slab at PSA, and keeps BGS as the grader', async () => {
    const lookup = jest.fn().mockResolvedValue(psaCard);
    const lines = ['BECKETT', '2020 PRIZM', 'CHARIZARD V', 'GEM MINT 9.5', '0012345678'];
    const result = await recognizeCard({ lines, catalogue: CARD_CATALOGUE, lookup, psaConfigured: true });
    expect(lookup).not.toHaveBeenCalled();
    expect(result.card.grade).toMatchObject({ company: 'BGS', value: '9.5' });
    expect(result.notes.join(' ')).toMatch(/BGS slab/);
  });

  it('prefers a barcode cert over the printed number', async () => {
    const lookup = jest.fn().mockResolvedValue(psaCard);
    await recognizeCard({ lines: LINES, barcodes: ['99887766'], catalogue: CARD_CATALOGUE, lookup, psaConfigured: true });
    expect(lookup).toHaveBeenCalledWith('99887766');
  });

  it('falls back to text matching when PSA lookup fails', async () => {
    const lookup = jest.fn().mockRejectedValue(new PsaLookupError('No data found'));
    const result = await recognizeCard({ lines: LINES, catalogue: CARD_CATALOGUE, lookup, psaConfigured: true });
    expect(result.source).toBe('text-match');
    expect(result.card).toMatchObject({ name: 'Charizard V', certNumber: '61234567', grade: { value: '10' } });
    expect(result.notes[0]).toMatch(/No data found/);
  });

  it('skips PSA and says so when no token is configured', async () => {
    const lookup = jest.fn();
    const result = await recognizeCard({ lines: LINES, catalogue: CARD_CATALOGUE, lookup, psaConfigured: false });
    expect(lookup).not.toHaveBeenCalled();
    expect(result.notes[0]).toMatch(/not configured/);
  });

  it('flags an unrecognised card for review', async () => {
    const result = await recognizeCard({ lines: ['BLURRY'], catalogue: CARD_CATALOGUE, psaConfigured: false });
    expect(result.source).toBe('none');
    expect(result.needsReview).toBe(true);
  });
});

describe('parsePsaResponse', () => {
  it('maps a successful response', () => {
    const card = parsePsaResponse({
      IsValidRequest: true,
      ServerMessage: 'Request successful',
      PSACert: { CertNumber: '61234567', Subject: 'CHARIZARD V', Brand: 'POKEMON SWSH BLACK STAR PROMO', Year: '2021', CardNumber: 'SWSH050', CardGrade: 'GEM MT 10', GradeDescription: 'GEM MT 10' },
    });
    expect(card).toMatchObject({ certNumber: '61234567', name: 'CHARIZARD V', year: '2021', cardNumber: 'SWSH050' });
  });
  it('throws on an invalid cert', () => {
    expect(() => parsePsaResponse({ IsValidRequest: false, ServerMessage: 'Invalid CertNo' })).toThrow('Invalid CertNo');
  });
  it('throws when no record exists', () => {
    expect(() => parsePsaResponse({ IsValidRequest: true, ServerMessage: 'No data found' })).toThrow('No data found');
  });
});
