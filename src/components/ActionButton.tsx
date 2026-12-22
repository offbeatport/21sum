import { IconCheck, IconCopy } from "@tabler/icons-react";
import { Button, Tip } from "obp-ui";
import { type ReactNode, useState } from "react";
import { withoutCitations } from "../lib/markdown";

type Props = { label: string; onClick: () => void; children: ReactNode; disabled?: boolean };

export function IconAction({ label, onClick, children, disabled }: Props) {
    return (
        <Tip tip={label}>
            <Button
                variant="ghost"
                size="icon-sm"
                aria-label={label}
                onClick={onClick}
                disabled={disabled}
                className="text-muted-foreground hover:text-foreground"
            >
                {children}
            </Button>
        </Tip>
    );
}

export function CopyAction({ text, label }: { text: string; label: string }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        await navigator.clipboard.writeText(withoutCitations(text));
        setCopied(true);
        setTimeout(() => setCopied(false), 1_500);
    };
    return (
        <IconAction label={copied ? "Copied" : label} onClick={copy}>
            {copied ? <IconCheck className="text-success" /> : <IconCopy />}
        </IconAction>
    );
}
