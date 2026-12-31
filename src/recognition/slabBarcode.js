// Reading a graded slab's cert number from its barcode or QR code.

import { lookupPsaCert, isPsaLookupConfigured } from '../services/psaApi';

export const GRADERS = ['PSA', 'BGS', 'SGC', 'CGC'];

export const SLAB_BARCODES = [
  'code128', 'code39', 'code93', 'itf14', 'qr', 'datamatrix', 'pdf417', 'ean13', 'ean8', 'upc_a', 'upc_e',
];

// A cert already handled is ignored until it has been out of view this long.
export const RESCAN_AFTER_MS = 3000;

/** The first run of 7 to 12 digits (longer or shorter runs are not certs), or null. */
export function extractCert(data) {
  const runs = String(data ?? '').match(/\d+/g) || [];
  return runs.find((r) => r.length >= 7 && r.length <= 12) || null;
}

/** The grader to preselect: the one a QR link names, else PSA for 7 to 10 digits. */
export function guessGrader(cert, data = '') {
  const t = String(data).toLowerCase();
  if (t.includes('cgccards.com')) return 'CGC';
  if (t.includes('beckett.com')) return 'BGS';
  if (t.includes('gosgc.com')) return 'SGC';
  return /^\d{7,10}$/.test(cert || '') ? 'PSA' : null;
}

// These addresses could not be checked from the environment they were written
// in. BGS and SGC have only a search page, where the cert is typed by hand.
const VERIFY_URLS = {
  PSA: (cert) => `https://www.psacard.com/cert/${encodeURIComponent(cert)}`,
  CGC: (cert) => `https://www.cgccards.com/certlookup/${encodeURIComponent(cert)}/`,
  BGS: () => 'https://www.beckett.com/grading/card-lookup',
  SGC: () => 'https://gosgc.com/card-lookup',
};

export const verifyUrl = (grader, cert) => VERIFY_URLS[grader]?.(cert) ?? null;

export function populationText(population) {
  if (!population || population.total === null) return null;
  const higher = population.higher === null ? '' : ` · ${population.higher} higher`;
  return `PSA pop ${population.total}${higher}`;
}

/**
 * The camera reports a barcode many times a second. `accept` says yes once,
 * then stays shut until `release`, and after that ignores the same cert while
 * it is still in front of the camera.
 */
export function createScanGate() {
  let locked = false;
  let last = null;
  let lastSeen = 0;
  return {
    accept(cert, now = Date.now()) {
      if (locked) return false;
      const repeat = cert === last && now - lastSeen < RESCAN_AFTER_MS;
      last = cert;
      lastSeen = now;
      if (repeat) return false;
      locked = true;
      return true;
    },
    release(now = Date.now()) {
      locked = false;
      lastSeen = now;
    },
  };
}

/**
 * The same shape recognizeCard returns, for the Check Card screen. Only PSA
 * has a free lookup; for the others the user types the rest in.
 */
export async function slabResult({ grader, cert, lookup = lookupPsaCert, psaConfigured = isPsaLookupConfigured() }) {
  const notes = [];
  if (grader === 'PSA') {
    if (psaConfigured) {
      try {
        const card = await lookup(cert);
        return { card: { ...card, certNumber: cert }, grader, source: 'psa', confidence: 1, needsReview: false, notes };
      } catch (error) {
        notes.push(`PSA lookup failed: ${error.message}`);
      }
    } else {
      notes.push('PSA lookup isn’t set up in this app, so fill in the details below.');
    }
  }
  return { card: { certNumber: cert }, grader, source: 'slab', confidence: 0, needsReview: true, notes };
}
