import { type BrowserContext, expect } from "@playwright/test";
import { connect, mockModel, panelOf, test, workerOf } from "./harness";

test("shows each panel position as a picture and saves the choice", async ({
    context,
    origin,
}, info) => {
    const page = await context.newPage();
    await page.goto(`${origin}/options.html#appearance`);
    const picker = page.getByRole("radiogroup", { name: "Position" });
    await expect(picker.locator("svg[viewBox='0 0 160 100']")).toHaveCount(3);
    await expect(picker.getByRole("radio", { name: "Card" })).toBeChecked();
    await picker.getByRole("radio", { name: "Side" }).click();
    await expect(picker.getByRole("radio", { name: "Side" })).toBeChecked();
    const worker = await workerOf(context);
    await expect
        .poll(() =>
            worker.evaluate(
                async () =>
                    ((await chrome.storage.local.get("settings")).settings as { layout: string })
                        ?.layout,
            ),
        )
        .toBe("side");
    for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme });
        await page.screenshot({ path: info.outputPath(`${colorScheme}.png`), fullPage: true });
        await picker.screenshot({ path: info.outputPath(`picker-${colorScheme}.png`) });
    }
});

test("moves between pages and edits a style", async ({ context, origin }) => {
    const page = await context.newPage();
    await page.goto(`${origin}/options.html`);
    await expect(page.getByRole("button", { name: "Connect ChatGPT" })).toBeVisible();
    await page.getByRole("link", { name: "Summary" }).click();
    await expect(page.getByRole("radio", { name: "TL;DR + key points" })).toBeChecked();
    await page.getByRole("button", { name: "New style" }).click();
    await page.getByLabel("Name", { exact: true }).fill("For my team");
    await expect(page.getByRole("radio", { name: "For my team" })).toBeChecked();
    await page.reload();
    await expect(page.getByRole("radio", { name: "For my team" })).toBeChecked();
    await page.getByRole("button", { name: "Delete style" }).click();
    await expect(page.getByRole("radio", { name: "TL;DR + key points" })).toBeChecked();
    await expect(page.getByRole("radio", { name: "For my team" })).toHaveCount(0);
});

test("shows the keyboard shortcut and opens the browser's own editor", async ({
    context,
    origin,
}, info) => {
    const page = await context.newPage();
    await page.goto(`${origin}/options.html#automatic`);
    const row = page.getByRole("main").locator("kbd");
    await expect(row.last()).toHaveText("S");
    await expect(row).toHaveCount(3);
    await page.screenshot({ path: info.outputPath("shortcut.png") });
    const opened = context.waitForEvent("page");
    await page.getByRole("button", { name: "Change keyboard shortcut" }).click();
    await expect.poll(async () => (await opened).url()).toContain("extensions/shortcuts");
});

test("lists sites to run on, all off until picked", async ({ context, origin }, info) => {
    const page = await context.newPage();
    await page.goto(`${origin}/options.html#automatic`);
    const boxes = page.getByRole("checkbox");
    await expect(boxes).toHaveCount(15);
    for (const box of await boxes.all()) await expect(box).not.toBeChecked();
    const worker = await workerOf(context);
    await worker.evaluate(() =>
        chrome.storage.local.set({ settings: { autoSites: ["lobste.rs", "example.com"] } }),
    );
    await expect(page.getByRole("checkbox", { name: "Lobsters" })).toBeChecked();
    await expect(page.getByRole("button", { name: "Remove example.com" })).toBeAttached();
    await expect(page.getByRole("button", { name: "Remove lobste.rs" })).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("sites.png"), fullPage: true });
    await page.getByRole("checkbox", { name: "Lobsters" }).click();
    await expect(page.getByRole("checkbox", { name: "Lobsters" })).not.toBeChecked();
});

const autoSites = async (context: BrowserContext) => {
    const worker = await workerOf(context);
    return worker.evaluate(
        async () =>
            ((await chrome.storage.local.get("settings")).settings as { autoSites: string[] })
                .autoSites,
    );
};

test("asks once where to open by itself, with nothing picked", async ({
    context,
    origin,
}, info) => {
    await connect(context, { autoSites: [], welcomed: false });
    await mockModel(context);
    const thread = await context.newPage();
    await thread.goto("https://news.ycombinator.com/item?id=100");
    await thread.waitForTimeout(1_000);
    await expect(thread.locator("sum21-panel")).toHaveCount(0);

    const page = await context.newPage();
    await page.goto(`${origin}/options.html`);
    const dialog = page.getByRole("dialog", { name: "Open 21sum by itself?" });
    await expect(dialog.getByRole("checkbox")).toHaveCount(6);
    await expect(dialog.getByRole("checkbox", { checked: true })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: "Turn on" })).toBeDisabled();
    await expect(dialog.locator("kbd").last()).toHaveText("S");
    await page.screenshot({ path: info.outputPath("welcome-empty.png") });
    await dialog.getByText("Reddit").click();
    await dialog.getByText("Hacker News").click();
    for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme });
        await page.waitForTimeout(200);
        await page.screenshot({ path: info.outputPath(`welcome-${colorScheme}.png`) });
    }
    await dialog.getByRole("button", { name: "Turn on for 2 sites" }).click();
    await expect(dialog).toHaveCount(0);
    expect(await autoSites(context)).toEqual(["reddit.com", "news.ycombinator.com"]);
    await page.waitForTimeout(200);
    await page.screenshot({ path: info.outputPath("account.png") });

    await thread.reload();
    await panelOf(thread);
    await page.reload();
    await expect(page.getByText("On Reddit and Hacker News.")).toBeVisible();
    await expect(dialog).toHaveCount(0);
});

test("stays manual when people choose to ask", async ({ context, origin }) => {
    await connect(context, { welcomed: false });
    const page = await context.newPage();
    await page.goto(`${origin}/options.html`);
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(2);
    await page.getByRole("button", { name: "Only when I ask" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await autoSites(context)).toEqual([]);
    await expect(page.getByText("Nowhere. Only when you ask.")).toBeVisible();
});
