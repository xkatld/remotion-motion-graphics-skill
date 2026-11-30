---
name: "motion-graphics"
description: "在制作 Remotion 短片或长视频解说工程时启用，负责需求确认、素材调研、自定义参考视频抽帧、VoiceCraft 配音与音画同步、门禁校验及独立或快速视觉评审（Remotion / motion graphics / VoiceCraft TTS / video workflow）。"
---

# AI 视频制作工作流总控规范

主协同技能为 `cinematic-camera`；若当前环境已安装 `remotion-best-practices` 可一并参考，未安装时不阻塞执行。本技能覆盖短片插播（2 至 15 秒）与带配音的多分镜长视频（最长 600 秒），统一通过 `scripts/workflow-gate.mjs` 与 `scripts/audio-sync.mjs` 完成全流程控制。

## 强制执行契约

每次构建必须通过 `scripts/workflow-gate.mjs` 门禁脚本校验。

按当前运行工具的技能目录优先级定位 `<skill-dir>`：

- 共享标准目录（Gemini 反重力工具与 Pi 通用 Agent 工具）：`.agents/skills/motion-graphics/`
- Pi 项目级或全局目录：`.pi/skills/motion-graphics/` 或 `~/.pi/agent/skills/motion-graphics/`
- Gemini 反重力全局目录：`~/.gemini/config/skills/motion-graphics/`
- 旧版兼容目录：`.claude/skills/motion-graphics/`

在脚本输出 `BUILD AUTHORIZED` 之前禁止编写合成视频代码；在脚本输出 `DELIVERY AUTHORIZED` 之前禁止交付成片。任一命令失败即硬性中止。

## 阶段 1：精简需求确认

仅向用户询问尚未明确的选项：

1. 画幅比例：**4:3（1440×1080）**、**9:16（1080×1920）** 或 **16:9（1920×1080）**，三者均为常规一等选项。
2. 底色风格：**warm-light（暖白浅色）**、**clean-dark（纯净暗色）**、**light-grid（浅色网格）**、**dark-grid（暗色网格）**，或用户指定的**定制插画配色**。
3. 制作类型与内容：短片插播或多分镜配音长视频、文案节拍、目标时长（2 至 600 秒）、是否需要 VoiceCraft 自动配音、涉及产品与用户自带素材。

严禁静默默认暗色背景。若用户将底色选择权交由助手决定，统一采用 `warm-light`。

## 阶段 2：调研与真实素材

先阅读 `references/research-and-assets.md` 与 `references/logo-library.md`。若为多分镜配音长视频或自带外部参考视频，同步阅读 `references/long-form-sync.md` 与 `references/voicecraft-tts.md`。若需先从参考视频反推可复用风格档案，或直接复用已反推出的 `style-profile.json`，联动 `style-reverse` 技能执行。

在构思视觉方案前先运行最小化的有效调研流程：

- 用户提供的素材（角色立绘、图标、产品截图、参考视频）具有最高权威性，原样使用，严禁重绘或替换。
- 常见产品优先从 `assets/logos/` 复制内置标识到目标工程并保留出处记录。
- 若内置库缺失，仅查阅 1 至 3 个权威页面：官方品牌规范或官网首页、官方文档或产品页、可靠矢量图标库。
- 优先使用透明 SVG。严禁使用标识截图、搜索缩略图、带棋盘格或灰底的假透明图、非官方临摹图或远程外链图片。
- 涉及仪表盘或产品界面时，必须取得真实截图、录屏或公开官方文档截图；若无真实界面则直接询问用户，禁止自行捏造。
- 调研文件与资产缓存于 `.hakimi-workflow/research/`。当产品、来源、素材哈希与参考机制均未改变时直接命中 `RESEARCH CACHE HIT` 复用缓存。

仅选择当前节拍所需的视觉模式：`logo-system`、`product-ui`、`terminal`、`editorial` 或 `abstract`。

按以下标题编写 `.hakimi-workflow/research-brief.md`（支持中文或英文标题）：

```markdown
## 产品或概念
## 权威来源
## 真实视觉语言
## 最接近的已核准机制
## 动效方案
## 规避项
```

