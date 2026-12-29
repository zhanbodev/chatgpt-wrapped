<div align="center">

# ChatGPT Wrapped

**把一年的 Codex 对话画成十二座山。**

[English](README.md)  ·  [简体中文](README.zh-CN.md)

[**下载 Skill**](chatgpt-year-in-review.zip?raw=true)　·　[**用模拟数据体验**](#sample)　·　[**查看 JSON 模板**](chatgpt-year-in-review/assets/report.template.json)

</div>

![由彩色粒子绘制的年度山脉，十二个月份分别标在山峰和谷地上](docs/images/zh-hero.png)

哪一个月，你和 Codex 聊得最多？哪些问题，让你隔天还想打开同一个窗口？**ChatGPT Year in Review** 从本机保留的 Codex 记录中寻找线索，用你平时最常用的语言，做一份能亲手探索的年报，最后给你写一封信。

写信时，助手会从一年中不同阶段的对话里寻找联系。年初问过的一个问题，或许能在几个月后你改主意的那一刻找到答案。可用记忆和历史对话取决于当前环境，图表只统计本机 Codex 记录。

文档配图全部使用[模拟数据](examples/synthetic-input.json)。你可以[在本机生成示例](#sample)，无需读取个人记录。

## 两步生成年度回顾

单次使用无需安装 Skill，也不用手动解压。

1. 在有 Codex 使用记录的电脑上，打开 **ChatGPT App（Work / Codex）** 或 **Codex CLI**。
2. [下载 Skill 压缩包](chatgpt-year-in-review.zip?raw=true)，直接拖进 ChatGPT 输入框（Codex CLI 请粘贴文件路径）。在同一条消息里输入下面这句话，点击 **发送** 或按回车。

```text
用这个 Skill 生成我的年度回顾。
```

如果只想根据汇总数据生成，可以补一句「不用记忆和聊天片段」。导出 ChatGPT 记录是可选项。当前环境无法查阅早期对话时，你也可以指定导出的对话 JSON，供助手写作时参考。

## 探索这一年

| 看看哪个模型用量最高 | 读一封写给你的信 |
|---|---|
| ![悬停粒子圆环，查看对应模型的用量和占比](docs/images/zh-models.png) | ![白色粒子标志和右侧可独立滚动的信件正文](docs/images/zh-letter.png) |
| 移动鼠标或点选列表，圆环与模型排名会一起高亮。 | 翻到最后一页，右侧正文可以自由上下滚动。 |

- **月度山脉**　拖动旋转，双击或双指缩放。点选月份查看数字。峰高按用量的立方根缩放，让小月份也能看清。
- **活跃轨迹**　点开具体日期，看看最长连续活跃记录，以及你有多少次隔天回到同一段对话。
- **提问时段与话题**　沿钟盘查看每小时的消息量，在时间轴上对比各季度的关注点。没有记录的时段会留空，一条消息可能命中多个话题。
- **翻页方式**　滚轮或滑动一次推进一页，也可以按方向键或拖动右侧刻度。页面会遵循系统的减少动态效果设置。

## 分享一张海报

![分享面板展示月度山脉、模型圆环、时段钟盘和月度波形四种海报](docs/images/zh-sharing.png)

**月度山脉**把全年总量和山脊的起伏放在一起。**模型圆环**突出用量第一的模型，列出前三名的名称、Token 用量和全年占比。**时段钟盘**标出提问高峰，比较一天中四个时段的消息数。**月度波形**展示十二个月的 Token 用量和各季度汇总。

点击右上角的分享图标，选好样式后点图可放大预览。支持导出 16:9、1:1、4:5 或 9:16 的 PNG。

你可以复制图片、准备 X 发帖草稿，或使用设备的系统分享菜单。如果菜单里有 Instagram，可以直接选它。设备不支持时，下载海报后手动添加即可。是否发出由你决定。

## 数据与隐私

脚本只读取 `CODEX_HOME` 下的 `sessions/` 和 `archived_sessions/`，默认目录为 `~/.codex`。支持 JSONL 和 JSONL.ZST 压缩归档，跳过已识别的后台会话和重复用量快照。统计仅覆盖本机保留的 Codex 记录，不能代表整个 ChatGPT 账户、账单或工作时长。

| 文件 | 内容 | 处理方式 |
|---|---|---|
| 会话日志 | 本机原始记录 | 由本地脚本读取，请勿上传。 |
| 写作素材 | 少量用户发言，以及当前环境允许访问的相关记忆和历史对话 | 在当前模型会话中处理。脚本不会把对话摘录写进年报文件。 |
| `report.json` | 统计序列、模型名、本地化文案、解读与信件 | 私人工作文件。解读和来信可能提到你的个人经历。 |
| `index.html` | 含逐日记录和私人来信的完整交互年报 | 可以离线打开。只有你明确选择发布时，才把这份报告交给 Sites。 |
| PNG | 年度汇总和所选图形 | 只有**模型圆环**会显示模型名。四款均不含信件、项目路径或私人站点链接。 |

个性化模式使用 `analyze.mjs --with-context`，会把不同月份的少量发言经过筛选后交给当前模型。自动筛选无法识别所有敏感内容。单独运行 `analyze.mjs` 只会返回统计结果。本地预览不会把报告发布到 Sites，决定发布前请先看过解读和信件。

<a id="sample"></a>

## 用模拟数据体验

在 ChatGPT 本地任务中打开项目文件夹，发送下面这段话。

> 将 `examples/synthetic-input.json` 复制到新临时目录并命名为 `report.json`，用项目自带的渲染脚本生成本地预览。跳过会话扫描，不发布。

也可以在项目根目录下使用 Node 24 运行以下命令，再用浏览器打开输出的 HTML 路径。

```sh
skill="$PWD/chatgpt-year-in-review"
work="$(mktemp -d)"
cp examples/synthetic-input.json "$work/report.json"
(cd "$work" && node "$skill/scripts/render.mjs")
printf '%s\n' "$work/index.html"
node --test test/*.test.mjs
```

[英文 Skill 说明](chatgpt-year-in-review/SKILL.md) 描述了从本机统计到交付的完整流程。语言、关键词、解读、信件和自动生成的统计数据集中在[一份 JSON 模板](chatgpt-year-in-review/assets/report.template.json)中。页面、图表与交互来自随包提供的 HTML、CSS 和 JavaScript。请勿把真实年报或日志提交到仓库。

## 开源许可

[MIT License](LICENSE) · © 2026 Zhanbo Liang · [GitHub 仓库](https://github.com/zhanbodev/chatgpt-wrapped)

本项目由社区独立开发，与 OpenAI 无隶属关系。第三方名称和标志归各自权利人所有，代码许可不授予商标使用权。详见 [OpenAI 品牌指南](https://openai.com/brand/)。
