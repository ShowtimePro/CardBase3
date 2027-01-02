// The watchlist, alerts, sales, value history and grading batches the PC sends for
// the phone to show. The PC owns them, so the saved copy is just for showing them
// offline and can always be fetched again. Changes made here wait in actions.js;
// 'done' lists the ones the PC has applied.
export const SECTIONS = ['watchlist', 'alerts', 'sales', 'history', 'grading', 'done'];
export const emptyExtras = (owner = null) => ({ owner, cursor: null, missing: false, sections: {} });

const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Reads the saved copy; anything unreadable, or another account's, starts empty. */
export function parseExtras(raw, owner) {
  try {
    const j = JSON.parse(raw);
    if (isMap(j) && isMap(j.sections) && j.owner === owner) return { ...emptyExtras(owner), ...j };
  } catch { /* start empty */ }
  return emptyExtras(owner);
}

/** Adds what a pull brought: { missing } when the table isn't in the project yet, or { rows }. */
export function applyExtras(extras, pulled) {
  if (pulled.missing) return { ...extras, missing: true };
  const sections = { ...extras.sections };
  let { cursor } = extras;
  for (const row of pulled.rows) {
    if (row.updated_at && (!cursor || row.updated_at > cursor)) cursor = row.updated_at;
    if (SECTIONS.includes(row.id) && Array.isArray(row.data?.items)) sections[row.id] = row.data.items.filter(isMap);
  }
  return { ...extras, missing: false, sections, cursor };
}
