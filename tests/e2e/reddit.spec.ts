import { type BrowserContext, expect } from "@playwright/test";
import { connect, mockModel, panelOf, test, workerOf } from "./harness";

const thread = (id: string, author: string) => [
    {
        data: {
            children: [
                {
                    kind: "t3",
                    data: {
                        title: `Post ${id}`,
                        author,
                        is_self: true,
                        selftext: "A long story about rewrites. ".repeat(80),
                        permalink: `/r/test/comments/${id}/post/`,
                        num_comments: 3,
                    },
                },
            ],
        },
    },
    {
        data: {
            children: ["mkelly", "tr_dev", "ostrava"].map((name, i) => ({
                kind: "t1",
                data: { name: `t1_${i}`, author: name, body: `Reply ${i}`, score: 3, replies: "" },
            })),
        },
    },
];

async function serveReddit(context: BrowserContext) {
    await context.route("https://www.reddit.com/**", (route) => {
        const { pathname } = new URL(route.request().url());
        if (pathname === "/api/me.json") return route.fulfill({ json: { data: { name: "me" } } });
        const id = /^\/comments\/(\w+)\.json$/.exec(pathname)?.[1];
        if (id) return route.fulfill({ json: thread(id, id === "mine" ? "me" : "other") });
        return route.fulfill({ contentType: "text/html", body: "<main><p>Reddit</p></main>" });
    });
}

test("moves with Reddit's in-app navigation and follows your own post", async ({ context }) => {
    await connect(context);
    const model = await mockModel(context);
    await serveReddit(context);
    const page = await context.newPage();
    await page.goto("https://www.reddit.com/r/test/comments/first/post/");
    const first = await panelOf(page);
    await expect(first.getByRole("heading", { name: "Small steps win" })).toBeVisible();

    await page.evaluate(() => history.pushState({}, "", "/r/test/"));
    await expect(page.locator("sum21-panel")).toHaveCount(0);

    await page.evaluate(() => history.pushState({}, "", "/r/test/comments/mine/post/"));
    await expect(page.locator("sum21-panel")).toHaveCount(1);
    const second = await panelOf(page);
    await expect(second.getByRole("button", { name: "Stop following" })).toBeVisible();
    await expect(second.getByRole("heading", { name: "Small steps win" })).toBeVisible();

    const sent = (await model.calls()).filter(({ url }) => url.endsWith("/responses"));
    expect(sent).toHaveLength(2);
    expect(sent[1]?.body).toContain("Post mine");
    const worker = await workerOf(context);
    const follows = await worker.evaluate(
        async () => (await chrome.storage.local.get("follows")).follows,
    );
    expect(follows).toMatchObject({ "reddit:mine": { own: true } });
    expect(Object.keys(follows as object)).toEqual(["reddit:mine"]);
});
