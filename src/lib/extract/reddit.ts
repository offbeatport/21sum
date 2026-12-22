import { plainText, tidy, toInt } from "../text";
import type { Comment, PageDoc } from "../types";

type Thing = { kind: string; data: Record<string, unknown> };
type Listing = { data?: { children?: Thing[] } };

const text = (value: unknown) => (typeof value === "string" ? value : "");
const number = (value: unknown) => (typeof value === "number" ? value : null);

function walk(things: Thing[], depth: number, out: Comment[]) {
    for (const { kind, data } of things) {
        if (kind !== "t1") continue;
        const body = tidy(text(data.body));
        const removed = !body || body === "[deleted]" || body === "[removed]";
        if (!removed && !data.stickied) {
            const created = number(data.created_utc);
            out.push({
                id: text(data.name),
                author: text(data.author),
                depth,
                score: number(data.score),
                created: created === null ? null : created * 1000,
                text: body,
            });
        }
        const replies = data.replies as Listing | "" | undefined;
        if (replies) walk(replies.data?.children ?? [], depth + 1, out);
    }
}

export function parseRedditJson(json: unknown, id: string): PageDoc | null {
    if (!Array.isArray(json)) return null;
    const [head, tree] = json as Listing[];
    const post = head?.data?.children?.[0]?.data;
    if (!post) return null;
    const comments: Comment[] = [];
    walk(tree?.data?.children ?? [], 0, comments);
    const link = post.is_self ? "" : text(post.url);
    return {
        key: `reddit:${id}`,
        site: "reddit",
        url: `https://www.reddit.com${text(post.permalink)}`,
        title: text(post.title),
        author: text(post.author) || null,
        body: [link && `Links to: ${link}`, tidy(text(post.selftext))].filter(Boolean).join("\n"),
        comments,
        total: Math.max(number(post.num_comments) ?? 0, comments.length),
        me: null,
    };
}

function parseTime(element: Element | null): number | null {
    const raw = element?.getAttribute("ts") ?? element?.getAttribute("datetime");
    const value = raw ? Date.parse(raw) : Number.NaN;
    return Number.isNaN(value) ? null : value;
}

function modernComments(doc: Document): Comment[] {
    return [...doc.querySelectorAll("shreddit-comment")].map((element) => ({
        id: element.getAttribute("thingid") ?? "",
        author: element.getAttribute("author") ?? "unknown",
        depth: toInt(element.getAttribute("depth")) ?? 0,
        score: toInt(element.getAttribute("score")),
        created: parseTime(element.querySelector("faceplate-timeago, time")),
        text: plainText(element.querySelector(':scope > [slot="comment"]')),
    }));
}

function classicComments(doc: Document): Comment[] {
    return [...doc.querySelectorAll(".commentarea .thing.comment")].map((element) => {
        let depth = 0;
        let parent = element.parentElement?.closest(".thing.comment");
        while (parent) {
            depth++;
            parent = parent.parentElement?.closest(".thing.comment");
        }
        const entry = element.querySelector(":scope > .entry");
        return {
            id: element.getAttribute("data-fullname") ?? "",
            author: element.getAttribute("data-author") ?? "unknown",
            depth,
            score: toInt(entry?.querySelector(".score.unvoted")?.getAttribute("title")),
            created: parseTime(entry?.querySelector("time") ?? null),
            text: plainText(entry?.querySelector(".usertext-body")),
        };
    });
}

export function parseRedditDom(doc: Document, id: string, url: string): PageDoc {
    const post = doc.querySelector("shreddit-post");
    const classic = doc.querySelector("#siteTable .thing.link");
    const comments = (post ? modernComments(doc) : classicComments(doc)).filter(
        (comment) => comment.id && comment.text,
    );
    const count =
        post?.getAttribute("comment-count") ?? classic?.getAttribute("data-comments-count");
    return {
        key: `reddit:${id}`,
        site: "reddit",
        url,
        title:
            post?.getAttribute("post-title") ??
            classic?.querySelector("a.title")?.textContent?.trim() ??
            doc.title,
        author: post?.getAttribute("author") ?? classic?.getAttribute("data-author") ?? null,
        body: plainText(
            post?.querySelector('[slot="text-body"]') ?? classic?.querySelector(".usertext-body"),
        ),
        comments,
        total: Math.max(toInt(count) ?? 0, comments.length),
        me: null,
    };
}

async function getJson(path: string): Promise<unknown> {
    const response = await fetch(path, { headers: { accept: "application/json" } });
    if (!response.ok) return null;
    return response.json();
}

async function currentUser(): Promise<string | null> {
    const me = (await getJson("/api/me.json").catch(() => null)) as {
        data?: { name?: string };
    } | null;
    return me?.data?.name ?? null;
}

export async function extractReddit(id: string): Promise<PageDoc> {
    const [json, me] = await Promise.all([
        getJson(`/comments/${id}.json?limit=500&raw_json=1`).catch(() => null),
        currentUser(),
    ]);
    const page =
        parseRedditJson(json, id) ??
        parseRedditDom(document, id, `${location.origin}${location.pathname}`);
    return { ...page, me };
}
