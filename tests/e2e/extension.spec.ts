import { type BrowserContext, expect } from "@playwright/test";
import { connect, mockModel, panelOf, test, workerOf } from "./harness";

const THREAD = "https://news.ycombinator.com/item?id=100";

test("summarises a thread by itself, links back, and reuses the result", async ({ context }) => {
    await connect(context);
    const model = await mockModel(context);
    const page = await context.newPage();
    await page.goto(THREAD);
    const panel = await panelOf(page);
    await expect(panel.getByRole("heading", { name: "Small steps win" })).toBeVisible();
    await expect(panel.getByText("3 of 4 comments · 1.2k tokens")).toBeVisible();

    await panel.getByRole("button", { name: "Go to comment 3 by ostrava" }).click();
    await expect(page.locator("[id='103']")).toBeInViewport();

    const summaries = async () =>
        (await model.calls()).filter(({ url }) => url.endsWith("/responses")).length;
    expect(await summaries()).toBe(1);
    await page.reload();
    const again = await panelOf(page);
    await expect(again.getByRole("heading", { name: "Small steps win" })).toBeVisible();
    expect(await summaries()).toBe(1);

    await again.getByRole("button", { name: "Close" }).click();
    await expect(page.locator("sum21-panel")).toHaveCount(0);
});

test("shows only what is new on a return visit", async ({ context }) => {
    await connect(context);
    const model = await mockModel(context, "- **ostrava** adds an approach [3]");
    const worker = await workerOf(context);
    await worker.evaluate(() =>
        chrome.storage.local.set({ visits: { "hn:100": { since: null, at: 1_797_800_000_000 } } }),
    );
    const page = await context.newPage();
    await page.goto(THREAD);
    const panel = await panelOf(page);
    await expect(panel.getByRole("button", { name: "New 1" })).toHaveAttribute(
        "aria-pressed",
        "true",
    );
    await expect(panel.getByText("adds an approach")).toBeVisible();
    const call = (await model.calls()).find(({ url }) => url.endsWith("/responses"));
    expect(call?.body).toContain("ostrava");
    expect(call?.body).not.toContain("mkelly");
});

test("follows a thread and shows a badge for new replies", async ({ context, origin }) => {
    await connect(context);
    await mockModel(context);
    const page = await context.newPage();
    await page.goto(THREAD);
    const panel = await panelOf(page);
    await panel.getByRole("button", { name: "Follow for new replies" }).click();
    const worker = await workerOf(context);
    const stored = () =>
        worker.evaluate(async () => (await chrome.storage.local.get("follows")).follows);
    await expect.poll(stored).toMatchObject({ "hn:100": { seen: 4, count: 4 } });

    await worker.evaluate(() => {
        globalThis.fetch = async () => Response.json({ descendants: 11 });
        chrome.alarms.create("check-follows", { when: Date.now() });
    });
    const badge = () => worker.evaluate(() => chrome.action.getBadgeText({}));
    await expect.poll(badge, { timeout: 15_000 }).toBe("1");

    const options = await context.newPage();
    await options.goto(`${origin}/options.html#following`);
    await expect(options.getByText("7 new")).toBeVisible();
});

