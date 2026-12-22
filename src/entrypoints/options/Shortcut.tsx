import { Button, Kbd, SettingsRow } from "obp-ui";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";

const COMMAND = "_execute_action";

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

export function Shortcut() {
    const shortcut = useShortcut();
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
                    {shortcut && <Kbd>{shortcut}</Kbd>}
                    {shortcut === "" && <span className="text-muted-foreground">Not set</span>}
                </>
            }
        />
    );
}
