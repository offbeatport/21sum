import {
    Button,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "obp-ui";
import { useRef, useState } from "react";
import { SUGGESTED_SITES } from "../../lib/sites";
import { ShortcutKeys } from "./Shortcut";
import { SiteTiles } from "./SiteTiles";
import { type SettingsProps, useSites } from "./useSites";

export function Welcome({ settings, update }: SettingsProps) {
    const popup = useRef<HTMLDivElement>(null);
    const [changed, setChanged] = useState<string[] | null>(null);
    const picked = changed ?? settings.autoSites;
    const { change, error } = useSites({ settings, update });
    const pick = (host: string, on: boolean) =>
        setChanged(on ? [...picked, host] : picked.filter((item) => item !== host));

    return (
        <Dialog
            open={Boolean(settings.provider) && !settings.welcomed}
            onOpenChange={(open) => !open && update({ welcomed: true })}
        >
            <DialogContent ref={popup} initialFocus={popup}>
                <DialogHeader>
                    <DialogTitle>Open 21sum by itself?</DialogTitle>
                    <DialogDescription className="text-pretty">
                        Pick the sites you read often. It opens on their threads and articles, and
                        each summary uses your AI account.
                    </DialogDescription>
                </DialogHeader>
                <div>
                    <SiteTiles sites={SUGGESTED_SITES} picked={picked} onPick={pick} />
                    <p className="mt-3 text-sm text-muted-foreground">
                        There are more sites in settings, and you can change this any time.
                    </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t pt-6">
                    <div>
                        <p className="font-medium">On any other page</p>
                        <p className="text-sm text-muted-foreground">
                            Click 21sum in the toolbar, or press
                        </p>
                    </div>
                    <ShortcutKeys large fallback="No shortcut set" />
                </div>
                {error && (
                    <p role="alert" className="text-destructive">
                        {error}
                    </p>
                )}
                <DialogFooter>
                    <Button variant="outline" onClick={() => change([], { welcomed: true })}>
                        Only when I ask
                    </Button>
                    <Button
                        disabled={!picked.length}
                        onClick={() => change(picked, { welcomed: true })}
                    >
                        {picked.length > 1 ? `Turn on for ${picked.length} sites` : "Turn on"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
