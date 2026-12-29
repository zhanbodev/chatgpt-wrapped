<div align="center">

# ChatGPT Wrapped

**A year of local Codex conversations, drawn one month at a time.**

[English](README.md)  ·  [简体中文](README.zh-CN.md)

[**Download the Skill**](chatgpt-year-in-review.zip?raw=true)　·　[**Preview with sample data**](#sample)　·　[**Explore the template**](chatgpt-year-in-review/assets/report.template.json)

</div>

![A dark interactive landscape of colored particles with a summit for each month of Codex usage](docs/images/en-hero.png)

What changed between your busiest month and your quietest one? Which conversations were worth opening again the next day? **ChatGPT Year in Review** turns the Codex records on your computer into an interactive report and a personal letter in the language you usually use.

The screenshots use [synthetic data](examples/synthetic-input.json). You can [render the demo locally](#sample) without reading any personal records.

## Make your own

1. Download [chatgpt-year-in-review.zip](chatgpt-year-in-review.zip?raw=true). Use a local task in the ChatGPT desktop app on the computer that holds your Codex history.
2. Attach the ZIP and send the prompt below. If your client cannot unpack attachments, extract the ZIP and point the local task to the folder containing `SKILL.md`.
3. Choose **Local preview** or **Private Site** when asked. The assistant runs the scripts and returns a standalone HTML file.

> Use the attached ChatGPT Year in Review skill to build my annual report from local Codex sessions. Use the language I normally use. Tell me what changed over the year and write me a candid letter.

You can specify a year, time zone or language. For a reusable local installation, put the extracted `chatgpt-year-in-review` folder under `~/.agents/skills/` and invoke `$chatgpt-year-in-review`. See [OpenAI’s local skills guide](https://learn.chatgpt.com/docs/build-skills).

The skill needs access to local session files and a Node.js runtime with Zstandard support. Node 24 is recommended. There are no npm dependencies and no separate API key to configure.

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

Pick **Terrain**, **Models**, **Hours** or **Monthly**. All four use the report’s dark background and colored particles. Export a PNG in 16:9, 1:1, 4:5 or 9:16.

The share panel can copy an image, prepare an X draft, or hand the PNG to your device’s share sheet. Instagram must be available as a share target to receive the file directly. Otherwise, download the PNG and attach it yourself. You decide when to post.

## What stays private

The scanner reads `sessions/` and `archived_sessions/` under `CODEX_HOME`, normally `~/.codex`. It supports plain JSONL and compressed JSONL.ZST. It skips identified background threads and repeated usage snapshots. It does not measure your entire ChatGPT account, billing or hours worked.

| Artifact | Contents | Handling |
|---|---|---|
| Session logs | Original local records | Read by the local scanner. Do not upload them. |
| `report.json` | Aggregate series, model names, localized copy, observations and letter | Private working file. The assistant uses the aggregate digest to write the narrative. |
| `index.html` | Interactive report, daily activity and letter | Opens offline. Only this report goes to Sites if you explicitly choose private publishing. |
| PNG | Headline totals and your selected visualization | Review before sharing. It omits the letter, model names, project paths and private Site URL. |

Local preview keeps the report off Sites. The assistant still processes the summary in your current model session. If Sites is unavailable, you keep the HTML.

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