随后执行命令（使用内置参考机制或 `--reference custom --reference-video <path>` 绑定外部参考视频）：

```bash
node <skill-dir>/scripts/workflow-gate.mjs research \
  --project . \
  --research-mode authentic \
  --visual-mode product-ui \
  --product "产品名" \
  --reference kickbacks-same-run-editor \
  --brief .hakimi-workflow/research-brief.md \
  --source https://example.com/ \
  --logo public/research/logo.svg \
  --surface public/research/ui.png
```

若使用用户提供的参考 MP4 或 `style-reverse` 反推出的风格档案：

```bash
node <skill-dir>/scripts/workflow-gate.mjs research \
  --project . \
  --research-mode abstract \
  --visual-mode abstract \
  --product "新视频主题" \
  --reference custom \
  --reference-video ref.mp4 \
  --style-profile .hakimi-workflow/styles/<style-id>/style-profile.json \
  --brief .hakimi-workflow/research-brief.md
```

## 阶段 3：参考机制预检

阅读 `references/approved-references.md`。按叙事机制而非颜色来选择参考；采用 `--reference custom` 时则直接分析抽取出的参考帧。

执行初始化命令（时长支持 `2` 至 `600` 秒）：

```bash
node <skill-dir>/scripts/workflow-gate.mjs init \
  --project . \
  --research .hakimi-workflow/research-manifest.json \
  --format 16:9 \
  --background warm-light \
  --claim-source user \
  --beat "当前视频要表达的精确视觉动作" \
  --duration 30
```

查看参考联系表图片（`.jpg`）或 `.hakimi-workflow/ref-frames/*.png`（支持视频直读时同步查看 MP4），按以下标题编写 `.hakimi-workflow/reference-observations.md`（支持中文或英文标题）：

```markdown
## 构图
## 镜头
## 品牌识别
## 调研匹配
## 反模式规避
```

随后执行检查命令：

```bash
node <skill-dir>/scripts/workflow-gate.mjs inspect \
  --project . \
  --observations .hakimi-workflow/reference-observations.md
```

仅当脚本输出 `BUILD AUTHORIZED` 后才允许进入配音合成与代码实现。

## 阶段 4：配音合成、音画同步与场景构建

### 4A. 配音与帧对齐（带旁白视频必做）

默认调用 `VoiceCraft` 在线接口 `https://tts-voice-magic.mr-k.workers.dev/v1/audio/speech` 生成分镜配音，详细音色与风格见 `references/voicecraft-tts.md`，多场景对齐规范见 `references/long-form-sync.md`：

```bash
node <skill-dir>/scripts/audio-sync.mjs tts \
  --project . \
  --input docs/voiceover.json \
  --out-dir public/audio/main \
  --manifest .hakimi-workflow/tts-manifest.json

node <skill-dir>/scripts/audio-sync.mjs sync \
  --project . \
  --manifest .hakimi-workflow/tts-manifest.json \
  --fps 30 \
  --lead-in 12 \
  --lead-out 20 \
  --out-json .hakimi-workflow/sync-timeline.json \
  --out-md docs/sync-frames.md
```

在 `theme.ts` 与 `Root.tsx` 中直接使用测算出的 `audioDurationSec`、`audioFrames`、`durationInFrames` 与累加 `startFrame`，确保每个场景音画严格对齐。

### 4B. 场景构建规范

- 零霓虹、零发光、零泛光、零高光边缘、零彩色投影、零渐变光斑或背景光晕、零青紫渐变、零玻璃拟态、零赛博朋克光效。
- 禁止无依据的假小票、假发票、假仪表盘或虚空堆砌卡片网格。
- 无声插播片段禁止复述旁白文字；带旁白解说长视频可在画面底部安全区展示字幕条，但禁止把长段旁白铺成满屏文字墙。
- 若用户提供了专属角色立绘或指定插画风格配色，优先忠实使用用户资产与定制配色，不受极简编辑风限制。
- 严禁默认固定 `5` 幕或 `7` 幕；多分镜长视频必须按文本字数与语义短句数动态推荐分镜数量，保持平均 `3` 至 `6` 秒切换一镜、单镜不超过 `8` 秒，具体换算标尺见 `references/long-form-sync.md`。
- 所有动画必须使用 `useCurrentFrame()`、`spring()` 与 `interpolate()` 驱动，禁止 CSS 动画。

