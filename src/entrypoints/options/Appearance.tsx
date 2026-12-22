import { NumberField, SegmentedTabs, SettingsGroup, SettingsRow } from "obp-ui";
import { SummaryText } from "../../components/SummaryText";
import type { Settings } from "../../lib/settings";
import { LayoutPicker } from "./LayoutPicker";
import { Block, Box } from "./Section";

type Props = { settings: Settings; update: (patch: Partial<Settings>) => void };

const SAMPLE = `Full rewrites usually ship a year late. Most people here would replace the system piece by piece. [1][2]

- **mkelly** ran two of them: both shipped, both a year late [1]
- The old system kept changing while they rebuilt it [2]
- Swapping one endpoint at a time kept the old path live [3]`;

const SAMPLE_REFS = {
    1: { id: "1", author: "mkelly", excerpt: "We did this twice. Both shipped, both a year late." },
    2: { id: "2", author: "tr_dev", excerpt: "The target kept moving under us." },
    3: { id: "3", author: "ostrava", excerpt: "One endpoint at a time, old path stays live." },
};

export function Appearance({ settings, update }: Props) {
    const choice = <Key extends "font" | "spacing" | "theme">(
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
            <Block title="Position">
                <LayoutPicker value={settings.layout} onChange={(layout) => update({ layout })} />
            </Block>
            <Block title="Text">
                <div className="rounded-t-lg border border-b-0 bg-card px-5 py-5">
                    <SummaryText
                        lede
                        text={SAMPLE}
                        refs={SAMPLE_REFS}
                        settings={settings}
                        onLocate={() => undefined}
                    />
                </div>
                <Box className="rounded-t-none">
                    <SettingsGroup>
                        <SettingsRow
                            id="text-size"
                            label="Text size"
                            control={
                                <NumberField
                                    id="text-size"
                                    min={13}
                                    max={20}
                                    value={settings.textSize}
                                    onValueChange={(textSize) =>
                                        textSize !== null && update({ textSize })
                                    }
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
                    </SettingsGroup>
                </Box>
            </Block>
            <Box>
                <SettingsGroup>
                    {" "}
                    <SettingsRow
                        label="Theme"
                        control={choice("theme", [
                            { key: "system", label: "System" },
                            { key: "light", label: "Light" },
                            { key: "dark", label: "Dark" },
                        ])}
                    />
                </SettingsGroup>
            </Box>
        </>
    );
}
