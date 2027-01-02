import { applyExtras, emptyExtras, parseExtras } from '../src/sync/extras';
import { alertRows, daysOut, historyRange, salesSummary, saleYears, watchRows } from '../src/lib/extras';
import { createSupabase } from '../src/sync/supabase';

describe('what the PC sends besides cards', () => {
  const row = (id, items, updated_at = '2026-01-02T00:00:00Z') => ({ id, data: { items }, updated_at });
  it('keeps known sections, drops bad rows, and moves the cursor', () => {
    const e = applyExtras(emptyExtras('o'), { rows: [row('sales', [{ id: 's' }, null, 5]), row('other', [{}]), { id: 'alerts', data: {}, updated_at: '2026-01-03T00:00:00Z' }] });
    expect(e.sections).toEqual({ sales: [{ id: 's' }] });
    expect(e.cursor).toBe('2026-01-03T00:00:00Z');
    expect(applyExtras(e, { rows: [row('sales', [])] }).sections.sales).toEqual([]);
  });
  it('a missing table keeps what was there, and says so until it works', () => {
    const e = applyExtras(emptyExtras('o'), { rows: [row('sales', [{ id: 's' }])] });
    const m = applyExtras(e, { missing: true });
    expect(m).toMatchObject({ missing: true, sections: e.sections });
    expect(applyExtras(m, { rows: [] }).missing).toBe(false);
  });
  it('never shows another account’s saved copy', () => {
    const raw = JSON.stringify({ ...emptyExtras('a'), sections: { sales: [{ id: 's' }] } });
    expect(parseExtras(raw, 'a').sections.sales).toHaveLength(1);
    for (const [r, o] of [[raw, 'b'], ['{broken', 'a'], [null, 'a'], ['[]', 'a']]) expect(parseExtras(r, o)).toEqual(emptyExtras(o));
  });
  it('reads its own table, and a 404 means it isn’t set up', async () => {
    const urls = [];
    const make = (status) => createSupabase({
      getConfig: async () => ({ url: 'https://abc.supabase.co', key: 'sb_publishable_x' }),
      loadSession: async () => ({ accessToken: 't', expiresAt: Date.now() + 1e7, user: { id: 'u' } }), saveSession: async () => {}, clearSession: async () => {},
      fetchImpl: async (url) => { urls.push(url); return { ok: status === 200, status, text: async () => (status === 200 ? '[]' : '{"message":"x"}') }; },
    });
    expect(await make(200).pullExtras('2026-01-01T00:00:00Z')).toEqual({ missing: false, rows: [] });
    expect(urls[0]).toContain('/rest/v1/cardbase_extras?select=id,data,updated_at&id=not.like.phone:*&updated_at=gt.2026-01-01');
    expect(await make(404).pullExtras()).toEqual({ missing: true });
    await expect(make(500).pullExtras()).rejects.toThrow('Sync error');
  });
});

describe('showing it', () => {
  const watch = [{ id: 'a', value: 100 }, { id: 'b', value: 50, previousValue: 40 }, { id: 'c', value: 65 }, { id: 'd' }];
  const below = (id, targetId, price, createdAt = '1') => ({ id, kind: 'watch', targetId, direction: 'below', price, createdAt });
  it('puts cards at your price first, by the newest target', () => {
    const rows = watchRows(watch, [below('1', 'b', 10, '1'), below('2', 'b', 55, '2'), below('3', 'c', 60)]);
    expect(rows.map((r) => [r.item.id, r.status])).toEqual([['b', 'hit'], ['c', 'close'], ['a', 'none'], ['d', 'none']]);
    expect(rows[0].change.pct).toBe(25);
  });
  it('splits alerts and finds today’s value', () => {
    const r = alertRows([below('1', 'a', 5), { id: '2', kind: 'card', targetId: 'z', direction: 'above', price: 9, triggeredAt: '2026' }], [{ id: 'z', marketValue: 11 }], watch);
    expect([r.waiting[0].value, r.hit[0].value]).toEqual([100, 11]);
  });
  it('adds up sales like the PC', () => {
    const sales = [{ price: 95, quantity: 1, fees: 15, cost: 40, date: '2026-01-01' }, { price: 10, quantity: 2, fees: 0, date: '2025-01-01' }];
    expect(salesSummary(sales)).toEqual({ count: 3, proceeds: 100, fees: 15, profit: 40, noCost: 1 });
    expect(saleYears(sales)).toEqual(['2026', '2025']);
  });
  it('counts days out and cuts the history to a range', () => {
    expect(daysOut({ sentAt: '2026-01-01' }, '2026-01-31')).toBe(30);
    expect(daysOut({ sentAt: 'x' }, '2026-01-31')).toBeNull();
    const h = [{ date: '2026-01-30', value: 2 }, { date: '2025-01-01', value: 1 }, { date: '2026-01-29', value: null }];
    expect(historyRange(h, 30, Date.parse('2026-01-31')).map((p) => p.value)).toEqual([2]);
    expect(historyRange(h, null).map((p) => p.value)).toEqual([1, 2]);
  });
});
