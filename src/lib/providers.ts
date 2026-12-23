import { SumError, apiError } from "./failure";
import { chatGptToken } from "./oauth";
import { getSecrets } from "./secrets";
import type { ProviderId } from "./settings";
import { readEvents } from "./sse";
import type { Message } from "./types";

export const USAGE_URL = "https://chatgpt.com/settings/usage";

export type Model = { id: string; label: string };

type Wire = "responses" | "chat" | "messages";

export type Provider = {
    id: ProviderId;
    name: string;
    logo: "openai" | "openrouter" | "anthropic" | "google" | "xai";
    about: string;
    login: boolean;
    keyUrl: string | null;
    base: string;
    wire: Wire;
    prefer: RegExp[];
};

export const PROVIDERS: Provider[] = [
    {
        id: "chatgpt",
        name: "ChatGPT",
        logo: "openai",
        about: "Uses your ChatGPT plan. No API key.",
        login: true,
        keyUrl: null,
        base: "https://api.openai.com/v1",
        wire: "responses",
        prefer: [/luna$/, /mini$/, /terra$/, /sol$/],
    },
    {
        id: "openrouter",
        name: "OpenRouter",
        logo: "openrouter",
        about: "One login for Claude, Gemini, Grok and more. Pay as you go.",
        login: true,
        keyUrl: null,
        base: "https://openrouter.ai/api/v1",
        wire: "chat",
        prefer: [/^anthropic\/claude-haiku/, /^openai\/.*(luna|mini)$/, /^google\/gemini.*flash/],
    },
    {
        id: "anthropic",
        name: "Claude",
        logo: "anthropic",
        about: "Anthropic API key.",
        login: false,
        keyUrl: "https://platform.claude.com/settings/keys",
        base: "https://api.anthropic.com/v1",
        wire: "messages",
        prefer: [/haiku/, /sonnet/],
    },
    {
        id: "gemini",
        name: "Gemini",
        logo: "google",
        about: "Google AI Studio key.",
        login: false,
        keyUrl: "https://aistudio.google.com/apikey",
        base: "https://generativelanguage.googleapis.com/v1beta/openai",
        wire: "chat",
        prefer: [/helium$/, /hydrogen$/, /flash-lite/, /flash/],
    },
    {
        id: "grok",
        name: "Grok",
        logo: "xai",
        about: "xAI API key.",
        login: false,
        keyUrl: "https://console.x.ai",
        base: "https://api.x.ai/v1",
        wire: "chat",
        prefer: [/fast/, /mini/],
    },
    {
        id: "openai",
        name: "OpenAI API",
        logo: "openai",
        about: "Platform API key, billed separately from ChatGPT.",
        login: false,
        keyUrl: "https://platform.openai.com/api-keys",
        base: "https://api.openai.com/v1",
        wire: "responses",
        prefer: [/luna$/, /mini$/],
    },
];

export function providerOf(id: ProviderId): Provider {
    return PROVIDERS.find((provider) => provider.id === id) as Provider;
}

export function providerOrigins(id: ProviderId): string[] {
    const inference = `${new URL(providerOf(id).base).origin}/*`;
    return id === "chatgpt" ? [inference, "https://auth.openai.com/*"] : [inference];
}

async function credential(id: ProviderId): Promise<string> {
    if (id === "chatgpt") return chatGptToken();
    const key = (await getSecrets()).keys?.[id];
    if (!key) throw new SumError("connect", `Connect ${providerOf(id).name} first.`);
    return key;
}

function headersFor(provider: Provider, secret: string): Record<string, string> {
    if (provider.wire !== "messages") return { authorization: `Bearer ${secret}` };
    return {
        "x-api-key": secret,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
    };
}

type RawModel = {
    id?: string;
    slug?: string;
    name?: string;
    display_name?: string;
    visibility?: string;
    created?: number;
    architecture?: { output_modalities?: string[] };
};

const NOT_FOR_TEXT =
    /audio|realtime|image|tts|transcri|whisper|embed|moderation|instruct|dall|sora|search|live|banana|omni|robotics|computer|vision|video|imagine|cyber|codex|:batch|aqa|lyria|veo/i;

