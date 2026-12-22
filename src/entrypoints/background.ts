import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { toFailure } from "../lib/failure";
import { CHATGPT_CALLBACK, OPENROUTER_CALLBACK, finishLogin } from "../lib/oauth";
import { defaultModel, listModels } from "../lib/providers";
import { openOptions, openSession } from "../lib/session";
import { type ProviderId, type Settings, getSettings, updateSettings } from "../lib/settings";
import { checkFollows } from "../lib/tracking";
import type { PageCommand } from "../lib/types";
import { identify, matchesSite } from "../lib/urls";

const CHECK_ALARM = "check-follows";

async function send(tabId: number, command: PageCommand): Promise<void> {
    try {
        await browser.tabs.sendMessage(tabId, command);
    } catch {
        await browser.scripting.executeScript({ target: { tabId }, files: ["/page.js"] });
        await browser.tabs.sendMessage(tabId, command);
    }
}

function runsAlone(url: string, settings: Settings): boolean {
    const site = identify(url)?.site;
    if (site === "hn") return settings.autoHn;
    if (site === "reddit") return settings.autoReddit;
    return matchesSite(url, settings.autoSites);
}

async function visit(tabId: number, url: string): Promise<void> {
    const settings = await getSettings();
    const { provider, layout } = settings;
    const auto = Boolean(provider && runsAlone(url, settings));
    const command: PageCommand = { type: "visit", layout, auto };
    if (auto) await send(tabId, command);
    else await browser.tabs.sendMessage(tabId, command);
}

async function useProvider(provider: ProviderId): Promise<void> {
    const models = await listModels(provider);
    const settings = await getSettings();
    const chosen = settings.models[provider];
    const model = models.some(({ id }) => id === chosen) ? chosen : defaultModel(provider, models);
    await browser.storage.local.set({ [`models:${provider}`]: models });
    await updateSettings({
        provider,
        models: { ...settings.models, [provider]: model ?? "" },
    });
}

async function completeLogin(tabId: number, url: string): Promise<void> {
    const { pending } = await browser.storage.session.get("pending");
    if ((pending as { tabId?: number } | undefined)?.tabId !== tabId) return;
    await browser.tabs.remove(tabId);
    try {
        const provider = await finishLogin(url, tabId);
        if (!provider) return;
        await useProvider(provider);
        await browser.storage.session.set({ login: { provider, at: Date.now() } });
    } catch (error) {
        await browser.storage.session.set({ login: { error: toFailure(error), at: Date.now() } });
    }
}

export default defineBackground(() => {
    browser.storage.local.setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" });

    browser.runtime.onInstalled.addListener(({ reason }) => {
        if (reason === "install") void openOptions();
    });

    browser.alarms.create(CHECK_ALARM, { periodInMinutes: 30 });
    browser.alarms.onAlarm.addListener(({ name }) => {
        if (name === CHECK_ALARM) void checkFollows();
    });

    browser.action.onClicked.addListener(async (tab) => {
        if (tab.id === undefined) return;
        const { layout } = await getSettings();
        await send(tab.id, { type: "toggle", layout }).catch(() => openOptions());
    });

    browser.tabs.onUpdated.addListener((tabId, change, tab) => {
        const settled = change.status === "complete" || (change.url && tab.status === "complete");
        if (settled && tab.url) visit(tabId, tab.url).catch(() => undefined);
    });

    browser.webNavigation.onBeforeNavigate.addListener(
        ({ tabId, url, frameId }) => {
            if (frameId === 0) void completeLogin(tabId, url);
        },
        { url: [{ urlPrefix: CHATGPT_CALLBACK }, { urlPrefix: OPENROUTER_CALLBACK }] },
    );

    browser.runtime.onConnect.addListener((port) => {
        const trusted = port.sender?.url?.startsWith(browser.runtime.getURL("/panel.html"));
        if (port.name === "panel" && trusted) openSession(port);
    });
});
