import { createSupabase } from '../src/sync/supabase';
import { lookupPsaCert, PsaLookupError } from '../src/services/psaApi';
import { cardTitle, gradeLabel } from '../src/sync/cardModel';

const reply = (status, body) => ({ ok: status < 300, status, text: async () => (body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body)) });
const config = async () => ({ url: 'https://a.supabase.co', key: 'sb_publishable_x' });

describe('Supabase sign-in session', () => {
  function client(start, fetchImpl, t = 0) {
    const store = { s: start, cleared: false };
    const sb = createSupabase({
      getConfig: config,
      loadSession: async () => store.s,
      saveSession: async (v) => { store.s = v; },
      clearSession: async () => { store.s = null; store.cleared = true; },
      now: () => t,
      fetchImpl,
    });
    return { sb, store };
  }

  it('refreshes a sign-in that is about to run out before using it', async () => {
    const urls = [];
    const { sb, store } = client({ accessToken: 'OLD', refreshToken: 'RT', expiresAt: 30_000, user: { id: 'u1' } }, async (url, init) => {
      urls.push(url);
      if (url.includes('grant_type=refresh_token')) return reply(200, { access_token: 'NEW', refresh_token: 'RT2', expires_in: 3600, user: { id: 'u1' } });
      expect(init.headers.Authorization).toBe('Bearer NEW');
      return reply(200, []);
    });
    await sb.pull();
    expect(urls[0]).toContain('grant_type=refresh_token');
    expect(store.s).toMatchObject({ accessToken: 'NEW', refreshToken: 'RT2', expiresAt: 3_600_000 });
  });

  it('clears the session and asks to sign in again when the refresh is refused', async () => {
    const { sb, store } = client({ accessToken: 'OLD', refreshToken: 'RT', expiresAt: 0, user: { id: 'u1' } }, async () => reply(400, { error: 'invalid_grant' }));
    await expect(sb.pull()).rejects.toThrow('Sign in again');
    expect(store.cleared).toBe(true);
  });

  it('keeps the session when the refresh fails for another reason', async () => {
    const { sb, store } = client({ accessToken: 'OLD', refreshToken: 'RT', expiresAt: 0, user: { id: 'u1' } }, async () => reply(503, { message: 'down' }));
    await expect(sb.pull()).rejects.toThrow('Sync error: down');
    expect(store.cleared).toBe(false);
  });

  it('refreshes once and retries when the server says the sign-in is no longer valid', async () => {
    const seen = [];
    const { sb } = client({ accessToken: 'OLD', refreshToken: 'RT', expiresAt: 1e15, user: { id: 'u1' } }, async (url, init) => {
      seen.push(init.headers.Authorization || 'refresh');
      if (url.includes('grant_type=refresh_token')) return reply(200, { access_token: 'NEW', refresh_token: 'RT', expires_in: 3600, user: { id: 'u1' } });
      return init.headers.Authorization === 'Bearer OLD' ? reply(401, { message: 'JWT expired' }) : reply(200, [{ id: 'a' }]);
    }, 1);
    expect(await sb.pull()).toEqual([{ id: 'a' }]);
    expect(seen).toEqual(['Bearer OLD', 'refresh', 'Bearer NEW']);
  });

  it('asks to sign in when there is no session', async () => {
    const { sb } = client(null, jest.fn());
    await expect(sb.pull()).rejects.toThrow('Sign in to sync.');
    await expect(sb.push([{ id: 'a' }])).rejects.toThrow('Sign in to sync.');
  });

  it('signs out even when the server can’t be reached', async () => {
    const { sb, store } = client({ accessToken: 'AT', user: { id: 'u1' } }, async () => { throw new Error('offline'); });
    await sb.signOut();
    expect(store.cleared).toBe(true);
  });

  it('says to confirm the email when the account isn’t confirmed', async () => {
    const { sb } = client(null, async () => reply(400, { msg: 'Email not confirmed' }));
    await expect(sb.signIn('a@example.com', 'pw')).rejects.toThrow('Confirm your email first');
  });

  it('sends pushes in batches of 200', async () => {
    const bodies = [];
    const { sb } = client({ accessToken: 'AT', expiresAt: 1e15, user: { id: 'u1' } }, async (url, init) => { bodies.push(JSON.parse(init.body)); return reply(201); });
    await sb.push(Array.from({ length: 450 }, (_, i) => ({ id: `c${i}`, data: {}, deleted: false, modified_at: 't' })));
    expect(bodies.map((b) => b.length)).toEqual([200, 200, 50]);
    expect(bodies.flat().every((r) => r.user_id === 'u1')).toBe(true);
  });
});

describe('PSA cert lookup', () => {
  beforeEach(() => { process.env.EXPO_PUBLIC_PSA_TOKEN = 'test-token'; });
  afterEach(() => { delete process.env.EXPO_PUBLIC_PSA_TOKEN; });

  it('reads a card and sends the token', async () => {
    let seen;
    const card = await lookupPsaCert('12345678', {
      fetchImpl: async (url, init) => { seen = { url, init }; return reply(200, { PSACert: { CertNumber: 12345678, Subject: 'Test Player', Year: '2020', CardGrade: 'GEM MT 10' } }); },
    });
    expect(seen.url).toBe('https://api.psacard.com/publicapi/cert/GetByCertNumber/12345678');
    expect(seen.init.headers.Authorization).toBe('bearer test-token');
    expect(card).toMatchObject({ certNumber: '12345678', name: 'Test Player', year: '2020', grade: { company: 'PSA', value: 'GEM MT 10' } });
  });

  it('turns bad replies into PsaLookupError', async () => {
    const tryStatus = (r) => lookupPsaCert('12345678', { fetchImpl: async () => r });
    await expect(tryStatus(reply(204))).rejects.toThrow('Empty cert number');
    await expect(tryStatus(reply(500))).rejects.toBeInstanceOf(PsaLookupError);
    await expect(tryStatus(reply(404))).rejects.toThrow('(404)');
    await expect(tryStatus(reply(200, 'not json'))).rejects.toThrow('unreadable reply');
  });

  it('won’t call PSA without a token', async () => {
    delete process.env.EXPO_PUBLIC_PSA_TOKEN;
    const fetchImpl = jest.fn();
    await expect(lookupPsaCert('12345678', { fetchImpl })).rejects.toBeInstanceOf(PsaLookupError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('card labels', () => {
  it('shows the grade and the title', () => {
    expect(gradeLabel({ gradeCompany: 'PSA', gradeValue: '10' })).toBe('PSA 10');
    expect(gradeLabel({ gradeCompany: 'Raw' })).toBe('Raw');
    expect(gradeLabel({})).toBe('Raw');
    expect(cardTitle({ year: '1999', set: 'Base Set', name: 'Test Card', cardNumber: '4' })).toBe('1999 Base Set Test Card #4');
    expect(cardTitle({ name: 'Test Card' })).toBe('Test Card');
  });
});
