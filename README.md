# Hakimi 4 Video Workflow

面向 **Gemini 反重力工具（Antigravity）** 与 **Pi 通用 Agent 工具** 的 Remotion 动态视频工作流技能集，支持 2 至 15 秒短片插播及最长 600 秒的多分镜配音解说长视频，内置 **VoiceCraft** 默认语音合成与音画帧同步工具链。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Remotion](https://img.shields.io/badge/Made%20with-Remotion-3B82F6)](https://remotion.dev)

## 包含技能与工具脚本

| 模块 | 职责 | 路径 |
| --- | --- | --- |
| `motion-graphics` | 全流程总控、需求确认、素材与参考核查、配音同步调度及门禁审批 | [`skills/motion-graphics/SKILL.md`](skills/motion-graphics/SKILL.md) |
| `style-reverse` | 反推任意参考视频视觉风格、运镜、字幕与配音气质，生成可复用 `style-profile.json` | [`skills/style-reverse/SKILL.md`](skills/style-reverse/SKILL.md) |
| `cinematic-camera` | 连续场景镜头系统、关键帧运镜编排与参考素材核查 | [`skills/cinematic-camera/SKILL.md`](skills/cinematic-camera/SKILL.md) |
| `terminal-inserts` | 命令行与终端演示样式、3D 透视入场与排版规范 | [`skills/terminal-inserts/SKILL.md`](skills/terminal-inserts/SKILL.md) |
| `article-highlights` | 资讯与文章卡片、分层荧光笔标记动效 | [`skills/article-highlights/SKILL.md`](skills/article-highlights/SKILL.md) |
| `workflow-gate.mjs` | 门禁状态机脚本，支持 2 至 600 秒、`custom` 外部参考、`--style-profile` 与 `strict` / `fast` 双模式 | [`skills/motion-graphics/scripts/workflow-gate.mjs`](skills/motion-graphics/scripts/workflow-gate.mjs) |
| `audio-sync.mjs` | VoiceCraft 默认 TTS 批量合成、`ffprobe`/`ffmpeg` 音画停顿帧对齐、多宫格联系表与参考抽帧 | [`skills/motion-graphics/scripts/audio-sync.mjs`](skills/motion-graphics/scripts/audio-sync.mjs) |
| `reverse-probe.mjs` | 自动探测视频基线、切镜分布、分镜关键帧抽取、镜头联系表及音频停顿分析 | [`skills/style-reverse/scripts/reverse-probe.mjs`](skills/style-reverse/scripts/reverse-probe.mjs) |

## 安装方式

本项目直接通过 Git 仓库分发，未发布 npm 或 npx 安装包。

### 方式一：Windows PowerShell 一键安装（推荐）

```powershell
git clone https://github.com/xkatld/hakimi-4-video-workflow.git
.\hakimi-4-video-workflow\install.ps1
```

安装到指定工具或全局目录：

```powershell
.\hakimi-4-video-workflow\install.ps1 -Target pi -Global
.\hakimi-4-video-workflow\install.ps1 -Target gemini -Global
```

### 方式二：macOS / Linux 安装脚本或手动复制

在已有 Remotion 项目中执行（默认安装到 `.agents/skills/`）：

```bash
git clone https://github.com/xkatld/hakimi-4-video-workflow.git
cd your-remotion-project
bash ../hakimi-4-video-workflow/install.sh
```

| 工具 | 项目级目录 | 全局目录 |
| --- | --- | --- |
| Gemini 反重力工具 | `.agents/skills/` | `~/.gemini/config/skills/` |
| Pi 通用 Agent 工具 | `.agents/skills/` 或 `.pi/skills/` | `~/.pi/agent/skills/` |
| 兼容旧版 Claude 规范 | `.claude/skills/` | `~/.claude/skills/` |

## 默认语音合成与音画同步

默认对接 **VoiceCraft** 在线服务 `https://tts-voice-magic.mr-k.workers.dev/v1/audio/speech`（同时支持本地部署 [xkatld/VoiceCraft](https://github.com/xkatld/VoiceCraft)），详细接口、21 种中文音色与风格枚举见 [`voicecraft-tts.md`](skills/motion-graphics/references/voicecraft-tts.md)：

- 批量生成分镜 MP3：`node <skill-dir>/scripts/audio-sync.mjs tts --input docs/voiceover.json --out-dir public/audio/main`
- 自动测算音频时长与静音停顿换算帧号：`node <skill-dir>/scripts/audio-sync.mjs sync --dir public/audio/main --out-json .hakimi-workflow/sync-timeline.json`
- 生成跨平台多宫格联系表与探测信息：`node <skill-dir>/scripts/audio-sync.mjs sheet --video out/candidate.mp4`
- 外部参考视频抽帧分析：`node <skill-dir>/scripts/audio-sync.mjs frames --video ref.mp4`

## 风格反推与复刻闭环

1. **反推风格**：执行 `node <skill-dir>/scripts/reverse-probe.mjs analyze --video ref.mp4 --style-id my-style`，查看镜头联系表并输出 `.hakimi-workflow/styles/my-style/style-profile.json` 与 `STYLE.md`。
2. **复用风格制作新视频**：在 `workflow-gate.mjs research` 与 `init` 中传入 `--style-profile .hakimi-workflow/styles/my-style/style-profile.json`，结合 `audio-sync.mjs tts` 与 `sync` 按提取的配色、运镜与配音参数生成全新内容视频。

## 开箱即用提示词模板

不想来回回答确认问题，可直接复制模板填空后发送给 Agent：

- **反推模板**：[`templates/reverse-video-prompt.md`](templates/reverse-video-prompt.md)（支持单反推，或反推后直接用新文案出片）
- **启动模板**：[`templates/start-video-prompt.md`](templates/start-video-prompt.md)（支持从零启动制作，或直接套用已反推风格出片）

## 工作流概览

1. **需求确认**：明确画幅比例（`4:3`、`9:16`、`16:9`）、底色风格与制作类型（短片插播或配音长视频）。
2. **调研与参考抽帧**：编写 `.hakimi-workflow/research-brief.md` 并执行 `workflow-gate.mjs research`（支持 `--reference custom` 接入外部参考视频）。
3. **参考预检**：依次执行 `workflow-gate.mjs init` 与 `inspect`，通过后输出 `BUILD AUTHORIZED`。
4. **配音同步与构建**：调用 `audio-sync.mjs tts` 与 `sync` 生成音画帧表，随后编写 Remotion 场景代码并渲染 `out/candidate.mp4`。
5. **取证与放行**：执行 `audio-sync.mjs sheet` 与 `workflow-gate.mjs candidate`，提交评审 JSON 后运行 `workflow-gate.mjs qa --mode strict|fast` 获取 `DELIVERY AUTHORIZED`。

## 缓存、素材存储与一键清理

所有运行缓存与素材均严格限制在当前项目根目录内，绝不写入系统临时目录或技能目录，方便人工随时查看与清理：

| 分类 | 项目内固定路径 | 清理建议 |
| --- | --- | --- |
| 缓存与过程产物 | `.hakimi-workflow/` | 含门禁状态、调研缓存、参考抽帧、反推风格档案与联系表，可随时整夹查看或清理 |
| 配音与图片素材 | `public/audio/`、`public/assets/`、`public/research/` | 制作新项目前可按需清空 |
| 视频渲染输出 | `out/` | 成片与候选视频输出位置 |
| 环境与配置 | `package.json`、`tsconfig.json`、`node_modules/`、`.agents/`、`.pi/` | 清理时保留，无需重装环境 |

可通过内置命令预览或安全清理（`--scope` 可选 `cache`、`assets`、`out`、`all`）：

```bash
node <skill-dir>/scripts/workflow-gate.mjs clean --project . --scope all --dry-run
node <skill-dir>/scripts/workflow-gate.mjs clean --project . --scope all
```

## 目录结构

```text
hakimi-4-video-workflow/
├── skills/               # 核心技能、参考文档与门禁/音画脚本
├── templates/            # 开箱即用启动模板与反推模板
├── docs/                 # 提示词示例
├── examples/             # 参考示例视频
├── previews/             # 预览动图
├── install.ps1           # Windows PowerShell 安装脚本
├── install.sh            # Bash 安装脚本
├── LICENSE               # MIT 开源协议
└── README.md
```

## 开源协议

[MIT](LICENSE)
