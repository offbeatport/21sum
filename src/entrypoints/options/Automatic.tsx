import { ChipInput, Field, SettingsGroup } from "obp-ui";
import { SITES, type Site } from "../../lib/sites";
import { normalizeSite } from "../../lib/urls";
import { Block, Box } from "./Section";
import { Shortcut } from "./Shortcut";
import { SiteTiles } from "./SiteTiles";
import { type SettingsProps, useSites } from "./useSites";

const isListed = (site: string) => SITES.some(({ host }) => host === site);

export function Automatic(props: SettingsProps) {
    const { autoSites } = props.settings;
    const { change, error } = useSites(props);
    const picked = autoSites.filter(isListed);
    const custom = autoSites.filter((site) => !isListed(site));

    const pick = (host: string, on: boolean) =>
        change(on ? [...autoSites, host] : autoSites.filter((site) => site !== host));

    const group = (title: string, kind: Site["kind"]) => (
        <fieldset>
            <legend className="mb-2 text-sm text-muted-foreground">{title}</legend>
            <SiteTiles
                sites={SITES.filter((site) => site.kind === kind)}
                picked={picked}
                onPick={pick}
                className="sm:grid-cols-3"
            />
        </fieldset>
    );

    return (
        <>
            <Box>
                <SettingsGroup>
                    <Shortcut />
                </SettingsGroup>
            </Box>
            <Block title="Open by itself on">
                <div className="flex flex-col gap-5">
                    {group("Discussions", "discussion")}
                    {group("Articles", "article")}
                    <p className="text-sm text-pretty text-muted-foreground">
                        Only on threads and articles, not on front pages. Each summary uses your AI
                        account, so pick the ones you read often.
                    </p>
                    {error && (
                        <p role="alert" className="text-destructive">
                            {error}
                        </p>
                    )}
                </div>
            </Block>
            <Field
                id="sites"
                label="Any other site"
                hint="Press Enter after each one. Opens on every long page there."
            >
                <ChipInput
                    id="sites"
                    value={custom}
                    onValueChange={(sites) => change([...new Set([...picked, ...sites])])}
                    normalize={normalizeSite}
                    placeholder="example.com"
                />
            </Field>
        </>
    );
}
