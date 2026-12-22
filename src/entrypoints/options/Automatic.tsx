import { Checkbox, ChipInput, Field, SettingsGroup, SettingsRow, Switch } from "obp-ui";
import { useState } from "react";
import { browser } from "wxt/browser";
import type { Settings } from "../../lib/settings";
import { SITES, type Site } from "../../lib/sites";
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

    const isListed = (site: string) => SITES.some(({ host }) => host === site);
    const picked = settings.autoSites.filter(isListed);
    const custom = settings.autoSites.filter((site) => !isListed(site));

    const pick = (host: string, on: boolean) =>
        changeSites(
            on ? [...settings.autoSites, host] : settings.autoSites.filter((site) => site !== host),
        );

    const suggestions = (title: string, kind: Site["kind"]) => (
        <fieldset>
            <legend className="mb-2 text-sm text-muted-foreground">{title}</legend>
            <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
                {SITES.filter((site) => site.kind === kind).map(({ host, name }) => (
                    <label
                        key={host}
                        htmlFor={host}
                        className="flex h-8 cursor-pointer items-center gap-2.5"
                    >
                        <Checkbox
                            id={host}
                            checked={picked.includes(host)}
                            onCheckedChange={(on) => pick(host, on === true)}
                        />
                        {name}
                    </label>
                ))}
            </div>
        </fieldset>
    );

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
            <Block title="More sites">
                <Box className="flex flex-col gap-5">
                    {suggestions("Discussions", "discussion")}
                    {suggestions("Articles", "article")}
                    <p className="text-sm text-pretty text-muted-foreground">
                        Runs on threads and articles only, not on front pages. Each summary uses
                        your AI account, so pick the ones you read often.
                    </p>
                    {error && <p className="text-destructive">{error}</p>}
                </Box>
            </Block>
            <Field
                id="sites"
                label="Any other site"
                hint="Press Enter after each one. Runs on every long page there."
            >
                <ChipInput
                    id="sites"
                    value={custom}
                    onValueChange={(sites) => changeSites([...picked, ...sites])}
                    normalize={normalizeSite}
                    placeholder="example.com"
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
