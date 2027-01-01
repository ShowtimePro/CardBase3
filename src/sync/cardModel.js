// Turns a confirmed scan into a card in the same shape the desktop app uses.
import { AUTO_GRADES, autoFromText, autoLabel, withoutAutoGrade } from '../recognition/autograph';

const COMPANIES = ['PSA', 'BGS', 'SGC', 'CGC'];

export function newId() {
  return `phone-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * "GEM MT 10" with a PSA cert → { PSA, 10 }; "BGS 9.5" → { BGS, 9.5 }; "" → Raw.
 * An Authentic slab (graded as genuine, with no number) → { PSA, Authentic }.
 */
export function parseGrade(text, { certNumber, fromPsa, company: chosen } = {}) {
  // "GEM MT 10 AUTO 9": the 9 grades the signature, not the card.
  const t = withoutAutoGrade(String(text || '')).toUpperCase();
  const company = COMPANIES.find((c) => new RegExp(`\\b${c}\\b`).test(t)) || chosen || (fromPsa || certNumber ? 'PSA' : null);
  // A number next to AUTHENTIC grades the signature, not the card.
  if (company && /\bAUTHENTIC\b/.test(t)) return { gradeCompany: company, gradeValue: 'Authentic' };
  const nums = t.match(/\b(?:10|[1-9](?:\.5)?)\b/g);
  const value = nums ? nums[nums.length - 1] : null;
  // A grader picked for a scanned slab is kept even before a grade is typed.
  if (chosen && !value) return { gradeCompany: company };
  if (!company || !value) return { gradeCompany: 'Raw' };
  return { gradeCompany: company, gradeValue: value };
}

const clean = (v) => {
  const s = String(v ?? '').trim();
  return s || undefined;
};

/** The autograph chosen on the confirm screen, in the desktop app's shape. */
function autographOf(form) {
  if (form.autograph === 'auto') return { autograph: 'auto' };
  if (form.autograph === 'graded') return { autograph: 'graded', autoGrade: AUTO_GRADES.includes(form.autoGrade) ? form.autoGrade : undefined };
  return { autograph: 'none' };
}

export function buildCard(form, { category = 'sports', fromPsa = false, company, now = new Date() } = {}) {
  const certNumber = clean(form.certNumber);
  const card = {
    id: newId(),
    name: clean(form.name) || 'Unnamed card',
    year: clean(form.year),
    set: clean(form.set),
    cardNumber: clean(form.cardNumber),
    category,
    ...parseGrade(form.gradeValue, { certNumber, fromPsa, company }),
    ...autographOf(form),
    certNumber,
    quantity: 1,
    notes: 'Scanned on phone',
    addedAt: now.toISOString(),
  };
  for (const k of Object.keys(card)) if (card[k] === undefined) delete card[k];
  return card;
}

export const gradeLabel = (c) => {
  const grade = c.gradeCompany && c.gradeCompany !== 'Raw' ? `${c.gradeCompany} ${c.gradeValue || ''}`.trim() : 'Raw';
  const auto = autoLabel(c);
  return auto ? `${grade} · ${auto}` : grade;
};
export const cardTitle = (c) => [c.year, c.set, c.name, c.cardNumber ? `#${c.cardNumber}` : ''].filter(Boolean).join(' ');

/** The card's grade as typed text for the edit form ("PSA 10", "" for raw). */
export const gradeText = (c) => (c.gradeCompany && c.gradeCompany !== 'Raw' ? `${c.gradeCompany} ${c.gradeValue || ''}`.trim() : '');

const IDENTITY = ['name', 'year', 'set', 'cardNumber', 'gradeCompany', 'gradeValue', 'autograph', 'autoGrade'];
// Its value and its picture's link were for the old card.
const VALUE_FIELDS = ['marketValue', 'previousValue', 'marketSource', 'marketCount', 'marketUpdatedAt', 'imageUrl'];

// The count as typed, kept to 1 to 999. A count the form didn't change stays as it is,
// so a card with more copies (set on the PC) isn't cut down by an unrelated edit.
function editedQuantity(card, form) {
  const typed = Math.round(Number(form.quantity) || 1);
  if (typed === Number(card.quantity)) return card.quantity;
  return Math.max(1, Math.min(999, typed));
}

/**
 * The changes from the Edit form, as a patch for the card. Like the desktop app,
 * when the edit changes which card or grade it is, its old value and price history
 * were for the old card, so they're cleared and the PC values it again.
 */
export function editPatch(card, form) {
  const company = card.gradeCompany && card.gradeCompany !== 'Raw' ? card.gradeCompany : undefined;
  // An emptied grade makes the card raw; a number alone keeps its grader ("9.5" on a BGS card);
  // an untouched grade stays as it was (even a grader with no number yet).
  const typed = String(form.gradeValue || '').trim();
  const grade = typed === gradeText(card) ? { gradeCompany: card.gradeCompany || 'Raw', gradeValue: card.gradeValue }
    : !typed ? { gradeCompany: 'Raw' }
      : parseGrade(typed, { company: /\b(PSA|BGS|SGC|CGC)\b/i.test(typed) ? undefined : company });
  const next = {
    name: clean(form.name) || card.name || 'Unnamed card',
    year: clean(form.year),
    set: clean(form.set),
    cardNumber: clean(form.cardNumber),
    gradeCompany: grade.gradeCompany,
    gradeValue: grade.gradeValue,
    certNumber: clean(form.certNumber),
    quantity: editedQuantity(card, form),
    notes: clean(form.notes),
    ...autographOf(form),
  };
  if (next.autograph !== 'graded') next.autoGrade = undefined;
  // A card saved without an autograph choice (older cards) is read from its words, as the PC does,
  // and nothing is written unless the choice was changed.
  const before = cardAutograph(card);
  if (next.autograph === before.autograph && (next.autoGrade || undefined) === (before.autoGrade || undefined) && !card.autograph) {
    next.autograph = undefined;
    next.autoGrade = undefined;
  }
  const patch = {};
  for (const [k, v] of Object.entries(next)) if (card[k] !== v && !(v === undefined && !(k in card))) patch[k] = v;
  if (IDENTITY.some((k) => k in patch)) {
    for (const k of VALUE_FIELDS) if (card[k] !== undefined) patch[k] = undefined;
    if (card.history && card.history.length) patch.history = [];
  }
  return patch;
}

/** The card's autograph: its saved choice, or (for older cards with none) what its words say. */
export function cardAutograph(card) {
  if (card.autograph) return { autograph: card.autograph, autoGrade: card.autoGrade };
  return autoFromText([card.name, card.set].filter(Boolean).join(' '));
}

const usd = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const signed = (n) => `${n >= 0 ? '+' : '−'}${usd(Math.abs(n))}`;
const day = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

/**
 * Whether a card being added is already in the collection, by the desktop's
 * duplicate rule: the same cert number (the same slab), or the same name, year,
 * set, number, grade and autograph (more copies of a card).
 */
export function alreadyOwned(cards, form, { fromPsa = false, company } = {}) {
  const draft = buildCard(form, { fromPsa, company });
  const cert = draft.certNumber;
  const slab = cert ? cards.find((c) => c.certNumber && same(c.certNumber, cert)) || null : null;
  const autoKey = (c) => (c.autograph && c.autograph !== 'none' ? `${c.autograph}${c.autoGrade || ''}` : '');
  const copies = slab || !clean(form.name) ? 0 : cards
    .filter((c) => !c.certNumber || !cert)
    // A card saved with a printing (holo, reverse holo) may be another printing: the form here has no printing to compare.
    .filter((c) => !c.pokemonVariant)
    .filter((c) => same(c.name, draft.name) && same(c.year, draft.year) && same(c.set, draft.set) && same(c.cardNumber, draft.cardNumber)
      && same(c.gradeCompany || 'Raw', draft.gradeCompany) && same(c.gradeValue, draft.gradeValue) && autoKey(c) === autoKey(draft))
    .reduce((n, c) => n + (Number(c.quantity) || 1), 0);
  return { slab, copies };
}

/** What the PC knows about a card, as short lines for the phone: value, change, cost and gain, PSA population. */
export function cardSummary(c) {
  const lines = [];
  const q = Number(c.quantity) || 1;
  if (typeof c.marketValue === 'number') {
    lines.push(`Worth ${usd(c.marketValue)}${q > 1 ? ` each · ${usd(c.marketValue * q)} for ${q}` : ''}`);
    if (typeof c.previousValue === 'number' && c.previousValue > 0 && c.previousValue !== c.marketValue) {
      const diff = c.marketValue - c.previousValue;
      lines.push(`${signed(diff)} (${diff >= 0 ? '+' : '−'}${Math.abs((diff / c.previousValue) * 100).toFixed(1)}%) since the last price update`);
    }
    const when = c.marketUpdatedAt && day(c.marketUpdatedAt);
    if (when) lines.push(`Priced ${when}${typeof c.marketCount === 'number' && c.marketCount > 0 ? ` from ${c.marketCount} sale${c.marketCount === 1 ? '' : 's'}` : ''}`);
    if (typeof c.purchasePrice === 'number') lines.push(`Cost ${usd(c.purchasePrice)} each · gain ${signed((c.marketValue - c.purchasePrice) * q)}`);
  } else {
    lines.push('Not priced yet: the PC prices it at its next price update.');
    if (typeof c.purchasePrice === 'number') lines.push(`Cost ${usd(c.purchasePrice)} each`);
  }
  // Only while it's still a PSA slab (a card cracked out to raw keeps its cert number).
  const pop = c.gradeCompany === 'PSA' && c.psaPop && c.psaPop.cert === c.certNumber && typeof c.psaPop.total === 'number' ? c.psaPop : null;
  if (pop) lines.push(`PSA pop ${pop.total.toLocaleString('en-US')}${typeof pop.higher === 'number' ? ` · ${pop.higher.toLocaleString('en-US')} higher` : ''}`);
  return lines;
}
