import { browser } from "wxt/browser";
import { type Settings, activeTemplate } from "./settings";
import type { PageDoc, Summary, View } from "./types";

const PREFIX = "summary:";
const MAX_ENTRIES = 150;

async function digest(text: string): Promise<string> {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(bytes).slice(0, 12)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}

export async function cacheKey(
    page: PageDoc,
    settings: Settings,
    model: string,
    view: View,
    since: number | null,
): Promise<string> {
    const latest = page.comments.reduce((max, { created }) => Math.max(max, created ?? 0), 0);
    const shape = [
        settings.provider,
        model,
        view === "new" ? "" : activeTemplate(settings).prompt,
        settings.length,
        settings.language,
        settings.readLimit,
        view,
        view === "new" ? `${since}:${latest}` : "",
        page.site === "web" ? page.body : "",
    ];
    return `${PREFIX}${page.key}:${await digest(JSON.stringify(shape))}`;
}

export async function readCache(key: string): Promise<Summary | null> {
    return ((await browser.storage.local.get(key))[key] as Summary | undefined) ?? null;
}

export function outgrown(summary: Summary, page: PageDoc): boolean {
    return page.total > summary.total * 1.5 + 5;
}

async function prune(keep: number): Promise<void> {
    const all = await browser.storage.local.get(null);
    const stale = Object.entries(all)
        .filter(([name]) => name.startsWith(PREFIX))
        .sort(([, a], [, b]) => (b as Summary).at - (a as Summary).at)
        .slice(keep)
        .map(([name]) => name);
    if (stale.length) await browser.storage.local.remove(stale);
}

export async function writeCache(key: string, summary: Summary): Promise<void> {
    try {
        await browser.storage.local.set({ [key]: summary });
        await prune(MAX_ENTRIES);
    } catch {
        await prune(0).catch(() => undefined);
    }
}
