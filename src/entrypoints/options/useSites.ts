import { useState } from "react";
import { browser } from "wxt/browser";
import type { Settings } from "../../lib/settings";
import { isBuiltIn, siteOrigins } from "../../lib/urls";

export type SettingsProps = { settings: Settings; update: (patch: Partial<Settings>) => void };

export function useSites({ settings, update }: SettingsProps) {
    const [error, setError] = useState<string | null>(null);

    const change = async (sites: string[], patch: Partial<Settings> = {}): Promise<void> => {
        const added = sites.filter((site) => !settings.autoSites.includes(site));
        const removed = settings.autoSites.filter((site) => !sites.includes(site));
        setError(null);
        if (added.length) {
            const origins = added.flatMap(siteOrigins);
            const granted = await browser.permissions.request({ origins }).catch(() => false);
            if (!granted) {
                setError("Your browser needs your permission first. Try again and choose Allow.");
                return;
            }
        }
        update({ ...patch, autoSites: sites });
        const origins = removed.filter((site) => !isBuiltIn(site)).flatMap(siteOrigins);
        if (origins.length) await browser.permissions.remove({ origins }).catch(() => undefined);
    };

    return { change, error };
}
