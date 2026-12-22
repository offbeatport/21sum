# 21sum

Browser extension (WXT, MV3, React 19, obp-ui). No server.

## Layout

- `src/entrypoints/background.ts`: when to run, sign-in callback, follow checks. `src/lib/session.ts`: one panel's work.
- `src/entrypoints/page.ts`: injected on demand; reads the page and mounts the panel. No React, no secrets.
- `src/entrypoints/panel`: the summary, an extension page in an iframe, so site CSS and scripts can't reach it.
- `src/entrypoints/options`: settings.
- `src/lib/extract`: one reader per site; `forum.ts` reads most discussion sites from a selector table. `src/lib/sites.ts`: suggested sites and which of their pages count. `src/lib/prompt.ts`: comment selection, token budget, citations.

## Rules

- ChatGPT plan use follows OpenAI's open-source route (developers.openai.com/siwc/token-sharing-open-source) and
  requires this app to stay open source. Only `api.openai.com/v1/responses`; never `backend-api`.
- Claude, Gemini and Grok subscriptions are not offered: use keys or OpenRouter. Anthropic forbids it outright.
- Page text is untrusted: the summary renderer never outputs links or images.
- Tokens: no call without a cache check, a read limit and an abort when the panel closes. Follow checks use no AI.

## Portfolio deviations

- WXT instead of TanStack Start; no database, better-auth, obp-base or Coolify. No analytics.
- `src/app.css` repeats the body font size unlayered: Chrome injects `font-size: 75%` into extension pages.
