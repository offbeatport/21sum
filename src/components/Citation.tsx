import { Tooltip, TooltipContent, TooltipTrigger } from "obp-ui";
import type { Ref } from "../lib/types";

type Props = { number: string; source: Ref; onLocate: (id: string) => void };

export function Citation({ number, source, onLocate }: Props) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    aria-label={`Go to comment ${number} by ${source.author}`}
                    onClick={() => onLocate(source.id)}
                    className="mx-0.5 inline-flex h-4.5 min-w-4.5 cursor-pointer items-center justify-center rounded-md bg-secondary px-1 align-[0.08em] font-sans text-sm leading-none font-medium text-muted-foreground tabular-nums outline-none hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                    {number}
                </button>
            </TooltipTrigger>
            <TooltipContent
                collisionPadding={12}
                className="flex max-w-72 flex-col gap-1 px-3 py-2.5 text-left text-wrap whitespace-normal"
            >
                <span className="font-semibold">{source.author}</span>
                <span className="line-clamp-4">{source.excerpt}</span>
                <span className="opacity-70">Click to see it in the page</span>
            </TooltipContent>
        </Tooltip>
    );
}
