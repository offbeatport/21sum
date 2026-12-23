import { browser } from "wxt/browser";
import { SumError, apiError } from "./failure";
import { exclusive } from "./lock";
import { type ChatGptAccount, getSecrets, setKey, updateSecrets } from "./secrets";

const ISSUER = "https://auth.openai.com";
const AUTHORIZE_URL = `${ISSUER}/api/accounts/authorize`;
const TOKEN_URL = `${ISSUER}/api/accounts/oauth/token`;
const REVOKE_URL = `${ISSUER}/api/accounts/oauth/revoke`;
const JWKS_URL = `${ISSUER}/.well-known/jwks.json`;
const RESOURCE = "https://api.openai.com/v1";
const REGISTRATION_CLIENT = "dynamic_agent_client";
const PLAN_SCOPE = "chatgpt.tokens.use.direct";
const SCOPES = `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`;

export const CHATGPT_CALLBACK = "http://127.0.0.1:1455/auth/callback";
export const OPENROUTER_CALLBACK = "http://localhost:1455/openrouter/callback";

const CALLBACKS = { chatgpt: CHATGPT_CALLBACK, openrouter: OPENROUTER_CALLBACK };

export type Pending = {
    provider: "chatgpt" | "openrouter";
    verifier: string;
    state: string;
    nonce: string;
    clientId: string | null;
    subject: string | null;
    tabId: number;
    retried: boolean;
};

type TokenResponse = {
    access_token: string;
    refresh_token?: string;
    id_token?: string;
    expires_in: number;
    scope?: string;
};