构思前先阅读 `references/rejected-patterns.md`。

## 阶段 5：候选产物取证（跨平台兼容）

使用内置工具脚本 `audio-sync.mjs sheet` 自动兼容 Windows PowerShell 与 Linux，并优先探测项目 `node_modules/@ffmpeg-installer` 与 `@ffprobe-installer`，无需依赖全局 PATH 或 `mkdir -p`：

```bash
node <skill-dir>/scripts/audio-sync.mjs sheet \
  --project . \
  --video out/candidate.mp4 \
  --out-sheet .hakimi-workflow/candidate-contact-sheet.jpg \
  --out-probe .hakimi-workflow/candidate-probe.json
```

脚本按视频时长自动选择联系表布局：15 秒以内生成 `3x1`，16 至 45 秒生成 `3x2`，超过 45 秒生成 `3x3`（也可传 `--cols` 与 `--rows` 手动指定）。

随后执行候选登记命令：

```bash
node <skill-dir>/scripts/workflow-gate.mjs candidate \
  --project . \
  --render out/candidate.mp4 \
  --contact-sheet .hakimi-workflow/candidate-contact-sheet.jpg \
  --probe .hakimi-workflow/candidate-probe.json
```

## 阶段 6：单轮自检与用户验收（默认快速模式）

- **默认用户验收模式（`--mode fast`）**：生成联系表与媒体探针后，执行一次画面自检，确认无黑屏、无严重遮挡及音画探针正常，即写入 `critic: "self"` 至 `.hakimi-workflow/critic.json`（要求无 `hardFailures`、8 项均 `>= 7` 且均分 `>= 7.5`），直接交付成片与联系表给用户本人审查；严禁在未经用户要求的情况下自动触发多轮子代理重复评审或反复自动重渲染。
- **严格独立评审模式（仅用户明确指定时启用 `--mode strict`）**：仅当用户显式要求独立评审时，在隔离上下文中启动评审（使用 `invoke_subagent` 或独立 CLI 会话输出 `.hakimi-workflow/critic.json`），要求 `critic === 'independent'`、8 项均 `>= 8` 且均分 `>= 8.5`。

评审清单与 JSON 模板见 `references/visual-critic.md` 与 `templates/critic-output.example.json`。

## 阶段 7：交付放行门禁

默认快速模式执行（直接放行交付给用户审查）：

```bash
node <skill-dir>/scripts/workflow-gate.mjs qa \
  --project . \
  --critic .hakimi-workflow/critic.json \
  --mode fast
```

用户指定严格模式时执行：

```bash
node <skill-dir>/scripts/workflow-gate.mjs qa \
  --project . \
  --critic .hakimi-workflow/critic.json \
  --mode strict
```

输出 `DELIVERY AUTHORIZED` 后即交付 MP4 成片与预览联系表由用户审查，并附带分辨率、时长、总帧数、渲染命令与剪辑说明。

## 项目内固定存储与清理规范

所有缓存、素材与输出产物必须严格存放在当前目标项目根目录下，严禁写入系统 `TEMP`、`/tmp`、用户家目录或 `<skill-dir>` 安装目录；若用户提供了项目外的素材文件，先复制到当前项目的 `public/assets/` 或 `.hakimi-workflow/` 内再引用。

项目内目录分工：

- **缓存与过程产物（可随时查看或删除）**：`.hakimi-workflow/`（含门禁 JSON、调研缓存、参考抽帧、风格反推档案与联系表）
- **媒体素材（可随时查看或删除）**：`public/audio/`、`public/assets/`、`public/research/`
- **视频输出（可随时查看或删除）**：`out/`
- **环境与源码配置（清理时保留）**：`package.json`、`tsconfig.json`、`node_modules/`、`src/`、`.agents/` 或 `.pi/`

快速安全清理命令（仅清理产物，不碰环境配置与源码）：

```bash
node <skill-dir>/scripts/workflow-gate.mjs clean --project . --scope all --dry-run
node <skill-dir>/scripts/workflow-gate.mjs clean --project . --scope all
```
