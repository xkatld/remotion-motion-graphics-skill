---
name: "motion-graphics"
description: "在制作 Remotion 动态图形视频时启用，负责需求确认、缓存化官方素材调研、参考预检、候选取证与独立视觉评审放行（Remotion / motion graphics / video workflow）。"
---

# AI 动态图形视频总控规范

主协同技能为 `cinematic-camera`；若当前环境已安装 `remotion-best-practices` 可一并参考，未安装时不阻塞执行。本技能负责需求确认、素材调研、真实资产校验、参考机制选择、视觉质量约束与最终交付放行。

## 强制执行契约

每次构建必须通过 `scripts/promptible-gate.mjs` 门禁脚本校验。

按当前运行工具的技能目录优先级定位 `<skill-dir>`：

- 共享标准目录（Gemini 反重力工具与 Pi 通用 Agent 工具）：`.agents/skills/motion-graphics/`
- Pi 项目级或全局目录：`.pi/skills/motion-graphics/` 或 `~/.pi/agent/skills/motion-graphics/`
- Gemini 反重力全局目录：`~/.gemini/config/skills/motion-graphics/`
- 旧版兼容目录：`.claude/skills/motion-graphics/`

在脚本输出 `BUILD AUTHORIZED` 之前禁止编写合成视频代码；在脚本输出 `DELIVERY AUTHORIZED` 之前禁止交付成片。任一命令失败即硬性中止。

## 阶段 1：精简需求确认

仅向用户询问尚未明确的选项：

1. 画幅比例：**4:3 半屏插画（1440×1080）** 或 **9:16 竖屏全屏（1080×1920）**；仅当用户明确要求时使用 16:9（1920×1080）。
2. 底色风格：**warm light（暖白浅色）**、**clean dark（纯净暗色）**、**light grid（浅色网格）** 或 **dark grid（暗色网格）**。
3. 文案节拍、时长、涉及产品、已核实数据声明与用户自带素材。

严禁静默默认暗色背景。若用户将底色选择权交由助手决定，统一采用 `warm-light`。

## 阶段 2：调研与真实素材

先阅读 `references/research-and-assets.md` 与 `references/logo-library.md`。

在构思视觉方案前先运行最小化的有效调研流程：

- 用户提供的素材具有最高权威性，原样使用，严禁重绘或替换。
- 常见产品优先从 `assets/logos/` 复制内置标识到目标工程并保留出处记录。
- 若内置库缺失，仅查阅 1 至 3 个权威页面：官方品牌规范或官网首页、官方文档或产品页、可靠矢量图标库。
- 优先使用透明 SVG。严禁使用标识截图、搜索缩略图、带棋盘格或灰底的假透明图、非官方临摹图或远程外链图片。
- 涉及仪表盘或产品界面时，必须取得真实截图、录屏或公开官方文档截图；若无真实界面则直接询问用户，禁止自行捏造。
- 只调研与当前节拍相关的可见结构、术语、品牌色以及动作或状态变化，禁止编造未证实的指标、隐私信息或宣传语。
- 调研文件与资产缓存于 `.promptible/research/`。当产品、来源、素材哈希与参考机制均未改变时直接命中 `RESEARCH CACHE HIT` 复用缓存。

仅选择当前节拍所需的视觉模式：`logo-system`、`product-ui`、`terminal`、`editorial` 或 `abstract`。不要把新闻卡片、仪表盘、终端或复杂运镜强塞进每一条视频。

按以下标题编写 `.promptible/research-brief.md`（支持中文或英文标题）：

```markdown
## 产品或概念
## 权威来源
## 真实视觉语言
## 最接近的已核准机制
## 动效方案
## 规避项
```

随后执行命令：

```bash
node <skill-dir>/scripts/promptible-gate.mjs research \
  --project . \
  --research-mode authentic \
  --visual-mode product-ui \
  --product "Slack" \
  --reference kickbacks-same-run-editor \
  --brief .promptible/research-brief.md \
  --source https://slack.com/ \
  --logo public/research/slack.svg \
  --surface public/research/slack-dashboard.png
```

若为不涉及具体产品的抽象概念视频，使用 `--research-mode abstract --visual-mode abstract`；仍须编写简报并做参考机制比对，但可跳过网页与商标抓取。

## 阶段 3：参考机制预检

阅读 `references/approved-references.md`。按叙事机制而非颜色来选择参考。若新构思更贴合当前文案则允许采用，但必须明确说明其如何从最接近的已核准机制继承镜头语法、比例尺度、克制原则与因果动效，最多组合两种机制。

执行初始化命令：

```bash
node <skill-dir>/scripts/promptible-gate.mjs init \
  --project . \
  --research .promptible/research-manifest.json \
  --format 9:16 \
  --background warm-light \
  --claim-source user \
  --beat "当前画面要表达的精确视觉动作" \
  --duration 6
```

`init` 会重新校验调研文件与素材，按 SHA-256 核对内置参考 MP4 与联系表，并生成 `.promptible/render-brief.json`。

