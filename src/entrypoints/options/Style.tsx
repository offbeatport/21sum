import {
    Button,
    Field,
    FieldGroup,
    Input,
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
    type Template,
    activeTemplate,
} from "../../lib/settings";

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
        <FieldGroup>
            <Field
                id="template"
                label="Style"
                action={
                    <Button variant="link" size="sm" className="h-auto p-0" onClick={add}>
                        New style
                    </Button>
                }
            >
                <Select
                    value={template.id}
                    onValueChange={(id) => id && update({ templateId: id })}
                >
                    <SelectTrigger id="template" className="w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {settings.templates.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                                {item.name}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </Field>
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
                label="Prompt"
                hint="The page and its comments are added for you."
                action={
                    original ? (
                        edited && (
                            <Button
                                variant="link"
                                size="sm"
                                className="h-auto p-0"
                                onClick={() => change({ prompt: original.prompt })}
                            >
                                Restore original
                            </Button>
                        )
                    ) : (
                        <Button
                            variant="link"
                            size="sm"
                            className="h-auto p-0 text-destructive"
                            onClick={remove}
                        >
                            Delete style
                        </Button>
                    )
                }
            >
                <Textarea
                    id="prompt"
                    rows={9}
                    value={template.prompt}
                    onChange={(event) => change({ prompt: event.target.value })}
                />
            </Field>
            <SettingsGroup>
                <SettingsRow
                    label="Length"
                    control={
                        <SegmentedTabs
                            active={settings.length}
                            onSelect={(length) => update({ length: length as Settings["length"] })}
                            tabs={[
                                { key: "short", label: "Short" },
                                { key: "medium", label: "Medium" },
                                { key: "long", label: "Long" },
                            ]}
                        />
                    }
                />
                <SettingsRow
                    label="How much to read"
                    description="Long threads are trimmed to the comments that matter most. About 8k, 24k or 120k tokens at most."
                    control={
                        <SegmentedTabs
                            active={settings.readLimit}
                            onSelect={(readLimit) =>
                                update({ readLimit: readLimit as Settings["readLimit"] })
                            }
                            tabs={[
                                { key: "light", label: "Light" },
                                { key: "standard", label: "Standard" },
                                { key: "full", label: "Full" },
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
        </FieldGroup>
    );
}
