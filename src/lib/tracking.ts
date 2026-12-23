import { browser } from "wxt/browser";
import { exclusive } from "./lock";
import type { PageDoc } from "./types";

export type Follow = {
    key: string;
    url: string;
    title: string;
    site: "reddit" | "hn";
    seen: number | null;
    count: number | null;
    own: boolean;
    muted?: boolean;
    failed?: boolean;
};

export type Follows = Record<string, Follow>;

type Visit = { since: number | null; at: number };
type Visits = Record<string, Visit>;

const VISIT_GAP = 30 * 60_000;
const MAX_VISITS = 500;

export function nextVisit(previous: Visit | undefined, now: number): Visit {
    if (!previous) return { since: null, at: now };
    return { since: now - previous.at > VISIT_GAP ? previous.at : previous.since, at: now };
}

export async function recordVisit(key: string): Promise<number | null> {
    const stored = (await browser.storage.local.get("visits")).visits as Visits | undefined;
    const visit = nextVisit(stored?.[key], Date.now());
    const recent = Object.entries({ ...stored, [key]: visit })
        .sort(([, a], [, b]) => b.at - a.at)
        .slice(0, MAX_VISITS);
    await browser.storage.local.set({ visits: Object.fromEntries(recent) });
    return visit.since;
}

export async function getFollows(): Promise<Follows> {
    return ((await browser.storage.local.get("follows")).follows as Follows | undefined) ?? {};
}

function mutate(change: (follows: Follows) => void): Promise<void> {
    return exclusive("follows", async () => {
        const follows = await getFollows();
        change(follows);
        await browser.storage.local.set({ follows });
        await showBadge(follows);
    });
}

export const unreadOf = (follow: Follow) =>
    follow.muted ? 0 : Math.max(0, (follow.count ?? 0) - (follow.seen ?? follow.count ?? 0));

export function unreadThreads(follows: Follows, except?: string): number {
    return Object.values(follows).filter((item) => item.key !== except && unreadOf(item) > 0)
        .length;
}

export async function showBadge(follows: Follows): Promise<void> {
    const count = unreadThreads(follows);
    await browser.action.setBadgeText({ text: count ? String(count) : "" });
    await browser.action.setBadgeBackgroundColor({ color: "#1c6be0" });
}

async function countReplies(key: string): Promise<number | null> {
    const [site, id] = key.split(":");
    const url =
        site === "hn"
            ? `https://hacker-news.firebaseio.com/v0/item/${id}.json`
            : `https://www.reddit.com/comments/${id}.json?limit=1&raw_json=1`;
    const response = await fetch(url).catch(() => null);
    if (!response?.ok) return null;
    const json = await response.json().catch(() => null);
    if (site === "hn") return json?.descendants ?? json?.kids?.length ?? null;
    return json?.[0]?.data?.children?.[0]?.data?.num_comments ?? null;
}

export async function setFollow(page: PageDoc, on: boolean, own = false): Promise<void> {
    if (page.site === "web") return;
    const { key, url, title, site, total } = page;
    await mutate((follows) => {
        const existing = follows[key];
        if (on) {
            const mine = own || Boolean(existing?.own);
            follows[key] = { key, url, title, site, seen: total, count: total, own: mine };
        } else if (existing?.own) follows[key] = { ...existing, muted: true };
        else delete follows[key];
    });
}

export async function removeFollow(key: string): Promise<void> {
    await mutate((follows) => {
        const existing = follows[key];
        if (existing?.own) follows[key] = { ...existing, muted: true };
        else delete follows[key];
    });
}

export async function markSeen(key: string): Promise<void> {
    const followed = (await getFollows())[key];
    if (!followed || followed.muted) return;
    const count = await countReplies(key);
    await mutate((follows) => {
        const follow = follows[key];
        if (!follow) return;
        const latest = count ?? follow.count;
        follows[key] = { ...follow, count: latest, seen: latest, failed: count === null };
    });
}

export async function checkFollows(): Promise<void> {
    for (const follow of Object.values(await getFollows())) {
        if (follow.muted) continue;
        const count = await countReplies(follow.key);
        await mutate((follows) => {
            const current = follows[follow.key];
            if (!current) return;
            follows[follow.key] = {
                ...current,
                count: count ?? current.count,
                seen: current.seen ?? count,
                failed: count === null,
            };
        });
    }
}
