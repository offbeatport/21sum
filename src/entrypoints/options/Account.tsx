import {
    Badge,
    Button,
    Field,
    Input,
    ProviderLogo,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "obp-ui";
import { type FormEvent, useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { toFailure } from "../../lib/failure";
import { signOutChatGpt, startLogin } from "../../lib/oauth";
import {
    type Model,
    PROVIDERS,
    type Provider,
    defaultModel,
    listModels,
    providerOf,
    providerOrigins,
} from "../../lib/providers";
import { type Secrets, isConnected, setKey } from "../../lib/secrets";
import type { ProviderId, Settings } from "../../lib/settings";
import type { Failure } from "../../lib/types";
import { useStored } from "../../lib/ui";

type Props = { settings: Settings; update: (patch: Partial<Settings>) => void };
type Login = { provider?: ProviderId; error?: Failure; at: number };

const allow = (id: ProviderId) =>
    browser.permissions.request({ origins: providerOrigins(id) }).catch(() => false);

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
        <form onSubmit={submit} className="flex flex-col gap-3 pb-4 pl-8">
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
                <Button variant="ghost" onClick={onCancel}>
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
        <Field
            id="model"
            label="Model"
            hint="Small models are quick and use the least of your allowance."
            className="mt-6"
        >
            <Select
                value={value}
                onValueChange={(next) =>
                    next && update({ models: { ...settings.models, [id]: next } })
                }
            >
                <SelectTrigger id="model" className="w-full max-w-sm">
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
        </Field>
    );
}

export function Account({ settings, update }: Props) {
    const secrets = useStored<Secrets>("local", "secrets") ?? {};
    const login = useStored<Login>("session", "login");
    const [editing, setEditing] = useState<ProviderId | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const error = notice ?? login?.error?.message;

    const activate = async (id: ProviderId) => {
        const models = await listModels(id);
        await browser.storage.local.set({ [`models:${id}`]: models });
        const model = settings.models[id] || defaultModel(id, models);
        update({ provider: id, models: { ...settings.models, [id]: model } });
    };

    const connect = async (provider: Provider) => {
        const granted = await allow(provider.id);
        setNotice(null);
        await browser.storage.session.remove("login");
        if (!granted) {
            setNotice(`21sum needs your permission to reach ${provider.name}.`);
            return;
        }
        if (provider.id === "chatgpt" || provider.id === "openrouter") {
            await startLogin(provider.id);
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

    const use = (id: ProviderId) =>
        activate(id).catch((cause) => setNotice(toFailure(cause).message));

    return (
        <>
            {error && (
                <p role="alert" className="mb-4 text-destructive">
                    {error}
                </p>
            )}
            <ul className="divide-y border-y">
                {PROVIDERS.map((provider) => {
                    const { id } = provider;
                    const connected = isConnected(secrets, id);
                    const active = connected && settings.provider === id;
                    return (
                        <li key={id}>
                            <div className="flex min-h-14 items-center gap-3 py-2">
                                <ProviderLogo id={provider.logo} className="size-5 shrink-0" />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 font-medium">
                                        {provider.name}
                                        {active && <Badge variant="success">In use</Badge>}
                                    </div>
                                    <p className="truncate text-sm text-muted-foreground">
                                        {id === "chatgpt" && connected
                                            ? `Using ChatGPT plan · ${secrets.chatgpt?.email ?? "Signed in"}`
                                            : provider.about}
                                    </p>
                                </div>
                                {connected && !active && (
                                    <Button variant="outline" onClick={() => use(id)}>
                                        Use
                                    </Button>
                                )}
                                {connected && (
                                    <Button variant="ghost" onClick={() => disconnect(id)}>
                                        Disconnect
                                    </Button>
                                )}
                                {!connected && editing !== id && (
                                    <Button
                                        variant={id === "chatgpt" ? "default" : "outline"}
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
            {settings.provider && isConnected(secrets, settings.provider) && (
                <ModelSelect settings={settings} update={update} />
            )}
            {settings.provider === "chatgpt" && (
                <p className="mt-3 text-sm text-muted-foreground">
                    Summaries count towards your {providerOf("chatgpt").name} plan.{" "}
                    <a
                        href="https://chatgpt.com/settings/usage"
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary underline-offset-4 hover:underline"
                    >
                        Manage usage
                    </a>
                </p>
            )}
        </>
    );
}