const signIn = async (context: BrowserContext, origin: string, rejections: number) => {
    const worker = await workerOf(context);
    await worker.evaluate(async (rejected) => {
        let exchanges = 0;
        const algorithm = {
            name: "RSASSA-PKCS1-v1_5",
            hash: "SHA-256",
            modulusLength: 2048,
            publicExponent: new Uint8Array([1, 0, 1]),
        };
        const pair = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
        const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
        const encode = (bytes: Uint8Array) =>
            btoa(String.fromCharCode(...bytes))
                .replace(/\+/g, "-")
                .replace(/\//g, "_")
                .replace(/=+$/, "");
        const part = (value: unknown) => encode(new TextEncoder().encode(JSON.stringify(value)));
        globalThis.fetch = async (input) => {
            const url = String(input);
            if (url.endsWith("jwks.json")) {
                return Response.json({ keys: [{ ...jwk, kid: "k1" }] });
            }
            if (url.endsWith("/oauth/token")) {
                exchanges += 1;
                if (exchanges <= rejected) {
                    return Response.json({ error: "invalid_grant" }, { status: 400 });
                }
                const { pending } = await chrome.storage.session.get("pending");
                const nonce = (globalThis as unknown as { nonce: string }).nonce ?? pending;
                const body = `${part({ alg: "RS256", kid: "k1" })}.${part({
                    iss: "https://auth.openai.com",
                    aud: "oaiapp_test",
                    exp: Date.now() / 1000 + 600,
                    nonce,
                    sub: "user-1",
                    email: "reader@example.com",
                })}`;
                const signature = await crypto.subtle.sign(
                    algorithm.name,
                    pair.privateKey,
                    new TextEncoder().encode(body),
                );
                return Response.json({
                    access_token: "access",
                    refresh_token: "refresh",
                    id_token: `${body}.${encode(new Uint8Array(signature))}`,
                    expires_in: 3600,
                    scope: "openid resource.invoke chatgpt.tokens.use.direct",
                });
            }
            return Response.json({
                models: [{ slug: "gpt-6-luna", display_name: "Luna", visibility: "list" }],
            });
        };
    }, rejections);
    const asked: URLSearchParams[] = [];
    await context.route("https://auth.openai.com/api/accounts/authorize**", async (route) => {
        const query = new URL(route.request().url()).searchParams;
        asked.push(query);
        await worker.evaluate((nonce) => {
            (globalThis as unknown as { nonce: string | null }).nonce = nonce;
        }, query.get("nonce"));
        const back = `${query.get("redirect_uri")}?code=abc&client_id=oaiapp_test&state=${query.get("state")}`;
        await route.fulfill({
            contentType: "text/html",
            body: `<script>location.href=${JSON.stringify(back)}</script>`,
        });
    });
    const options = await context.newPage();
    await options.goto(`${origin}/options.html`);
    await options.getByRole("button", { name: "Connect ChatGPT" }).click();
    return { options, asked };
};

test("signs in to ChatGPT through the loopback callback", async ({ context, origin }) => {
    const { options, asked } = await signIn(context, origin, 0);
    await expect(options.getByText("Using ChatGPT plan · reader@example.com")).toBeVisible();
    await expect(options.getByLabel("Model", { exact: true })).toContainText("Luna");
    expect(asked.map((query) => query.get("client_id"))).toEqual(["dynamic_agent_client"]);
    expect(context.pages().some((page) => page.url().includes("127.0.0.1"))).toBe(false);
});

test("signs in to another ChatGPT account after disconnecting", async ({ context, origin }) => {
    const { options, asked } = await signIn(context, origin, 0);
    await context.route("https://auth.openai.com/**/revoke", (route) => route.fulfill());
    await options.getByRole("button", { name: "Only when I ask" }).click();
    await options.getByRole("button", { name: "Disconnect" }).click();
    await expect(options.getByText("Signed out · reader@example.com")).toBeVisible();
    await options.getByRole("button", { name: "Switch account" }).click();
    await expect(options.getByText("Using ChatGPT plan · reader@example.com")).toBeVisible();
    expect(asked[1]?.get("client_id")).toBe("dynamic_agent_client");
    expect(asked[1]?.has("login_hint")).toBe(false);
});

test("signs in again with the issued client when ChatGPT rejects the code", async ({
    context,
    origin,
}) => {
    const { options, asked } = await signIn(context, origin, 1);
    await expect(options.getByText("Using ChatGPT plan · reader@example.com")).toBeVisible();
    expect(asked.map((query) => query.get("client_id"))).toEqual([
        "dynamic_agent_client",
        "oaiapp_test",
    ]);
    expect(asked[1]?.has("agent_name_hint")).toBe(false);
    expect(asked[1]?.get("state")).not.toBe(asked[0]?.get("state"));
});

test("explains itself and stops when ChatGPT rejects the code twice", async ({
    context,
    origin,
}) => {
    const { options, asked } = await signIn(context, origin, 5);
    await expect(options.getByRole("alert")).toHaveText(
        "ChatGPT did not accept the sign-in. Please try again.",
    );
    expect(asked).toHaveLength(2);
});
