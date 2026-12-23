import { useCallback, useEffect, useRef, useState } from "react";
import { browser } from "wxt/browser";
import type {
    Failure,
    Message,
    PageInfo,
    PanelEvent,
    PanelRequest,
    Ref,
    Summary,
    View,
} from "../../lib/types";

export type Turn = {
    id: string;
    question: string;
    answer: string;
    refs: Record<string, Ref>;
    status: "writing" | "done" | "error";
    tokens: number;
    error: Failure | null;
};

export type PanelState = {
    page: PageInfo | null;
    view: View;
    status: "reading" | "writing" | "done" | "error";
    text: string;
    refs: Record<string, Ref>;
    progress: { read: number; total: number } | null;
    summary: Summary | null;
    error: Failure | null;
    turns: Turn[];
};

const INITIAL: PanelState = {
    page: null,
    view: "all",
    status: "reading",
    text: "",
    refs: {},
    progress: null,
    summary: null,
    error: null,
    turns: [],
};

const CLEAR = { text: "", refs: {}, progress: null, summary: null, error: null };

const INTERRUPTED: Failure = {
    code: "network",
    message: "The connection was interrupted. Try again.",
};

function changeTurn(state: PanelState, id: string, change: (turn: Turn) => Partial<Turn>) {
    return {
        ...state,
        turns: state.turns.map((turn) =>
            turn.id === id && turn.status === "writing" ? { ...turn, ...change(turn) } : turn,
        ),
    };
}

function endWriting(state: PanelState, patch: Partial<Turn>): PanelState {
    return {
        ...state,
        turns: state.turns
            .map((turn) => (turn.status === "writing" ? { ...turn, ...patch } : turn))
            .filter((turn) => turn.answer || turn.status !== "done"),
    };
}

function interrupt(state: PanelState): PanelState {
    const next = endWriting(state, { status: "error", error: INTERRUPTED });
    const busy = state.status === "reading" || state.status === "writing";
    return busy ? { ...next, status: "error", error: INTERRUPTED } : next;
}

function historyOf(turns: Turn[]): Message[] {
    return turns
        .filter((turn) => turn.status === "done")
        .flatMap(({ question, answer }) => [
            { role: "user" as const, content: question },
            { role: "assistant" as const, content: answer },
        ]);
}

export function reduce(state: PanelState, event: PanelEvent): PanelState {
    switch (event.type) {
        case "page":
            return { ...state, page: event.page, view: event.view };
        case "start":
            return {
                ...state,
                ...CLEAR,
                status: "writing",
                view: event.view,
                refs: event.refs,
                progress: { read: event.read, total: event.total },
            };
        case "delta":
            return { ...state, text: state.text + event.text };
        case "done":
            return {
                ...state,
                ...CLEAR,
                status: "done",
                text: event.summary.text,
                refs: event.summary.refs,
                summary: event.summary,
            };
        case "error":
            return { ...state, status: "error", error: event.error };
        case "answering":
            return changeTurn(state, event.id, () => ({ refs: event.refs }));
        case "answer":
            return changeTurn(state, event.id, ({ answer }) => ({ answer: answer + event.text }));
        case "answered":
            return changeTurn(state, event.id, () => ({
                status: "done",
                tokens: event.tokens ?? 0,
            }));
        case "unanswered":
            return changeTurn(state, event.id, () => ({ status: "error", error: event.error }));
    }
}

type Port = ReturnType<typeof browser.runtime.connect>;

export function usePanel() {
    const [state, setState] = useState(INITIAL);
    const port = useRef<Port | null>(null);
    const page = useRef<PageInfo | undefined>(undefined);

    const connect = useCallback(() => {
        const next = browser.runtime.connect({ name: "panel" });
        port.current = next;
        next.onMessage.addListener((event: PanelEvent) => {
            if (event.type === "page") page.current = event.page;
            setState((current) => reduce(current, event));
        });
        next.onDisconnect.addListener(() => {
            if (port.current !== next) return;
            port.current = null;
            setState(interrupt);
        });
        next.postMessage({
            type: "load",
            token: location.hash.slice(1),
            resume: page.current,
        } satisfies PanelRequest);
        return next;
    }, []);

    useEffect(() => {
        connect();
        const beat = setInterval(() => port.current?.postMessage({ type: "ping" }), 20_000);
        return () => {
            clearInterval(beat);
            const last = port.current;
            port.current = null;
            last?.disconnect();
        };
    }, [connect]);

    const send = useCallback(
        (request: PanelRequest) => {
            const target = port.current ?? connect();
            target.postMessage(request);
        },
        [connect],
    );

    const run = useCallback(
        (view: View, force = false) => {
            setState((current) => ({ ...current, ...CLEAR, view, status: "reading" }));
            send({ type: "run", view, force });
        },
        [send],
    );

    const follow = useCallback(
        (on: boolean) => {
            setState((current) => ({
                ...current,
                page: current.page && { ...current.page, following: on },
            }));
            send({ type: "follow", on });
        },
        [send],
    );

    const ask = (question: string) => {
        const kept = state.turns.filter((turn) => turn.status === "done");
        const id = crypto.randomUUID();
        const turn: Turn = {
            id,
            question,
            answer: "",
            refs: {},
            status: "writing",
            tokens: 0,
            error: null,
        };
        setState((current) => ({ ...current, turns: [...kept, turn] }));
        send({ type: "ask", id, summary: state.text, history: historyOf(kept), question });
    };

    const stop = () => {
        send({ type: "stop" });
        setState((current) => endWriting(current, { status: "done" }));
    };

    return { state, send, run, follow, ask, stop };
}
