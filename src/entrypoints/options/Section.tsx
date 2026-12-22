import type { ReactNode } from "react";

type Props = { id: string; title: string; description?: string; children: ReactNode };

export function Section({ id, title, description, children }: Props) {
    return (
        <section id={id} className="scroll-mt-6 border-t py-8 first:border-t-0">
            <h2 className="text-lg font-semibold">{title}</h2>
            {description && <p className="mt-1 text-muted-foreground">{description}</p>}
            <div className="mt-5">{children}</div>
        </section>
    );
}
