import { browser } from "wxt/browser";
import { z } from "zod";
import { HACKER_NEWS, REDDIT } from "./sites";

export const PROVIDER_IDS = [
    "chatgpt",
    "openrouter",
    "anthropic",
    "gemini",
    "grok",
    "openai",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export type Template = { id: string; name: string; prompt: string };

export const BUILT_IN_TEMPLATES: Template[] = [
    {
        id: "tldr-points",
        name: "TL;DR + key points",
        prompt: `Be very succinct. Cut every word that adds nothing.
Start with "**TL;DR:**" and one sentence of at most 25 words: what this is and what people conclude.
Then give 3 to 5 bullets, most important first. Each is one takeaway of at most 15 words with the specific fact, number or argument that matters.
No headings, no introduction, no closing remarks, and never repeat the TL;DR in the bullets.`,
    },
    {
        id: "voices",
        name: "Who says what",
        prompt: `Open with one or two sentences: what this is about and where the discussion lands.
Then group the discussion into its 3 to 6 main positions, strongest first. Give each a short heading that states the position itself, not a topic. Under it, use bullets for the actual arguments and evidence, naming the people who make them.
Then add "Where they disagree" with the real points of conflict and who is on each side.
End with "Worth reading": up to 3 comments with rare first-hand knowledge or a surprising fact.
Skip jokes, repetition and meta talk. If there is no discussion, summarise the text by its main claims instead.`,
    },
    {
        id: "points",
        name: "Key points",
        prompt: "Give the most important points as a flat list of bullets, most important first. Each bullet is one self-contained takeaway with the specific fact, number or argument that matters. No headings and no introduction.",
    },
    {
        id: "tldr",
        name: "TL;DR",
        prompt: "Write one short paragraph a busy reader can take in within ten seconds: what this is, what people conclude, and the strongest counterpoint. No headings and no bullets.",
    },
];

export const TEMPLATE_HINTS: Record<string, string> = {
    "tldr-points": "One sentence, then 3 to 5 short bullets.",
    voices: "The main positions, who holds them and where they clash. Longer.",
    points: "Only the takeaways, most important first.",
    tldr: "One short paragraph.",
};

export const settingsSchema = z.object({
    provider: z.enum(PROVIDER_IDS).nullable().catch(null).default(null),
    models: z.record(z.string(), z.string()).catch({}).default({}),
    templateId: z.string().catch("tldr-points").default("tldr-points"),
    templates: z
        .array(z.object({ id: z.string(), name: z.string(), prompt: z.string() }))
        .catch(BUILT_IN_TEMPLATES)
        .default(BUILT_IN_TEMPLATES),
    length: z.enum(["short", "medium", "long"]).catch("medium").default("medium"),
    language: z.string().catch("").default(""),
    readLimit: z.enum(["light", "standard", "full"]).catch("standard").default("standard"),
    layout: z.enum(["side", "card", "inline"]).catch("card").default("card"),
    textSize: z.number().min(13).max(20).catch(15).default(15),
    font: z.enum(["sans", "serif", "mono"]).catch("sans").default("sans"),
    spacing: z.enum(["compact", "relaxed"]).catch("relaxed").default("relaxed"),
    theme: z.enum(["system", "light", "dark"]).catch("system").default("system"),
    autoSites: z.array(z.string()).catch([]).default([]),
    welcomed: z.boolean().catch(false).default(false),
    followOwn: z.boolean().catch(true).default(true),
});

export type Settings = z.infer<typeof settingsSchema>;

export const READ_LIMIT_TOKENS: Record<Settings["readLimit"], number> = {
    light: 8_000,
    standard: 24_000,
    full: 120_000,
};

export const DEFAULT_SETTINGS = settingsSchema.parse({});

function withBuiltIns(saved: Template[]): Template[] {
    const isBuiltIn = (id: string) => BUILT_IN_TEMPLATES.some((template) => template.id === id);
    return [
        ...BUILT_IN_TEMPLATES.map(
            (template) => saved.find((item) => item.id === template.id) ?? template,
        ),
        ...saved.filter((item) => !isBuiltIn(item.id)),
    ];
}

function withSwitchedOn(value: unknown, sites: string[]): string[] {
    const old = (value ?? {}) as { autoReddit?: unknown; autoHn?: unknown };
    const switchedOn = [
        ...(old.autoReddit === true ? [REDDIT] : []),
        ...(old.autoHn === true ? [HACKER_NEWS] : []),
    ];
    return [...new Set([...switchedOn, ...sites])];
}

export function parseSettings(value: unknown): Settings {
    const settings = settingsSchema.safeParse(value ?? {}).data ?? DEFAULT_SETTINGS;
    return {
        ...settings,
        autoSites: withSwitchedOn(value, settings.autoSites),
        templates: withBuiltIns(settings.templates),
    };
}

export async function getSettings(): Promise<Settings> {
    const { settings } = await browser.storage.local.get("settings");
    return parseSettings(settings);
}

let writes: Promise<unknown> = Promise.resolve();

export function updateSettings(patch: Partial<Settings>): Promise<void> {
    const write = writes.then(async () => {
        const settings = { ...(await getSettings()), ...patch };
        await browser.storage.local.set({ settings });
    });
    writes = write.catch(() => undefined);
    return write;
}

export function activeTemplate(settings: Settings): Template {
    return (
        settings.templates.find((template) => template.id === settings.templateId) ??
        settings.templates[0] ??
        (BUILT_IN_TEMPLATES[0] as Template)
    );
}
