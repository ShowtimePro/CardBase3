import { actionRows, addAction, markSent, parseActions, settle, toSend, withActions } from '../src/sync/actions';
import { createSupabase } from '../src/sync/supabase';

const base = {
  cards: [{ id: 'c1', name: 'Made Up', quantity: 3 }, { id: 'c2', name: 'Other', quantity: 1 }],
  sections: { watchlist: [{ id: 'w1', query: 'Old' }], alerts: [{ id: 'a1', kind: 'watch', targetId: 'w1', direction: 'below', price: 5 }, { id: 'a2', kind: 'card', targetId: 'c1', direction: 'above', price: 9 }], sales: [{ id: 's0', cardId: 'x' }], history: [1] },
};
const queue = (...actions) => actions.reduce((l, a) => addAction(l, a, 'o'), []);
const show = (...actions) => withActions(base, queue(...actions));

describe('changes waiting for the PC', () => {
  it('keeps their order even within one moment, with ids the PC accepts', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const list = addAction(addAction([], { type: 'a' }, 'o', now), { type: 'b' }, 'o', now);
    expect(list[1].at > list[0].at).toBe(true);
    expect(list.every((a) => /^phone:[A-Za-z0-9-]{8,80}$/.test(a.id))).toBe(true);
    expect(actionRows(list)[0]).toEqual({ id: list[0].id, data: { at: list[0].at, action: { type: 'a' } } });
  });
  it('sends each once, for its own account only, and drops it when the PC is done', () => {
    let list = addAction(queue({ type: 'a' }), { type: 'b' }, 'someone else');
    expect(toSend(list, 'o')).toHaveLength(1);
    list = markSent(list, toSend(list, 'o'));
    expect(toSend(list, 'o')).toHaveLength(0);
    expect(settle(list, [{ id: list[0].id }])).toEqual([list[1]]);
    expect(settle(list, undefined)).toBe(list);
  });
  it('reads the saved list, and never mistakes a damaged one for empty', () => {
    const list = queue({ type: 'a' });
    expect(parseActions(JSON.stringify(list))).toEqual(list);
    expect(parseActions(null)).toEqual([]);
    expect(() => parseActions('{broken')).toThrow();
    expect(() => parseActions('{}')).toThrow();
  });
  it('shows a sale at once without taking copies off twice', () => {
    const a = { type: 'addSale', had: 3, sale: { id: 's1', cardId: 'c1', quantity: 2, price: 5, fees: 0 } };
    expect(show(a).cards[0].quantity).toBe(1);
    expect(show(a).sections.sales[0]).toMatchObject({ id: 's1', waiting: true });
    // The PC's new count is here already, but not yet its word that it's done.
    expect(withActions({ ...base, cards: [{ id: 'c1', quantity: 1 }] }, queue(a)).cards[0].quantity).toBe(1);
    expect(show({ type: 'addSale', had: 1, sale: { id: 's2', cardId: 'c2', quantity: 1 } }).cards.map((c) => c.id)).toEqual(['c1']);
    expect(show(a, { type: 'undoSale', id: 's1' })).toMatchObject({ cards: base.cards, sections: { sales: [{ id: 's0' }] } });
  });
  it('shows watchlist, target and alert changes', () => {
    const s = show({ type: 'addWatch', watch: { id: 'w2', query: 'New' } }, { type: 'setTarget', watchId: 'w1', alert: { id: 'a3', kind: 'watch', targetId: 'w1', direction: 'below', price: 4 } }, { type: 'removeAlert', id: 'a2' }).sections;
    expect(s.watchlist.map((w) => [w.id, !!w.waiting])).toEqual([['w2', true], ['w1', false]]);
    expect(s.alerts.map((a) => a.id)).toEqual(['a3']);
    expect(show({ type: 'removeWatch', id: 'w1' }).sections).toMatchObject({ watchlist: [], alerts: [{ id: 'a2' }], history: [1] });
  });
  it('is sent only for the account that made it', async () => {
    const bodies = [];
    const api = createSupabase({ getConfig: async () => ({ url: 'https://abc.supabase.co', key: 'sb_publishable_x' }), loadSession: async () => ({ accessToken: 't', expiresAt: Date.now() + 1e7, user: { id: 'u' } }), saveSession: async () => {}, clearSession: async () => {}, fetchImpl: async (url, i) => { bodies.push(JSON.parse(i.body)); return { ok: true, status: 201, text: async () => '' }; } });
    expect(await api.pushActions([{ id: 'phone:x', data: {} }], 'u')).toEqual({ missing: false });
    expect(bodies[0]).toEqual([{ user_id: 'u', id: 'phone:x', data: {} }]);
    await expect(api.pushActions([{ id: 'phone:x' }], 'other')).rejects.toThrow('account changed');
  });
});
