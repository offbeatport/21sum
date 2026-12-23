import { describe, expect, it } from "vitest";
import {
    citationsLast,
    citedIds,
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

describe("hostile or unusual replies", () => {
    it("reads headings in linear time and keeps a trailing C#", () => {
        const started = performance.now();
        parseMarkdown(`# ${"#".repeat(100_000)}x`);
        expect(performance.now() - started).toBeLessThan(200);
        const heading = (text: string) => [{ type: "heading", content: [{ type: "text", text }] }];
        expect(parseMarkdown("## Title ##")).toEqual(heading("Title"));
        expect(parseMarkdown("## Moving to C#")).toEqual(heading("Moving to C#"));
    });

    it("keeps bracketed numbers when there is nothing to cite", () => {
        expect(parseInline("use arr[0]", false)).toEqual([
            { type: "text", text: "use arr" },
            { type: "text", text: "[0]" },
        ]);
        expect([...citedIds("Yes [1][2]. No [3, 4].")]).toEqual(["1", "2", "3", "4"]);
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
