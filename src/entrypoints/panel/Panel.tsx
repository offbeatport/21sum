import { IconBell, IconBellFilled, IconRefresh, IconSettings, IconX } from "@tabler/icons-react";
import {
    Button,
    SegmentedTabs,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Tip,
    cn,
} from "obp-ui";
import { useCallback, useEffect, useRef } from "react";
import { CopyAction, IconAction } from "../../components/ActionButton";
import { SummaryText } from "../../components/SummaryText";
import { USAGE_URL } from "../../lib/providers";
import { activeTemplate } from "../../lib/settings";
import { tokenText } from "../../lib/text";
import type { PanelRequest, Summary, View } from "../../lib/types";
import { useSettings, useTheme } from "../../lib/ui";
import { Composer } from "./Composer";
import { Conversation } from "./Conversation";
import { Problem } from "./Problem";
import { Suggestions } from "./Suggestions";
import { Waiting } from "./Waiting";
import { type Turn, usePanel } from "./usePanel";

const INLINE = new URLSearchParams(location.search).get("layout") === "inline";
const SETTINGS_THAT_REWRITE = ["templateId", "length", "language", "readLimit"] as const;

function sourceText({ read, total, tokens }: Summary): string {
    const counted = total.toLocaleString();
    const comments = read < total ? `${read.toLocaleString()} of ${counted}` : counted;
    return [total && `${comments} comments`, tokenText(tokens)].filter(Boolean).join(" · ");
}

function useReportHeight(send: (request: PanelRequest) => void) {
    return useCallback(
        (element: HTMLDivElement) => {
            if (!INLINE) return;
            const observer = new ResizeObserver(() =>
                send({ type: "resize", height: element.offsetHeight }),
            );
            observer.observe(element);
            return () => observer.disconnect();
        },
        [send],
    );
}

function useStickToEnd(turns: Turn[]) {
    const scroller = useRef<HTMLElement>(null);
    const atEnd = useRef(true);
    const count = useRef(0);
    useEffect(() => {
        const element = scroller.current;
        const asked = turns.length > 0 && turns.at(-1)?.answer === "";
        if (element && turns.length && (asked || atEnd.current || turns.length > count.current)) {
            element.scrollTop = element.scrollHeight;
        }
        count.current = turns.length;
    }, [turns]);
    const onScroll = () => {
        const element = scroller.current;
        if (!element) return;
        atEnd.current = element.scrollHeight - element.scrollTop - element.clientHeight < 40;
    };
    return { scroller, onScroll };
}

