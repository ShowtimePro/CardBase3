import { buildCard, parseGrade } from '../src/sync/cardModel';
import * as core from '../src/sync/syncCore';
import { createSupabase } from '../src/sync/supabase';
import { fetchText, FetchTimeoutError } from '../src/services/fetchText';
import { lookupPsaCert, PsaLookupError } from '../src/services/psaApi';

const jwt = (payload) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.c2ln`;

describe('card from a scan', () => {
  it('reads the grade', () => {
    expect(parseGrade('GEM MT 10', { fromPsa: true })).toEqual({ gradeCompany: 'PSA', gradeValue: '10' });
    expect(parseGrade('BGS 9.5')).toEqual({ gradeCompany: 'BGS', gradeValue: '9.5' });
    expect(parseGrade('MINT 9', { certNumber: '12345678' })).toEqual({ gradeCompany: 'PSA', gradeValue: '9' });
    expect(parseGrade('')).toEqual({ gradeCompany: 'Raw' });
    expect(parseGrade('NM-MT 8')).toEqual({ gradeCompany: 'Raw' });
  });
  it('builds a desktop-shaped card without empty fields', () => {
    const c = buildCard({ name: ' Charizard V ', set: '', year: '2021', cardNumber: '', gradeValue: 'GEM MT 10', certNumber: '61234567' }, { category: 'pokemon', now: new Date('2026-12-24T00:00:00Z') });
    expect(c).toMatchObject({ name: 'Charizard V', year: '2021', category: 'pokemon', gradeCompany: 'PSA', gradeValue: '10', certNumber: '61234567', quantity: 1, addedAt: '2026-12-24T00:00:00.000Z' });
    expect(c).not.toHaveProperty('set');
    expect(c.id).toMatch(/^phone-/);
  });
});

describe('phone sync rules', () => {
  const card = (id, extra = {}) => ({ id, name: id, quantity: 1, addedAt: '2026-01-01', ...extra });
  const row = (id, data, updated_at, deleted = false) => ({ id, data, deleted, modified_at: updated_at, updated_at });

  it('sends added and removed cards, then clears them', () => {
    let l = core.addCard(core.emptyLocal(), card('a'));
    l = core.addCard(l, card('b'));
    l = core.removeCard(l, 'b');
    const rows = core.rowsToPush(l);
    expect(rows.map((r) => [r.id, r.deleted])).toEqual([['a', false], ['b', true]]);
    expect(core.rowsToPush(core.afterPush(l, rows, l))).toEqual([]);
  });

  it('keeps a card pending if it changed while sending', () => {
    const l = core.addCard(core.emptyLocal(), card('a'));
    const rows = core.rowsToPush(l);
    const later = core.updateCard(l, 'a', { quantity: 2 });
    expect(Object.keys(core.afterPush(later, rows, l).pending)).toEqual(['a']);
  });

  it('takes the PC’s cards and values, but not over a pending change', () => {
    let l = core.addCard(core.emptyLocal(), card('mine'));
    const r = core.applyPulled(l, [
      row('pc1', { name: 'Trout', marketValue: 120 }, '2026-12-24T01:00:00Z'),
      row('mine', { name: 'old' }, '2026-12-24T02:00:00Z'),
    ]);
    expect(r.local.cards.pc1).toEqual({ id: 'pc1', name: 'Trout', marketValue: 120 });
    expect(r.local.cards.mine.name).toBe('mine');
    expect(r.local.cursor).toBe('2026-12-24T02:00:00Z');
    expect(core.totals(core.sortedCards(r.local)).value).toBe(120);
    l = core.applyPulled(r.local, [row('pc1', {}, '2026-12-24T03:00:00Z', true)]).local;
    expect(l.cards.pc1).toBeUndefined();
  });

  it('sends the time of the edit, not the time of sending', () => {
    let l = core.addCard(core.emptyLocal(), card('a'), new Date('2026-12-24T01:00:00Z'));
    l = core.removeCard(l, 'gone', new Date('2026-12-24T02:00:00Z'));
    const rows = core.rowsToPush(l, new Date('2026-12-25T00:00:00Z'));
    expect(rows.map((r) => r.modified_at)).toEqual(['2026-12-24T01:00:00.000Z', '2026-12-24T02:00:00.000Z']);
    // Older saves marked pending cards with `true`.
    expect(core.rowsToPush({ ...l, pending: { a: true } }, new Date('2026-12-25T00:00:00Z'))[0].modified_at).toBe('2026-12-25T00:00:00.000Z');
  });

  it('keeps a card re-saved unchanged while sending pending', () => {
    const l = core.addCard(core.emptyLocal(), card('a'), new Date('2026-12-24T01:00:00Z'));
    const rows = core.rowsToPush(l);
    const later = core.updateCard(l, 'a', {}, new Date('2026-12-24T01:00:05Z'));
    expect(core.afterPush(later, rows, l).pending).toEqual({ a: '2026-12-24T01:00:05.000Z' });
  });

  it('keeps cards scanned or removed while the sync was running', () => {
    let start = core.addCard(core.emptyLocal(), card('sent'));
    start = core.addCard(start, card('old'));
    start = { ...start, pending: { sent: start.pending.sent } };
    const rows = core.rowsToPush(start);
    // During the push and pull the user scans a card and removes another.
    let latest = core.addCard(start, card('new'));
    latest = core.removeCard(latest, 'old');
    const pulled = [
      row('pc', { name: 'From PC' }, '2026-12-24T01:00:00Z'),
      row('old', { name: 'old' }, '2026-12-24T01:00:00Z'),
      row('sent', { name: 'sent' }, '2026-12-24T01:00:00Z'),
    ];
    const done = core.finishSync(latest, rows, start, pulled);
    expect(Object.keys(done.cards).sort()).toEqual(['new', 'pc', 'sent']);
    expect(Object.keys(done.pending).sort()).toEqual(['new', 'old']);
    expect(done.cursor).toBe('2026-12-24T01:00:00Z');
  });

  it('sends nothing from one account to another', () => {
    const a = core.ownerOf({ url: 'https://a.supabase.co' }, { id: 'u1' });
    const b = core.ownerOf({ url: 'https://a.supabase.co' }, { id: 'u2' });
    expect(core.ownerOf(null, { id: 'u1' })).toBeNull();
    // Cards scanned before any sign-in go to the first account.
    const before = core.addCard(core.emptyLocal(), card('x'));
    const first = core.forOwner(before, a);
    expect(first).toMatchObject({ reset: false, local: { owner: a, pending: before.pending } });
    expect(core.forOwner(first.local, a).local).toBe(first.local);
    // A different account starts over from its own cloud copy.
    const other = core.forOwner({ ...first.local, cursor: '2026-12-24T00:00:00Z' }, b);
    expect(other.reset).toBe(true);
    expect(other.local).toEqual(core.emptyLocal(b));
    expect(core.rowsToPush(other.local)).toEqual([]);
  });

  it('tells empty storage apart from storage it can’t read', () => {
    expect(core.parseSaved(null)).toEqual(core.emptyLocal());
    const saved = core.addCard(core.emptyLocal(), card('a'));
    expect(core.parseSaved(JSON.stringify(saved))).toEqual(saved);
    expect(core.parseSaved('{"cards":{},"pending":{}}')).toMatchObject({ cursor: null, owner: null });
    expect(() => core.parseSaved('{"cards":')).toThrow();
    expect(() => core.parseSaved('null')).toThrow();
    expect(() => core.parseSaved('{"cards":[]}')).toThrow();
    expect(() => core.parseSaved('')).toThrow();
  });

  it('accepts only public keys and plain https project addresses', () => {
    const code = (url, key) => JSON.stringify({ cardbase: 1, url, key });
    expect(core.parsePairingCode(code('https://a.supabase.co/', 'sb_publishable_x'))).toEqual({ url: 'https://a.supabase.co', key: 'sb_publishable_x' });
    expect(core.parsePairingCode(code('https://db.example.com:8443', jwt({ role: 'anon' })))).toEqual({ url: 'https://db.example.com:8443', key: jwt({ role: 'anon' }) });
    expect(core.parsePairingCode(code('https://a.supabase.co', 'sb_secret_x'))).toBeNull();
    expect(core.parsePairingCode(code('https://a.supabase.co', jwt({ role: 'service_role' })))).toBeNull();
    expect(core.parsePairingCode(code('https://a.supabase.co', 'not-a-key'))).toBeNull();
    for (const url of ['https://a.supabase.co@evil.example', 'https://user:pw@a.supabase.co', 'https://a.supabase.co/rest', 'https://a.supabase.co?x=1', 'https://a.supabase.co#x', 'http://a.supabase.co', 'https://localhost']) {
      expect(core.parsePairingCode(code(url, 'sb_publishable_x'))).toBeNull();
    }
    expect(core.checkConfig({ url: 'https://a.supabase.co@evil.example', key: 'sb_publishable_x' })).toBeNull();
  });

  it('reads only CardBase pairing codes', () => {
    expect(core.parsePairingCode('{"cardbase":1,"url":"https://a.supabase.co","key":"sb_publishable_x"}')).toEqual({ url: 'https://a.supabase.co', key: 'sb_publishable_x' });
    expect(core.parsePairingCode('https://example.com')).toBeNull();
    expect(core.parsePairingCode('{"cardbase":1,"url":"http://a","key":"k"}')).toBeNull();
  });
});

describe('Supabase client', () => {
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });
  it('signs in, pulls and pushes with the user id', async () => {
    let s = null;
    const calls = [];
    const sb = createSupabase({
      getConfig: async () => ({ url: 'https://a.supabase.co', key: 'sb_publishable_x' }),
      loadSession: async () => s,
      saveSession: async (v) => { s = v; },
      clearSession: async () => { s = null; },
      now: () => 0,
      fetchImpl: async (url, init) => {
        calls.push({ url, init });
        if (url.includes('grant_type=password')) return reply(200, { access_token: 'AT', refresh_token: 'RT', expires_in: 3600, user: { id: 'u1', email: 'me@x.com' } });
        if (init.method === 'GET') return reply(200, []);
        return reply(201);
      },
    });
    expect((await sb.signIn('me@x.com', 'pw')).id).toBe('u1');
    await sb.pull('2026-12-24T00:00:00.000Z');
    await sb.push([{ id: 'a', data: {}, deleted: true, modified_at: 't' }]);
    expect(calls[1].url).toContain('updated_at=gt.');
    expect(calls[1].init.headers.Authorization).toBe('Bearer AT');
    expect(JSON.parse(calls[2].init.body)[0]).toMatchObject({ user_id: 'u1', id: 'a', deleted: true });
  });
  it('pages by (updated_at, id) so no row is skipped', async () => {
    const urls = [];
    const page1 = Array.from({ length: 1000 }, (_, i) => ({ id: `c${String(i).padStart(4, '0')}`, data: {}, deleted: false, updated_at: '2026-12-24T01:00:00.5+00:00' }));
    const sb = createSupabase({
      getConfig: async () => ({ url: 'https://a.supabase.co', key: 'sb_publishable_x' }),
      loadSession: async () => ({ accessToken: 'AT', expiresAt: 1e15, user: { id: 'u1' } }),
      saveSession: async () => {}, clearSession: async () => {},
      fetchImpl: async (url) => { urls.push(url); return reply(200, urls.length === 1 ? page1 : [{ id: 'z', data: {}, updated_at: '2026-12-24T02:00:00+00:00' }]); },
    });
    expect(await sb.pull()).toHaveLength(1001);
    expect(urls[0]).not.toContain('offset');
    expect(decodeURIComponent(urls[1])).toContain('or=(updated_at.gt."2026-12-24T01:00:00.5+00:00",and(updated_at.eq."2026-12-24T01:00:00.5+00:00",id.gt."c0999"))');
    expect(urls[1]).toContain('%2B00%3A00');
  });
  it('won’t send one account’s rows with another’s sign-in', async () => {
    const sb = createSupabase({
      getConfig: async () => ({ url: 'https://a.supabase.co', key: 'sb_publishable_x' }),
      loadSession: async () => ({ accessToken: 'AT', expiresAt: 1e15, user: { id: 'u2' } }),
      saveSession: async () => {}, clearSession: async () => {},
      fetchImpl: async () => reply(201),
    });
    await expect(sb.push([{ id: 'a', data: {}, deleted: true, modified_at: 't' }], 'u1')).rejects.toThrow('account changed');
  });
  it('refuses a saved config with a secret key', async () => {
    const fetchImpl = jest.fn();
    const sb = createSupabase({
      getConfig: async () => ({ url: 'https://a.supabase.co', key: 'sb_secret_x' }),
      loadSession: async () => null, saveSession: async () => {}, clearSession: async () => {}, fetchImpl,
    });
    await expect(sb.signIn('a', 'b')).rejects.toThrow('Pair with CardBase on your PC first.');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('gives up on a stalled request', async () => {
    const stalled = (url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))));
    const sb = createSupabase({
      getConfig: async () => ({ url: 'https://a.supabase.co', key: 'sb_publishable_x' }),
      loadSession: async () => null, saveSession: async () => {}, clearSession: async () => {},
      fetchImpl: stalled, timeoutMs: 20,
    });
    await expect(sb.signIn('a', 'b')).rejects.toThrow('No connection');
    // A body that never finishes counts too.
    await expect(fetchText(async () => ({ text: () => new Promise(() => {}) }), 'https://x', {}, 20)).rejects.toBeInstanceOf(FetchTimeoutError);
  });
  it('gives up on a stalled PSA lookup', async () => {
    process.env.EXPO_PUBLIC_PSA_TOKEN = 'test-token';
    try {
      await expect(lookupPsaCert('12345678', { fetchImpl: () => new Promise(() => {}), timeoutMs: 20 })).rejects.toBeInstanceOf(PsaLookupError);
    } finally {
      delete process.env.EXPO_PUBLIC_PSA_TOKEN;
    }
  });
  it('gives a plain message for a wrong password', async () => {
    const sb = createSupabase({
      getConfig: async () => ({ url: 'https://a.supabase.co', key: 'sb_publishable_x' }),
      loadSession: async () => null, saveSession: async () => {}, clearSession: async () => {},
      fetchImpl: async () => reply(400, { error_description: 'Invalid login credentials' }),
    });
    await expect(sb.signIn('a', 'b')).rejects.toThrow('Wrong email or password.');
  });
});

describe('saving a scanned slab keeps its grading company', () => {
  const { buildCard } = require('../src/sync/cardModel');
  it.each([
    ['BGS GEM MINT 9.5', 'BGS', '9.5'],
    ['SGC MINT 9', 'SGC', '9'],
    ['GEM MT 10', 'PSA', '10'],
  ])('"%s" with a cert number is saved as %s %s', (gradeValue, company, value) => {
    const card = buildCard({ name: 'Made-up Rookie', gradeValue, certNumber: '12345678' });
    expect(card.gradeCompany).toBe(company);
    expect(card.gradeValue).toBe(value);
  });
});
