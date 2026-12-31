// Turns a confirmed scan into a card in the same shape the desktop app uses.
import { AUTO_GRADES, autoLabel, withoutAutoGrade } from '../recognition/autograph';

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
