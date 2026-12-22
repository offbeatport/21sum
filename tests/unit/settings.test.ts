import { describe, expect, it } from "vitest";
import { BUILT_IN_TEMPLATES, activeTemplate, parseSettings } from "../../src/lib/settings";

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
