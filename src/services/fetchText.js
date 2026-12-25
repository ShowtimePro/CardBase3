// fetch plus reading the body, given up after a time limit so a stalled
// request can't leave the app waiting forever.
export const FETCH_TIMEOUT_MS = 20_000;

export class FetchTimeoutError extends Error {}

/** Resolves { res, text }; rejects with FetchTimeoutError after `ms`. */
export async function fetchText(fetchImpl, url, init = {}, ms = FETCH_TIMEOUT_MS) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      if (ctrl) ctrl.abort();
      reject(new FetchTimeoutError('The request timed out'));
    }, ms);
  });
  const request = (async () => {
    const res = await fetchImpl(url, { ...init, ...(ctrl ? { signal: ctrl.signal } : {}) });
    return { res, text: await res.text() };
  })();
  try {
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