export function Panel() {
    const [settings, update] = useSettings(false);
    const { state, send, run, follow, ask, stop } = usePanel();
    const { page, view, status, text, error, turns, summary } = state;
    const answering = turns.some((turn) => turn.status === "writing");
    const { scroller, onScroll } = useStickToEnd(turns);
    const root = useReportHeight(send);
    useTheme(settings?.theme);

    const shape = settings
        ? JSON.stringify([
              ...SETTINGS_THAT_REWRITE.map((key) => settings[key]),
              settings.provider,
              settings.provider && settings.models[settings.provider],
          ])
        : null;
    const last = useRef({ shape, templateId: settings?.templateId });
    useEffect(() => {
        const before = last.current;
        last.current = { shape, templateId: settings?.templateId };
        if (before.shape === null || before.shape === shape || !page) return;
        run(before.templateId === settings?.templateId ? view : "all");
    }, [shape, settings?.templateId, page, view, run]);

    if (!settings) return null;
    const isThread = Boolean(page?.isThread);
    const canFollow = isThread && page?.site !== "web";
    const usesPlan = settings.provider === "chatgpt";
    const locate = (id: string) => send({ type: "locate", id });
    const connect = () => send({ type: "options", section: "account" });

    return (
        <div ref={root} className={cn("flex flex-col bg-card", !INLINE && "h-screen")}>
            <header className="flex h-12 shrink-0 items-center gap-1 border-b pr-2.5 pl-2.5">
                <Select
                    value={activeTemplate(settings).id}
                    onValueChange={(id) => id && update({ templateId: id })}
                >
                    <SelectTrigger
                        size="sm"
                        aria-label="Summary style"
                        className="min-w-0 border-transparent bg-transparent font-semibold hover:bg-secondary"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {settings.templates.map((template) => (
                            <SelectItem key={template.id} value={template.id}>
                                {template.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <div className="flex-1" />
                {canFollow && page && (
                    <Tip tip={page.following ? "Stop following" : "Get a badge for new replies"}>
                        <Button
                            variant="ghost"
                            size="sm"
                            aria-label={
                                page.following ? "Stop following" : "Follow for new replies"
                            }
                            onClick={() => follow(!page.following)}
                            className={cn(!page.following && "text-muted-foreground")}
                        >
                            {page.following ? (
                                <IconBellFilled className="text-primary" />
                            ) : (
                                <IconBell />
                            )}
                            {page.following ? "Following" : "Follow"}
                        </Button>
                    </Tip>
                )}
                <IconAction label="Settings" onClick={() => send({ type: "options" })}>
                    <IconSettings />
                </IconAction>
                <IconAction label="Close" onClick={() => send({ type: "close" })}>
                    <IconX />
                </IconAction>
            </header>

            {page && page.unreadElsewhere > 0 && (
                <button
                    type="button"
                    onClick={() => send({ type: "options", section: "following" })}
                    className="flex h-9 shrink-0 cursor-pointer items-center gap-2 border-b bg-accent px-5 text-left text-sm font-medium text-accent-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                    {page.unreadElsewhere === 1
                        ? "1 followed thread has new replies"
                        : `${page.unreadElsewhere} followed threads have new replies`}
                </button>
            )}

            <main
                ref={scroller}
                onScroll={onScroll}
                className={cn(
                    "flex min-h-0 flex-col px-5 pt-5 pb-3",
                    !INLINE && "flex-1 overflow-y-auto",
                )}
            >
                {page && page.fresh > 0 && error?.code !== "connect" && (
                    <div className="mb-5">
                        <SegmentedTabs
                            size="sm"
                            active={view}
                            onSelect={(next) => run(next as View)}
                            tabs={[
                                { key: "new", label: "New", badge: page.fresh },
                                { key: "all", label: "Whole thread" },
                            ]}
                        />
                    </div>
                )}
                {text && (
                    <SummaryText
                        lede
                        text={text}
                        refs={state.refs}
                        settings={settings}
                        onLocate={locate}
                    />
                )}
                {!text && !error && <Waiting progress={state.progress} />}
                {error && (
                    <div className={cn(text && "mt-5 border-t pt-5")}>
                        <Problem
                            error={error}
                            usesPlan={usesPlan}
                            onRetry={() => run(view)}
                            onConnect={connect}
                        />
                    </div>
                )}
                {summary && (
                    <div className="mt-4 -ml-1.5 flex items-center text-sm text-muted-foreground tabular-nums">
                        <CopyAction text={text} refs={state.refs} label="Copy summary" />
                        <IconAction label="Summarise again" onClick={() => run(view, true)}>
                            <IconRefresh />
                        </IconAction>
                        <span className="ml-1.5 truncate">{sourceText(summary)}</span>
                        {usesPlan && (
                            <a
                                href={USAGE_URL}
                                target="_blank"
                                rel="noreferrer"
                                className="ml-auto shrink-0 underline-offset-4 hover:text-foreground hover:underline"
                            >
                                ChatGPT usage
                            </a>
                        )}
                    </div>
                )}
                <Conversation
                    turns={turns}
                    settings={settings}
                    onLocate={locate}
                    onRetry={ask}
                    onConnect={connect}
                />
                {summary && !turns.length && <Suggestions isThread={isThread} onAsk={ask} />}
            </main>

            {(text || !error) && (
                <Composer
                    placeholder={isThread ? "Ask about this thread" : "Ask about this page"}
                    ready={status === "done" && !answering}
                    onStop={answering ? stop : undefined}
                    onSend={ask}
                />
            )}
        </div>
    );
}
