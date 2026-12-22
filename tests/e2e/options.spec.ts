import { expect } from "@playwright/test";
import { test, workerOf } from "./harness";

test("shows each panel position as a picture and saves the choice", async ({
    context,
    origin,
}, info) => {
    const page = await context.newPage();
    await page.goto(`${origin}/options.html#appearance`);
    const picker = page.getByRole("radiogroup", { name: "Position" });
    await expect(picker.locator("svg[viewBox='0 0 160 100']")).toHaveCount(3);
    await picker.getByRole("radio", { name: "Card" }).click();
    await expect(picker.getByRole("radio", { name: "Card" })).toBeChecked();
    const worker = await workerOf(context);
    await expect
        .poll(() =>
            worker.evaluate(
                async () =>
                    ((await chrome.storage.local.get("settings")).settings as { layout: string })
                        ?.layout,
            ),
        )
        .toBe("card");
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
    const worker = await workerOf(context);
    const shortcut = await worker.evaluate(
        async () => (await chrome.commands.getAll())[0]?.shortcut,
    );
    await expect(page.getByText(shortcut || "Not set", { exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath("shortcut.png") });
    const opened = context.waitForEvent("page");
    await page.getByRole("button", { name: "Change keyboard shortcut" }).click();
    await expect.poll(async () => (await opened).url()).toContain("extensions/shortcuts");
});

test("lists sites to run on, all off until picked", async ({ context, origin }, info) => {
    const page = await context.newPage();
    await page.goto(`${origin}/options.html#automatic`);
    const boxes = page.getByRole("checkbox");
    await expect(boxes).toHaveCount(13);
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