function base64Url(bytes: Uint8Array): string {
    return btoa(String.fromCharCode(...bytes))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

const randomToken = () => base64Url(crypto.getRandomValues(new Uint8Array(32)));

export async function challengeFor(verifier: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    return base64Url(new Uint8Array(digest));
}

async function hostId(): Promise<string> {
    const saved = (await getSecrets()).hostId;
    if (saved) return saved;
    const created = `urn:uuid:${crypto.randomUUID()}`;
    await updateSecrets({ hostId: created });
    return created;
}

export async function chatGptUrl(
    pending: Omit<Pending, "tabId" | "retried">,
    host: string,
    saved: ChatGptAccount | undefined,
): Promise<string> {
    const params = new URLSearchParams({
        client_id: pending.clientId ?? REGISTRATION_CLIENT,
        ext_agent_host_id: host,
        response_type: "code",
        redirect_uri: CHATGPT_CALLBACK,
        scope: SCOPES,
        resource: RESOURCE,
        state: pending.state,
        nonce: pending.nonce,
        code_challenge_method: "S256",
        code_challenge: await challengeFor(pending.verifier),
    });
    if (!pending.clientId) params.set("agent_name_hint", "21sum");
    if (saved?.idToken) params.set("id_token_hint", saved.idToken);
    if (saved?.email) params.set("login_hint", saved.email);
    if (saved && saved.planEnabled === false) params.set("prompt", "consent");
    return `${AUTHORIZE_URL}?${params}`;
}

export async function startLogin(
    provider: Pending["provider"],
    retry?: { clientId: string; tabId: number },
): Promise<void> {
    const saved = provider === "chatgpt" ? (await getSecrets()).chatgpt : undefined;
    const draft = {
        provider,
        verifier: randomToken(),
        state: randomToken(),
        nonce: randomToken(),
        clientId: retry?.clientId ?? saved?.clientId ?? null,
        subject: saved?.subject ?? null,
        retried: retry !== undefined,
    };
    const url =
        provider === "chatgpt"
            ? await chatGptUrl(draft, await hostId(), saved)
            : `https://openrouter.ai/auth?${new URLSearchParams({
                  callback_url: `${OPENROUTER_CALLBACK}?state=${draft.state}`,
                  code_challenge: await challengeFor(draft.verifier),
                  code_challenge_method: "S256",
                  key_label: "21sum",
              })}`;
    const tabId = retry?.tabId ?? (await browser.tabs.create({ url: "about:blank" })).id;
    if (tabId === undefined) throw new SumError("other", "Could not open the sign-in page.");
    await browser.storage.session.set({ pending: { ...draft, tabId } });
    await browser.tabs.update(tabId, { url });
}

class RejectedCode extends Error {}

async function tokenRequest(params: Record<string, string>): Promise<TokenResponse> {
    const response = await fetch(TOKEN_URL, {
        method: "POST",
        body: new URLSearchParams({ ...params, resource: RESOURCE }),
    });
    if (!response.ok) {
        const body = await response.text();
        throw body.includes("invalid_grant") ? new RejectedCode() : apiError(response.status, body);
    }
    return response.json();
}

type Claims = { iss: string; aud: string | string[]; exp: number; nonce?: string; sub: string };

export function checkClaims(claims: Claims, clientId: string, nonce: string, now: number): void {
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    const valid =
        claims.iss === ISSUER &&
        audience.includes(clientId) &&
        claims.exp * 1000 > now &&
        claims.nonce === nonce &&
        typeof claims.sub === "string" &&
        claims.sub !== "";
    if (!valid)
        throw new SumError("auth", "ChatGPT returned a sign-in that could not be verified.");
}

async function verifyIdToken(token: string, clientId: string, nonce: string) {
    const [head = "", body = "", signature = ""] = token.split(".");
    const decode = (part: string) => JSON.parse(new TextDecoder().decode(fromBase64Url(part)));
    const { kid, alg } = decode(head);
    const { keys } = await (await fetch(JWKS_URL)).json();
    const jwk = keys.find((key: { kid: string }) => key.kid === kid);
    if (!kid || !jwk || alg !== "RS256") throw new SumError("auth", "Unknown ChatGPT signing key.");
    const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("jwk", jwk, algorithm, false, ["verify"]);
    const signed = new TextEncoder().encode(`${head}.${body}`);
    const genuine = await crypto.subtle.verify(algorithm, key, fromBase64Url(signature), signed);
    if (!genuine) throw new SumError("auth", "The ChatGPT sign-in signature is not valid.");
    const claims = decode(body) as Claims & { email?: string };
    checkClaims(claims, clientId, nonce, Date.now());
    return claims;
}

const allowsPlan = (scope: string | undefined) => (scope ?? "").split(" ").includes(PLAN_SCOPE);

async function revoke(clientId: string, refreshToken: string): Promise<boolean> {
    const response = await fetch(REVOKE_URL, {
        method: "POST",
        body: new URLSearchParams({
            token: refreshToken,
            token_type_hint: "refresh_token",
            client_id: clientId,
        }),
    }).catch(() => null);
    return Boolean(response?.ok);
}

async function finishChatGpt(pending: Pending, params: URLSearchParams): Promise<boolean> {
    const code = params.get("code");
    const returned = params.get("client_id");
    const clientId = pending.clientId ?? returned;
    if (!code || !clientId || clientId === REGISTRATION_CLIENT) {
        throw new SumError("auth", "ChatGPT did not finish the sign-in.");
    }
    if (returned && returned !== clientId) {
        throw new SumError("auth", "ChatGPT returned a different account.");
    }
    const tokens = await tokenRequest({
        grant_type: "authorization_code",
        client_id: clientId,
        code,
        code_verifier: pending.verifier,
        redirect_uri: CHATGPT_CALLBACK,
    }).catch((error) => {
        if (!(error instanceof RejectedCode)) throw error;
        if (pending.retried) {
            throw new SumError("auth", "ChatGPT did not accept the sign-in. Please try again.");
        }
        return startLogin("chatgpt", { clientId, tabId: pending.tabId });
    });
    if (!tokens) return false;
    if (!tokens.id_token) throw new SumError("auth", "ChatGPT did not confirm the account.");
    const claims = await verifyIdToken(tokens.id_token, clientId, pending.nonce);
    if (pending.subject && pending.subject !== claims.sub) {
        throw new SumError("auth", "ChatGPT returned a different account.");
    }
    const planEnabled = allowsPlan(tokens.scope);
    const identity = {
        clientId,
        subject: claims.sub,
        email: claims.email ?? null,
        idToken: tokens.id_token,
        planEnabled,
    };
    if (!planEnabled) {
        await updateSecrets({ chatgpt: identity });
        if (tokens.refresh_token) await revoke(clientId, tokens.refresh_token);
        throw new SumError(
            "auth",
            "Signed in, but plan use is off. Connect again and allow 21sum to use your plan.",
        );
    }
    await updateSecrets({
        chatgpt: {
            ...identity,
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token,
            expiresAt: Date.now() + tokens.expires_in * 1000,
        },
    });
    return true;
}

async function finishOpenRouter(pending: Pending, params: URLSearchParams): Promise<boolean> {
    const code = params.get("code");
    if (!code) throw new SumError("auth", "OpenRouter did not finish the sign-in.");
    const response = await fetch("https://openrouter.ai/api/v1/auth/keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            code,
            code_verifier: pending.verifier,
            code_challenge_method: "S256",
        }),
    });
    if (!response.ok) throw apiError(response.status, await response.text());
    const { key } = await response.json();
    if (typeof key !== "string" || !key) {
        throw new SumError("auth", "OpenRouter did not return a key.");
    }
    await setKey("openrouter", key);
    return true;
}

