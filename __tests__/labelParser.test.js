import { findCertNumber, findGrade, findYear, findCardNumber } from '../src/recognition/labelParser';

// Text as on-device OCR typically returns it from a PSA label.
const PSA_LABEL = [
  '2021 POKEMON SWSH BLACK STAR PROMO',
  'CHARIZARD V',
  '#SWSH050',
  'GEM MT 10',
  '61234567',
];

describe('findCertNumber', () => {
  it('finds an 8-digit cert on its own line', () => {
    expect(findCertNumber(PSA_LABEL)).toBe('61234567');
  });
  it('accepts a "CERT #" prefix and spaced digits', () => {
    expect(findCertNumber(['CERT # 8765 4321'])).toBe('87654321');
  });
  it('ignores years and card numbers', () => {
    expect(findCertNumber(['2021', '#SWSH050', 'PIKACHU 025'])).toBeNull();
  });
  it('ignores numbers that are too long', () => {
    expect(findCertNumber(['12345678901'])).toBeNull();
  });
});

describe('findGrade', () => {
  it.each([
    [['GEM MT 10'], 'GEM MT', '10'],
    [['GEM MINT 10'], 'GEM MT', '10'],
    [['MINT 9'], 'MINT', '9'],
    [['NM-MT 8'], 'NM-MT', '8'],
    [['NM MT 8'], 'NM-MT', '8'],
    [['EX-MT 6'], 'EX-MT', '6'],
    [['nm 7'], 'NM', '7'],
    [['MINT 8.5'], 'MINT', '8.5'],
  ])('reads %j', (lines, label, value) => {
    expect(findGrade(lines)).toEqual({ company: 'PSA', label, value });
  });
  it('does not read the "EX" in a card name as a grade', () => {
    expect(findGrade(['MEWTWO EX'])).toBeNull();
  });
  it('reads AUTHENTIC labels', () => {
    expect(findGrade(['AUTHENTIC'])).toEqual({ company: 'PSA', label: 'AUTHENTIC', value: null });
  });
});

describe('findYear and findCardNumber', () => {
  it('reads the year that starts the title line', () => {
    expect(findYear(PSA_LABEL)).toBe('2021');
  });
  it('reads the card number after #', () => {
    expect(findCardNumber(PSA_LABEL)).toBe('SWSH050');
  });
});
