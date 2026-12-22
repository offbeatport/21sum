import { cn } from "obp-ui";
import type { ReactNode } from "react";

type PaneProps = { title: string; description: ReactNode; children: ReactNode };

export function Pane({ title, description, children }: PaneProps) {
    return (
        <section>
            <h1 className="text-xl font-semibold">{title}</h1>
            <p className="mt-1 text-pretty text-muted-foreground">{description}</p>
            <div className="mt-6 flex flex-col gap-8">{children}</div>
        </section>
    );
}

type BlockProps = { title?: string; action?: ReactNode; children: ReactNode };

export function Block({ title, action, children }: BlockProps) {
    return (
        <div>
            {title && (
                <div className="mb-2.5 flex min-h-7 items-center justify-between gap-3">
                    <h2 className="font-semibold">{title}</h2>
                    {action}
                </div>
            )}
            {children}
        </div>
    );
}

export function Box({ className, children }: { className?: string; children: ReactNode }) {
    return <div className={cn("rounded-lg border bg-card px-5 py-4", className)}>{children}</div>;
}
