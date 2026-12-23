import { browser } from "wxt/browser";
import { exclusive } from "./lock";
import type { ProviderId } from "./settings";

export type ChatGptAccount = {
    clientId: string;
    subject: string;
    email: string | null;
    idToken?: string;
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    planEnabled?: boolean;
};

export type Secrets = {
    hostId?: string;
    chatgpt?: ChatGptAccount;
    keys?: Partial<Record<ProviderId, string>>;
};

export async function getSecrets(): Promise<Secrets> {
    const { secrets } = await browser.storage.local.get("secrets");
    return (secrets as Secrets | undefined) ?? {};
}

function change(patch: (secrets: Secrets) => Partial<Secrets>): Promise<void> {
    return exclusive("secrets", async () => {
        const secrets = await getSecrets();
        await browser.storage.local.set({ secrets: { ...secrets, ...patch(secrets) } });
    });
}

export const updateSecrets = (patch: Partial<Secrets>): Promise<void> => change(() => patch);

export function setKey(provider: ProviderId, key: string | undefined): Promise<void> {
    return change((secrets) => {
        const keys = { ...secrets.keys };
        if (key) keys[provider] = key;
        else delete keys[provider];
        return { keys };
    });
}

export function isConnected(secrets: Secrets, provider: ProviderId): boolean {
    if (provider === "chatgpt") {
        return Boolean(secrets.chatgpt?.refreshToken && secrets.chatgpt.planEnabled);
    }
    return Boolean(secrets.keys?.[provider]);
}
