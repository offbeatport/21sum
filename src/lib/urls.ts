import { HACKER_NEWS, REDDIT, onHost, siteOf } from "./sites";
import type { PageDoc } from "./types";

const REDDIT_THREAD = /^\/(?:r|user|u)\/[^/]+\/comments\/([a-z0-9]+)/i;

export type Target = { site: PageDoc["site"]; id: string; key: string };

export function identify(raw: string): Target | null {
    if (!URL.canParse(raw)) return null;
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.hostname === "news.ycombinator.com") {
        const id = url.pathname === "/item" ? url.searchParams.get("id") : null;
        if (id && /^\d+$/.test(id)) return { site: "hn", id, key: `hn:${id}` };
    }
    if (url.hostname === "reddit.com" || url.hostname.endsWith(".reddit.com")) {
        const id = REDDIT_THREAD.exec(url.pathname)?.[1]?.toLowerCase();
        if (id) return { site: "reddit", id, key: `reddit:${id}` };
    }
    const page = `${url.origin}${url.pathname}${url.search}`;
    return { site: "web", id: page, key: `web:${page}` };
}

const DOMAIN = /^[^.]+(?:\.[^.]+)*\.[a-z][^.]*$/;

export function normalizeSite(raw: string): string {
    const value = raw.trim().toLowerCase();
    const candidate = value.includes("://") ? value : `https://${value}`;
    if (!URL.canParse(candidate)) return "";
    const host = new URL(candidate).hostname.replace(/^www\./, "");
    return DOMAIN.test(host) ? host : "";
}

export function matchesSite(raw: string, sites: string[]): boolean {
    if (!URL.canParse(raw)) return false;
    const { hostname, pathname } = new URL(raw);
    if (!sites.some((site) => onHost(hostname, site))) return false;
    return siteOf(hostname)?.page.test(pathname) ?? true;
}

const BUILT_IN_ORIGINS: Record<string, string[]> = {
    [REDDIT]: ["https://*.reddit.com/*"],
    [HACKER_NEWS]: ["https://news.ycombinator.com/*"],
};

export const isBuiltIn = (site: string) => site in BUILT_IN_ORIGINS;

export function siteOrigins(site: string): string[] {
    return BUILT_IN_ORIGINS[site] ?? [`https://${site}/*`, `https://*.${site}/*`];
}
