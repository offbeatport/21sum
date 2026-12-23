import { plainText, toInt } from "../text";
import type { Comment, PageDoc } from "../types";
import { type Unlinked, linkParents } from "./parents";

const MAX_PAGES = 6;

function createdAt(row: Element): number | null {
    const [iso, epoch] = (row.querySelector(".age")?.getAttribute("title") ?? "").split(" ");
    if (epoch) return Number(epoch) * 1000;
    const parsed = iso ? Date.parse(`${iso}Z`) : Number.NaN;
    return Number.isNaN(parsed) ? null : parsed;
}

function depthOf(row: Element): number {
    const cell = row.querySelector("td.ind");
    const indent = toInt(cell?.getAttribute("indent"));
    if (indent !== null) return indent;
    return Math.round((toInt(cell?.querySelector("img")?.getAttribute("width")) ?? 0) / 40);
}

export function parseHnComments(doc: Document): Comment[] {
    const rows = [...doc.querySelectorAll("tr.athing.comtr")];
    return linkParents(
        rows.map(
            (row): Unlinked => ({
                id: row.id,
                author: row.querySelector(".hnuser")?.textContent?.trim() ?? "unknown",
                depth: depthOf(row),
                score: null,
                created: createdAt(row),
                text: plainText(row.querySelector(".commtext")),
            }),
        ),
    );
}

export function parseHn(doc: Document, id: string): PageDoc {
    const item = doc.querySelector("table.fatitem");
    const titleLink = item?.querySelector(".titleline > a");
    const comments = parseHnComments(doc);
    const countLink = [...(item?.querySelectorAll(".subline a") ?? [])].find((link) =>
        /\d+\s*comments?/.test((link.textContent ?? "").replace(/\u00a0/g, " ")),
    );
    const link = titleLink?.getAttribute("href") ?? "";
    const post = plainText(item?.querySelector(".toptext") ?? item?.querySelector(".commtext"));
    return {
        key: `hn:${id}`,
        site: "hn",
        url: `https://news.ycombinator.com/item?id=${id}`,
        title: titleLink?.textContent?.trim() || doc.title.replace(/ \| Hacker News$/, ""),
        author: item?.querySelector(".hnuser")?.textContent?.trim() ?? null,
        body: [link.startsWith("http") ? `Links to: ${link}` : "", post].filter(Boolean).join("\n"),
        comments,
        total: Math.max(toInt(countLink?.textContent) ?? 0, comments.length),
        me: doc.querySelector("a#me")?.textContent?.trim() || null,
    };
}

export async function extractHn(id: string): Promise<PageDoc> {
    const page = parseHn(document, id);
    const known = new Set(page.comments.map((comment) => comment.id));
    let next = document.querySelector<HTMLAnchorElement>("a.morelink")?.getAttribute("href");
    for (let count = 1; next && count < MAX_PAGES; count++) {
        const response = await fetch(new URL(next, location.href)).catch(() => null);
        if (!response?.ok) break;
        const doc = new DOMParser().parseFromString(await response.text(), "text/html");
        for (const comment of parseHnComments(doc)) {
            if (known.has(comment.id)) continue;
            known.add(comment.id);
            page.comments.push(comment);
        }
        next = doc.querySelector("a.morelink")?.getAttribute("href");
    }
    return page;
}
