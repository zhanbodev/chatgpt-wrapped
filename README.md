<div align="center">

# ChatGPT Wrapped

**A year of local Codex conversations, drawn one month at a time.**

[English](README.md)  ·  [简体中文](README.zh-CN.md)

[**Download the Skill**](chatgpt-year-in-review.zip?raw=true)　·　[**Preview with sample data**](#sample)　·　[**Explore the template**](chatgpt-year-in-review/assets/report.template.json)

</div>

![A dark interactive landscape of colored particles with a summit for each month of Codex usage](docs/images/en-hero.png)

What changed between your busiest month and your quietest one? Which conversations were worth opening again the next day? **ChatGPT Year in Review** turns the Codex records on your computer into an interactive report and a personal letter in the language you usually use.

For the letter, the assistant looks for details across the year. It can connect an early question to a choice you made months later, using relevant memories and past conversations available in the current environment. Only local Codex records count toward the charts.

The screenshots use [synthetic data](examples/synthetic-input.json). You can [render the demo locally](#sample) without reading any personal records.

## Get started in two steps

You can use the Skill directly from the ZIP without installing it.

1. On the computer with your Codex history, open the **ChatGPT app (Work or Codex)** or **Codex CLI**.
2. [Download the Skill ZIP](chatgpt-year-in-review.zip?raw=true). Drag it into the ChatGPT message box or paste its path in Codex CLI. Add the prompt below and click **Send** or press **Enter**.

```text
Use this Skill to create my year in review.
```

For a review based on aggregate statistics alone, add “Skip memories and conversation excerpts.” A ChatGPT export is optional. If you choose to supply conversation JSON, the assistant can use it for the writing even when the app cannot retrieve older chats.

## Explore the year

| Find your most-used model | Read the closing letter |
|---|---|
| ![A particle ring showing model shares alongside a ranked usage table](docs/images/en-models.png) | ![White particle logo next to a continuous, independently scrollable letter](docs/images/en-letter.png) |
| Hover over a segment or tap a row to see its share of your tokens. | The final page leaves the charts behind. Scroll the letter at your own pace. |

- **Landscape** — Drag to rotate, pinch or double-click to zoom, and select a month to see its totals. The peaks use a cube-root scale to keep smaller months visible.
- **Activity** — Explore individual dates, the longest streak and how often you returned to a conversation on another day.
- **Rhythm and topics** — Inspect hourly patterns and compare topic frequencies across quarters. A gap marks missing records. Keyword matches can overlap.
- **Navigation** — Scroll or swipe one scene at a time. Use the arrow keys or drag the tick marks on the right to skip ahead. The report respects reduced motion.

## Share a poster

![Poster preview and four dark, data-driven designs in the share panel](docs/images/en-sharing.png)

**Terrain** pairs your yearly totals with an uninterrupted skyline. **Models** highlights the leader and ranks up to three models by token count and share of the year. **Hours** shows your peak hour and message counts by time of day. **Monthly** compares twelve months of token usage and the four quarterly totals.

Click the preview to enlarge it. Export a PNG in 16:9, 1:1, 4:5 or 9:16.

The share panel can copy an image, prepare an X draft, or hand the PNG to your device’s share sheet. Instagram must be available as a share target to receive the file directly. Otherwise, download the PNG and attach it yourself. You decide when to post.

## What stays private

The scanner reads `sessions/` and `archived_sessions/` under `CODEX_HOME`, normally `~/.codex`. It supports plain JSONL and compressed JSONL.ZST. It skips identified background threads and repeated usage snapshots. It does not measure your entire ChatGPT account, billing or hours worked.

| Artifact | Contents | Handling |
|---|---|---|
| Session logs | Original local records | Read by the local scanner. Do not upload them. |
| Writing context | Short samples of user messages, plus relevant history and memories the host makes available | Processed in the current model session. The scripts keep excerpts out of the report files. |
| `report.json` | Aggregate series, model names, localized copy, observations and letter | Private working file. The prose may describe personal experiences. |
| `index.html` | Interactive report, daily activity and letter | Opens offline. Only this report goes to Sites if you explicitly choose private publishing. |
| PNG | Headline totals and your selected visualization | Only **Models** includes model names. All four omit the letter, project paths and private Site URL. |

The personalized workflow uses `analyze.mjs --with-context`. It prints a filtered sample from different months to the current model session. Filters cannot recognize every sensitive detail. Running `analyze.mjs` without this flag returns only statistics. Local preview keeps the report off Sites. Review the prose before choosing to publish.

<a id="sample"></a>

## Preview with sample data

Open the repository in a local ChatGPT task and ask it to render the sample.

> Copy `examples/synthetic-input.json` to `report.json` in a new temporary directory. Use the bundled renderer to preview it locally. Skip the session scan and publishing.

Or run the following from the repository root with Node 24. Open the printed HTML path in your browser.

```sh
skill="$PWD/chatgpt-year-in-review"
work="$(mktemp -d)"
cp examples/synthetic-input.json "$work/report.json"
(cd "$work" && node "$skill/scripts/render.mjs")
printf '%s\n' "$work/index.html"
node --test test/*.test.mjs
```

The [skill instructions](chatgpt-year-in-review/SKILL.md) describe the full workflow. [One JSON template](chatgpt-year-in-review/assets/report.template.json) holds the language, keywords, observations, letter and generated statistics. The bundled HTML, CSS and JavaScript own the visuals. Keep real reports and source logs out of commits.

## License

[MIT](LICENSE) · © 2026 Zhanbo Liang. [Source repository](https://github.com/zhanbodev/chatgpt-wrapped)

An independent project, unaffiliated with OpenAI. Third-party names and marks remain with their respective owners. The code license grants no trademark rights. See the [OpenAI brand guidelines](https://openai.com/brand/).
