import { Readability } from "@mozilla/readability";
import { siteOf } from "../sites";
import { plainText, tidy } from "../text";
import type { PageDoc } from "../types";
import type { Target } from "../urls";
import { parseForum } from "./forum";
import { extractHn } from "./hn";
import { extractReddit } from "./reddit";

function extractArticle(key: string): PageDoc {
    const article = new Readability(document.cloneNode(true) as Document).parse();
    const main = document.querySelector("main, article, [role=main]") ?? document.body;
    return {
        key,
        site: "web",
        url: location.href,
        title: article?.title || document.title,
        author: article?.byline ?? null,
        body: tidy(article?.textContent ?? "") || plainText(main),
        comments: [],
        total: 0,
        me: null,
    };
}

export async function extractPage(target: Target): Promise<PageDoc> {
    if (target.site === "hn") return extractHn(target.id);
    if (target.site === "reddit") return extractReddit(target.id);
    const host = siteOf(location.hostname)?.host ?? "";
    return parseForum(document, host, target.key, location.href) ?? extractArticle(target.key);
}
