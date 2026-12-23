export type Comment = {
    id: string;
    author: string;
    depth: number;
    parent: string | null;
    score: number | null;
    created: number | null;
    text: string;
};

export type PageDoc = {
    key: string;
    site: "reddit" | "hn" | "web";
    url: string;
    title: string;
    author: string | null;
    body: string;
    comments: Comment[];
    total: number;
    me: string | null;
};

export type View = "all" | "new";

export type Ref = { id: string; author: string; excerpt: string };

export type Summary = {
    text: string;
    refs: Record<string, Ref>;
    read: number;
    total: number;
    tokens: number | null;
    modelLabel: string;
    provider: string;
    at: number;
};

export type PageInfo = {
    key: string;
    site: PageDoc["site"];
    isThread: boolean;
    fresh: number;
    since: number | null;
    following: boolean;
    unreadElsewhere: number;
};

export type Failure = {
    code: "connect" | "auth" | "limit" | "model" | "network" | "empty" | "other";
    message: string;
};

export type Message = { role: "user" | "assistant"; content: string };

export type PanelRequest =
    | { type: "load"; token: string; resume?: PageInfo }
    | { type: "run"; view: View; force: boolean }
    | { type: "ask"; id: string; summary: string; history: Message[]; question: string }
    | { type: "stop" }
    | { type: "follow"; on: boolean }
    | { type: "locate"; id: string }
    | { type: "close" }
    | { type: "resize"; height: number }
    | { type: "options"; section?: string }
    | { type: "ping" };

export type PanelEvent =
    | { type: "page"; page: PageInfo; view: View }
    | {
          type: "start";
          view: View;
          read: number;
          total: number;
          refs: Record<string, Ref>;
      }
    | { type: "delta"; text: string }
    | { type: "done"; summary: Summary }
    | { type: "error"; error: Failure }
    | { type: "answering"; id: string; refs: Record<string, Ref> }
    | { type: "answer"; id: string; text: string }
    | { type: "answered"; id: string; tokens: number | null }
    | { type: "unanswered"; id: string; error: Failure };

export type Layout = "side" | "card" | "inline";

export type PageCommand =
    | { type: "toggle"; layout: Layout }
    | { type: "visit"; layout: Layout; auto: boolean }
    | { type: "verify"; token: string }
    | { type: "extract"; token: string }
    | { type: "locate"; id: string }
    | { type: "resize"; height: number }
    | { type: "close" };
