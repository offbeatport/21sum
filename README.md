# 21sum

Understand long threads fast. Open a Reddit post or Hacker News thread and see who is saying what, with every
point linked to the comment it came from.

- **Your own AI account.** ChatGPT plan, OpenRouter login, or an API key for Claude, Gemini, Grok or OpenAI.
- **Ask.** Keep asking about the thread below its summary. Each question sends the thread again.
- **What's new.** Come back later and only the new comments are summarised.
- **Follow.** The toolbar badge shows followed threads with new replies. Your own posts are followed for you.
- **Any page.** Press the toolbar icon or `Alt+Shift+S` (`Option+Shift+S` on a Mac; change it under **When to run**), or pick the sites where it opens by itself.
  None are on to start with.

## Install

```sh
pnpm install
pnpm build:all
```

| Browser | Load |
|---|---|
| Chrome, Edge, Brave, Opera, Arc | `chrome://extensions` → Developer mode → Load unpacked → `.output/chrome-mv3` |
| Firefox 140+ | `about:debugging` → This Firefox → Load Temporary Add-on → `.output/firefox-mv3/manifest.json` |
| Safari | `xcrun safari-web-extension-converter .output/safari-mv3`, then run it from Xcode |

## Develop

```sh
pnpm dev
pnpm check
pnpm test:e2e
```

## Privacy

There is no 21sum server. Page text goes from your browser to the AI provider you chose, and nowhere else.
Settings, sign-ins and summaries stay in the extension's local storage, which web pages can't read but which is
not encrypted. Checking followed threads asks Reddit and Hacker News directly.

## License

MIT
