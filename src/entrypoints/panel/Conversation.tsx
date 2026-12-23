import { ChatBubble } from "obp-ui/chat";
import { CopyAction } from "../../components/ActionButton";
import { SummaryText } from "../../components/SummaryText";
import type { Settings } from "../../lib/settings";
import { tokenText } from "../../lib/text";
import { Problem } from "./Problem";
import type { Turn } from "./usePanel";

type Props = {
    turns: Turn[];
    settings: Settings;
    onLocate: (id: string) => void;
    onRetry: (question: string) => void;
    onConnect: () => void;
};

export function Conversation({ turns, settings, onLocate, onRetry, onConnect }: Props) {
    return turns.map(({ id, question, answer, refs, status, error, tokens }) => (
        <div key={id} className="mt-5 flex flex-col gap-4 border-t pt-5">
            <ChatBubble role="user" variant="plain" text={question} />
            <ChatBubble role="assistant" variant="plain" busy={status === "writing"}>
                {answer && (
                    <SummaryText
                        text={answer}
                        refs={refs}
                        settings={settings}
                        onLocate={onLocate}
                    />
                )}
                {!answer && status === "writing" && (
                    <output className="text-muted-foreground">Thinking…</output>
                )}
                {answer && status === "done" && (
                    <div className="-ml-1.5 flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
                        <CopyAction text={answer} refs={refs} label="Copy answer" />
                        {tokenText(tokens)}
                    </div>
                )}
                {error && (
                    <Problem
                        error={error}
                        usesPlan={settings.provider === "chatgpt"}
                        onRetry={() => onRetry(question)}
                        onConnect={onConnect}
                    />
                )}
            </ChatBubble>
        </div>
    ));
}
