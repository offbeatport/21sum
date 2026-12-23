import { browser } from "wxt/browser";
import { defineUnlistedScript } from "wxt/utils/define-unlisted-script";
import { extractPage } from "../lib/extract";
import { wordCount } from "../lib/text";
import type { Layout, PageCommand, PageDoc } from "../lib/types";
import { type Target, identify } from "../lib/urls";

const SIDE_WIDTH = 420;
const PUSH_FROM = 1_100;
const NARROW = 700;
const WORTH_READING = 250;

type Mounted = { key: string; token: string; host: HTMLElement; frame: HTMLIFrameElement };

let mounted: Mounted | null = null;
let reading: { key: string; page: Promise<PageDoc> } | null = null;
let dismissed: string | null = null;
let restoreMargin: (() => void) | null = null;

function read(target: Target): Promise<PageDoc> {
    if (reading?.key === target.key) return reading.page;
    const page = extractPage(target);
    const attempt = { key: target.key, page };
    reading = attempt;
    page.catch(() => {
        if (reading === attempt) reading = null;
    });
    return page;
}

const FRAME = "border:0;display:block;width:100%;height:100%;opacity:0;transition:opacity .15s;";
const LINE = "1px solid rgb(128 128 128 / 0.35)";
const FLOAT = "position:fixed;z-index:2147483646;overflow:hidden;";

const STYLES: Record<Layout | "sheet", string> = {
    side: `${FLOAT}top:0;right:0;bottom:0;width:${SIDE_WIDTH}px;border-left:${LINE};`,
    card: `${FLOAT}right:16px;bottom:16px;width:400px;height:min(600px,calc(100vh - 32px));border:${LINE};border-radius:14px;box-shadow:0 16px 48px rgb(0 0 0 / 0.24);`,
    sheet: `${FLOAT}left:0;right:0;bottom:0;height:60vh;border-top:${LINE};`,
    inline: `position:relative;display:block;box-sizing:border-box;width:calc(100% - 16px);max-width:820px;height:160px;margin:16px 8px;border:${LINE};border-radius:6px;overflow:hidden;`,
};

const INLINE_ANCHORS = [
    "table.comment-tree",
    "shreddit-comment-tree",
    ".commentarea",
    "main article",
    "article",
    "main > *",
];

function inlineAnchor(): Element | null {
    for (const selector of INLINE_ANCHORS) {
        const element = document.querySelector(selector);
        if (element?.parentElement) return element;
    }
    return null;
}

function makeRoom() {
    if (innerWidth < PUSH_FROM) return;
    const root = document.documentElement;
    const before = root.style.marginRight;
    root.style.setProperty("margin-right", `${SIDE_WIDTH}px`, "important");
    restoreMargin = () => {
        root.style.marginRight = before;
    };
}

function unmount() {
    mounted?.host.remove();
    mounted = null;
    restoreMargin?.();
    restoreMargin = null;
}

function mount(target: Target, layout: Layout) {
    unmount();
    const anchor = layout === "inline" ? inlineAnchor() : null;
    const wanted = layout === "inline" && !anchor ? "card" : layout;
    const shape = wanted !== "inline" && innerWidth < NARROW ? "sheet" : wanted;
    const token = crypto.randomUUID();
    const host = document.createElement("sum21-panel");
    host.style.cssText = `all:initial;${STYLES[shape]}`;
    const frame = document.createElement("iframe");
    frame.title = "21sum summary";
    frame.allow = "clipboard-write";
    frame.style.cssText = FRAME;
    frame.src = `${browser.runtime.getURL("/panel.html")}?layout=${shape}#${token}`;
    host.attachShadow({ mode: "closed" }).append(frame);
    if (anchor) anchor.before(host);
    else document.documentElement.append(host);
    if (shape === "side") makeRoom();
    mounted = { key: target.key, token, host, frame };
}

function findComment(id: string): Element | null {
    const safe = CSS.escape(id);
    return (
        document.getElementById(id) ??
        document.querySelector(`shreddit-comment[thingid="${safe}"]`) ??
        document.getElementById(`thing_${id}`)
    );
}

function locate(id: string): boolean {
    const element = findComment(id);
    if (!element?.getClientRects().length) return false;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    element.animate(
        [{ backgroundColor: "rgb(28 107 224 / 0.22)" }, { backgroundColor: "transparent" }],
        { duration: 2_000, easing: "ease-out" },
    );
    return true;
}

async function visit(layout: Layout, auto: boolean) {
    const target = identify(location.href);
    if (mounted && mounted.key !== target?.key) unmount();
    if (!target || !auto || mounted || dismissed === target.key) return;
    const page = await read(target);
    const words = page.comments.reduce((sum, item) => sum + wordCount(item.text), 0);
    const stillHere = identify(location.href)?.key === target.key;
    const enough = words + wordCount(page.body) >= WORTH_READING;
    if (stillHere && enough && !mounted && dismissed !== target.key) mount(target, layout);
}

async function handle(command: PageCommand): Promise<unknown> {
    const target = identify(location.href);
    switch (command.type) {
        case "visit":
            return visit(command.layout, command.auto);
        case "toggle":
            if (mounted) {
                dismissed = mounted.key;
                return unmount();
            }
            if (target) {
                reading = null;
                mount(target, command.layout);
            }
            return;
        case "verify":
            if (mounted?.token !== command.token) return false;
            mounted.frame.style.opacity = "1";
            return true;
        case "extract":
            return target && mounted?.token === command.token ? read(target) : null;
        case "locate":
            return locate(command.id);
        case "resize":
            if (mounted) mounted.host.style.height = `${Math.ceil(command.height) + 2}px`;
            return;
        case "close":
            dismissed = mounted?.key ?? null;
            return unmount();
    }
}

export default defineUnlistedScript(() => {
    const scope = globalThis as { sum21?: boolean };
    if (scope.sum21) return;
    scope.sum21 = true;
    browser.runtime.onMessage.addListener((command: PageCommand, _sender, respond) => {
        handle(command).then(
            (value) => respond(value ?? null),
            () => respond(null),
        );
        return true;
    });
});
