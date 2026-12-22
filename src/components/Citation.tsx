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
                    className="cursor-pointer rounded-md px-0.5 font-sans text-sm text-primary tabular-nums outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                    {number}
                </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs whitespace-normal">
                <span className="font-medium">{source.author}</span>
                <span className="block">{source.excerpt}</span>
            </TooltipContent>
        </Tooltip>
    );
}
