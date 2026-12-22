import { describe, expect, it } from "vitest";
import {
    citationsLast,
    keepCitesWithWord,
    parseInline,
    parseMarkdown,
    withoutCitations,
    withoutLabel,
} from "../../src/lib/markdown";

describe("markdown", () => {
    it("reads headings, lists and citations", () => {
        expect(parseMarkdown("## Title\nIntro\n\n- **Ann** says no [1][2]\n- Two [3, 4]")).toEqual([
            { type: "heading", content: [{ type: "text", text: "Title" }] },
            { type: "paragraph", content: [{ type: "text", text: "Intro" }] },
            {
                type: "bullets",
                items: [
                    [
                        { type: "bold", text: "Ann" },
                        { type: "text", text: " says no " },
                        { type: "cite", id: "1" },
                        { type: "cite", id: "2" },
                    ],
                    [
                        { type: "text", text: "Two " },
                        { type: "cite", id: "3" },
                        { type: "cite", id: "4" },
                    ],
                ],
            },
        ]);
    });

    it("reduces links and images to plain text", () => {
        expect(parseInline("see ![x](https://evil.test/?q=1) [here](https://evil.test)")).toEqual([
            { type: "text", text: "see " },
            { type: "text", text: "x" },
            { type: "text", text: " " },
            { type: "text", text: "here" },
        ]);
    });

    it("leaves snake_case alone and strips citations for copying", () => {
        expect(parseInline("a snake_case_name")).toEqual([
            { type: "text", text: "a snake_case_name" },
        ]);
        expect(withoutCitations("Yes [1][2]. No [3, 4].")).toBe("Yes. No.");
    });
});

describe("tidying", () => {
    it("drops the TL;DR label, also while it is still arriving", () => {
        expect(withoutLabel("**TL;DR:** Ship small.")).toBe("Ship small.");
        expect(withoutLabel("TL;DR: Ship small.")).toBe("Ship small.");
        expect(withoutLabel("**TL;")).toBe("");
        expect(withoutLabel("**mkelly** shipped")).toBe("**mkelly** shipped");
    });

    it("puts sources after the full stop", () => {
        expect(citationsLast("It shipped late [1][2].")).toBe("It shipped late. [1][2]");
        expect(citationsLast("Late [1], but done [2].\nNext")).toBe(
            "Late, [1] but done. [2]\nNext",
        );
        expect(citationsLast("Version [1].5 stays")).toBe("Version [1].5 stays");
    });

    it("keeps sources on the same line as the last word", () => {
        expect(keepCitesWithWord(parseInline("Both shipped late [1][2]"))).toEqual([
            { type: "text", text: "Both shipped " },
            {
                type: "glued",
                word: "late",
                cites: [
                    { type: "cite", id: "1" },
                    { type: "cite", id: "2" },
                ],
            },
        ]);
        expect(keepCitesWithWord(parseInline("**mkelly** [1]")).at(-1)?.type).toBe("cite");
    });
});
