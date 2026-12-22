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
    return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

export function estimateTokens(text: string): number {
    let wide = 0;
    for (const char of text) if (char.charCodeAt(0) > 0x2e7f) wide++;
    return Math.ceil((text.length - wide) / 4 + wide);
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
