import { Button, Kbd, SettingsRow, cn } from "obp-ui";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { shortcutKeys } from "../../lib/shortcut";

const COMMAND = "_execute_action";

const isMac = navigator.userAgent.includes("Macintosh");

type FirefoxCommands = { openShortcutSettings?: () => Promise<void> };

async function openShortcutSettings(): Promise<void> {
    const { openShortcutSettings: open } = browser.commands as FirefoxCommands;
    if (open) await open();
    else await browser.tabs.create({ url: "chrome://extensions/shortcuts" });
}

function useShortcut(): string | null {
    const [shortcut, setShortcut] = useState<string | null>(null);
    useEffect(() => {
        const read = async () => {
            const commands = await browser.commands.getAll();
            setShortcut(commands.find(({ name }) => name === COMMAND)?.shortcut ?? "");
        };
        void read();
        addEventListener("focus", read);
        return () => removeEventListener("focus", read);
    }, []);
    return shortcut;
}

type KeysProps = { fallback: string; large?: boolean };

export function ShortcutKeys({ fallback, large = false }: KeysProps) {
    const shortcut = useShortcut();
    if (shortcut === null) return null;
    if (!shortcut) return <span className="text-muted-foreground">{fallback}</span>;
    return (
        <span className="inline-flex items-center gap-1 align-middle">
            {shortcutKeys(shortcut, isMac).map((key) => (
                <Kbd
                    key={key}
                    className={cn("font-sans", large && "h-8 min-w-8 px-2.5 text-base font-medium")}
                >
                    {key}
                </Kbd>
            ))}
        </span>
    );
}

export function Shortcut() {
    return (
        <SettingsRow
            label="Keyboard shortcut"
            description="Opens and closes the summary on any page."
            control={
                <>
                    <Button
                        variant="outline"
                        aria-label="Change keyboard shortcut"
                        onClick={openShortcutSettings}
                    >
                        Change
                    </Button>
                    <ShortcutKeys fallback="Not set" />
                </>
            }
        />
    );
}
