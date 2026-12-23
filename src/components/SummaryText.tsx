import { cn } from "obp-ui";
import { Fragment, useMemo } from "react";
import {
    type Inline,
    citationsLast,
    keepCitesWithWord,
    parseMarkdown,
    withoutLabel,
} from "../lib/markdown";
import type { Settings } from "../lib/settings";
import type { Ref } from "../lib/types";
import { Citation } from "./Citation";

type Props = {
    text: string;
    refs: Record<string, Ref>;
    settings: Pick<Settings, "textSize" | "font" | "spacing">;
    onLocate: (id: string) => void;
    lede?: boolean;
};

const FONTS = { sans: "font-sans", serif: "font-serif", mono: "font-mono" };

export function SummaryText({ text, refs, settings, onLocate, lede = false }: Props) {
    const cited = Object.keys(refs).length > 0;
    const blocks = useMemo(() => {
        const body = lede ? withoutLabel(text) : text;
        return parseMarkdown(cited ? citationsLast(body) : body, cited);
    }, [text, lede, cited]);
    const relaxed = settings.spacing === "relaxed";

    const cite = (id: string, key: string) => {
        const ref = refs[id];
        return ref && <Citation key={key} number={id} source={ref} onLocate={onLocate} />;
    };

    const inline = (parts: Inline[]) =>
        keepCitesWithWord(parts).map((part, i) => {
            const key = `${i}${part.type}`;
            if (part.type === "cite") return cite(part.id, key);
            if (part.type === "glued") {
                return (
                    <span key={key} className="whitespace-nowrap">
                        {part.word} {part.cites.map(({ id }, n) => cite(id, `${n}${id}`))}
                    </span>
                );
            }
            if (part.type === "bold") {
                return (
                    <strong key={key} className="font-semibold">
                        {part.text}
                    </strong>
                );
            }
            if (part.type === "italic") return <em key={key}>{part.text}</em>;
            if (part.type === "code") {
                return (
                    <code key={key} className="bg-secondary px-1">
                        {part.text}
                    </code>
                );
            }
            return <Fragment key={key}>{part.text}</Fragment>;
        });

    return (
        <div
            style={{ fontSize: settings.textSize, lineHeight: relaxed ? 1.6 : 1.42 }}
            className={cn(
                "flex flex-col break-words",
                FONTS[settings.font],
                relaxed ? "gap-3.5" : "gap-2.5",
            )}
        >
            {blocks.map((block, i) => {
                const key = `${i}${block.type}`;
                if (block.type === "heading") {
                    return (
                        <h2 key={key} className={cn("font-semibold", i > 0 && "mt-2.5")}>
                            {inline(block.content)}
                        </h2>
                    );
                }
                if (block.type === "paragraph") {
                    const leads = lede && i === 0;
                    return (
                        <p
                            key={key}
                            style={leads ? { fontSize: "1.14em", lineHeight: 1.45 } : undefined}
                            className={cn(leads && "mb-1 font-medium text-pretty")}
                        >
                            {inline(block.content)}
                        </p>
                    );
                }
                const List = block.type === "bullets" ? "ul" : "ol";
                return (
                    <List
                        key={key}
                        className={cn(
                            "flex flex-col pl-4.5 marker:text-faint",
                            block.type === "bullets" ? "list-disc" : "list-decimal",
                            relaxed ? "gap-2" : "gap-1",
                        )}
                    >
                        {block.items.map((item, n) => (
                            <li key={`${key}${n}`}>{inline(item)}</li>
                        ))}
                    </List>
                );
            })}
        </div>
    );
}
