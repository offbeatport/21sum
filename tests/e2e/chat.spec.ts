import { expect } from "@playwright/test";
import { connect, mockModel, panelOf, test } from "./harness";

const THREAD = "https://news.ycombinator.com/item?id=100";

for (const layout of ["side", "card", "inline"]) {
    test(`keeps the conversation going in the ${layout} layout`, async ({ context }, info) => {
        await connect(context, { layout });
        const model = await mockModel(context);
        const page = await context.newPage();
        await page.emulateMedia({ colorScheme: layout === "card" ? "dark" : "light" });
        await page.goto(THREAD);
        const panel = await panelOf(page);
        const box = panel.getByRole("textbox", { name: "Ask about this page" });
        const answers = panel.getByRole("article", { name: "Answer" });
        await expect(panel.getByText("3 of 4 comments · 1.2k tokens")).toBeVisible();

        await box.fill("Who shipped a rewrite?");
        await box.press("Enter");
        await expect(answers.first().getByRole("listitem")).toHaveCount(3);
        await expect(answers.first().getByText("1.2k tokens")).toBeVisible();
        await expect(panel.getByRole("list", { name: "Suggested questions" })).toHaveCount(0);
        await expect(box).toHaveValue("");

        await box.fill("Never finish");
        await box.press("Enter");
        await expect(answers.nth(1)).toHaveText("Half an answer");
        await page.screenshot({ path: info.outputPath(`${layout}.png`) });
        await panel.getByRole("button", { name: "Stop" }).click();
        await expect(panel.getByRole("button", { name: "Send" })).toBeVisible();
        await expect(answers.nth(1)).toHaveText("Half an answer");

        const bodies = (await model.calls())
            .filter(({ url }) => url.endsWith("/responses"))
            .map(({ body }) => JSON.parse(body));
        const [summary, first, second] = bodies;
        expect(first.instructions).toBe(summary.instructions);
        expect(first.input[0]).toEqual(summary.input[0]);
        expect(first.input.map(({ role }: { role: string }) => role)).toEqual([
            "user",
            "assistant",
            "user",
        ]);
        expect(second.input).toHaveLength(5);
        expect(second.input[2].content).toBe("Who shipped a rewrite?");
    });
}

test("asks a suggested question with one click", async ({ context }) => {
    await connect(context);
    const model = await mockModel(context);
    const page = await context.newPage();
    await page.goto(THREAD);
    const panel = await panelOf(page);
    await panel.getByRole("button", { name: "Where do people disagree?" }).click();
    await expect(panel.getByRole("article", { name: "You" })).toHaveText(
        "Where do people disagree?",
    );
    await expect(panel.getByRole("article", { name: "Answer" })).toContainText("Small steps win");
    const asked = (await model.calls()).filter(({ url }) => url.endsWith("/responses"));
    expect(asked).toHaveLength(2);
});
