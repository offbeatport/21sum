import { type Browser, browser } from "wxt/browser";
import { cacheKey, readCache, writeCache } from "./cache";
import { SumError, toFailure } from "./failure";
import { followUp, freshComments, prepare } from "./prompt";
import { generate, providerOf } from "./providers";
import { getSecrets, isConnected } from "./secrets";
import { READ_LIMIT_TOKENS, getSettings } from "./settings";
import {
    getFollows,
    markSeen,
    recordVisit,
    removeFollow,
    setFollow,
    unreadThreads,
} from "./tracking";
import type { PageCommand, PageDoc, PanelEvent, PanelRequest, View } from "./types";

type Port = Browser.runtime.Port;
type Ask = Extract<PanelRequest, { type: "ask" }>;

async function activeAccount() {
    const [settings, secrets] = await Promise.all([getSettings(), getSecrets()]);
    const { provider } = settings;
    const model = provider ? settings.models[provider] : undefined;
    if (!provider || !model || !isConnected(secrets, provider)) {
        throw new SumError("connect", "Connect an AI account to start.");
    }
    return { settings, provider, model };
}

export function openSession(port: Port): void {
    const tabId = port.sender?.tab?.id;
    if (tabId === undefined) return;
    let page: PageDoc | null = null;
    let since: number | null = null;
    let running: AbortController | null = null;
    let answering: AbortController | null = null;

    const emit = (event: PanelEvent) => port.postMessage(event);
    const tell = (command: PageCommand) => browser.tabs.sendMessage(tabId, command);

    async function load(token: string) {
        page = (await tell({ type: "extract", token })) as PageDoc | null;
        if (!page) throw new SumError("empty", "This page can't be read.");
        const [settings, follows] = await Promise.all([getSettings(), getFollows()]);
        since = page.site === "web" ? null : await recordVisit(page.key);
        const own = page.me !== null && page.me === page.author;
        if (own && settings.followOwn && !follows[page.key]) await setFollow(page, true, true);
        else void markSeen(page.key);
        const fresh = freshComments(page, since).length;
        const view: View = fresh > 0 ? "new" : "all";
        const current = (await getFollows())[page.key];
        emit({
            type: "page",
            view,
            page: {
                key: page.key,
                site: page.site,
                isThread: page.comments.length > 0,
                fresh,
                since,
                following: Boolean(current && !current.muted),
                unreadElsewhere: unreadThreads(follows, page.key),
            },
        });
        await run(view, false);
    }

    async function run(view: View, force: boolean) {
        running?.abort();
        const controller = new AbortController();
        running = controller;
        const { signal } = controller;
        if (!page) return;
        try {
            const { settings, provider, model } = await activeAccount();
            if (!page.body && !page.comments.length) {
                throw new SumError("empty", "There is nothing to summarise here yet.");
            }
            const key = await cacheKey(page, settings, model, view, since);
            const cached = force ? null : await readCache(key);
            if (signal.aborted) return;
            if (cached) return emit({ type: "done", summary: cached });
            const limit = READ_LIMIT_TOKENS[settings.readLimit];
            const { system, input, refs, read, total } = prepare(
                page,
                settings,
                limit,
                view,
                since,
            );
            emit({ type: "start", view, read, total, refs });
            let text = "";
            const tokens = await generate({
                provider,
                model,
                system,
                input,
                signal,
                onText: (delta) => {
                    if (signal.aborted) return;
                    text += delta;
                    emit({ type: "delta", text: delta });
                },
            });
            if (signal.aborted) return;
            if (!text.trim()) throw new SumError("other", "The model returned nothing. Try again.");
            const summary = {
                text,
                refs,
                read,
                total,
                tokens,
                modelLabel: model.replace(/^.*\//, ""),
                provider: providerOf(provider).id,
                at: Date.now(),
            };
            await writeCache(key, summary);
            emit({ type: "done", summary });
        } catch (error) {
            if (!signal.aborted) emit({ type: "error", error: toFailure(error) });
        }
    }

    async function answer({ id, summary, history, question }: Ask) {
        answering?.abort();
        const controller = new AbortController();
        answering = controller;
        const { signal } = controller;
        try {
            if (!page) throw new SumError("other", "The page is still loading. Try again.");
            const { settings, provider, model } = await activeAccount();
            if (signal.aborted) return;
            const limit = READ_LIMIT_TOKENS[settings.readLimit];
            const { system, input, refs } = prepare(page, settings, limit, "all", since);
            emit({ type: "answering", id, refs });
            let empty = true;
            const tokens = await generate({
                provider,
                model,
                system,
                input,
                turns: followUp(page, summary, history, question),
                signal,
                onText: (text) => {
                    if (signal.aborted) return;
                    empty = false;
                    emit({ type: "answer", id, text });
                },
            });
            if (signal.aborted) return;
            if (empty) throw new SumError("other", "The model returned nothing. Try again.");
            emit({ type: "answered", id, tokens });
        } catch (error) {
            if (!signal.aborted) emit({ type: "unanswered", id, error: toFailure(error) });
        }
    }

    async function handle(message: PanelRequest) {
        if (message.type === "load") await load(message.token);
        else if (message.type === "run") await run(message.view, message.force);
        else if (message.type === "ask") await answer(message);
        else if (message.type === "stop") answering?.abort();
        else if (message.type === "follow" && page) {
            await (message.on ? setFollow(page, true) : removeFollow(page.key));
        } else if (message.type === "locate") {
            const found = await tell(message);
            if (!found && page) await browser.tabs.create({ url: commentUrl(page, message.id) });
        } else if (message.type === "resize" || message.type === "close") await tell(message);
        else if (message.type === "options") {
            await openOptions(message.section);
        }
    }

    port.onMessage.addListener((message: PanelRequest) => {
        handle(message).catch((error) => {
            if (message.type === "load") emit({ type: "error", error: toFailure(error) });
        });
    });
    port.onDisconnect.addListener(() => {
        running?.abort();
        answering?.abort();
    });
}

function commentUrl(page: PageDoc, id: string): string {
    if (page.site === "hn") return `https://news.ycombinator.com/item?id=${id}`;
    if (page.site === "web") return `${page.url.replace(/#.*$/, "")}#${id}`;
    return `${page.url.replace(/\/?$/, "/")}${id.replace(/^t1_/, "")}/`;
}

export async function openOptions(section = ""): Promise<void> {
    await browser.tabs.create({ url: `${browser.runtime.getURL("/options.html")}#${section}` });
}
