<div align="center">

<img src="public/icon/128.png" alt="" width="72">

# 21sum

**A Chrome and Firefox extension that summarises web pages with ChatGPT, Claude, Gemini or Grok.**<br>
Sign in with your ChatGPT plan or OpenRouter, or use an API key for the others.

[Website](https://21sum.com) · [Install](#install) · [Privacy](PRIVACY.md) · [Report a problem](https://github.com/offbeatport/21sum/issues)

<picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/page-dark.png"><img src=".github/images/page-light.png" alt="A discussion with the 21sum card in the corner, showing its summary" width="100%"></picture>

</div>

## What it does

- **The point first.** The main takeaway in one sentence, then the key details.
- **Every point has a source.** In discussions, click a number to jump to the comment it came from.
- **Ask anything.** "Where do people disagree?" Keep asking in the same card.
- **Only what's new.** Come back to a thread later and just the new comments are summarised.
- **Follow threads.** On Reddit and Hacker News, the toolbar badge shows new replies, including on your own posts.
- **Out of the way.** It opens when you ask, or by itself on the sites you pick. None are on to start with.

<div align="center">

| The summary | Ask about it |
|:---:|:---:|
| <picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/summary-dark.png"><img src=".github/images/summary-light.png" alt="The 21sum card with a one-sentence summary and four key points" width="380"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset=".github/images/ask-dark.png"><img src=".github/images/ask-light.png" alt="The 21sum card answering the question: Where do people disagree?" width="380"></picture> |

<sub>The real extension on an invented thread.</sub>

</div>

## Supported AI

| Sign in | Or paste an API key |
|---|---|
| ChatGPT plan, OpenRouter | Claude, Gemini, Grok, OpenAI |

21sum is free. Claude, Gemini and Grok subscriptions can't be used, only API keys. Summaries count towards your plan,
or are billed by the provider whose key you use. The card shows the tokens each one used, and you choose how much of a
long thread it reads.

## Where it works

It reads discussions on **Reddit, Hacker News, Stack Overflow, Stack Exchange, Lobsters, Tildes, LessWrong** and **DEV**
comment by comment, and summarises articles and most other pages with text.

Press the toolbar icon or <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> (<kbd>Option</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> on
a Mac). You can change the shortcut in settings.

## Install

The Firefox and Chrome store versions are in review. Until then, build it yourself with Node 22 or later and pnpm:

```sh
git clone https://github.com/offbeatport/21sum.git
cd 21sum
pnpm install
pnpm build:all
```

| Browser | Load |
|---|---|
| Chrome, Edge, Brave, Opera, Arc | `chrome://extensions` → Developer mode → Load unpacked → `.output/chrome-mv3` |
| Firefox 140+ | `about:debugging` → This Firefox → Load Temporary Add-on → `.output/firefox-mv3/manifest.json` |
| Safari | `xcrun safari-web-extension-converter .output/safari-mv3`, then run it from Xcode |

Then open 21sum's settings and connect your AI account.

## Privacy

- **No 21sum server and no tracking.** Page text goes from your browser to the AI provider you chose. Loading long threads
  and checking followed ones asks Reddit and Hacker News (its official
  API is hosted by Google).
- **Stored in your browser.** Settings, sign-ins and summaries stay in the extension's storage. Web pages can't read it,
  but it is not encrypted.

Read the full [privacy policy](PRIVACY.md).

## Develop

```sh
pnpm dev          # Chrome with live reload
pnpm dev:firefox  # Firefox with live reload
pnpm check        # types, lint and unit tests
pnpm test:e2e     # browser tests
```

Built with [WXT](https://wxt.dev), React and TypeScript. Found a bug or a page it reads badly?
[Open an issue](https://github.com/offbeatport/21sum/issues).

## License

[MIT](LICENSE). 21sum is independent and not affiliated with Reddit, Y Combinator, OpenAI or any other company named here.
