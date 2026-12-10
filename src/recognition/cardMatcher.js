import Fuse from 'fuse.js';

// Below this confidence the match is shown as a guess the user must check.
export const MIN_CONFIDENCE = 0.5;

/**
 * Matches recognised text against a catalogue of { name, set } entries.
 * Each line, and each pair of neighbouring lines, is searched separately:
 * searching the whole label at once lets unrelated text swamp the name.
 * Returns { card, confidence } with confidence in 0..1, or null.
 */
export function matchCard(lines, catalogue) {
  const fuse = new Fuse(catalogue, {
    keys: ['name'],
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.4,
  });

  const cleaned = lines.map((l) => l.trim()).filter((l) => /[A-Za-z]{3,}/.test(l));
  const candidates = [...cleaned];
  for (let i = 0; i < cleaned.length - 1; i += 1) {
    candidates.push(`${cleaned[i]} ${cleaned[i + 1]}`);
  }

  let best = null;
  for (const text of candidates) {
    const [top] = fuse.search(text);
    if (top && (!best || top.score < best.score)) best = top;
  }
  if (!best) return null;
  return { card: best.item, confidence: Math.round((1 - best.score) * 100) / 100 };
}
