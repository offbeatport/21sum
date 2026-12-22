import { Button } from "obp-ui";
import type { Failure } from "../../lib/types";

export const USAGE_URL = "https://chatgpt.com/settings/usage";

export function Problem({
    error,
    onRetry,
    onConnect,
}: { error: Failure; onRetry: () => void; onConnect: () => void }) {
    const connect = error.code === "connect" || error.code === "auth";
    return (
        <div className="flex flex-col items-start gap-3" role="alert">
            <p>{error.message}</p>
            {connect && <Button onClick={onConnect}>Connect an account</Button>}
            {error.code === "limit" && (
                <Button asChild>
                    <a href={USAGE_URL} target="_blank" rel="noreferrer">
                        Manage usage
                    </a>
                </Button>
            )}
            {!connect && error.code !== "empty" && (
                <Button variant="outline" onClick={onRetry}>
                    Try again
                </Button>
            )}
        </div>
    );
}
