import { ChipInput, Field, SettingsGroup, SettingsRow, Switch } from "obp-ui";
import { useState } from "react";
import { browser } from "wxt/browser";
import type { Settings } from "../../lib/settings";
import { normalizeSite, siteOrigins } from "../../lib/urls";
import { Block, Box } from "./Section";
import { Shortcut } from "./Shortcut";

type Props = { settings: Settings; update: (patch: Partial<Settings>) => void };

export function Automatic({ settings, update }: Props) {
    const [error, setError] = useState<string | null>(null);

    const changeSites = async (sites: string[]) => {
        setError(null);
        const added = sites.filter((site) => !settings.autoSites.includes(site));
        const removed = settings.autoSites.filter((site) => !sites.includes(site));
        if (added.length) {
            const origins = added.flatMap(siteOrigins);
            const granted = await browser.permissions.request({ origins }).catch(() => false);
            if (!granted) {
                setError("21sum needs your permission to run on that site.");
                return;
            }
        }
        update({ autoSites: sites });
        if (removed.length) {
            await browser.permissions
                .remove({ origins: removed.flatMap(siteOrigins) })
                .catch(() => undefined);
        }
    };

    const toggle = (key: "autoReddit" | "autoHn", label: string) => (
        <SettingsRow
            id={key}
            toggle
            label={label}
            control={
                <Switch
                    id={key}
                    checked={settings[key]}
                    onCheckedChange={(on) => update({ [key]: on })}
                />
            }
        />
    );

    return (
        <>
            <Block title="Summarise by itself on">
                <Box>
                    <SettingsGroup>
                        {toggle("autoReddit", "Reddit posts")}
                        {toggle("autoHn", "Hacker News threads")}
                    </SettingsGroup>
                </Box>
            </Block>
            <Field
                id="sites"
                label="Other sites"
                hint="Press Enter after each one. Your browser asks for permission."
                error={error}
            >
                <ChipInput
                    id="sites"
                    value={settings.autoSites}
                    onValueChange={changeSites}
                    normalize={normalizeSite}
                    placeholder="lobste.rs"
                />
            </Field>
            <Box>
                <SettingsGroup>
                    <Shortcut />
                </SettingsGroup>
            </Box>
        </>
    );
}
