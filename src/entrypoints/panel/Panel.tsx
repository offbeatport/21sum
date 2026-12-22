import {
    IconBell,
    IconBellFilled,
    IconCheck,
    IconCopy,
    IconRefresh,
    IconSettings,
    IconX,
} from "@tabler/icons-react";
import {
    Button,
    SegmentedTabs,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Skeleton,
    Tip,
    cn,
} from "obp-ui";
import { ChatComposer } from "obp-ui/chat";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { SummaryText } from "../../components/SummaryText";
import { withoutCitations } from "../../lib/markdown";
import { activeTemplate } from "../../lib/settings";
import type { View } from "../../lib/types";
import { useSettings, useTheme } from "../../lib/ui";
import { Conversation } from "./Conversation";
import { Problem, USAGE_URL } from "./Problem";
import { type PanelState, type Turn, usePanel } from "./usePanel";

const INLINE = new URLSearchParams(location.search).get("layout") === "inline";
const SETTINGS_THAT_REWRITE = ["templateId", "length", "language", "readLimit"] as const;

function IconAction({
    label,
    onClick,
    children,
    disabled,
}: { label: string; onClick: () => void; children: ReactNode; disabled?: boolean }) {
    return (
        <Tip tip={label}>
            <Button
                variant="ghost"
                size="icon-sm"
                aria-label={label}
                onClick={onClick}
                disabled={disabled}
                className="text-muted-foreground hover:text-foreground"
            >
                {children}
            </Button>
        </Tip>
    );
}

function CopyAction({ text }: { text: string }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        await navigator.clipboard.writeText(withoutCitations(text));
        setCopied(true);
        setTimeout(() => setCopied(false), 1_500);
    };
    return (
        <IconAction label={copied ? "Copied" : "Copy"} onClick={copy} disabled={!text}>
            {copied ? <IconCheck /> : <IconCopy />}
        </IconAction>
    );
}

function Waiting({ progress }: Pick<PanelState, "progress">) {
    const label = progress?.total
        ? `Reading ${progress.read.toLocaleString()} comments`
        : "Reading the page";
    return (
        <div className="flex flex-col gap-3" aria-busy="true">
            <output className="text-sm text-muted-foreground">{label}</output>
            {["w-full", "w-11/12", "w-4/5", "w-full", "w-2/3"].map((width, i) => (
                <Skeleton key={`${i}${width}`} className={cn("h-3.5", width)} />
            ))}
        </div>
    );
}

function transcript({ text, turns }: PanelState): string {
    return [text, ...turns.map((turn) => `**${turn.question}**\n\n${turn.answer}`)].join("\n\n");
}

function footerText({ summary, progress, turns }: PanelState): string {
    const counts = summary ?? progress;
    if (!counts?.total) return summary?.modelLabel ?? "";
    const comments =
        counts.read < counts.total
            ? `${counts.read.toLocaleString()} of ${counts.total.toLocaleString()} comments`
            : `${counts.total.toLocaleString()} comments`;
    if (!summary) return comments;
    const spent = turns.reduce((sum, turn) => sum + turn.tokens, summary.tokens ?? 0);
    const tokens = spent ? `${(spent / 1000).toFixed(1)}k tokens` : "";
    return [comments, summary.modelLabel, tokens].filter(Boolean).join(" · ");
}

function useReportHeight(onHeight: (height: number) => void) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const element = ref.current;
        if (!INLINE || !element) return;
        const observer = new ResizeObserver(() => onHeight(element.offsetHeight));
        observer.observe(element);
        return () => observer.disconnect();
    });
    return ref;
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
    const { page, view, status, text, error, turns } = state;
    const answering = turns.some((turn) => turn.status === "writing");
    const { scroller, onScroll } = useStickToEnd(turns);
    const root = useReportHeight((height) => send({ type: "resize", height }));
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
    const isThread = page?.isThread && page.site !== "web";

    return (
        <div ref={root} className={cn("flex flex-col bg-card", !INLINE && "h-screen")}>
            <header className="flex h-11 shrink-0 items-center gap-0.5 border-b pr-2 pl-3">
                <Select
                    value={activeTemplate(settings).id}
                    onValueChange={(id) => id && update({ templateId: id })}
                >
                    <SelectTrigger
                        size="sm"
                        aria-label="Summary style"
                        className="border-transparent bg-transparent font-medium"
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
                {isThread && (
                    <IconAction
                        label={page.following ? "Stop following" : "Follow for new replies"}
                        onClick={() => follow(!page.following)}
                    >
                        {page.following ? (
                            <IconBellFilled className="text-primary" />
                        ) : (
                            <IconBell />
                        )}
                    </IconAction>
                )}
                <CopyAction text={transcript(state)} />
                <IconAction label="Summarise again" onClick={() => run(view, true)}>
                    <IconRefresh />
                </IconAction>
                <IconAction label="Settings" onClick={() => send({ type: "options" })}>
                    <IconSettings />
                </IconAction>
                <IconAction label="Close" onClick={() => send({ type: "close" })}>
                    <IconX />
                </IconAction>
            </header>

            {page && page.fresh > 0 && (
                <div className="flex shrink-0 items-center px-5 pt-4">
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

            <main
                ref={scroller}
                onScroll={onScroll}
                className={cn("min-h-0 px-5 py-4", !INLINE && "flex-1 overflow-y-auto")}
            >
                {text && (
                    <SummaryText
                        text={text}
                        refs={state.refs}
                        settings={settings}
                        onLocate={(id) => send({ type: "locate", id })}
                    />
                )}
                {!text && !error && <Waiting progress={state.progress} />}
                {error && (
                    <div className={cn(text && "mt-4 border-t pt-4")}>
                        <Problem
                            error={error}
                            onRetry={() => run(view)}
                            onConnect={() => send({ type: "options", section: "account" })}
                        />
                    </div>
                )}
                <Conversation
                    turns={turns}
                    settings={settings}
                    onLocate={(id) => send({ type: "locate", id })}
                    onRetry={ask}
                    onConnect={() => send({ type: "options", section: "account" })}
                />
            </main>

            {(text || !error) && (
                <ChatComposer
                    variant="dock"
                    label="Ask about this page"
                    placeholder={isThread ? "Ask about this thread" : "Ask about this page"}
                    busy={answering || status !== "done"}
                    onStop={answering ? stop : undefined}
                    onSend={ask}
                    className="shrink-0 border-t px-3 py-3"
                    textareaClassName="min-h-12 px-3 py-3 pr-14"
                />
            )}

            {page && page.unreadElsewhere > 0 && (
                <button
                    type="button"
                    onClick={() => send({ type: "options", section: "following" })}
                    className="flex h-9 shrink-0 cursor-pointer items-center gap-2 border-t px-5 text-sm text-primary outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                    <IconBell className="size-4" />
                    {page.unreadElsewhere === 1
                        ? "1 followed thread has new replies"
                        : `${page.unreadElsewhere} followed threads have new replies`}
                </button>
            )}

            <footer className="flex h-9 shrink-0 items-center justify-between gap-3 border-t px-5 text-sm text-muted-foreground tabular-nums">
                <span className="truncate">{status === "reading" ? "" : footerText(state)}</span>
                {settings.provider === "chatgpt" && (
                    <Tip tip="Using ChatGPT plan">
                        <a
                            href={USAGE_URL}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 hover:text-foreground"
                        >
                            Manage usage
                        </a>
                    </Tip>
                )}
            </footer>
        </div>
    );
}
