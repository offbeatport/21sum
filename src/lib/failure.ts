import type { Failure } from "./types";

export class SumError extends Error {
    readonly code: Failure["code"];

    constructor(code: Failure["code"], message: string) {
        super(message);
        this.code = code;
    }
}

export function toFailure(error: unknown): Failure {
    if (error instanceof SumError) return { code: error.code, message: error.message };
    if (error instanceof TypeError) {
        return { code: "network", message: "Could not reach the AI provider." };
    }
    return { code: "other", message: error instanceof Error ? error.message : String(error) };
}

function detailOf(body: string): { code: string; message: string } {
    try {
        const parsed = JSON.parse(body);
        const root = Array.isArray(parsed) ? parsed[0] : parsed;
        const error = root?.error ?? root;
        const message = error?.message ?? error?.detail ?? root?.detail ?? "";
        return {
            code: String(error?.code ?? error?.type ?? ""),
            message: typeof error === "string" ? error : String(message),
        };
    } catch {
        return { code: "", message: "" };
    }
}

const RATE_LIMIT = /^rate_limit_(exceeded|error)$/;

export function apiError(status: number, body: string): SumError {
    const { code, message } = detailOf(body);
    if (code.includes("usage_limit") || RATE_LIMIT.test(code) || status === 429 || status === 402) {
        return new SumError("limit", message || "Usage limit reached.");
    }
    if (code === "subscription_sharing_user_not_eligible") {
        return new SumError("other", "This ChatGPT account can't share its plan with apps.");
    }
    if (status === 401 || status === 403) {
        return new SumError("auth", message || "The provider refused this account.");
    }
    if (status === 404) return new SumError("model", message || "This model is not available.");
    if (status >= 500 || code === "overloaded_error") {
        return new SumError("network", "The provider is having problems. Try again in a moment.");
    }
    return new SumError("other", message || `The provider returned an error (${status}).`);
}