查看内置参考联系表图片（`.jpg`）与抽取帧，若当前工具支持视频直读则同步查看 MP4，并结合调研证据按以下标题编写 `.promptible/reference-observations.md`（支持中文或英文标题）：

```markdown
## 构图
## 镜头
## 品牌识别
## 调研匹配
## 反模式规避
```

随后执行检查命令：

```bash
node <skill-dir>/scripts/promptible-gate.mjs inspect \
  --project . \
  --observations .promptible/reference-observations.md
```

仅当脚本输出 `BUILD AUTHORIZED` 后才允许进入代码实现。

## 阶段 4：场景构建

结合调研得到的品牌视觉与选定参考的因果机制实现画面，力求首版即达到成品水准，而不是先交一个模板半成品再等用户反复纠正。

强制规范：

- 零霓虹、零发光、零泛光、零高光边缘、零彩色投影、零渐变光斑或背景光晕、零青紫渐变、零玻璃拟态、零赛博朋克光效、零 AI 模板感堆砌。
- 禁止小票、发票、档案袋、写字板、悬浮卡片、条形码、橡皮图章、证书、定价卡、假仪表盘或互不关联的卡片网格。
- 仅当调研获取了权威产品证据时才鼓励还原真实仪表盘，忠实再现可见结构，禁止编造指标、宣称、按钮或产品状态。
- 禁止编造界面、标识、价格、排名、互动量、编号或证明。
- 禁止复述旁白解说词。允许出现真实数据、产品界面、命令、代码、文件名与简短结构标签。
- 动效必须揭示因果关系、规模变化、替代关系、路径导航或状态切换；若商标切换或真实界面操作本身已足够清晰，动效应当克制。
- 单纯把一个静态物体放中间、列表逐行弹出再加慢速拉近，不算合格的电影感实现。
- 使用更少、尺寸更大的核心视觉主体，保持当前动作居中、完整可见且在目标端清晰可读。
- 暗色场景必须由用户明确选用。暗色是指中性炭黑底色搭配扁平点缀，绝非发光面板。

构思前先阅读 `references/rejected-patterns.md`。

## 阶段 5：候选产物取证

完成渲染后，生成三帧横向联系表与 `ffprobe` 元数据 JSON。以 6 秒视频为例：

```bash
mkdir -p .promptible
ffmpeg -y -hide_banner -loglevel error -i out/candidate.mp4 \
  -vf "fps=3/6,scale=480:-1,tile=3x1:padding=12:margin=12:color=white" \
  -frames:v 1 .promptible/candidate-contact-sheet.jpg
ffprobe -v error -select_streams v:0 \
  -show_entries stream=width,height:format=duration -of json \
  out/candidate.mp4 > .promptible/candidate-probe.json
```

随后执行候选登记命令：

```bash
node <skill-dir>/scripts/promptible-gate.mjs candidate \
  --project . \
  --render out/candidate.mp4 \
  --contact-sheet .promptible/candidate-contact-sheet.jpg \
  --probe .promptible/candidate-probe.json
```

## 阶段 6：独立视觉评审

制作者不得自评自己的作品。必须在隔离的洁净上下文中启动评审，传入以下资料：

- `references/visual-critic.md`
- 调研简报、清单与真实素材
- 选定参考的联系表（评审环境支持视频直读时附带参考 MP4）
- 候选联系表（必要时附带关键帧截图，支持视频直读时附带候选 MP4）
- `.promptible/render-brief.json`

按当前 Agent 运行能力执行隔离评审：

- **具备原生子代理能力的工具**（如 Gemini 反重力工具 `invoke_subagent`）：拉起独立子代理并传入上述证据文件路径。
- **无原生子代理能力的单会话工具**（如默认 Pi Agent 环境）：严禁在当前制作上下文自评，可通过独立非交互 CLI 进程（如新会话执行 `pi -p`）完成评审，或中止并列出证据路径等待外部独立会话输出 `.promptible/critic.json`。

评审员须查看真实画面并仅输出符合 `templates/critic-output.example.json` 结构的 JSON。若无法执行独立评审则立即停下，严禁自行放行。

## 阶段 7：交付放行门禁

```bash
node <skill-dir>/scripts/promptible-gate.mjs qa \
  --project . \
  --critic .promptible/critic.json
```

若出现硬性失败项、任一评分低于 8 分、平均分低于 8.5 分、调研或证据被篡改缺失、或非独立评审，门禁均会拒绝通过。持续修改直至输出 `DELIVERY AUTHORIZED`。

## 技术与交付规范

- 所有动画必须使用 `useCurrentFrame()`、`spring()` 与 `interpolate()` 驱动，禁止 CSS 动画。
- 适合运镜时采用停留、移动、再停留的节奏，确保动作在停留阶段完整发生。
- 片尾必须保留稳定的静止帧以便剪辑师裁切。
- 交付前执行 `tsc` 类型检查或最小范围的构建校验。
- 仅在门禁放行后交付 MP4 成片，并附带精确分辨率、时长、渲染命令与剪辑落点说明。
