import { withoutAutoGrade } from './autograph';
// Pulls structured facts out of the text printed on a graded-card label.
// Works on the lines returned by on-device text recognition.

// PSA grade wording, most specific first so "NM-MT" wins over "NM".
const PSA_GRADES = [
  { pattern: /\bGEM\s*-?\s*M(?:IN)?T\b/, label: 'GEM MT' },
  { pattern: /\bNM\s*-?\s*MT\b/, label: 'NM-MT' },
  { pattern: /\bEX\s*-?\s*MT\b/, label: 'EX-MT' },
  { pattern: /\bVG\s*-?\s*EX\b/, label: 'VG-EX' },
  { pattern: /\bMINT\b/, label: 'MINT' },
  { pattern: /\bNM\b/, label: 'NM' },
  { pattern: /\bEX\b/, label: 'EX' },
  { pattern: /\bVG\b/, label: 'VG' },
  { pattern: /\bGOOD\b/, label: 'GOOD' },
  { pattern: /\bFR\b/, label: 'FR' },
  { pattern: /\bPR\b/, label: 'PR' },
];

const normalise = (line) => line.toUpperCase().replace(/\s+/g, ' ').trim();

/**
 * PSA cert numbers are 8 to 10 digits and sit on their own on the label.
 * Lines that also hold letters (set names, card numbers like #SWSH050)
 * are skipped, as are 4-digit years.
 */
export function findCertNumber(lines) {
  for (const raw of lines) {
    const line = normalise(raw).replace(/^CERT\s*#?\s*/, '');
    const digitsOnly = line.replace(/[\s-]/g, '');
    if (/^\d{8,10}$/.test(digitsOnly)) return digitsOnly;
  }
  return null;
}

// Words on a slab label that name its grading company. "BVG" and "BCCG" are Beckett's other labels.
const COMPANY_WORDS = [
  { pattern: /\b(BGS|BECKETT|BVG|BCCG)\b/, company: 'BGS' },
  { pattern: /\bSGC\b/, company: 'SGC' },
  { pattern: /\bCGC\b/, company: 'CGC' },
  { pattern: /\bPSA\b/, company: 'PSA' },
];

/** The grading company named on the label, or null when none is printed (or read). */
export function findCompany(lines) {
  for (const raw of lines) {
    const line = normalise(raw);
    const hit = COMPANY_WORDS.find(({ pattern }) => pattern.test(line));
    if (hit) return hit.company;
  }
  return null;
}

// A grade number ending a line, not a card number like "#10".
const GRADE_AT_END = /(?:^|[^#\w.])(10|[1-9](?:\.5)?)\s*$/;
const GRADE_ALONE = /^(10|[1-9](?:\.5)?)$/;

/**
 * Returns { company, label, value } or null, e.g. { 'PSA', 'GEM MT', '10' }.
 * The company is the one printed on the label; PSA when none is (most slabs scanned are PSA).
 */
export function findGrade(lines) {
  const company = findCompany(lines) || 'PSA';
  // A signature grade ("AUTO 9") is not the card's grade.
  const all = lines.map((l) => normalise(withoutAutoGrade(l)));
  for (let i = 0; i < all.length; i += 1) {
    const line = all[i];
    if (/\bAUTHENTIC\b/.test(line)) return { company, label: 'AUTHENTIC', value: null };
    for (const { pattern, label } of PSA_GRADES) {
      if (!pattern.test(line)) continue;
      const number = line.match(GRADE_AT_END);
      if (number) return { company, label, value: number[1] };
      // The number is sometimes read as its own line, just below the words ("GEM MT" / "10").
      const next = all[i + 1];
      if (next && GRADE_ALONE.test(next) && line.replace(pattern, '').replace(/[\s-]/g, '') === '') {
        return { company, label, value: next };
      }
    }
  }
  return null;
}

export function findYear(lines) {
  for (const raw of lines) {
    const match = normalise(raw).match(/^(19[5-9]\d|20[0-4]\d)\b/);
    if (match) return match[1];
  }
  return null;
}

export function findCardNumber(lines) {
  for (const raw of lines) {
    const match = normalise(raw).match(/#\s*([A-Z0-9/-]+)/);
    if (match) return match[1];
  }
  return null;
}

export function parseLabel(lines) {
  return {
    certNumber: findCertNumber(lines),
    company: findCompany(lines),
    grade: findGrade(lines),
    year: findYear(lines),
    cardNumber: findCardNumber(lines),
  };
}
