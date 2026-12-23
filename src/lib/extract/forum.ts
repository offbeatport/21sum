import { plainText, toInt } from "../text";
import type { Comment, PageDoc } from "../types";
import { type Unlinked, linkParents } from "./parents";

type Reader = {
    post: string;
    link?: string;
    item: string;
    nest: string;
    author: string;
    text: string;
    score?: string;
};

const STACK: Reader = {
    post: "#question .js-post-body",
    item: ".answer[id]",
    nest: ".answer",
    author: ".post-signature:last-of-type .user-details a, .user-details[itemprop=author] a",
    text: ".js-post-body",
    score: ".js-vote-count",
};

const READERS: Record<string, Reader> = {
    "lobste.rs": {
        post: ".story_text",
        link: ".story a.u-url",
        item: "div.comment[id^=c_]",
        nest: "li.comments_subtree",
        author: '.byline a[href^="/~"]:not([aria-hidden])',
        text: ".comment_text",
        score: ".upvoter",
    },
    "stackoverflow.com": STACK,
    "stackexchange.com": STACK,
    "tildes.net": {
        post: ".topic-full-text",
        link: ".topic-full-link a",
        item: "article.comment[id]",
        nest: "article.comment",
        author: ".link-user",
        text: ".comment-text",
        score: ".comment-votes",
    },
    "lesswrong.com": {
        post: "#postBody, .PostsPage-postContent",
        item: ".comments-node[id]",
        nest: ".comments-node",
        author: ".CommentUserName-author",
        text: ".CommentBody-root",
    },
    "dev.to": {
        post: "#article-body",
        item: ".single-comment-node[id]",
        nest: ".single-comment-node",
        author: ".js-comment-username",
        text: ".comment__body",
    },
};

function ancestors(element: Element, selector: string): number {
    let count = 0;
    let parent = element.parentElement?.closest(selector);
    while (parent) {
        count++;
        parent = parent.parentElement?.closest(selector);
    }
    return count;
}

function readComments(doc: Document, reader: Reader): Comment[] {
    const comments: Unlinked[] = [];
    for (const element of doc.querySelectorAll(reader.item)) {
        const own = (selector: string) =>
            [...element.querySelectorAll(selector)].find(
                (found) => found.closest(reader.item) === element,
            );
        const name = own(reader.author)?.firstChild?.textContent ?? "";
        comments.push({
            id: element.id,
            author: name.trim() || plainText(own(reader.author)) || "unknown",
            depth: ancestors(element, reader.nest),
            score: reader.score ? toInt(own(reader.score)?.textContent) : null,
            created: null,
            text: plainText(own(reader.text)),
        });
    }
    const top = Math.min(...comments.map(({ depth }) => depth));
    return linkParents(comments.map((comment) => ({ ...comment, depth: comment.depth - top })));
}

export function parseForum(doc: Document, host: string, key: string, url: string): PageDoc | null {
    const reader = READERS[host];
    if (!reader) return null;
    const comments = readComments(doc, reader);
    const post = plainText(doc.querySelector(reader.post));
    const link = reader.link && doc.querySelector(reader.link)?.getAttribute("href");
    if (!comments.length && !post) return null;
    return {
        key,
        site: "web",
        url,
        title: doc.title,
        author: null,
        body: [link?.startsWith("http") ? `Links to: ${link}` : "", post]
            .filter(Boolean)
            .join("\n"),
        comments,
        total: comments.length,
        me: null,
    };
}
