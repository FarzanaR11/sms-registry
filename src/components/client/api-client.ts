"use client";

export type ApiFailure = { code: string; message: string; fields?: Record<string, string[]> };

/** fetch wrapper that always resolves to { ok, data } or { ok: false, error } using the API's error contract. */
export async function callApi<T = unknown>(
  url: string,
  init: { method?: string; json?: unknown; body?: BodyInit } = {},
): Promise<{ ok: true; data: T } | { ok: false; error: ApiFailure }> {
  try {
    const res = await fetch(url, {
      method: init.method ?? (init.json !== undefined || init.body ? "POST" : "GET"),
      headers: init.json !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    });
    if (res.status === 204) return { ok: true, data: undefined as T };
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, error: payload?.error ?? { code: "HTTP_" + res.status, message: `Request failed (${res.status}).` } };
    }
    return { ok: true, data: payload?.data as T };
  } catch {
    return { ok: false, error: { code: "NETWORK", message: "Network error — check your connection and try again." } };
  }
}
