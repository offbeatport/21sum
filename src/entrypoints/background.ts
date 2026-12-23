import { browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { toFailure } from "../lib/failure";
import { CHATGPT_CALLBACK, OPENROUTER_CALLBACK, claimLogin, finishLogin } from "../lib/oauth";
import { chooseModel, listModels } from "../lib/providers";
import { openOptions, openSession } from "../lib/session";
import { type ProviderId, getSettings, updateSettings } from "../lib/settings";
import { checkFollows, getFollows, showBadge } from "../lib/tracking";
import type { PageCommand } from "../lib/types";
import { matchesSite } from "../lib/urls";

const CHECK_ALARM = "check-follows";

async function send(tabId: number, command: PageCommand): Promise<void> {
    try {
        await browser.tabs.sendMessage(tabId, command);
    } catch {
        await browser.scripting.executeScript({ target: { tabId }, files: ["/page.js"] });
        await browser.tabs.sendMessage(tabId, command);
    }
}

async function visit(tabId: number, url: string): Promise<void> {
    const { provider, layout, autoSites } = await getSettings();
    const auto = Boolean(provider && matchesSite(url, autoSites));
    const command: PageCommand = { type: "visit", layout, auto };
    if (auto) await send(tabId, command);
    else await browser.tabs.sendMessage(tabId, command);
}

async function useProvider(provider: ProviderId): Promise<void> {
    const models = await listModels(provider);
    const settings = await getSettings();
    const model = chooseModel(provider, models, settings.models[provider]);
    await browser.storage.local.set({ [`models:${provider}`]: models });
    await updateSettings({
        provider,
        models: { ...settings.models, [provider]: model },
    });
}

async function completeLogin(tabId: number, url: string): Promise<void> {
    const pending = await claimLogin(url, tabId);
    if (!pending) return;
    const closeTab = () => browser.tabs.remove(tabId).catch(() => undefined);
    await browser.tabs.update(tabId, { url: "about:blank" }).catch(() => undefined);
    try {
        const provider = await finishLogin(pending, url);
        if (!provider) return;
        await closeTab();
        await useProvider(provider);
        await browser.storage.session.set({ login: { provider, at: Date.now() } });
    } catch (error) {
        await closeTab();
        await browser.storage.session.set({ login: { error: toFailure(error), at: Date.now() } });
    }
}

async function scheduleChecks(): Promise<void> {
    if (await browser.alarms.get(CHECK_ALARM)) return;
    await browser.alarms.create(CHECK_ALARM, { periodInMinutes: 30 });
}

export default defineBackground(() => {
    browser.storage.local.setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" });

    browser.runtime.onInstalled.addListener(({ reason }) => {
        if (reason === "install") void openOptions();
    });

    browser.runtime.onStartup.addListener(() => void getFollows().then(showBadge));

    void scheduleChecks();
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
