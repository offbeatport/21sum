import { describe, expect, it } from "vitest";
import { BUILT_IN_TEMPLATES, activeTemplate, parseSettings } from "../../src/lib/settings";
import { shortcutKeys } from "../../src/lib/shortcut";
import { nameSites } from "../../src/lib/sites";
import { matchesSite } from "../../src/lib/urls";

describe("saved styles", () => {
    it("starts with the shortest useful style", () => {
        expect(activeTemplate(parseSettings(undefined)).id).toBe("tldr-points");
        expect(activeTemplate(parseSettings({ templateId: "voices" })).id).toBe("voices");
    });

    it("adds new built-in styles and keeps edited and custom ones", () => {
        const edited = { id: "voices", name: "Who says what", prompt: "Mine" };
        const custom = { id: "custom", name: "My style", prompt: "Custom" };
        const { templates } = parseSettings({ templates: [edited, custom] });
        expect(templates.map((template) => template.id)).toEqual([
            ...BUILT_IN_TEMPLATES.map((template) => template.id),
            "custom",
        ]);
        expect(templates.find(({ id }) => id === "voices")).toEqual(edited);
        expect(templates.at(-1)).toEqual(custom);
    });
});

describe("where it opens by itself", () => {
    it("is nowhere for new people", () => {
        expect(parseSettings(undefined)).toMatchObject({ autoSites: [], welcomed: false });
    });

    it("keeps what was on before", () => {
        const old = { autoReddit: true, autoHn: false, autoSites: ["lobste.rs"] };
        expect(parseSettings(old).autoSites).toEqual(["reddit.com", "lobste.rs"]);
        expect(parseSettings(parseSettings(old)).autoSites).toEqual(["reddit.com", "lobste.rs"]);
    });

    it("names the sites in a few words", () => {
        expect(nameSites(["reddit.com"])).toBe("Reddit");
        expect(nameSites(["reddit.com", "example.com"])).toBe("Reddit and example.com");
        expect(nameSites(["reddit.com", "bbc.com", "dev.to", "a.com"])).toBe(
            "Reddit, BBC and 2 more",
        );
    });

    it("runs on Reddit and Hacker News threads only", () => {
        const sites = ["reddit.com", "news.ycombinator.com"];
        expect(matchesSite("https://old.reddit.com/r/a/comments/1abc/x/", sites)).toBe(true);
        expect(matchesSite("https://www.reddit.com/r/a/", sites)).toBe(false);
        expect(matchesSite("https://news.ycombinator.com/item?id=1", sites)).toBe(true);
        expect(matchesSite("https://news.ycombinator.com/news", sites)).toBe(false);
        expect(matchesSite("https://news.ycombinator.com/item?id=1", [])).toBe(false);
    });
});

describe("the shortcut", () => {
    it("is spelled out as keys on every browser", () => {
        expect(shortcutKeys("⌥⇧S", true)).toEqual(["Option", "Shift", "S"]);
        expect(shortcutKeys("Alt+Shift+S", true)).toEqual(["Option", "Shift", "S"]);
        expect(shortcutKeys("Alt+Shift+S", false)).toEqual(["Alt", "Shift", "S"]);
    });
});
