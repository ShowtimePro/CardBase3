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

/** Returns { company, label, value } or null, e.g. { 'PSA', 'GEM MT', '10' }. */
export function findGrade(lines) {
  for (const raw of lines) {
    const line = normalise(raw);
    if (/\bAUTHENTIC\b/.test(line)) return { company: 'PSA', label: 'AUTHENTIC', value: null };
    for (const { pattern, label } of PSA_GRADES) {
      if (!pattern.test(line)) continue;
      const number = line.match(/\b(10|[1-9](?:\.5)?)\b\s*$/);
      if (number) return { company: 'PSA', label, value: number[1] };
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
    grade: findGrade(lines),
    year: findYear(lines),
    cardNumber: findCardNumber(lines),
  };
}
