export type Inline =
    | { type: "text" | "bold" | "italic" | "code"; text: string }
    | { type: "cite"; id: string };

export type Block =
    | { type: "heading"; content: Inline[] }
    | { type: "paragraph"; content: Inline[] }
    | { type: "bullets"; items: Inline[][] }
    | { type: "numbers"; items: Inline[][] };

const TOKEN =
    /\*\*(.+?)\*\*|`([^`]+)`|\[(\d+(?:\s*[,;]\s*\d+)*)\](?!\()|!?\[([^\]]*)\]\([^)]*\)|(?<![\w*])[*_]([^*_\n]+)[*_](?![\w*])/g;

export function parseInline(source: string, cited = true): Inline[] {
    const out: Inline[] = [];
    let last = 0;
    const push = (text: string) => text && out.push({ type: "text", text });
    for (const match of source.matchAll(TOKEN)) {
        push(source.slice(last, match.index));
        const [whole, bold, code, cites, link, italic] = match;
        if (bold !== undefined) {
            for (const part of parseInline(bold, cited)) {
                out.push(part.type === "text" ? { type: "bold", text: part.text } : part);
            }
        } else if (code !== undefined) out.push({ type: "code", text: code });
        else if (cites !== undefined) {
            if (!cited) push(whole);
            else for (const id of cites.split(/\D+/)) if (id) out.push({ type: "cite", id });
        } else if (link !== undefined) push(link);
        else if (italic !== undefined) out.push({ type: "italic", text: italic });
        last = match.index + whole.length;
    }
    push(source.slice(last));
    return out;
}

function headingText(line: string): string | undefined {
    const text = /^#{1,6}\s+(.+)$/.exec(line)?.[1];
    if (!text) return /^\*\*([^*]+)\*\*:?$/.exec(line)?.[1];
    const closing = text.lastIndexOf(" ");
    return closing > 0 && /^#+$/.test(text.slice(closing + 1)) ? text.slice(0, closing) : text;
}

export function parseMarkdown(source: string, cited = true): Block[] {
    const blocks: Block[] = [];
    let paragraph: string[] = [];
    const flush = () => {
        if (paragraph.length) {
            blocks.push({ type: "paragraph", content: parseInline(paragraph.join(" "), cited) });
        }
        paragraph = [];
    };
    for (const raw of source.split("\n")) {
        const line = raw.trim();
        const heading = headingText(line);
        const bullet = /^[-*•]\s+(.*)$/.exec(line);
        const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
        if (heading) {
            flush();
            blocks.push({ type: "heading", content: parseInline(heading, cited) });
        } else if (bullet || numbered) {
            flush();
            const type = bullet ? "bullets" : "numbers";
            const item = parseInline((bullet ?? numbered)?.[1] ?? "", cited);
            const previous = blocks.at(-1);
            if (previous?.type === type) previous.items.push(item);
            else blocks.push({ type, items: [item] });
        } else if (!line || /^([-*_])\1{2,}$/.test(line)) flush();
        else paragraph.push(line);
    }
    flush();
    return blocks;
}

export function withoutCitations(source: string): string {
    return source.replace(/\s*\[\d+(?:\s*[,;]\s*\d+)*\](?!\()/g, "");
}

export function citedIds(source: string): Set<string> {
    const cites = source.matchAll(/\[(\d+(?:\s*[,;]\s*\d+)*)\]/g);
    return new Set([...cites].flatMap(([, ids = ""]) => ids.split(/\D+/)));
}

const LABEL = "**TL;DR:**";

export function withoutLabel(source: string): string {
    const text = source.trimStart();
    if (LABEL.startsWith(text.trimEnd())) return "";
    return text.replace(/^(?:\*\*)?TL;?DR(?::\*\*|\*\*:|:|\*\*)\s*/i, "");
}

export function citationsLast(source: string): string {
    return source.replace(
        /\s*((?:\[\d+(?:\s*[,;]\s*\d+)*\]\s*)+)([.,;:!?])(?=\s|$)/g,
        (_, cites: string, mark: string) => `${mark} ${cites.trim()}`,
    );
}

type Cite = Extract<Inline, { type: "cite" }>;
export type Glued = { type: "glued"; word: string; cites: Cite[] };

export function keepCitesWithWord(parts: Inline[]): (Inline | Glued)[] {
    const out: (Inline | Glued)[] = [];
    for (const part of parts) {
        const last = out.at(-1);
        if (part.type !== "cite") out.push(part);
        else if (last?.type === "glued") last.cites.push(part);
        else if (last?.type === "text" && last.text.trim()) {
            const text = last.text.trimEnd();
            const start = text.search(/\S+$/);
            out[out.length - 1] = { type: "text", text: text.slice(0, start) };
            out.push({ type: "glued", word: text.slice(start), cites: [part] });
        } else out.push(part);
    }
    return out;
}
