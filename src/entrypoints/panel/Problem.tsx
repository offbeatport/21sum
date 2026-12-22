import { Button } from "obp-ui";
import { USAGE_URL } from "../../lib/providers";
import type { Failure } from "../../lib/types";

const TITLES: Record<Failure["code"], string> = {
    connect: "Connect an account to start",
    auth: "Your account needs reconnecting",
    limit: "You have reached a usage limit",
    model: "This model is not available",
    network: "Could not reach the AI",
    empty: "Nothing to summarise yet",
    other: "Something went wrong",
};

type Props = {
    error: Failure;
    usesPlan: boolean;
    onRetry: () => void;
    onConnect: () => void;
};

export function Problem({ error, usesPlan, onRetry, onConnect }: Props) {
    const { code, message } = error;
    const inSettings = code === "connect" || code === "auth" || code === "model";
    const detail =
        code === "connect"
            ? "Use your ChatGPT plan, or an API key for Claude, Gemini, Grok or OpenAI."
            : message;
    return (
        <div role="alert" className="flex flex-col gap-1">
            <p className="text-lg font-semibold">{TITLES[code]}</p>
            <p className="text-pretty text-muted-foreground">{detail}</p>
            <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
                {inSettings && (
                    <Button onClick={onConnect}>
                        {code === "model" ? "Choose a model" : "Connect an account"}
                    </Button>
                )}
                {!inSettings && code !== "empty" && <Button onClick={onRetry}>Try again</Button>}
                {code === "limit" && usesPlan && (
                    <Button variant="outline" asChild>
                        <a href={USAGE_URL} target="_blank" rel="noreferrer">
                            Manage usage
                        </a>
                    </Button>
                )}
            </div>
        </div>
    );
}
