// Autographs, the same three kinds as the desktop app (src/lib/autograph.ts there):
// 'none', 'auto' (signature authenticated, not graded) and 'graded' (the
// signature has its own grade, e.g. PSA 10 / Auto 10). Saved on a card as
// `autograph` and `autoGrade`; the desktop uses them to price signed copies apart.

export const AUTO_GRADES = ['10', '9.5', '9', '8.5', '8', '7', '6', '5'];

const GRADE = '(10|[1-9](?:\\.5)?)';
const AUTO_WORD = /\b(auto|autos|autograph|autographed|autographs|signed|signature|rpa)\b/i;
// "Auto 10", "Auto Grade 9", "Autograph 10", "AU 10", "DNA 10" (not "Auto 1st", not "Auto 5 of 25").
const AUTO_THEN_GRADE = new RegExp(`\\b(?:auto(?:graph)?|au|dna|sig(?:nature)?)\\s*(?:grade[ds]?\\s*)?${GRADE}(?![\\da-z.\\/])(?!\\s*of\\b)`, 'i');
// "PSA 9/10": card grade, then signature grade, when an autograph is mentioned.
const DUAL = new RegExp(`\\b(?:PSA|BGS|BECKETT|SGC|CGC)\\s*(?:GEM\\s*(?:MINT|MT)\\s*)?${GRADE}/${GRADE}(?![\\d.])`, 'i');

/** What some text (a label, a card name) says about an autograph. */
export function autoFromText(text) {
  const t = String(text || '');
  const graded = t.match(AUTO_THEN_GRADE);
  if (graded) return { autograph: 'graded', autoGrade: graded[1] };
  if (!AUTO_WORD.test(t)) return { autograph: 'none' };
  const dual = t.match(DUAL);
  return dual ? { autograph: 'graded', autoGrade: dual[2] } : { autograph: 'auto' };
}

/** The text with any signature grade taken out, so it isn't read as the card's grade. */
export function withoutAutoGrade(text) {
  return String(text || '')
    .replace(new RegExp(AUTO_THEN_GRADE.source, 'gi'), ' ')
    .replace(new RegExp(`(\\b(?:PSA|BGS|BECKETT|SGC|CGC)\\s*(?:GEM\\s*(?:MINT|MT)\\s*)?${GRADE})/${GRADE}(?![\\d.])`, 'gi'), '$1');
}

/** "Auto", "Auto 10", or '' for none. */
export function autoLabel(c) {
  if (!c || !c.autograph || c.autograph === 'none') return '';
  if (c.autograph === 'auto') return 'Auto';
  return c.autoGrade ? `Auto ${c.autoGrade}` : 'Auto graded';
}

/** The autograph the scan points to: PSA's own signature grade, else the words on the card and label. */
export function scannedAutograph(card, lines) {
  if (card.autographGrade && AUTO_GRADES.includes(String(card.autographGrade))) return { autograph: 'graded', autoGrade: String(card.autographGrade) };
  const grade = card.grade ? [card.grade.label, card.grade.value].filter(Boolean).join(' ') : '';
  return autoFromText([card.name, card.variety, grade, ...(lines || [])].filter(Boolean).join(' \n '));
}
