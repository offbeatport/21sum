import { ChatBubble } from "obp-ui/chat";
import { SummaryText } from "../../components/SummaryText";
import type { Settings } from "../../lib/settings";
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
    return turns.map(({ id, question, answer, refs, status, error }) => (
        <div key={id} className="mt-5 flex flex-col gap-4">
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
                    <output className="text-sm text-muted-foreground">Thinking</output>
                )}
                {error && (
                    <Problem
                        error={error}
                        onRetry={() => onRetry(question)}
                        onConnect={onConnect}
                    />
                )}
            </ChatBubble>
        </div>
    ));
}
