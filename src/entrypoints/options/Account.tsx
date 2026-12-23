import {
    Badge,
    Button,
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
    Field,
    Input,
    ProviderLogo,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    SettingsRow,
} from "obp-ui";
import { type FormEvent, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { toFailure } from "../../lib/failure";
import { forgetChatGpt, signOutChatGpt, startLogin } from "../../lib/oauth";
import {
    type Model,
    PROVIDERS,
    type Provider,
    USAGE_URL,
    chooseModel,
    listModels,
    providerOrigins,
} from "../../lib/providers";
import { type Secrets, isConnected, setKey } from "../../lib/secrets";
import type { ProviderId, Settings } from "../../lib/settings";
import { nameSites } from "../../lib/sites";
import type { Failure } from "../../lib/types";
import { useStored } from "../../lib/ui";
import { Box } from "./Section";

type Props = { settings: Settings; update: (patch: Partial<Settings>) => void };
type Login = { provider?: ProviderId; error?: Failure; at: number };

const allow = (id: ProviderId) =>
    browser.permissions.request({ origins: providerOrigins(id) }).catch(() => false);

function Identity({
    provider,
    about,
    inUse = false,
}: { provider: Provider; about: string; inUse?: boolean }) {
    return (
        <>
            <ProviderLogo id={provider.logo} className="size-5 shrink-0" />
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-medium">
                    {provider.name}
                    {inUse && <Badge variant="success">In use</Badge>}
                </div>
                <p className="truncate text-sm text-muted-foreground">{about}</p>
            </div>
        </>
    );
}

function KeyForm({
    provider,
    onSave,
    onCancel,
}: { provider: Provider; onSave: (key: string) => Promise<void>; onCancel: () => void }) {
    const [key, setValue] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await onSave(key.trim());
        } catch (cause) {
            setError(toFailure(cause).message);
            setBusy(false);
        }
    };
    return (
        <form onSubmit={submit} className="flex flex-col gap-3 pt-1 pb-4 pl-8">
            <Field
                id={`${provider.id}-key`}
                label="API key"
                error={error}
                action={
                    <a
                        href={provider.keyUrl ?? ""}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm text-primary underline-offset-4 hover:underline"
                    >
                        Get a key
                    </a>
                }
            >
                <Input
                    id={`${provider.id}-key`}
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    autoFocus
                    value={key}
                    onChange={(event) => setValue(event.target.value)}
                />
            </Field>
            <div className="flex gap-2">
                <Button type="submit" loading={busy} disabled={!key.trim()}>
                    Connect
                </Button>
                <Button type="button" variant="ghost" onClick={onCancel}>
                    Cancel
                </Button>
            </div>
        </form>
    );
}

