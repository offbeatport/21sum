import { type BrowserContext, expect } from "@playwright/test";
import { connect, mockModel, panelOf, test, workerOf } from "./harness";

const THREAD = "https://news.ycombinator.com/item?id=100";

async function stopWorker(context: BrowserContext) {
    const browser = context.browser();
    const page = context.pages()[0];
    if (!page) throw new Error("No page is open");
    const session = browser
        ? await browser.newBrowserCDPSession()
        : await context.newCDPSession(page);
    const { targetInfos } = await session.send("Target.getTargets");
    const worker = targetInfos.find(({ type }) => type === "service_worker");
    if (!worker) throw new Error("No worker is running");
    await session.send("Target.closeTarget", { targetId: worker.targetId });
}

test("ignores a panel that a website embeds itself", async ({ context, origin }) => {
    await connect(context, { layout: "inline" });
    await mockModel(context);
    const page = await context.newPage();
    await page.goto(THREAD);
    const panel = await panelOf(page);
    await expect(panel.getByText("3 of 4 comments · 1.2k tokens")).toBeVisible();
    const height = () => page.locator("sum21-panel").evaluate((host) => host.style.height);
    const before = await height();

    await page.evaluate((src) => {
        const fake = document.createElement("iframe");
        fake.name = "fake";
        fake.src = src;
        fake.style.cssText = "width:300px;height:900px";
        document.body.prepend(fake);
    }, `${origin}/panel.html?layout=inline#guess`);
    const fake = page.frameLocator("iframe[name=fake]");
    const tabs = context.pages().length;
    if (await fake.getByRole("button", { name: "Close" }).isVisible({ timeout: 3_000 })) {
        await fake.getByRole("button", { name: "Settings" }).click();
        await fake.getByRole("button", { name: "Close" }).click();
    }
    await page.waitForTimeout(1_000);
    await expect(page.locator("sum21-panel")).toHaveCount(1);
    expect(await height()).toBe(before);
    expect(context.pages()).toHaveLength(tabs);
});

test("copies the summary from inside the panel", async ({ context }) => {
    await connect(context);
    await mockModel(context);
    const page = await context.newPage();
    await page.goto(THREAD);
    const panel = await panelOf(page);
    await panel.getByRole("button", { name: "Copy summary" }).click();
    await expect(panel.getByRole("button", { name: "Copied" })).toBeVisible();
});

test("keeps working after the browser stops the background worker", async ({ context }) => {
    await connect(context);
    await mockModel(context);
    const page = await context.newPage();
    await page.goto(THREAD);
    const panel = await panelOf(page);
    await expect(panel.getByText("3 of 4 comments · 1.2k tokens")).toBeVisible();
    const worker = await workerOf(context);
    await worker.evaluate(() => chrome.storage.local.set({ secrets: {} }));
    await stopWorker(context);
    await panel.getByRole("textbox", { name: "Ask about this page" }).fill("Who?");
    await panel.getByRole("button", { name: "Send" }).click();
    await expect(panel.getByRole("alert")).toContainText("Connect an account to start");
    await stopWorker(context);
    await panel.getByRole("button", { name: "Close" }).click();
    await expect(page.locator("sum21-panel")).toHaveCount(0);
});

test("does not restart the follow timer when the worker wakes up", async ({ context, origin }) => {
    const options = await context.newPage();
    await options.goto(`${origin}/options.html`);
    const due = () =>
        options.evaluate(async () => (await chrome.alarms.get("check-follows"))?.scheduledTime);
    await workerOf(context);
    await expect.poll(due).toBeGreaterThan(0);
    const first = await due();
    await stopWorker(context);
    await options.waitForTimeout(500);
    await options.evaluate(() => chrome.tabs.create({ url: "about:blank" }));
    await options.waitForTimeout(1_500);
    expect(await due()).toBe(first);
});
