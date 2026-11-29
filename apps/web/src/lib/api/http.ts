/**
 * Real API client for the Cloudflare Worker.
 *
 * In production the site and the API share a domain (/api/* is routed to the
 * Worker), so BASE is "" and the session cookie is first-party. In local dev
 * BASE is http://localhost:8787 and `credentials: "include"` sends the cookie.
 */
import type { ApiErrorBody } from "@smile/shared";
import { ApiError, type Api } from "./types";

const BASE = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const TIMEOUT_MS = 15_000;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      credentials: "include",
      ...init,
      // Abort hung requests so buttons never spin forever on a bad network.
      signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS),
      headers: init.body instanceof FormData ? init.headers : { "Content-Type": "application/json", ...init.headers },
    });
  } catch {
    throw new ApiError(0, "network_error", "Can't reach the server. Check your internet connection and try again.");
  }

  if (res.status === 204) return undefined as T;
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (body as ApiErrorBody | null)?.error;
    throw new ApiError(res.status, err?.code ?? "http_error", err?.message ?? `Request failed (${res.status})`, err?.fields);
  }
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({ method, body: JSON.stringify(data) });

export const httpApi: Api = {
  getAvailability: (date) => request(`/availability?date=${encodeURIComponent(date)}`),

  createBooking: ({ photo, turnstileToken, ...fields }) => {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    if (photo) form.append("photo", photo);
    if (turnstileToken) form.append("turnstileToken", turnstileToken);
    return request("/bookings", { method: "POST", body: form });
  },

  getGallery: async () => {
    const items = await request<Awaited<ReturnType<Api["getGallery"]>>>("/gallery");
    // The API returns paths; make them absolute when the API is on another origin.
    return items.map((i) => ({ ...i, beforeUrl: BASE + i.beforeUrl, afterUrl: BASE + i.afterUrl }));
  },

  login: (input) => request("/auth/login", json("POST", input)),
  logout: () => request("/auth/logout", { method: "POST" }),
  me: () => request("/auth/me"),

  getChanges: () => request("/admin/changes"),
  listAppointments: (date) => request(`/admin/appointments?date=${encodeURIComponent(date)}`),
  updateStatus: (id, status) => request(`/admin/appointments/${id}/status`, json("PATCH", { status })),
  reschedule: (id, input) => request(`/admin/appointments/${id}/reschedule`, json("POST", input)),
  photoUrl: (id) => `${BASE}/api/admin/appointments/${id}/photo`,

  uploadGallery: ({ title, before, after }) => {
    const form = new FormData();
    form.append("title", title);
    form.append("before", before);
    form.append("after", after);
    return request("/admin/gallery", { method: "POST", body: form });
  },
  deleteGallery: (id) => request(`/admin/gallery/${id}`, { method: "DELETE" }),
};
