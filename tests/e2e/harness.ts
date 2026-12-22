/// <reference types="chrome" />
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type BrowserContext, type Page, test as base, chromium, expect } from "@playwright/test";

export const REPLY = `## Rewrites are late, not broken
- **mkelly** shipped two, both a year late [1]
- The target kept moving [2]

## Small steps win
- Swap one endpoint at a time [3]`;

type Fixtures = { context: BrowserContext; origin: string };

export const test = base.extend<Fixtures>({
    context: async ({}, use) => {
        const path = resolve(".output/chrome-mv3");
        const context = await chromium.launchPersistentContext("", {
            channel: "chromium",
            viewport: { width: 1360, height: 860 },
            args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`],
        });
        const html = readFileSync("tests/fixtures/hn.html", "utf8").replace(
            "FILLER",
            "Keep the old path live and move slowly. ".repeat(40),
        );
        await context.route("https://news.ycombinator.com/item?id=100", (route) =>
            route.fulfill({ contentType: "text/html", body: html }),
        );
        await use(context);
        await context.close();
    },
    origin: async ({ context }, use) => {
        const worker = await workerOf(context);
        await use(`chrome-extension://${new URL(worker.url()).host}`);
    },
});

export async function workerOf(context: BrowserContext) {
    return context.serviceWorkers()[0] ?? context.waitForEvent("serviceworker");
}

export async function mockModel(context: BrowserContext, reply = REPLY) {
    const worker = await workerOf(context);
    await worker.evaluate((text) => {
        const scope = globalThis as unknown as { calls: { url: string; body: string }[] };
        scope.calls = [];
        const encode = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;
        globalThis.fetch = async (input, init) => {
            const url = String(input);
            scope.calls.push({ url, body: String(init?.body ?? "") });
            if (url.endsWith("/models")) {
                return Response.json({ data: [{ id: "gpt-6-luna", created: 1 }] });
            }
            if (url.endsWith("/responses")) {
                if (String(init?.body).includes("Never finish")) {
                    const partial = { type: "response.output_text.delta", delta: "Half an answer" };
                    return new Response(
                        new ReadableStream({
                            start: (stream) =>
                                stream.enqueue(new TextEncoder().encode(encode(partial))),
                        }),
                    );
                }
                const deltas = text.match(/[\s\S]{1,12}/g) ?? [];
                const events = [
                    ...deltas.map((delta) => encode({ type: "response.output_text.delta", delta })),
                    encode({
                        type: "response.completed",
                        response: { usage: { total_tokens: 1234 } },
                    }),
                ];
                return new Response(events.join(""));
            }
            return new Response("{}", { status: 404 });
        };
    }, reply);
    return {
        calls: () =>
            worker.evaluate(
                () => (globalThis as unknown as { calls: { url: string; body: string }[] }).calls,
            ),
    };
}

export async function connect(context: BrowserContext, settings: Record<string, unknown> = {}) {
    const worker = await workerOf(context);
    await worker.evaluate(async (extra) => {
        await chrome.storage.local.set({
            secrets: { keys: { openai: "sk-test" } },
            settings: {
                provider: "openai",
                models: { openai: "gpt-6-luna" },
                autoSites: ["reddit.com", "news.ycombinator.com"],
                welcomed: true,
                ...extra,
            },
        });
    }, settings);
}

export async function panelOf(page: Page) {
    const open = () => page.frames().find((frame) => frame.url().includes("/panel.html"));
    await expect.poll(() => Boolean(open()), { timeout: 8_000 }).toBe(true);
    const panel = open();
    if (!panel) throw new Error("The panel did not open");
    await panel.waitForLoadState();
    return panel;
}
