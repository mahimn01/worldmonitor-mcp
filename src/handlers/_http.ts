/**
 * Shared HTTP utilities for direct handlers.
 * Lightweight fetch wrappers with timeout support.
 */

const DEFAULT_TIMEOUT = 15_000;

/** For sources that want a way to reach whoever sends the requests. */
export const UA_WITH_CONTACT =
  'worldmonitor-mcp/1.0 (+https://github.com/mahimn01/worldmonitor-mcp)';

export interface FetchOptions {
  headers?: Record<string, string>;
  method?: 'GET' | 'POST';
  body?: string;
  timeout?: number;
}

/**
 * Internal fetch wrapper that applies common options.
 *
 * The FULL response body is read INSIDE the timeout window — clearing the
 * timer at header-arrival left slow body drains (e.g. throttled upstreams)
 * unguarded, producing multi-x latency spikes past the configured timeout.
 */
async function _fetch(
  url: string,
  opts: FetchOptions & { accept?: string },
): Promise<{ ok: boolean; status: number; statusText: string; bodyText: string }> {
  // Abort covers headers AND body.
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    opts.timeout ?? DEFAULT_TIMEOUT,
  );

  try {
    const response = await fetch(url, {
      method: opts.method ?? 'GET',
      headers: {
        ...(opts.accept ? { Accept: opts.accept } : {}),
        ...opts.headers,
      },
      body: opts.body,
      signal: controller.signal,
    });
    const bodyText = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      bodyText,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Fetch JSON from a URL with timeout and error handling.
 */
export async function fetchJson<T = unknown>(
  url: string,
  opts: FetchOptions = {},
): Promise<T> {
  const response = await _fetch(url, { ...opts, accept: 'application/json' });

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}: ${response.bodyText.slice(0, 200) || response.statusText}`,
    );
  }

  return JSON.parse(response.bodyText) as T;
}

/**
 * Fetch raw text from a URL (for HTML extraction, XML feeds, etc.)
 */
export async function fetchText(
  url: string,
  opts: FetchOptions = {},
): Promise<string> {
  const response = await _fetch(url, opts);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  return response.bodyText;
}