export function parseModels(id: ProviderId, payload: unknown): Model[] {
    const { data, models } = payload as { data?: RawModel[]; models?: RawModel[] };
    if (id === "chatgpt") {
        return (models ?? [])
            .filter((model) => model.visibility === "list" && model.slug)
            .map((model) => ({
                id: model.slug as string,
                label: model.display_name ?? (model.slug as string),
            }));
    }
    return (data ?? [])
        .map((model) => ({ ...model, id: (model.id ?? "").replace(/^models\//, "") }))
        .filter((model) => {
            if (!model.id || NOT_FOR_TEXT.test(model.id)) return false;
            if (id === "openai") return /^(gpt|o\d|chatgpt)/.test(model.id);
            if (id === "gemini") return model.id.startsWith("gemini");
            const outputs = model.architecture?.output_modalities;
            return !outputs || (outputs.length === 1 && outputs[0] === "text");
        })
        .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
        .map((model) => ({ id: model.id, label: model.display_name ?? model.name ?? model.id }));
}

export function defaultModel(id: ProviderId, models: Model[]): string {
    for (const pattern of providerOf(id).prefer) {
        const match = models.find((model) => pattern.test(model.id));
        if (match) return match.id;
    }
    return models[0]?.id ?? "";
}

export function chooseModel(id: ProviderId, models: Model[], saved: string | undefined): string {
    return models.some((model) => model.id === saved) ? (saved ?? "") : defaultModel(id, models);
}

export async function listModels(id: ProviderId): Promise<Model[]> {
    const provider = providerOf(id);
    const headers = headersFor(provider, await credential(id));
    if (id === "openrouter") {
        const check = await fetch(`${provider.base}/key`, { headers });
        if (!check.ok) throw apiError(check.status, await check.text());
    }
    const query = provider.wire === "messages" ? "?limit=100" : "";
    const response = await fetch(`${provider.base}/models${query}`, { headers });
    if (!response.ok) throw apiError(response.status, await response.text());
    return parseModels(id, await response.json());
}

export type Request = {
    provider: ProviderId;
    model: string;
    system: string;
    input: string;
    turns?: Message[];
    signal: AbortSignal;
    onText: (text: string) => void;
};

const PATHS: Record<Wire, string> = {
    responses: "/responses",
    chat: "/chat/completions",
    messages: "/messages",
};

export function requestBody(
    wire: Wire,
    { model, system, input, turns = [] }: Pick<Request, "model" | "system" | "input" | "turns">,
    lowEffort: boolean,
): Record<string, unknown> {
    const conversation: Message[] = [{ role: "user", content: input }, ...turns];
    if (wire === "responses") {
        return {
            model,
            instructions: system,
            input: conversation,
            store: false,
            stream: true,
            ...(lowEffort && { reasoning: { effort: "low" } }),
        };
    }
    if (wire === "messages") {
        return {
            model,
            system,
            messages: conversation,
            max_tokens: 4096,
            stream: true,
        };
    }
    return {
        model,
        messages: [{ role: "system", content: system }, ...conversation],
        stream: true,
        stream_options: { include_usage: true },
    };
}

export type Step = { text?: string; tokens?: number; done?: boolean; error?: SumError };

export function readStep(wire: Wire, data: string): Step {
    if (data === "[DONE]") return { done: true };
    const event = JSON.parse(data);
    if (wire === "responses") {
        const usage = event.response?.usage;
        if (event.type === "response.output_text.delta") return { text: event.delta };
        if (event.type === "response.completed" || event.type === "response.incomplete") {
            return { done: true, tokens: usage?.total_tokens };
        }
        if (event.type === "response.failed" || event.type === "error") {
            const error = event.response?.error ?? event.error ?? event;
            return { error: apiError(400, JSON.stringify({ error })) };
        }
        return {};
    }
    if (event.error) return { error: apiError(Number(event.error.code) || 400, data) };
    if (wire === "messages") {
        if (event.type === "content_block_delta") return { text: event.delta?.text };
        if (event.type === "message_start") return { tokens: event.message?.usage?.input_tokens };
        if (event.type === "message_delta") return { tokens: event.usage?.output_tokens };
        return event.type === "message_stop" ? { done: true } : {};
    }
    const choice = event.choices?.[0];
    return {
        text: choice?.delta?.content ?? undefined,
        tokens: event.usage?.total_tokens,
        done: Boolean(choice?.finish_reason) || undefined,
    };
}

async function send(request: Request, lowEffort: boolean): Promise<Response> {
    const provider = providerOf(request.provider);
    const response = await fetch(`${provider.base}${PATHS[provider.wire]}`, {
        method: "POST",
        headers: {
            ...headersFor(provider, await credential(request.provider)),
            "content-type": "application/json",
        },
        body: JSON.stringify(requestBody(provider.wire, request, lowEffort)),
        signal: request.signal,
    });
    if (response.ok) return response;
    const body = await response.text();
    if (lowEffort && response.status === 400 && /reasoning/.test(body)) return send(request, false);
    throw apiError(response.status, body);
}

export async function generate(request: Request): Promise<number | null> {
    const { wire } = providerOf(request.provider);
    const response = await send(request, wire === "responses");
    if (!response.body) throw new SumError("network", "The provider sent an empty reply.");
    const counts: number[] = [];
    let finished = false;
    for await (const data of readEvents(response.body)) {
        const step = readStep(wire, data);
        if (step.error) throw step.error;
        if (step.text) request.onText(step.text);
        if (step.tokens) counts.push(step.tokens);
        finished ||= Boolean(step.done);
    }
    if (!finished) throw new SumError("network", "The connection dropped before the end.");
    if (!counts.length) return null;
    return wire === "messages"
        ? (counts[0] ?? 0) + (counts.length > 1 ? (counts.at(-1) ?? 0) : 0)
        : (counts.at(-1) ?? null);
}
