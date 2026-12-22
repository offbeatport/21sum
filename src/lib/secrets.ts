import { browser } from "wxt/browser";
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

export async function updateSecrets(patch: Partial<Secrets>): Promise<void> {
    await browser.storage.local.set({ secrets: { ...(await getSecrets()), ...patch } });
}

export async function setKey(provider: ProviderId, key: string | undefined): Promise<void> {
    const keys = { ...(await getSecrets()).keys };
    if (key) keys[provider] = key;
    else delete keys[provider];
    await updateSecrets({ keys });
}

export function isConnected(secrets: Secrets, provider: ProviderId): boolean {
    if (provider === "chatgpt") {
        return Boolean(secrets.chatgpt?.refreshToken && secrets.chatgpt.planEnabled);
    }
    return Boolean(secrets.keys?.[provider]);
}
