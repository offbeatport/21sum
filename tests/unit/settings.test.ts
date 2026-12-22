import { describe, expect, it } from "vitest";
import { BUILT_IN_TEMPLATES, parseSettings } from "../../src/lib/settings";

describe("saved styles", () => {
    it("adds new built-in styles and keeps edited and custom ones", () => {
        const edited = { id: "voices", name: "Who says what", prompt: "Mine" };
        const custom = { id: "custom", name: "My style", prompt: "Custom" };
        const { templates } = parseSettings({ templates: [edited, custom] });
        expect(templates.map((template) => template.id)).toEqual([
            ...BUILT_IN_TEMPLATES.map((template) => template.id),
            "custom",
        ]);
        expect(templates[0]).toEqual(edited);
        expect(templates.at(-1)).toEqual(custom);
    });
});
