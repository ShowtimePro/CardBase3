import { buildCard, newId, parseGrade } from '../src/sync/cardModel';
import * as core from '../src/sync/syncCore';
import { fetchText, FETCH_TIMEOUT_MS } from '../src/services/fetchText';

describe('building a card from the Check Card form', () => {
  const now = new Date('2026-12-28T10:00:00Z');

  it('fills in a name and the defaults when the form is mostly empty', () => {
    const c = buildCard({ name: '   ', set: ' ', year: '', cardNumber: '', gradeValue: '', certNumber: '' }, { now });
    expect(c).toEqual({ id: c.id, name: 'Unnamed card', category: 'sports', gradeCompany: 'Raw', autograph: 'none', quantity: 1, notes: 'Scanned on phone', addedAt: '2026-12-28T10:00:00.000Z' });
  });

  it('gives every card its own id', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newId()));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^phone-[a-z0-9]+-[a-z0-9]+$/);
  });

  it('reads half grades and the grading company', () => {
    expect(parseGrade('SGC 9.5')).toEqual({ gradeCompany: 'SGC', gradeValue: '9.5' });
    expect(parseGrade('cgc 8')).toEqual({ gradeCompany: 'CGC', gradeValue: '8' });
    expect(parseGrade('NM-MT 8.5', { fromPsa: true })).toEqual({ gradeCompany: 'PSA', gradeValue: '8.5' });
    expect(parseGrade(undefined)).toEqual({ gradeCompany: 'Raw' });
  });

  it('uses the last number, so the grade wins over a number in the wording', () => {
    expect(parseGrade('BGS 10 PRISTINE 9.5')).toEqual({ gradeCompany: 'BGS', gradeValue: '9.5' });
  });
});

describe('sync basics', () => {
  it('pulls from 2 minutes before the last cursor, or everything the first time', () => {
    expect(core.pullSince(core.emptyLocal())).toBeUndefined();
    expect(core.pullSince({ ...core.emptyLocal(), cursor: '2026-12-28T10:00:00.000Z' })).toBe('2026-12-28T09:58:00.000Z');
  });

  it('ignores an edit to a card that isn’t there', () => {
    const l = core.emptyLocal();
    expect(core.updateCard(l, 'missing', { name: 'x' })).toBe(l);
  });

  it('counts quantities and adds up only known values', () => {
    expect(core.totals([
      { marketValue: 10, quantity: 2 },
      { marketValue: 5 },
      { quantity: 3 },
      { marketValue: '7', quantity: 1 },
    ])).toEqual({ value: 25, count: 7 });
    expect(core.totals([])).toEqual({ value: 0, count: 0 });
  });

  it('lists the newest cards first, and cards with no date last', () => {
    const l = { ...core.emptyLocal(), cards: {
      a: { id: 'a', addedAt: '2026-12-01T00:00:00Z' },
      b: { id: 'b' },
      c: { id: 'c', addedAt: '2026-12-20T00:00:00Z' },
    } };
    expect(core.sortedCards(l).map((c) => c.id)).toEqual(['c', 'a', 'b']);
  });

  it('removes a card the PC deleted, and counts what changed', () => {
    const l = { ...core.emptyLocal(), cards: { a: { id: 'a', name: 'A' }, b: { id: 'b', name: 'B' } } };
    const r = core.applyPulled(l, [
      { id: 'a', deleted: true, updated_at: '2026-12-28T01:00:00Z' },
      { id: 'b', data: { id: 'b', name: 'B' }, deleted: false, updated_at: '2026-12-28T00:30:00Z' },
      { id: 'gone', deleted: true, updated_at: '2026-12-28T00:10:00Z' },
    ], new Date('2026-12-28T02:00:00Z'));
    expect(r.changed).toBe(1);
    expect(Object.keys(r.local.cards)).toEqual(['b']);
    expect(r.local.cursor).toBe('2026-12-28T01:00:00Z');
    expect(r.local.lastSyncAt).toBe('2026-12-28T02:00:00.000Z');
  });

  it('turns down keys that aren’t text or aren’t a real key', () => {
    expect(core.isPublicKey(undefined)).toBe(false);
    expect(core.isPublicKey('sb_publishable_')).toBe(false);
    expect(core.isPublicKey('a.b.c')).toBe(false);
    expect(core.isPublicKey('a.b')).toBe(false);
    expect(core.checkConfig(null)).toBeNull();
    expect(core.checkConfig({ url: 'http://a.supabase.co', key: 'sb_publishable_x' })).toBeNull();
    expect(core.parsePairingCode('not json')).toBeNull();
    expect(core.parsePairingCode('{"cardbase":2,"url":"https://a.supabase.co","key":"sb_publishable_x"}')).toBeNull();
  });
});

describe('fetchText', () => {
  it('waits 20 seconds by default', () => {
    expect(FETCH_TIMEOUT_MS).toBe(20_000);
  });

  it('still works where AbortController is missing', async () => {
    const saved = globalThis.AbortController;
    globalThis.AbortController = undefined;
    try {
      let init;
      const r = await fetchText(async (url, i) => { init = i; return { ok: true, text: async () => 'hi' }; }, 'https://x', { method: 'GET' });
      expect(r.text).toBe('hi');
      expect(init).not.toHaveProperty('signal');
    } finally {
      globalThis.AbortController = saved;
    }
  });
});

describe('Authentic slabs', () => {
  it('keeps the grader read from the label for an Authentic slab', () => {
    expect(parseGrade('AUTHENTIC', { certNumber: '1234567890', company: 'SGC' })).toEqual({ gradeCompany: 'SGC', gradeValue: 'Authentic' });
    expect(parseGrade('9.5', { company: 'BGS' })).toEqual({ gradeCompany: 'BGS', gradeValue: '9.5' });
  });
  it('saves an Authentic slab as PSA Authentic, not Raw', () => {
    expect(parseGrade('AUTHENTIC', { certNumber: '12345678' })).toEqual({ gradeCompany: 'PSA', gradeValue: 'Authentic' });
    expect(parseGrade('Authentic', { fromPsa: true })).toEqual({ gradeCompany: 'PSA', gradeValue: 'Authentic' });
    expect(parseGrade('SGC AUTHENTIC')).toEqual({ gradeCompany: 'SGC', gradeValue: 'Authentic' });
    const c = buildCard({ name: 'Test Player', gradeValue: 'AUTHENTIC', certNumber: '12345678' });
    expect(c).toMatchObject({ gradeCompany: 'PSA', gradeValue: 'Authentic', certNumber: '12345678' });
  });

  it('doesn’t take a signature grade for the card’s grade', () => {
    expect(parseGrade('AUTHENTIC AUTO 10', { certNumber: '12345678' })).toEqual({ gradeCompany: 'PSA', gradeValue: 'Authentic' });
  });

  it('stays Raw when nothing says who graded it', () => {
    expect(parseGrade('AUTHENTIC')).toEqual({ gradeCompany: 'Raw' });
  });
});

describe('the note on a new card', () => {
  it('says how it was added', () => {
    expect(buildCard({ name: 'Made-up' }).notes).toBe('Scanned on phone');
    expect(buildCard({ name: 'Made-up' }, { byHand: true }).notes).toBe('Added by hand on phone');
  });
});
