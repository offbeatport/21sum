import { describe, expect, it } from "vitest";
import { parseInline, parseMarkdown, withoutCitations } from "../../src/lib/markdown";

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
