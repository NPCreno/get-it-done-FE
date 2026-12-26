import { REF_PATTERN } from "@/app/contracts/signupRefPattern";

/**
 * ANL-01: where a visitor came from, kept on the device for 30 days (first visit wins) and sent with a signup or
 * a Google/Discord/Facebook sign-up, so admin analytics can count signups per source. `ref` is `?ref=`, else
 * `utm_source`, else the referring site's host (another site only); `campaign` is `utm_campaign`. Only these tags
 * are kept: no page, time or anything about the visitor. localStorage, never a cookie.
 */
export const REF_STORAGE_KEY = "gid:signup-ref";
export const REF_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PATTERN = new RegExp(REF_PATTERN);

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export interface SignupTags {
  ref?: string;
  campaign?: string;
}

export function normalizeRef(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const v = raw.trim().toLowerCase();
  return PATTERN.test(v) ? v : undefined;
}

/** The referring site's host without `www.`, only when it is another site. */
export function referrerHost(referrer: string, ownHost: string): string | undefined {
  try {
    const u = new URL(referrer);
    if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
    const host = u.hostname.replace(/^www\./, "");
    if (host === ownHost.replace(/^www\./, "")) return undefined;
    return normalizeRef(host);
  } catch {
    return undefined;
  }
}

export function tagsFrom(search: string, referrer = "", ownHost = ""): SignupTags {
  const p = new URLSearchParams(search);
  const ref = normalizeRef(p.get("ref")) ?? normalizeRef(p.get("utm_source")) ?? (referrer ? referrerHost(referrer, ownHost) : undefined);
  const campaign = normalizeRef(p.get("utm_campaign"));
  return { ...(ref ? { ref } : {}), ...(campaign ? { campaign } : {}) };
}

/** Back-compat name used by tests: the source tag in a query string. */
export const refFromSearch = (search: string) => tagsFrom(search).ref;

function read(store: Store, now: number): SignupTags | undefined {
  try {
    const raw = store.getItem(REF_STORAGE_KEY);
    if (!raw) return undefined;
    const v = JSON.parse(raw) as { ref?: unknown; campaign?: unknown; at?: unknown };
    if (typeof v.at !== "number" || now - v.at > REF_TTL_MS || now < v.at) {
      store.removeItem(REF_STORAGE_KEY);
      return undefined;
    }
    const ref = normalizeRef(v.ref);
    const campaign = normalizeRef(v.campaign);
    return ref || campaign ? { ...(ref ? { ref } : {}), ...(campaign ? { campaign } : {}) } : undefined;
  } catch {
    return undefined;
  }
}

/** Saves the visit's tags unless live ones are already kept (first touch). */
export function rememberRef(search: string, store: Store, now = Date.now(), referrer = "", ownHost = ""): void {
  const tags = tagsFrom(search, referrer, ownHost);
  if ((!tags.ref && !tags.campaign) || read(store, now)) return;
  try {
    store.setItem(REF_STORAGE_KEY, JSON.stringify({ ...tags, at: now }));
  } catch {
    // Storage off or full: no tag.
  }
}

/** The kept tags, for a signup body (empty when none or storage is off). */
export function storedTags(store?: Store | null, now = Date.now()): SignupTags {
  if (!store) return {};
  return read(store, now) ?? {};
}

/** The kept source tag alone. */
export function storedRef(store?: Store | null, now = Date.now()): string | undefined {
  return storedTags(store, now).ref;
}

/** The browser's localStorage, or null where it can't be reached. */
export function browserStore(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
