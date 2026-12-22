import { Skeleton, cn } from "obp-ui";
import type { PanelState } from "./usePanel";

export function Waiting({ progress }: Pick<PanelState, "progress">) {
    const label = progress?.total
        ? `Reading ${progress.read.toLocaleString()} comments`
        : "Reading the page";
    return (
        <div aria-busy="true">
            <output className="text-sm text-muted-foreground">{label}</output>
            <div className="mt-4 flex flex-col gap-2.5">
                <Skeleton className="h-4.5 w-full" />
                <Skeleton className="h-4.5 w-3/4" />
            </div>
            <div className="mt-6 flex flex-col gap-4">
                {["w-11/12", "w-4/5", "w-5/6", "w-3/5"].map((width) => (
                    <div key={width} className="flex items-center gap-3">
                        <Skeleton className="size-1.5 shrink-0" />
                        <Skeleton className={cn("h-3.5", width)} />
                    </div>
                ))}
            </div>
        </div>
    );
}
