<div align="center">

# ChatGPT Wrapped

**把一年的 Codex 对话画成十二座山。**

[English](README.md)  ·  [简体中文](README.zh-CN.md)

[**下载 Skill**](chatgpt-year-in-review.zip?raw=true)　·　[**用模拟数据体验**](#sample)　·　[**查看 JSON 模板**](chatgpt-year-in-review/assets/report.template.json)

</div>

![由彩色粒子绘制的年度山脉，十二个月份分别标在山峰和谷地上](docs/images/zh-hero.png)

哪一个月，你和 Codex 聊得最多？哪些问题，让你隔天还想打开同一个窗口？**ChatGPT Year in Review** 从本机保留的 Codex 记录中寻找线索，用你平时最常用的语言，做一份能亲手探索的年报，最后给你写一封信。

文档配图全部使用[模拟数据](examples/synthetic-input.json)。你可以[在本机生成示例](#sample)，无需读取个人记录。

## 生成自己的年报

1. 下载 [chatgpt-year-in-review.zip](chatgpt-year-in-review.zip?raw=true)，在保存了 Codex 历史的那台电脑上，打开 ChatGPT 桌面端的本地任务。
2. 把 ZIP 拖进对话框，发送下面这段话。如果客户端无法解压附件，先在本地解压，再让助手读取包含 `SKILL.md` 的文件夹。
3. 助手会用你常用的语言询问交付方式。选择 **本地预览** 或 **发布到仅自己可见的 Sites**。两种方式都会保留可独立打开的 HTML。

> 请使用附件里的 ChatGPT Year in Review Skill，根据我本机的 Codex 会话生成年度回顾。用我平时最常用的语言，告诉我这一年有哪些变化，最后给我写一封坦诚的信。

你也可以指定年份、时区或语言。如果想长期使用，可以把解压后的 `chatgpt-year-in-review` 文件夹放进 `~/.agents/skills/`，之后输入 `$chatgpt-year-in-review` 调用。详见 [OpenAI 本地 Skill 指南](https://learn.chatgpt.com/docs/build-skills)。

运行需要本机文件访问权限，以及支持 Zstandard 的 Node.js 环境，推荐 Node 24。无需安装 npm 依赖，也无需额外配置 API 密钥。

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

点击右上角的分享图标，从**月度山脉、模型圆环、时段钟盘、月度波形**中选一款。四款沿用年报的黑底和彩色粒子，可导出 16:9、1:1、4:5 或 9:16 的 PNG。

你可以复制图片、准备 X 发帖草稿，或使用设备的系统分享菜单。如果菜单里有 Instagram，可以直接选它。设备不支持时，下载海报后手动添加即可。是否发出由你决定。

## 数据与隐私

脚本只读取 `CODEX_HOME` 下的 `sessions/` 和 `archived_sessions/`，默认目录为 `~/.codex`。支持 JSONL 和 JSONL.ZST 压缩归档，跳过已识别的后台会话和重复用量快照。统计仅覆盖本机保留的 Codex 记录，不能代表整个 ChatGPT 账户、账单或工作时长。

| 文件 | 内容 | 处理方式 |
|---|---|---|
| 会话日志 | 本机原始记录 | 由本地脚本读取，请勿上传。 |
| `report.json` | 统计序列、模型名、本地化文案、解读与信件 | 私人工作文件。助手根据汇总摘要撰写内容。 |
| `index.html` | 含逐日记录和私人来信的完整交互年报 | 可以离线打开。只有你明确选择发布时，才把这份报告交给 Sites。 |
| PNG | 年度汇总和所选图形 | 分享前请先预览。图片不含信件、模型名称、项目路径或私人站点链接。 |

本地预览不会把报告发布到 Sites。撰写解读时，当前对话模型仍会处理汇总摘要。如果 Sites 不可用，HTML 依然可以使用。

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
