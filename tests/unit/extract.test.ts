import { readFileSync } from "node:fs";
import { parseHTML } from "linkedom";
import { describe, expect, it } from "vitest";
import { parseForum } from "../../src/lib/extract/forum";
import { parseHn } from "../../src/lib/extract/hn";
import { linkParents } from "../../src/lib/extract/parents";
import { parseRedditDom, parseRedditJson } from "../../src/lib/extract/reddit";

const load = (html: string) => parseHTML(html).document as unknown as Document;

describe("parents", () => {
    it("links replies by depth, also below a removed comment", () => {
        const item = (id: string, depth: number, text = "x") => ({
            id,
            depth,
            text,
            author: "a",
            score: null,
            created: null,
        });
        const linked = linkParents([
            item("a", 0),
            item("gone", 0, ""),
            item("b", 1),
            item("c", 2),
            item("d", 1),
        ]);
        expect(linked.map(({ id, parent }) => [id, parent])).toEqual([
            ["a", null],
            ["b", "gone"],
            ["c", "b"],
            ["d", "gone"],
        ]);
    });
});

describe("Hacker News", () => {
    const page = parseHn(load(readFileSync("tests/fixtures/hn.html", "utf8")), "100");

    it("reads the post", () => {
        expect(page).toMatchObject({
            key: "hn:100",
            title: "Why rewrites fail",
            author: "op",
            me: "reader",
            total: 4,
        });
    });

    it("reads comments with depth and time, skipping flagged ones", () => {
        expect(page.comments.map(({ id, author, depth }) => [id, author, depth])).toEqual([
            ["101", "mkelly", 0],
            ["102", "tr_dev", 1],
            ["103", "ostrava", 0],
        ]);
        expect(page.comments[0]?.created).toBe(1_797_760_800_000);
        expect(page.comments[0]?.text).toBe("We rewrote it twice.\nBoth shipped a year late.");
    });
});

describe("Reddit", () => {
    const comment = (name: string, body: string, replies: unknown = "") => ({
        kind: "t1",
        data: { name, author: name, body, score: 5, created_utc: 10, replies },
    });
    const thread = [
        {
            data: {
                children: [
                    {
                        kind: "t3",
                        data: {
                            title: "Hello",
                            author: "op",
                            is_self: true,
                            selftext: "Body",
                            permalink: "/r/x/comments/abc/hello/",
                            num_comments: 9,
                        },
                    },
                ],
            },
        },
        {
            data: {
                children: [
                    comment("t1_a", "[deleted]", {
                        data: { children: [comment("t1_b", "reply")] },
                    }),
                    comment("t1_c", "top"),
                    { kind: "more", data: {} },
                ],
            },
        },
    ];

    it("reads nested comments from JSON", () => {
        const page = parseRedditJson(thread, "abc");
        expect(page?.comments.map(({ id, depth }) => [id, depth])).toEqual([
            ["t1_b", 1],
            ["t1_c", 0],
        ]);
        expect(page?.comments.map(({ parent }) => parent)).toEqual(["t1_a", null]);
        expect(page).toMatchObject({ total: 9, title: "Hello", body: "Body" });
    });

    it("rejects a blocked response", () => {
        expect(parseRedditJson(null, "abc")).toBeNull();
        expect(parseRedditJson({ error: 403 }, "abc")).toBeNull();
    });

    it("falls back to the page", () => {
        const page = parseRedditDom(
            load(`<shreddit-post post-title="T" author="op" comment-count="3"><div slot="text-body"><p>Post</p></div></shreddit-post>
            <shreddit-comment thingid="t1_a" author="ann" depth="0" score="7"><faceplate-timeago ts="2026-12-20T10:00:00Z"></faceplate-timeago><div slot="comment"><p>One</p></div>
            <shreddit-comment thingid="t1_b" author="bob" depth="1" score="2"><div slot="comment"><p>Two</p></div></shreddit-comment></shreddit-comment>`),
            "abc",
            "https://www.reddit.com/r/x/comments/abc/t/",
        );
        expect(page.body).toBe("Post");
        expect(page.comments.map(({ id, text, score }) => [id, text, score])).toEqual([
            ["t1_a", "One", 7],
            ["t1_b", "Two", 2],
        ]);
    });
});

describe("other discussion sites", () => {
    const lobsters = load(`<html><head><title>Docs</title></head><body>
        <div class="story"><a class="u-url" href="https://example.com/a">Docs</a></div>
        <ol><li class="comments_subtree"><div id="c_a" class="comment">
            <a class="upvoter">38</a><div class="byline">
            <a aria-hidden="true" href="/~ann"><img></a><a href="/~ann">ann</a></div>
            <div class="comment_text"><p>Start small.</p></div></div>
            <ol><li class="comments_subtree"><div id="c_b" class="comment">
                <div class="byline"><a href="/~bo">bo</a></div>
                <div class="comment_text"><p>Agreed.</p></div></div></li></ol>
        </li></ol></body></html>`);

    it("reads replies with their author, nesting and votes", () => {
        const page = parseForum(lobsters, "lobste.rs", "web:x", "https://lobste.rs/s/x");
        expect(page).toMatchObject({ body: "Links to: https://example.com/a", total: 2 });
        expect(page?.comments).toMatchObject([
            { id: "c_a", author: "ann", depth: 0, score: 38, text: "Start small." },
            { id: "c_b", author: "bo", depth: 1, score: null, text: "Agreed." },
        ]);
    });

    it("keeps a nested reply out of its parent", () => {
        const doc = load(`<body><article class="comment" id="comment-1">
            <a class="link-user">ann</a><div class="comment-text">One</div>
            <article class="comment" id="comment-2"><a class="link-user">bo</a>
            <div class="comment-text">Two</div></article></article></body>`);
        const page = parseForum(doc, "tildes.net", "k", "u");
        expect(page?.comments.map(({ author, depth, text }) => [author, depth, text])).toEqual([
            ["ann", 0, "One"],
            ["bo", 1, "Two"],
        ]);
    });

    it("leaves unknown sites and changed layouts to the article reader", () => {
        expect(parseForum(lobsters, "example.com", "k", "u")).toBeNull();
        expect(parseForum(load("<body><p>Hi</p></body>"), "lobste.rs", "k", "u")).toBeNull();
    });
});
