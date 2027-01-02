// TCGdex (api.tcgdex.net): free Pokémon sets, pictures and TCGplayer prices. No key.
// The same source and rules as the desktop app's electron/tcgdex.cjs.
import { fetchText } from './fetchText';

const API = 'https://api.tcgdex.net/v2/en';
const KEEP_MS = 6 * 3600_000;
const HIDDEN_SERIES = new Set(['tcgp']); // the phone game's cards aren't real cards
// Most copies are unlimited prints, so those come before 1st Edition.
const VARIANT_ORDER = ['holofoil', 'normal', 'unlimitedHolofoil', 'unlimited', 'reverseHolofoil', '1stEditionHolofoil', '1stEditionNormal', '1stEdition'];
const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const asset = (u) => (u ? `${u}.png` : null);
export const picture = (image, size = 'low') => (image ? `${image}/${size}.png` : null);
export const shownNumber = (localId) => (localId === '%3F' ? '?' : localId);

export function parseCard(c) {
  const variants = Object.entries(c.pricing?.tcgplayer || {})
    .filter(([, p]) => p && typeof p === 'object')
    .map(([variant, p]) => ({ variant: camel(variant), market: p.marketPrice ?? null, low: p.lowPrice ?? null }))
    .sort((a, b) => {
      const ia = VARIANT_ORDER.indexOf(a.variant), ib = VARIANT_ORDER.indexOf(b.variant);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  return {
    id: c.id, name: c.name, localId: c.localId, rarity: c.rarity || null, image: c.image || null,
    set: c.set ? { id: c.set.id, name: c.set.name } : null,
    variants, price: variants.find((v) => v.market !== null)?.market ?? null,
  };
}

const parseSetSummary = (s) => ({ id: s.id, name: s.name, logo: asset(s.logo), total: s.cardCount?.total ?? null });

export function createTcgdex({ fetchImpl = (...a) => globalThis.fetch(...a), now = Date.now } = {}) {
  const cache = new Map();
  async function get(path) {
    let res, text;
    try {
      ({ res, text } = await fetchText(fetchImpl, `${API}${path}`, { headers: { Accept: 'application/json' } }));
    } catch {
      throw new Error('Couldn’t reach the Pokémon card service. Check your connection and try again.');
    }
    if (!res.ok) throw new Error(res.status === 404 ? 'That card or set isn’t in the Pokémon card service.' : 'The Pokémon card service isn’t answering. Try again shortly.');
    try { return JSON.parse(text); } catch { throw new Error('The Pokémon card service sent an unreadable answer.'); }
  }
  /** Remembers an answer for 6 hours while the app is open; failures aren't kept. */
  const keep = async (key, load) => {
    const hit = cache.get(key);
    if (hit && now() - hit.at < KEEP_MS) return hit.data;
    const data = await load();
    cache.set(key, { at: now(), data });
    return data;
  };
  const enc = encodeURIComponent;

  const api = {
    /** Every series, newest first, with its sets newest first. */
    catalog: () => keep('catalog', async () => {
      const list = (await get('/series')).filter((s) => !HIDDEN_SERIES.has(s.id));
      const found = (await Promise.all(list.map((s) => get(`/series/${enc(s.id)}`).catch(() => null)))).filter(Boolean);
      if (!found.length) throw new Error('Couldn’t load the Pokémon sets. Try again shortly.');
      return found.map((s) => ({ id: s.id, name: s.name, releaseDate: s.releaseDate || '', sets: (s.sets || []).map(parseSetSummary).reverse() }))
        .filter((s) => s.sets.length).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
    }),
    set: (id) => keep(`set:${id}`, async () => {
      const s = await get(`/sets/${enc(id)}`);
      return { ...parseSetSummary(s), releaseDate: s.releaseDate || null, cards: (s.cards || []).map((c) => ({ id: c.id, localId: c.localId, name: c.name, image: c.image || null })) };
    }),
    card: (id) => keep(`card:${id}`, async () => parseCard(await get(`/cards/${enc(id)}`))),
    find: async (name) => (await get(`/cards?name=${enc(name.trim())}`)).filter((c) => c.image && !/\/tcgp\//.test(c.image)).slice(0, 60)
      .map((c) => ({ id: c.id, localId: c.localId, name: c.name, image: c.image })),
    /** Prices for the given card ids, 8 at a time. Calls onProgress(done). */
    async prices(ids, onProgress = () => {}) {
      const out = {};
      let next = 0, done = 0, failed = 0;
      await Promise.all(Array.from({ length: Math.min(8, ids.length) }, async () => {
        while (next < ids.length) {
          const id = ids[next++];
          try { out[id] = (await api.card(id)).price; } catch { failed += 1; }
          onProgress(++done);
        }
      }));
      if (failed === ids.length && ids.length) throw new Error('Couldn’t load the prices. Check your connection and try again.');
      return { prices: out, failed };
    },
  };
  return api;
}
export const tcgdex = createTcgdex();

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const number = (n) => String(n || '').split('/')[0].trim().toLowerCase().replace(/^#/, '').replace(/^0+(?=[0-9a-z])/, '');

/** Which of a set's cards are in the collection: by TCGdex id, or by set name and number. */
export function ownedInSet(set, cards) {
  const ids = new Set(), numbers = new Set();
  for (const c of cards) {
    if (c.category !== 'pokemon') continue;
    if (c.pokemonTcgId) ids.add(c.pokemonTcgId);
    else if (c.cardNumber && norm(c.set) === norm(set.name)) numbers.add(number(c.cardNumber));
  }
  return new Set(set.cards.filter((c) => ids.has(c.id) || numbers.has(number(c.localId))).map((c) => c.id));
}

/** How many different cards of each set are owned, by the collection's set names: Map-like get(setName). */
export function ownedBySetName(cards) {
  const sets = new Map();
  for (const c of cards) {
    if (c.category !== 'pokemon' || !c.set) continue;
    const key = norm(c.set);
    if (!sets.has(key)) sets.set(key, new Set());
    sets.get(key).add(number(c.cardNumber) || c.name);
  }
  return { get: (name) => sets.get(norm(name))?.size || 0 };
}

/** Cheapest way to finish a set: missing cards with a price, cheapest first. */
export function costToFinish(set, owned, prices) {
  const missing = set.cards.filter((c) => !owned.has(c.id));
  const priced = missing.filter((c) => typeof prices[c.id] === 'number').sort((a, b) => prices[a.id] - prices[b.id]);
  return { missing: missing.length, unpriced: missing.length - priced.length, total: Math.round(priced.reduce((n, c) => n + prices[c.id], 0) * 100) / 100, cheapest: priced };
}