const usedStates = new Set<string>();

export async function claimLogin(url: string, tabId: number): Promise<Pending | null> {
    const stored = await browser.storage.session.get("pending");
    const pending = stored.pending as Pending | undefined;
    if (!pending || pending.tabId !== tabId) return null;
    if (!url.startsWith(`${CALLBACKS[pending.provider]}?`)) return null;
    if (new URL(url).searchParams.get("state") !== pending.state) return null;
    if (usedStates.has(pending.state)) return null;
    usedStates.add(pending.state);
    await browser.storage.session.remove("pending");
    return pending;
}

export async function finishLogin(
    pending: Pending,
    url: string,
): Promise<Pending["provider"] | null> {
    const params = new URL(url).searchParams;
    if (params.has("error")) throw new SumError("auth", "Sign-in was cancelled.");
    const finish = pending.provider === "chatgpt" ? finishChatGpt : finishOpenRouter;
    return (await finish(pending, params)) ? pending.provider : null;
}

const DEAD_SESSION =
    /invalid_grant|invalid_refresh_token|token_expired|refresh_token_(expired|invalidated|reused)/;

async function refresh(account: ChatGptAccount): Promise<string> {
    const response = await fetch(TOKEN_URL, {
        method: "POST",
        body: new URLSearchParams({
            grant_type: "refresh_token",
            client_id: account.clientId,
            refresh_token: account.refreshToken ?? "",
            resource: RESOURCE,
        }),
    });
    if (!response.ok) {
        const body = await response.text();
        if (!DEAD_SESSION.test(body)) throw apiError(response.status, body);
        await forgetSession(account);
        throw new SumError("auth", "Your ChatGPT session ended. Connect it again.");
    }
    const tokens: TokenResponse = await response.json();
    if (tokens.scope && !allowsPlan(tokens.scope)) {
        await forgetSession(account);
        throw new SumError("auth", "Plan use is off for 21sum. Connect ChatGPT again.");
    }
    await updateSecrets({
        chatgpt: {
            ...account,
            accessToken: tokens.access_token,
            refreshToken: tokens.refresh_token ?? account.refreshToken,
            idToken: tokens.id_token ?? account.idToken,
            expiresAt: Date.now() + tokens.expires_in * 1000,
        },
    });
    return tokens.access_token;
}

async function currentToken(): Promise<string> {
    const account = (await getSecrets()).chatgpt;
    if (!account?.refreshToken || !account.planEnabled)
        throw new SumError("connect", "Connect ChatGPT first.");
    if (account.accessToken && (account.expiresAt ?? 0) > Date.now() + 90_000) {
        return account.accessToken;
    }
    return refresh(account);
}

export function chatGptToken(): Promise<string> {
    return exclusive("chatgpt-session", currentToken);
}

async function forgetSession({ clientId, subject, email }: ChatGptAccount): Promise<void> {
    await updateSecrets({ chatgpt: { clientId, subject, email } });
}

export function signOutChatGpt(): Promise<boolean> {
    return exclusive("chatgpt-session", async () => {
        const account = (await getSecrets()).chatgpt;
        if (!account) return true;
        const { clientId, refreshToken } = account;
        const revoked = !refreshToken || (await revoke(clientId, refreshToken));
        await forgetSession(account);
        return revoked;
    });
}

export const forgetChatGpt = (): Promise<void> => updateSecrets({ chatgpt: undefined });
