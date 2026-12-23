import { describe, expect, it } from "vitest";
import { apiError } from "../../src/lib/failure";
import { chatGptUrl, checkClaims } from "../../src/lib/oauth";
import {
    chooseModel,
    defaultModel,
    parseModels,
    readStep,
    requestBody,
} from "../../src/lib/providers";
import { SITES } from "../../src/lib/sites";
import { readEvents } from "../../src/lib/sse";
import { nextVisit, unreadOf } from "../../src/lib/tracking";
import { identify, matchesSite, normalizeSite } from "../../src/lib/urls";

const request = { model: "m", system: "s", input: "i" };

describe("providers", () => {
    it("sends ChatGPT only what the plan route accepts", () => {
        expect(requestBody("responses", request, true)).toEqual({
            model: "m",
            instructions: "s",
            input: [{ role: "user", content: "i" }],
            store: false,
            stream: true,
            reasoning: { effort: "low" },
        });
    });

    it("sends the conversation in every provider format", () => {
        const turns = [
            { role: "assistant" as const, content: "a" },
            { role: "user" as const, content: "q" },
        ];
        const sent = [{ role: "user", content: "i" }, ...turns];
        expect(requestBody("responses", { ...request, turns }, true).input).toEqual(sent);
        expect(requestBody("messages", { ...request, turns }, false).messages).toEqual(sent);
        expect(requestBody("chat", { ...request, turns }, false).messages).toEqual([
            { role: "system", content: "s" },
            ...sent,
        ]);
    });

    it("lists models and picks an economical default", () => {
        const chatgpt = parseModels("chatgpt", {
            models: [
                { slug: "gpt-6.2-sol", display_name: "Sol", visibility: "list" },
                { slug: "gpt-6-luna", display_name: "Luna", visibility: "list" },
                { slug: "secret", visibility: "hide" },
            ],
        });
        expect(chatgpt.map(({ id }) => id)).toEqual(["gpt-6.2-sol", "gpt-6-luna"]);
        expect(defaultModel("chatgpt", chatgpt)).toBe("gpt-6-luna");
        expect(chooseModel("chatgpt", chatgpt, "gpt-6.2-sol")).toBe("gpt-6.2-sol");
        expect(chooseModel("chatgpt", chatgpt, "retired")).toBe("gpt-6-luna");
        const gemini = parseModels("gemini", {
            data: [{ id: "models/gemini-4-helium" }, { id: "models/gemini-embedding-1" }],
        });
        expect(gemini).toEqual([{ id: "gemini-4-helium", label: "gemini-4-helium" }]);
    });

    it("understands each stream format", () => {
        const step = (wire: "responses" | "chat" | "messages", event: unknown) =>
            readStep(wire, JSON.stringify(event));
        expect(step("responses", { type: "response.output_text.delta", delta: "a" }).text).toBe(
            "a",
        );
        expect(
            step("responses", {
                type: "response.failed",
                response: { error: { code: "subscription_sharing_usage_limit_exceeded" } },
            }).error?.code,
        ).toBe("limit");
        expect(step("chat", { choices: [{ delta: { content: "b" } }] }).text).toBe("b");
        expect(step("messages", { type: "content_block_delta", delta: { text: "c" } }).text).toBe(
            "c",
        );
        expect(step("messages", { type: "message_stop" }).done).toBe(true);
    });

    it("splits events across chunks", async () => {
        const chunks = ['data: {"a"', ":1}\r\n\r", '\ndata: {"b":2}\n\ndata: [DONE]\n\n'];
        const body = new ReadableStream<Uint8Array>({
            start(controller) {
                for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
                controller.close();
            },
        });
        const events: string[] = [];
        for await (const event of readEvents(body)) events.push(event);
        expect(events).toEqual(['{"a":1}', '{"b":2}', "[DONE]"]);
        expect(readStep("chat", "[DONE]").done).toBe(true);
    });

    it("maps errors to something a person can act on", () => {
        expect(apiError(429, "{}").code).toBe("limit");
        expect(apiError(401, '{"detail":"nope"}')).toMatchObject({ code: "auth", message: "nope" });
        expect(apiError(503, "<html>").code).toBe("network");
        const streamed = (wire: "chat" | "messages", error: unknown) =>
            readStep(wire, JSON.stringify({ error })).error?.code;
        expect(streamed("chat", { code: "rate_limit_exceeded" })).toBe("limit");
        expect(streamed("chat", { code: 502 })).toBe("network");
        expect(streamed("messages", { type: "overloaded_error" })).toBe("network");
    });
});

