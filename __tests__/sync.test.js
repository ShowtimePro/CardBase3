import { buildCard, parseGrade } from '../src/sync/cardModel';
import * as core from '../src/sync/syncCore';
import { createSupabase } from '../src/sync/supabase';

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
    expect(core.afterPush(later, rows, l).pending).toEqual({ a: true });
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
  it('gives a plain message for a wrong password', async () => {
    const sb = createSupabase({
      getConfig: async () => ({ url: 'https://a.supabase.co', key: 'k' }),
      loadSession: async () => null, saveSession: async () => {}, clearSession: async () => {},
      fetchImpl: async () => reply(400, { error_description: 'Invalid login credentials' }),
    });
    await expect(sb.signIn('a', 'b')).rejects.toThrow('Wrong email or password.');
  });
});
