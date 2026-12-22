import { ChipInput, Field, SettingsGroup, SettingsRow, Switch } from "obp-ui";
import { useState } from "react";
import { browser } from "wxt/browser";
import type { Settings } from "../../lib/settings";
import { normalizeSite, siteOrigins } from "../../lib/urls";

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

    const toggle = (
        key: "autoReddit" | "autoHn" | "followOwn",
        label: string,
        description?: string,
    ) => (
        <SettingsRow
            id={key}
            toggle
            label={label}
            description={description}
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
            <SettingsGroup>
                {toggle("autoReddit", "Reddit posts")}
                {toggle("autoHn", "Hacker News threads")}
                {toggle(
                    "followOwn",
                    "Follow my own posts",
                    "Open your post once and 21sum watches it for replies. Checking uses no tokens.",
                )}
            </SettingsGroup>
            <Field
                id="sites"
                label="Other sites"
                hint="Type a site such as lobste.rs and press Enter. Anywhere else, press the toolbar icon."
                error={error}
                className="mt-8"
            >
                <ChipInput
                    id="sites"
                    value={settings.autoSites}
                    onValueChange={changeSites}
                    normalize={normalizeSite}
                    placeholder="Add a site"
                />
            </Field>
        </>
    );
}