function ModelSelect({ settings, update }: Props) {
    const id = settings.provider as ProviderId;
    const models = useStored<Model[]>("local", `models:${id}`) ?? [];
    const value = settings.models[id] ?? "";
    useEffect(() => {
        listModels(id)
            .then((fresh) => browser.storage.local.set({ [`models:${id}`]: fresh }))
            .catch(() => undefined);
    }, [id]);
    const known = models.some((model) => model.id === value);
    const options = known || !value ? models : [{ id: value, label: value }, ...models];
    return (
        <SettingsRow
            id="model"
            label="Model"
            description="Small models are quicker and use less of your plan."
            control={
                <Select
                    value={value}
                    onValueChange={(next) =>
                        next && update({ models: { ...settings.models, [id]: next } })
                    }
                >
                    <SelectTrigger id="model" className="w-56">
                        <SelectValue placeholder="Choose a model" />
                    </SelectTrigger>
                    <SelectContent>
                        {options.map((model) => (
                            <SelectItem key={model.id} value={model.id}>
                                {model.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            }
        />
    );
}

export function Account({ settings, update }: Props) {
    const secrets = useStored<Secrets>("local", "secrets") ?? {};
    const login = useStored<Login>("session", "login");
    const [editing, setEditing] = useState<ProviderId | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const error = notice ?? login?.error?.message;

    const fail = (cause: unknown) => setNotice(toFailure(cause).message);

    const activate = async (id: ProviderId) => {
        const models = await listModels(id);
        await browser.storage.local.set({ [`models:${id}`]: models });
        const model = chooseModel(id, models, settings.models[id]);
        update({ provider: id, models: { ...settings.models, [id]: model } });
    };

    const connect = async (provider: Provider, another = false) => {
        const granted = await allow(provider.id);
        setNotice(null);
        await browser.storage.session.remove("login");
        if (!granted) {
            setNotice(`21sum needs your permission to reach ${provider.name}.`);
            return;
        }
        if (another) await forgetChatGpt();
        if (provider.id === "chatgpt" || provider.id === "openrouter") {
            await startLogin(provider.id).catch(fail);
        } else setEditing(provider.id);
    };

    const saveKey = async (id: ProviderId, key: string) => {
        await setKey(id, key);
        try {
            await activate(id);
            setEditing(null);
        } catch (cause) {
            await setKey(id, undefined);
            throw cause;
        }
    };

    const disconnect = async (id: ProviderId) => {
        setNotice(null);
        if (id !== "chatgpt") await setKey(id, undefined);
        else if (!(await signOutChatGpt())) {
            setNotice("Signed out here. To be sure, also disconnect 21sum in ChatGPT settings.");
        }
        if (settings.provider !== id) return;
        const left = { ...secrets, keys: { ...secrets.keys, [id]: undefined } };
        const next = PROVIDERS.find((item) => item.id !== id && isConnected(left, item.id));
        update({ provider: next?.id ?? null });
    };

    const use = (id: ProviderId) => activate(id).catch(fail);

    const inUse = PROVIDERS.find(({ id }) => id === settings.provider && isConnected(secrets, id));
    const others = PROVIDERS.filter((provider) => provider !== inUse);

    const describe = ({ id, about }: Provider) => {
        if (id !== "chatgpt" || !secrets.chatgpt) return about;
        const { email } = secrets.chatgpt;
        if (isConnected(secrets, id)) return `Using ChatGPT plan · ${email ?? "Signed in"}`;
        return email ? `Signed out · ${email}` : about;
    };

    const list = (
        <ul className="divide-y rounded-lg border bg-card px-5">
            {others.map((provider) => {
                const { id } = provider;
                const connected = isConnected(secrets, id);
                return (
                    <li key={id}>
                        <div className="flex min-h-15 items-center gap-3 py-2.5">
                            <Identity provider={provider} about={describe(provider)} />
                            {connected && (
                                <>
                                    <Button variant="outline" onClick={() => disconnect(id)}>
                                        Disconnect
                                    </Button>
                                    <Button onClick={() => use(id)}>Use this</Button>
                                </>
                            )}
                            {!connected && id === "chatgpt" && secrets.chatgpt && (
                                <Button variant="ghost" onClick={() => connect(provider, true)}>
                                    Switch account
                                </Button>
                            )}
                            {!connected && editing !== id && (
                                <Button
                                    variant={id === "chatgpt" && !inUse ? "default" : "outline"}
                                    aria-label={`Connect ${provider.name}`}
                                    onClick={() => connect(provider)}
                                >
                                    {id === "chatgpt" ? "Continue with ChatGPT" : "Connect"}
                                </Button>
                            )}
                        </div>
                        {editing === id && (
                            <KeyForm
                                provider={provider}
                                onSave={(key) => saveKey(id, key)}
                                onCancel={() => setEditing(null)}
                            />
                        )}
                    </li>
                );
            })}
        </ul>
    );

    return (
        <>
            {error && (
                <p
                    role="alert"
                    className="rounded-lg border border-destructive/50 bg-card px-5 py-3 text-destructive"
                >
                    {error}
                </p>
            )}
            {inUse && (
                <Box>
                    <div className="flex items-center gap-3 pb-4">
                        <Identity provider={inUse} about={describe(inUse)} inUse />
                        {inUse.id === "chatgpt" && (
                            <Button variant="outline" asChild>
                                <a href={USAGE_URL} target="_blank" rel="noreferrer">
                                    Manage usage
                                </a>
                            </Button>
                        )}
                        <Button variant="outline" onClick={() => disconnect(inUse.id)}>
                            Disconnect
                        </Button>
                    </div>
                    <div className="border-t pt-1 -mb-3">
                        <ModelSelect settings={settings} update={update} />
                        <SettingsRow
                            className="border-t"
                            label="Opens by itself"
                            description={
                                settings.autoSites.length
                                    ? `On ${nameSites(settings.autoSites)}.`
                                    : "Nowhere. Only when you ask."
                            }
                            control={
                                <Button variant="outline" asChild>
                                    <a href="#automatic">Choose sites</a>
                                </Button>
                            }
                        />
                    </div>
                </Box>
            )}
            {inUse ? (
                <Collapsible>
                    <CollapsibleTrigger className="h-8">Use another account</CollapsibleTrigger>
                    <CollapsibleContent className="pt-2">{list}</CollapsibleContent>
                </Collapsible>
            ) : (
                list
            )}
        </>
    );
}
