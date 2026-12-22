import { IconPlus } from "@tabler/icons-react";
import {
    Button,
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
    Field,
    Input,
    RadioCard,
    RadioCards,
    SegmentedTabs,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    SettingsGroup,
    SettingsRow,
    Textarea,
} from "obp-ui";
import {
    BUILT_IN_TEMPLATES,
    type Settings,
    TEMPLATE_HINTS,
    type Template,
    activeTemplate,
} from "../../lib/settings";
import { Block, Box } from "./Section";

type Props = { settings: Settings; update: (patch: Partial<Settings>) => void };

const LANGUAGES = [
    "English",
    "Deutsch",
    "Español",
    "Français",
    "Italiano",
    "Nederlands",
    "Polski",
    "Português",
    "Română",
    "Türkçe",
    "Українська",
    "日本語",
    "한국어",
    "中文",
];
const SAME = "same";

export function Style({ settings, update }: Props) {
    const template = activeTemplate(settings);
    const original = BUILT_IN_TEMPLATES.find((item) => item.id === template.id);
    const edited = original && original.prompt !== template.prompt;

    const change = (patch: Partial<Template>) =>
        update({
            templates: settings.templates.map((item) =>
                item.id === template.id ? { ...item, ...patch } : item,
            ),
        });

    const add = () => {
        const created = { id: crypto.randomUUID(), name: "My style", prompt: template.prompt };
        update({ templates: [...settings.templates, created], templateId: created.id });
    };

    const remove = () =>
        update({
            templates: settings.templates.filter((item) => item.id !== template.id),
            templateId: BUILT_IN_TEMPLATES[0]?.id,
        });

    return (
        <>
            <Block
                title="Style"
                action={
                    <Button variant="outline" size="sm" onClick={add}>
                        <IconPlus />
                        New style
                    </Button>
                }
            >
                <RadioCards
                    aria-label="Style"
                    value={template.id}
                    onValueChange={(id) => update({ templateId: id as string })}
                >
                    {settings.templates.map(({ id, name }) => (
                        <RadioCard
                            key={id}
                            value={id}
                            title={name || "Untitled"}
                            description={TEMPLATE_HINTS[id] ?? "Your own style."}
                        />
                    ))}
                </RadioCards>
                <Collapsible key={template.id} defaultOpen={!original} className="mt-3">
                    <CollapsibleTrigger className="h-8">
                        {original ? "Edit the instructions" : "Name and instructions"}
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <Box className="mt-2 flex flex-col gap-4">
                            {!original && (
                                <Field id="template-name" label="Name">
                                    <Input
                                        id="template-name"
                                        value={template.name}
                                        onChange={(event) => change({ name: event.target.value })}
                                    />
                                </Field>
                            )}
                            <Field
                                id="prompt"
                                label="Instructions for the AI"
                                hint="The page and its comments are added for you."
                            >
                                <Textarea
                                    id="prompt"
                                    rows={7}
                                    value={template.prompt}
                                    onChange={(event) => change({ prompt: event.target.value })}
                                />
                            </Field>
                            {edited && (
                                <Button
                                    variant="outline"
                                    className="self-start"
                                    onClick={() => change({ prompt: original.prompt })}
                                >
                                    Restore original
                                </Button>
                            )}
                            {!original && (
                                <Button
                                    variant="destructive-outline"
                                    className="self-start"
                                    onClick={remove}
                                >
                                    Delete style
                                </Button>
                            )}
                        </Box>
                    </CollapsibleContent>
                </Collapsible>
            </Block>
            <Box>
                <SettingsGroup>
                    <SettingsRow
                        label="Length"
                        control={
                            <SegmentedTabs
                                active={settings.length}
                                onSelect={(length) =>
                                    update({ length: length as Settings["length"] })
                                }
                                tabs={[
                                    { key: "short", label: "Short" },
                                    { key: "medium", label: "Medium" },
                                    { key: "long", label: "Long" },
                                ]}
                            />
                        }
                    />
                    <SettingsRow
                        label="Comments to read"
                        description="Reading more costs more: up to 8k, 24k or 120k tokens. Long threads keep the top comments."
                        control={
                            <SegmentedTabs
                                active={settings.readLimit}
                                onSelect={(readLimit) =>
                                    update({ readLimit: readLimit as Settings["readLimit"] })
                                }
                                tabs={[
                                    { key: "light", label: "Fewer" },
                                    { key: "standard", label: "Standard" },
                                    { key: "full", label: "Most" },
                                ]}
                            />
                        }
                    />
                    <SettingsRow
                        id="language"
                        label="Language"
                        control={
                            <Select
                                value={settings.language || SAME}
                                onValueChange={(value) =>
                                    update({ language: !value || value === SAME ? "" : value })
                                }
                            >
                                <SelectTrigger id="language" className="w-44">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={SAME}>Same as the page</SelectItem>
                                    {LANGUAGES.map((language) => (
                                        <SelectItem key={language} value={language}>
                                            {language}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        }
                    />
                </SettingsGroup>
            </Box>
        </>
    );
}
