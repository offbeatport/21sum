const BLOCKS = "p, br, li, pre, blockquote, div, h1, h2, h3, h4, h5, h6, tr";

export function plainText(element: Element | null | undefined): string {
    if (!element) return "";
    const copy = element.cloneNode(true) as Element;
    for (const junk of copy.querySelectorAll("script, style, noscript, svg")) junk.remove();
    for (const block of copy.querySelectorAll(BLOCKS)) block.before("\n");
    return tidy(copy.textContent ?? "");
}

export function tidy(text: string): string {
    return text
        .replace(/[ \t\u00a0]+/g, " ")
        .replace(/ ?\n ?/g, "\n")
        .replace(/\n{2,}/g, "\n")
        .trim();
}

export function clip(text: string, max: number): string {
    if (text.length <= max) return text;
    const kept = text.slice(0, max - 1).replace(/[\ud800-\udbff]$/, "");
    return `${kept.trimEnd()}…`;
}

const tokensIn = (char: string) =>
    char.charCodeAt(0) > 0x2e7f ? 1 + (char.length - 1) / 4 : char.length / 4;

export function estimateTokens(text: string): number {
    let tokens = 0;
    for (const char of text) tokens += tokensIn(char);
    return Math.ceil(tokens);
}

export function clipTokens(text: string, max: number): string {
    let tokens = 0;
    let end = 0;
    for (const char of text) {
        tokens += tokensIn(char);
        if (tokens > max) return `${text.slice(0, end).trimEnd()}…`;
        end += char.length;
    }
    return text;
}

export function wordCount(text: string): number {
    return text.split(/\s+/).filter(Boolean).length;
}

export function toInt(text: string | null | undefined): number | null {
    const digits = text?.replace(/[^\d-]/g, "");
    if (!digits) return null;
    const value = Number.parseInt(digits, 10);
    return Number.isNaN(value) ? null : value;
}

export function tokenText(tokens: number | null): string {
    return tokens ? `${(tokens / 1000).toFixed(1)}k tokens` : "";
}