describe("ChatGPT sign-in", () => {
    const draft = {
        provider: "chatgpt" as const,
        verifier: "v",
        state: "st",
        nonce: "no",
        clientId: null,
        subject: null,
    };

    it("registers once, then reuses the issued client", async () => {
        const first = new URL(await chatGptUrl(draft, "urn:uuid:1", undefined)).searchParams;
        expect(first.get("client_id")).toBe("dynamic_agent_client");
        expect(first.get("agent_name_hint")).toBe("21sum");
        expect(first.get("code_challenge")).toMatch(/^[\w-]{43}$/);
        const saved = { clientId: "oaiapp_1", subject: "s", email: "a@b.c", idToken: "id" };
        const again = new URL(
            await chatGptUrl({ ...draft, clientId: "oaiapp_1" }, "urn:uuid:1", saved),
        ).searchParams;
        expect(again.get("client_id")).toBe("oaiapp_1");
        expect(again.has("agent_name_hint")).toBe(false);
        expect(again.get("id_token_hint")).toBe("id");
    });

    it("rejects a token for another client, nonce or time", () => {
        const claims = {
            iss: "https://auth.openai.com",
            aud: "oaiapp_1",
            exp: 2_000,
            nonce: "no",
            sub: "s",
        };
        expect(() => checkClaims(claims, "oaiapp_1", "no", 1_000_000)).not.toThrow();
        expect(() => checkClaims(claims, "other", "no", 1_000_000)).toThrow();
        expect(() => checkClaims(claims, "oaiapp_1", "xx", 1_000_000)).toThrow();
        expect(() => checkClaims(claims, "oaiapp_1", "no", 3_000_000)).toThrow();
        expect(() => checkClaims({ ...claims, sub: "" }, "oaiapp_1", "no", 1_000_000)).toThrow();
    });
});

describe("tracking", () => {
    const minute = 60_000;

    it("starts a new visit only after a break", () => {
        const first = nextVisit(undefined, 0);
        expect(first.since).toBeNull();
        expect(nextVisit(first, 5 * minute).since).toBeNull();
        const back = nextVisit(first, 60 * minute);
        expect(back.since).toBe(0);
        expect(nextVisit(back, 62 * minute).since).toBe(0);
    });

    it("counts unread replies", () => {
        const follow = {
            key: "hn:1",
            url: "",
            title: "",
            site: "hn" as const,
            seen: 4,
            count: 9,
            own: false,
        };
        expect(unreadOf(follow)).toBe(5);
        expect(unreadOf({ ...follow, muted: true })).toBe(0);
        expect(unreadOf({ ...follow, seen: null })).toBe(0);
    });
});

describe("urls", () => {
    it("recognises threads", () => {
        expect(identify("https://news.ycombinator.com/item?id=5")?.key).toBe("hn:5");
        expect(identify("https://old.reddit.com/r/x/comments/AbC/t/")?.key).toBe("reddit:abc");
        expect(identify("https://www.reddit.com/r/x/")?.site).toBe("web");
        expect(identify("chrome://extensions")).toBeNull();
    });

    it("matches sites by host", () => {
        expect(normalizeSite("https://www.Lobste.rs/s/1")).toBe("lobste.rs");
        for (const bad of ["nope", ".com", "127.0.0.1"]) expect(normalizeSite(bad)).toBe("");
        expect(matchesSite("https://a.example.com/x", ["example.com"])).toBe(true);
        expect(matchesSite("https://notexample.com/x", ["example.com"])).toBe(false);
    });

    it("runs on threads and articles of listed sites, not on their front pages", () => {
        const runs = (url: string) =>
            matchesSite(
                url,
                SITES.map(({ host }) => host),
            );
        for (const url of [
            "https://lobste.rs/s/ptiq4n/docs",
            "https://stackoverflow.com/questions/11227809/why",
            "https://unix.stackexchange.com/questions/5/x",
            "https://tildes.net/~hobbies/1xfa/if_you_had",
            "https://www.lesswrong.com/posts/3375SZNGA5dKHQMie/title",
            "https://dev.to/thethirdcup/whats-your-animal-1o94",
            "https://someone.substack.com/p/a-post",
            "https://medium.com/@karpathy/software-2-0-a64152b37c35",
            "https://en.wikipedia.org/wiki/Hacker_News",
            "https://arstechnica.com/ai/2026/12/drone-swarm/",
            "https://techcrunch.com/2026/12/15/three-investors/",
            "https://www.theguardian.com/world/2026/dec/22/bunker",
            "https://www.bbc.com/news/articles/c65yy50xly3lo",
        ]) {
            expect(runs(url), url).toBe(true);
        }
        for (const url of [
            "https://lobste.rs/",
            "https://stackoverflow.com/questions",
            "https://tildes.net/~hobbies",
            "https://www.lesswrong.com/",
            "https://dev.to/thethirdcup",
            "https://en.wikipedia.org/wiki/Main_Page",
            "https://en.wikipedia.org/wiki/Special:Search",
            "https://www.bbc.com/news",
            "https://www.theguardian.com/international",
        ]) {
            expect(runs(url), url).toBe(false);
        }
    });
});
