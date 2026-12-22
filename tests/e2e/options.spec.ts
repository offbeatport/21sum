import { expect } from "@playwright/test";
import { test, workerOf } from "./harness";

test("shows each panel position as a picture and saves the choice", async ({
    context,
    origin,
}, info) => {
    const page = await context.newPage();
    await page.goto(`${origin}/options.html`);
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
