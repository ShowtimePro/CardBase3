// PSA Public API cert lookup: https://www.psacard.com/publicapi/documentation
//
// The token is read from EXPO_PUBLIC_PSA_TOKEN. Anything EXPO_PUBLIC_ is
// bundled into the app, so this is only acceptable for a personal build;
// Phase 4 moves the lookup behind a server that holds the token.
//
// PSA's docs do not publish the response schema, so fields are read
// defensively and every one is optional.

import { fetchText } from './fetchText';

const BASE_URL = 'https://api.psacard.com/publicapi/cert/GetByCertNumber/';

export const isPsaLookupConfigured = () => Boolean(process.env.EXPO_PUBLIC_PSA_TOKEN);

export class PsaLookupError extends Error {}

export function parsePsaResponse(body) {
  if (!body || body.IsValidRequest === false) {
    throw new PsaLookupError(body?.ServerMessage || 'Invalid cert number');
  }
  const cert = body.PSACert;
  if (!cert) {
    throw new PsaLookupError(body.ServerMessage || 'No data found');
  }
  const text = (v) => (v === undefined || v === null || v === '' ? null : String(v).trim());
  const count = (v) => (/^\d+$/.test(String(v ?? '').trim()) ? Number(v) : null);
  const total = count(cert.TotalPopulation);
  return {
    population: total === null ? null : { total, higher: count(cert.PopulationHigher) },
    certNumber: text(cert.CertNumber),
    name: text(cert.Subject),
    variety: text(cert.Variety),
    set: text(cert.Brand),
    year: text(cert.Year),
    cardNumber: text(cert.CardNumber),
    category: text(cert.Category),
    grade: {
      company: 'PSA',
      label: text(cert.GradeDescription),
      value: text(cert.CardGrade),
    },
    // Dual certs grade the signature too; PSA calls it AutographGrade.
    autographGrade: text(cert.AutographGrade),
  };
}

export async function lookupPsaCert(certNumber, { fetchImpl = (...a) => globalThis.fetch(...a), timeoutMs } = {}) {
  const token = process.env.EXPO_PUBLIC_PSA_TOKEN;
  if (!token) throw new PsaLookupError('PSA lookup is not configured');

  let response;
  let text;
  try {
    ({ res: response, text } = await fetchText(fetchImpl, BASE_URL + encodeURIComponent(certNumber), {
      headers: { Authorization: `bearer ${token}`, Accept: 'application/json' },
    }, timeoutMs));
  } catch {
    throw new PsaLookupError('Couldn’t reach PSA (no connection or it took too long)');
  }
  if (response.status === 204) throw new PsaLookupError('Empty cert number');
  if (response.status >= 500) throw new PsaLookupError('PSA rejected the request (check the token)');
  if (!response.ok) throw new PsaLookupError(`PSA request failed (${response.status})`);
  let body;
  try { body = JSON.parse(text); } catch { throw new PsaLookupError('PSA sent an unreadable reply'); }
  return parsePsaResponse(body);
}
