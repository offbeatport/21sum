import { RadioCard, RadioCards } from "obp-ui";
import type { Layout } from "../../lib/types";

type Props = { value: Layout; onChange: (layout: Layout) => void };
type Box = { x: number; y: number; width: number; height: number };

const CHOICES: { layout: Layout; title: string; description: string }[] = [
    { layout: "card", title: "Card", description: "Floats in the bottom corner." },
    { layout: "side", title: "Side", description: "Full height, beside the page." },
    { layout: "inline", title: "In page", description: "Above the comments." },
];

const PANELS: Record<Layout, Box> = {
    side: { x: 108, y: 13, width: 51, height: 86 },
    card: { x: 102, y: 39, width: 52, height: 55 },
    inline: { x: 8, y: 34, width: 144, height: 31 },
};

const COMMENT_WIDTHS = [0.86, 0.62, 0.92, 0.7, 0.8, 0.55];

function Lines({ x, y, width, count }: { x: number; y: number; width: number; count: number }) {
    return COMMENT_WIDTHS.slice(0, count).map((share, index) => (
        <rect key={share} x={x} y={y + index * 10} width={width * share} height={3} rx={1} />
    ));
}

function LayoutDrawing({ layout }: { layout: Layout }) {
    const panel = PANELS[layout];
    const pageWidth = layout === "side" ? 92 : 144;
    const commentsTop = layout === "inline" ? 72 : 38;
    return (
        <svg viewBox="0 0 160 100" aria-hidden="true" className="w-full">
            <rect
                x={0.5}
                y={0.5}
                width={159}
                height={99}
                rx={3}
                className="fill-background stroke-border"
            />
            <path d="M1 12.5H159" className="stroke-border" />
            <g className="fill-muted-foreground">
                <circle cx={8} cy={6.5} r={1.5} />
                <circle cx={14} cy={6.5} r={1.5} />
                <circle cx={20} cy={6.5} r={1.5} />
                <rect x={8} y={20} width={pageWidth * 0.6} height={5} rx={1} />
            </g>
            <g className="fill-muted-foreground/40">
                <Lines
                    x={8}
                    y={commentsTop}
                    width={pageWidth}
                    count={layout === "inline" ? 3 : 6}
                />
            </g>
            <rect {...panel} rx={2} className="fill-card stroke-primary" strokeWidth={1.5} />
            <g className="fill-primary">
                <rect x={panel.x + 6} y={panel.y + 6} width={24} height={4} rx={1} />
                <Lines
                    x={panel.x + 6}
                    y={panel.y + 16}
                    width={panel.width - 12}
                    count={Math.floor((panel.height - 14) / 10)}
                />
            </g>
        </svg>
    );
}

export function LayoutPicker({ value, onChange }: Props) {
    return (
        <RadioCards
            aria-label="Position"
            className="sm:grid-cols-3"
            value={value}
            onValueChange={(layout) => onChange(layout as Layout)}
        >
            {CHOICES.map(({ layout, title, description }) => (
                <RadioCard key={layout} value={layout} title={title} description={description}>
                    <LayoutDrawing layout={layout} />
                </RadioCard>
            ))}
        </RadioCards>
    );
}
