import { useCallback, useEffect, useRef, useState } from "react";
import { browser } from "wxt/browser";
import type {
    Failure,
    PageInfo,
    PanelEvent,
    PanelRequest,
    Ref,
    Summary,
    View,
} from "../../lib/types";

export type PanelState = {
    page: PageInfo | null;
    view: View;
    status: "reading" | "writing" | "done" | "error";
    text: string;
    refs: Record<string, Ref>;
    progress: { read: number; total: number } | null;
    summary: Summary | null;
    error: Failure | null;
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
};

const CLEAR = { text: "", refs: {}, progress: null, summary: null, error: null };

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
    }
}

type Port = ReturnType<typeof browser.runtime.connect>;

export function usePanel() {
    const [state, setState] = useState(INITIAL);
    const port = useRef<Port | null>(null);

    const connect = useCallback(() => {
        const next = browser.runtime.connect({ name: "panel" });
        port.current = next;
        next.onMessage.addListener((event: PanelEvent) =>
            setState((current) => reduce(current, event)),
        );
        next.onDisconnect.addListener(() => {
            if (port.current === next) port.current = null;
        });
        next.postMessage({ type: "load", token: location.hash.slice(1) });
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
            if (port.current) port.current.postMessage(request);
            else connect();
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

    return { state, send, run, follow };
}
