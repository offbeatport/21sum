import { NumberField, SegmentedTabs, SettingsGroup, SettingsRow } from "obp-ui";
import { SummaryText } from "../../components/SummaryText";
import type { Settings } from "../../lib/settings";

type Props = { settings: Settings; update: (patch: Partial<Settings>) => void };

const SAMPLE = `## Rewrites fail on schedule, not on code
- **mkelly** ran two of them: both shipped, both a year late [1]
- Several maintainers say the old system kept moving while they rebuilt it [2]

## Small replacements win
- Swap one endpoint at a time and keep the old path live [3]`;

const SAMPLE_REFS = {
    1: { id: "1", author: "mkelly", excerpt: "We did this twice. Both shipped, both a year late." },
    2: { id: "2", author: "tr_dev", excerpt: "The target kept moving under us." },
    3: { id: "3", author: "ostrava", excerpt: "One endpoint at a time, old path stays live." },
};

export function Appearance({ settings, update }: Props) {
    const choice = <Key extends "layout" | "font" | "spacing" | "theme">(
        key: Key,
        tabs: { key: Settings[Key]; label: string }[],
    ) => (
        <SegmentedTabs
            active={settings[key]}
            onSelect={(value) => update({ [key]: value } as Partial<Settings>)}
            tabs={tabs}
        />
    );
    return (
        <>
            <div className="mb-8 border bg-card px-5 py-4" aria-label="Preview">
                <SummaryText
                    text={SAMPLE}
                    refs={SAMPLE_REFS}
                    settings={settings}
                    onLocate={() => undefined}
                />
            </div>
            <SettingsGroup>
                <SettingsRow
                    label="Position"
                    description="Beside the page, in a floating card, or above the comments."
                    control={choice("layout", [
                        { key: "side", label: "Side" },
                        { key: "card", label: "Card" },
                        { key: "inline", label: "In page" },
                    ])}
                />
                <SettingsRow
                    id="text-size"
                    label="Text size"
                    control={
                        <NumberField
                            id="text-size"
                            min={13}
                            max={20}
                            value={settings.textSize}
                            onValueChange={(textSize) => textSize !== null && update({ textSize })}
                        />
                    }
                />
                <SettingsRow
                    label="Font"
                    control={choice("font", [
                        { key: "sans", label: "Sans" },
                        { key: "serif", label: "Serif" },
                        { key: "mono", label: "Mono" },
                    ])}
                />
                <SettingsRow
                    label="Spacing"
                    control={choice("spacing", [
                        { key: "compact", label: "Compact" },
                        { key: "relaxed", label: "Relaxed" },
                    ])}
                />
                <SettingsRow
                    label="Theme"
                    control={choice("theme", [
                        { key: "system", label: "System" },
                        { key: "light", label: "Light" },
                        { key: "dark", label: "Dark" },
                    ])}
                />
            </SettingsGroup>
        </>
    );
}
