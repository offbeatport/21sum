import { type Browser, browser } from "wxt/browser";
import { cacheKey, outgrown, readCache, writeCache } from "./cache";
import { SumError, toFailure } from "./failure";
import { citedIds } from "./markdown";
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
type Load = Extract<PanelRequest, { type: "load" }>;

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

    let connected = true;
    let request: Load | null = null;
    let verified: Promise<boolean> = Promise.resolve(false);
    let opened: Promise<View | null> = Promise.resolve(null);

    const emit = (event: PanelEvent) => {
        if (connected) port.postMessage(event);
    };
    const tell = (command: PageCommand) => browser.tabs.sendMessage(tabId, command);

    async function load(message: Load) {
        request = message;
        verified = tell({ type: "verify", token: message.token }).then(
            (answer) => answer === true,
            () => false,
        );
        opened = openPage(message);
        const view = await opened;
        if (view) await run(view, false);
    }

    async function openPage({ token, resume }: Load): Promise<View | null> {
        if (!(await verified)) return null;
        page = (await tell({ type: "extract", token })) as PageDoc | null;
        if (!page) throw new SumError("empty", "This page can't be read.");
        if (resume) {
            since = resume.since;
            return null;
        }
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
        return view;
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
            if (cached && !(view === "all" && outgrown(cached, page)))
                return emit({ type: "done", summary: cached });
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
            const cited = citedIds(text);
            const summary = {
                text,
                refs: Object.fromEntries(Object.entries(refs).filter(([id]) => cited.has(id))),
                read,
                total,
                tokens,
                modelLabel: model.replace(/^.*\//, ""),
                provider: providerOf(provider).id,
                at: Date.now(),
            };
            await writeCache(key, summary);
            if (signal.aborted) return;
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
        if (message.type === "load") return load(message);
        if (!(await verified)) return;
        if (message.type === "stop") return answering?.abort();
        if (message.type === "options") return openOptions(message.section);
        if (message.type === "resize" || message.type === "close") {
            await tell(message);
            return;
        }
        await opened.catch(() => null);
        if (message.type === "run") {
            if (page) await run(message.view, message.force);
            else if (request) await load({ type: "load", token: request.token });
        } else if (message.type === "ask") await answer(message);
        else if (message.type === "follow" && page) {
            await (message.on ? setFollow(page, true) : removeFollow(page.key));
        } else if (message.type === "locate") {
            const found = await tell(message);
            if (!found && page) await browser.tabs.create({ url: commentUrl(page, message.id) });
        }
    }

    port.onMessage.addListener((message: PanelRequest) => {
        handle(message).catch((error) => {
            if (message.type === "load" || message.type === "run")
                emit({ type: "error", error: toFailure(error) });
        });
    });
    port.onDisconnect.addListener(() => {
        connected = false;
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
