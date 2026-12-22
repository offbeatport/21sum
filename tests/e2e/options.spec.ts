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
