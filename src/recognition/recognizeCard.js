import { parseLabel } from './labelParser';
import { matchCard, MIN_CONFIDENCE } from './cardMatcher';
import { lookupPsaCert, isPsaLookupConfigured } from '../services/psaApi';

/**
 * Turns what the scanner saw into a card the user can confirm.
 *
 * Order of preference:
 *  1. PSA cert number (from the label barcode, else the printed number)
 *     looked up with PSA: exact card and grade.
 *  2. Name matched against the catalogue, with the grade read off the label.
 *
 * Returns { card, source, confidence, needsReview, notes }.
 */
export async function recognizeCard({ lines, barcodes = [], catalogue, lookup = lookupPsaCert, psaConfigured = isPsaLookupConfigured() }) {
  const label = parseLabel(lines);
  const barcodeCert = barcodes.map((b) => String(b).trim()).find((b) => /^\d{8,10}$/.test(b));
  const certNumber = barcodeCert || label.certNumber;
  const notes = [];

  const otherCompany = label.company && label.company !== 'PSA' ? label.company : null;
  if (certNumber && otherCompany) {
    // A BGS, SGC or CGC cert number would find the wrong card (or none) at PSA.
    notes.push(`This looks like a ${otherCompany} slab. Cert lookup only works for PSA, so check the details below.`);
  } else if (certNumber && psaConfigured) {
    try {
      const card = await lookup(certNumber);
      return { card: { ...card, certNumber }, source: 'psa', confidence: 1, needsReview: false, notes };
    } catch (error) {
      notes.push(`PSA lookup failed: ${error.message}`);
    }
  } else if (certNumber) {
    notes.push('Found a PSA cert number, but PSA lookup isn’t set up in this app. Check the details below.');
  }

  const match = matchCard(lines, catalogue);
  const confidence = match ? match.confidence : 0;
  const card = {
    certNumber,
    name: match ? match.card.name : null,
    set: match ? match.card.set : null,
    year: label.year,
    cardNumber: label.cardNumber,
    grade: label.grade,
  };
  if (!match) notes.push('No card name recognised.');

  return {
    card,
    source: match ? 'text-match' : 'none',
    confidence,
    needsReview: confidence < MIN_CONFIDENCE || !match,
    notes,
  };
}
