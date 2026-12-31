import {
  extractCert, guessGrader, verifyUrl, populationText, createScanGate, slabResult, RESCAN_AFTER_MS,
} from '../src/recognition/slabBarcode';
import { parsePsaResponse } from '../src/services/psaApi';
import { buildCard } from '../src/sync/cardModel';

describe('extractCert', () => {
  test.each([
    ['12345678', '12345678'],
    [' 1234567 ', '1234567'],
    ['https://www.psacard.com/cert/87654321/PSA', '87654321'],
    ['https://www.cgccards.com/certlookup/4012345678/', '4012345678'],
    ['CERT-123456789012', '123456789012'],
  ])('%s', (data, cert) => expect(extractCert(data)).toBe(cert));

  test.each(['123456', '1234567890123', 'PSA', '', undefined])('rejects %s', (data) => {
    expect(extractCert(data)).toBeNull();
  });
});

test('guesses PSA for 7 to 10 digits, unless the code names another grader', () => {
  expect(guessGrader('1234567')).toBe('PSA');
  expect(guessGrader('1234567890')).toBe('PSA');
  expect(guessGrader('12345678901')).toBeNull();
  expect(guessGrader('4012345678', 'https://www.cgccards.com/certlookup/4012345678/')).toBe('CGC');
});

test('builds the verification addresses', () => {
  expect(verifyUrl('PSA', '12345678')).toBe('https://www.psacard.com/cert/12345678');
  expect(verifyUrl('CGC', '4012345678')).toBe('https://www.cgccards.com/certlookup/4012345678/');
  expect(verifyUrl('BGS', '1')).toBe('https://www.beckett.com/grading/card-lookup');
  expect(verifyUrl('SGC', '1')).toBe('https://gosgc.com/card-lookup');
  expect(verifyUrl('XYZ', '1')).toBeNull();
});

test('one slab triggers one lookup until it has left the view', () => {
  const gate = createScanGate();
  expect(gate.accept('11111111', 0)).toBe(true);
  expect(gate.accept('22222222', 10)).toBe(false); // locked while the sheet is open
  gate.release(100);
  expect(gate.accept('11111111', 200)).toBe(false);
  expect(gate.accept('11111111', 200 + RESCAN_AFTER_MS - 1)).toBe(false); // still in view
  expect(gate.accept('11111111', 200 + 3 * RESCAN_AFTER_MS)).toBe(true);
  gate.release(20000);
  expect(gate.accept('22222222', 20001)).toBe(true);
});

test('reads PSA population defensively', () => {
  const pop = (extra) => parsePsaResponse({ PSACert: { CertNumber: '1', ...extra } }).population;
  expect(pop({ TotalPopulation: 1200, PopulationHigher: 0 })).toEqual({ total: 1200, higher: 0 });
  expect(pop({ TotalPopulation: '5', PopulationHigher: 'n/a' })).toEqual({ total: 5, higher: null });
  expect(pop({})).toBeNull();
  expect(populationText({ total: 1200, higher: 34 })).toBe('PSA pop 1200 · 34 higher');
  expect(populationText({ total: 5, higher: null })).toBe('PSA pop 5');
  expect(populationText(null)).toBeNull();
});

describe('slabResult', () => {
  const lookup = jest.fn(async () => ({ name: 'PIKACHU', grade: { company: 'PSA', value: '10' } }));
  beforeEach(() => lookup.mockClear());

  test('looks PSA certs up', async () => {
    const r = await slabResult({ grader: 'PSA', cert: '12345678', lookup, psaConfigured: true });
    expect(lookup).toHaveBeenCalledWith('12345678');
    expect(r).toMatchObject({ source: 'psa', grader: 'PSA', card: { name: 'PIKACHU', certNumber: '12345678' } });
  });

  test('falls back to typing it in when PSA fails', async () => {
    const r = await slabResult({ grader: 'PSA', cert: '12345678', psaConfigured: true, lookup: async () => { throw new Error('nope'); } });
    expect(r).toMatchObject({ source: 'slab', card: { certNumber: '12345678' }, notes: ['PSA lookup failed: nope'] });
  });

  test('does not ask PSA about other graders', async () => {
    const r = await slabResult({ grader: 'BGS', cert: '0012345678', lookup, psaConfigured: true });
    expect(lookup).not.toHaveBeenCalled();
    expect(r).toMatchObject({ source: 'slab', grader: 'BGS', card: { certNumber: '0012345678' } });
  });
});

test('the chosen grader is saved with the card, not assumed to be PSA', () => {
  const card = buildCard({ name: 'x', gradeValue: '9.5', certNumber: '1234567' }, { company: 'BGS' });
  expect(card).toMatchObject({ gradeCompany: 'BGS', gradeValue: '9.5' });
  expect(buildCard({ name: 'x', gradeValue: '', certNumber: '1234567' }, { company: 'SGC' }).gradeCompany).toBe('SGC');
});

test('picks the grader a Beckett or SGC link names', () => {
  expect(guessGrader('0012345678', 'https://www.beckett.com/grading/card-lookup?item=0012345678')).toBe('BGS');
  expect(guessGrader('1234567', 'https://gosgc.com/card-lookup/1234567')).toBe('SGC');
  expect(guessGrader(null)).toBeNull();
});

test('a PSA slab without PSA lookup goes to typing it in, with a note', async () => {
  const lookup = jest.fn();
  const r = await slabResult({ grader: 'PSA', cert: '12345678', lookup, psaConfigured: false });
  expect(lookup).not.toHaveBeenCalled();
  expect(r).toMatchObject({ source: 'slab', grader: 'PSA', needsReview: true, card: { certNumber: '12345678' } });
  expect(r.notes).toHaveLength(1);
});

test('a grader picked with no grade typed is still saved, and Authentic keeps it', () => {
  expect(buildCard({ name: 'x', gradeValue: '', certNumber: '' }, { company: 'CGC' })).toMatchObject({ gradeCompany: 'CGC' });
  expect(buildCard({ name: 'x', gradeValue: '', certNumber: '' }, { company: 'CGC' })).not.toHaveProperty('gradeValue');
  expect(buildCard({ name: 'x', gradeValue: 'AUTHENTIC', certNumber: '1234567' }, { company: 'SGC' })).toMatchObject({ gradeCompany: 'SGC', gradeValue: 'Authentic' });
});
