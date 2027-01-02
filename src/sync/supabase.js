// Talks to the user's own Supabase project (set up from the desktop app).
// The project address and publishable key come from the desktop's pairing
// code; the sign-in session is kept in the phone's secure storage.
import { fetchText } from '../services/fetchText';
import { checkConfig } from './syncCore';

const TABLE = 'cardbase_cards';
const EXTRAS_TABLE = 'cardbase_extras';
const PAGE = 1000;

export function createSupabase({ getConfig, loadSession, saveSession, clearSession, fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), timeoutMs }) {
  async function call(path, { method = 'GET', body, token, headers = {} } = {}) {
    const c = checkConfig(await getConfig());
    if (!c) throw new Error('Pair with CardBase on your PC first.');
    let res;
    let text;
    try {
      ({ res, text } = await fetchText(fetchImpl, `${c.url}${path}`, {
        method,
        headers: { apikey: c.key, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      }, timeoutMs));
    } catch (e) {
      throw new Error('No connection. Your cards are saved on the phone and will sync later.');
    }
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    if (!res.ok) {
      const msg = String(json?.msg || json?.error_description || json?.message || json?.error || text || res.status);
      const err = new Error(
        /invalid login credentials/i.test(msg) ? 'Wrong email or password.'
          : /email not confirmed/i.test(msg) ? 'Confirm your email first (check your inbox), then sign in.'
            : `Sync error: ${msg}`,
      );
      err.status = res.status;
      throw err;
    }
    return json;
  }

  async function keep(j) {
    const s = { accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: now() + (Number(j.expires_in) || 3600) * 1000, user: { id: j.user?.id, email: j.user?.email } };
    await saveSession(s);
    return s;
  }

  async function token() {
    const s = await loadSession();
    if (!s) throw new Error('Sign in to sync.');
    if (s.expiresAt - now() > 60_000) return s.accessToken;
    try {
      return (await keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refreshToken } }))).accessToken;
    } catch (e) {
      if (e.status === 400 || e.status === 401) {
        await clearSession();
        throw new Error('Your sign-in ran out. Sign in again.');
      }
      throw e;
    }
  }

  async function authed(path, opts) {
    try {
      return await call(path, { ...opts, token: await token() });
    } catch (e) {
      if (e.status !== 401) throw e;
      const s = await loadSession();
      if (s) await saveSession({ ...s, expiresAt: 0 });
      return call(path, { ...opts, token: await token() });
    }
  }

  return {
    async signIn(email, password) {
      return (await keep(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: String(email).trim(), password } }))).user;
    },
    async signOut() {
      const s = await loadSession();
      if (s) await call('/auth/v1/logout', { method: 'POST', token: s.accessToken }).catch(() => undefined);
      await clearSession();
    },
    async pull(since) {
      // Pages by (updated_at, id) so rows that change while paging can't be skipped.
      const q = (v) => encodeURIComponent(`"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
      const rows = [];
      let filter = since ? `&updated_at=gt.${encodeURIComponent(since)}` : '';
      for (;;) {
        const page = await authed(`/rest/v1/${TABLE}?select=id,data,deleted,modified_at,updated_at${filter}&order=updated_at.asc,id.asc&limit=${PAGE}`);
        rows.push(...(page || []));
        if (!page || page.length < PAGE) break;
        const last = page[page.length - 1];
        filter = `&or=(updated_at.gt.${q(last.updated_at)},and(updated_at.eq.${q(last.updated_at)},id.gt.${q(last.id)}))`;
      }
      return rows;
    },
    /** What the PC sends besides cards. `missing`: that table isn't in the project yet. */
    async pullExtras(since) {
      try {
        const rows = await authed(`/rest/v1/${EXTRAS_TABLE}?select=id,data,updated_at&id=not.like.phone:*${since ? `&updated_at=gt.${encodeURIComponent(since)}` : ''}&order=updated_at.asc`);
        return { missing: false, rows: rows || [] };
      } catch (e) {
        if (e.status === 404) return { missing: true };
        throw e;
      }
    },
    /** Leaves changes for the PC to apply. `missing`: that table isn't in the project yet. */
    async pushActions(rows, userId) {
      if ((await loadSession())?.user?.id !== userId) throw new Error('The account changed while syncing. Sync again.');
      try {
        await authed(`/rest/v1/${EXTRAS_TABLE}?on_conflict=user_id,id`, {
          method: 'POST',
          body: rows.map((r) => ({ user_id: userId, ...r })),
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        });
        return { missing: false };
      } catch (e) {
        if (e.status === 404) return { missing: true };
        throw e;
      }
    },
    /** Sends rows for `userId`; stops if a different account signed in meanwhile. */
    async push(rows, userId = undefined) {
      const signedIn = async () => (await loadSession())?.user?.id;
      const owner = userId || (await signedIn());
      if (!owner) throw new Error('Sign in to sync.');
      for (let i = 0; i < rows.length; i += 200) {
        if ((await signedIn()) !== owner) throw new Error('The account changed while syncing. Sync again.');
        await authed(`/rest/v1/${TABLE}?on_conflict=user_id,id`, {
          method: 'POST',
          body: rows.slice(i, i + 200).map((r) => ({ user_id: owner, ...r })),
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        });
      }
    },
  };
}
