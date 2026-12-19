/* fetchJson with retry, for the browser (window.Net) and Node tests.
   Retry only when it may help: network errors and 5xx answers. Never retry 4xx (the request itself is wrong). */
(function (root) {
  'use strict';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /**
   * options: { retries = 2, delayMs = 400, fetchImpl = fetch, init = {} }
   * Waits delayMs, then delayMs * 2, ... between tries.
   * Resolves with { status, body } for any 2xx-4xx answer (body = parsed JSON or null).
   * Rejects with an Error after the last failed try (5xx or network error).
   */
  async function fetchJson(url, options = {}) {
    const retries = options.retries ?? 2;
    const delayMs = options.delayMs ?? 400;
    const fetchImpl = options.fetchImpl ?? fetch;
    const init = options.init ?? {};

    let lastError = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetchImpl(url, init);
        let body = null;
        try {
          body = await response.json();
        } catch {
          body = null;
        }

        if (response.status >= 500) {
          throw new Error(`HTTP ${response.status}`);
        }

        return { status: response.status, body };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt < retries) {
          await sleep(delayMs * Math.pow(2, attempt));
        }
      }
    }

    throw lastError || new Error('Request failed');
  }

  const api = { fetchJson, sleep };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Net = api;
})(this);

