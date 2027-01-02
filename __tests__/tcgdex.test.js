import { costToFinish, createTcgdex, ownedBySetName, ownedInSet } from '../src/services/tcgdex';

const SET = { id: 'zz1', name: 'Example Set', cardCount: { total: 3 }, releaseDate: '2024-02-03', cards: [{ id: 'zz1-1', localId: '001', name: 'A' }, { id: 'zz1-2', localId: '002', name: 'B' }, { id: 'zz1-3', localId: '003', name: 'C' }] };
const answers = {
  '/sets/zz1': SET,
  '/series': [{ id: 'old' }, { id: 'new' }, { id: 'tcgp' }],
  '/series/old': { id: 'old', name: 'Old', releaseDate: '2000-01-01', sets: [{ id: 'o1', name: 'O1' }] },
  '/series/new': { id: 'new', name: 'New', releaseDate: '2024-01-01', sets: [{ id: 'n1', name: 'N1' }, { id: 'n2', name: 'N2' }] },
  '/cards/zz1-2': { id: 'zz1-2', localId: '002', name: 'B', pricing: { tcgplayer: { updated: 'x', 'reverse-holofoil': { marketPrice: 9 }, normal: { marketPrice: 2.5 } } } },
};
const make = () => {
  const fetchImpl = jest.fn(async (url) => { const a = answers[url.split('/en')[1]]; return { ok: !!a, status: a ? 200 : 500, text: async () => JSON.stringify(a || {}) }; });
  return { api: createTcgdex({ fetchImpl }), fetchImpl };
};

describe('Pokémon sets', () => {
  it('lists series newest first, without the phone game', async () => {
    const list = await make().api.catalog();
    expect(list.map((s) => s.name)).toEqual(['New', 'Old']);
    expect(list[0].sets.map((s) => s.id)).toEqual(['n2', 'n1']);
  });
  it('prices the main printing, counts failures, and keeps answers', async () => {
    const { api, fetchImpl } = make();
    expect(await api.prices(['zz1-2', 'zz1-3'])).toEqual({ prices: { 'zz1-2': 2.5 }, failed: 1 });
    await api.card('zz1-2');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    await expect(api.prices(['zz1-3'])).rejects.toThrow('Couldn’t load the prices');
  });
  it('finds owned cards by id or by set and number, and the cost of the rest', async () => {
    const set = await make().api.set('zz1');
    const mine = [{ category: 'pokemon', pokemonTcgId: 'zz1-1', set: 'Example Set', cardNumber: '1' }, { category: 'sports', set: 'Example Set', cardNumber: '2' }];
    const owned = ownedInSet(set, mine);
    expect([...owned]).toEqual(['zz1-1']);
    expect([...ownedInSet(set, [{ category: 'pokemon', set: 'example set', cardNumber: '3/102' }])]).toEqual(['zz1-3']);
    expect(costToFinish(set, owned, { 'zz1-2': 2.5 })).toMatchObject({ missing: 2, unpriced: 1, total: 2.5 });
    expect(ownedBySetName(mine).get('Example set')).toBe(1);
  });
});
