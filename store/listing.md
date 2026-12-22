# Store listing

**Name:** 21sum: Reddit & Hacker News summaries

**Summary (132 characters at most):** Understand long threads fast. Get the main point, see who said it, and ask questions, using your own AI account.

**Category:** Productivity (Chrome), Social & Communication (Firefox)

**Support email:** hello@21sum.com

**Privacy policy:** https://github.com/offbeatport/21sum/blob/main/PRIVACY.md

## Description

Open a long Reddit post or Hacker News thread and 21sum gives you the point in one sentence and a few short bullets.

- See the source. Every point links to the comment it came from.
- Ask more. "Where do people disagree?" Keep asking in the same panel.
- Come back later. See only what is new since your last visit.
- Follow threads. Get a badge when there are new replies, including on your own posts.
- Read anywhere. Press the icon or a shortcut on any page, or pick sites where it opens by itself.
- Make it yours. Choose the style, length, language, position and text size.

You need your own AI account: a ChatGPT plan, OpenRouter, or an API key for Claude, Gemini, Grok or OpenAI. Summaries
count towards that account's usage or cost.

There is no 21sum server and no tracking. Page text goes only to the AI provider you connect. The code is open source.

21sum is independent and not affiliated with Reddit, Y Combinator, OpenAI or any other company named here.

## Single purpose

Summarise the web page or discussion the user is reading, and answer questions about it.

## Permission reasons

| Permission | Reason |
|---|---|
| `storage` | Keeps settings, the connected account, recent summaries and followed threads in the browser. |
| `scripting` | Reads the page's text and shows the summary panel on it. |
| `activeTab` | Summarises the current page when the user presses the toolbar icon or shortcut. |
| `alarms` | Checks followed threads for new replies about every 30 minutes. |
| `webNavigation` | Catches the return address at the end of the ChatGPT or OpenRouter sign-in. It is used for nothing else. |
| Reddit, Hacker News | Reads long threads in full and checks followed threads for replies. |
| `api.openai.com`, `auth.openai.com` | Signs in to ChatGPT and gets the summaries. |
| All sites (optional) | Asked for one site at a time, when the user adds that site or connects another AI provider. |

No remote code is used.

## Data disclosure

Website content, authentication information (sign-ins and keys, stored locally and sent only to their provider), and
personal communications where the page contains them. Not sold, not used for unrelated purposes, not used for credit.

## Notes for reviewers

An AI account is needed to see a summary. Connect one under Account, then open a Hacker News
thread and press the toolbar icon. Build with
`pnpm install` and `pnpm zip`.
