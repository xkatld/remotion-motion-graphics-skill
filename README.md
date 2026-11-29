# Hakimi 4 Video Workflow

面向 **Gemini 反重力工具（Antigravity）** 与 **Pi 通用 Agent 工具** 的 Remotion 动态视频工作流技能集，同时兼容标准 Agent Skills 规范的其他编码助手。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Remotion](https://img.shields.io/badge/Made%20with-Remotion-3B82F6)](https://remotion.dev)

## 包含技能

| 技能 | 职责 | 路径 |
| --- | --- | --- |
| `motion-graphics` | 生产门禁（`scripts/promptible-gate.mjs`）、需求确认、素材校验与独立视觉评审 | [`skills/motion-graphics/SKILL.md`](skills/motion-graphics/SKILL.md) |
| `cinematic-camera` | 连续场景镜头系统、关键帧运镜编排与参考素材核查 | [`skills/cinematic-camera/SKILL.md`](skills/cinematic-camera/SKILL.md) |
| `terminal-inserts` | 命令行与终端演示样式、3D 透视入场与排版规范 | [`skills/terminal-inserts/SKILL.md`](skills/terminal-inserts/SKILL.md) |
| `article-highlights` | 资讯与文章卡片、分层荧光笔标记动效 | [`skills/article-highlights/SKILL.md`](skills/article-highlights/SKILL.md) |

## 安装方式

本项目直接通过 Git 仓库分发，未发布 npm 或 npx 安装包。

### 方式一：克隆仓库并复制到通用发现目录（推荐）

项目级 `.agents/skills/` 可同时被 **Gemini 反重力工具** 与 **Pi Agent** 自动识别。

**Windows PowerShell：**

```powershell
git clone https://github.com/xkatld/hakimi-4-video-workflow.git
New-Item -ItemType Directory -Force .agents\skills | Out-Null
Copy-Item -Recurse -Force hakimi-4-video-workflow\skills\* .agents\skills\
```

**macOS / Linux：**

```bash
git clone https://github.com/xkatld/hakimi-4-video-workflow.git
mkdir -p .agents/skills
cp -r hakimi-4-video-workflow/skills/* .agents/skills/
```

如需全局安装或按工具专用目录部署，可复制到以下路径：

| 工具 | 项目级目录 | 全局目录 |
| --- | --- | --- |
| Gemini 反重力工具 | `.agents/skills/` | `~/.gemini/config/skills/` |
| Pi 通用 Agent 工具 | `.agents/skills/` 或 `.pi/skills/` | `~/.pi/agent/skills/` |
| 兼容旧版 Claude 规范 | `.claude/skills/` | `~/.claude/skills/` |

### 方式二：使用安装脚本

在已有 Remotion 项目中执行（默认写入 `.agents/skills/`）：

```bash
git clone https://github.com/xkatld/hakimi-4-video-workflow.git
cd your-remotion-project
bash ../hakimi-4-video-workflow/install.sh
```

支持通过 `--target` 与 `--global` 指定目标工具：

```bash
bash ../hakimi-4-video-workflow/install.sh --target pi --global
bash ../hakimi-4-video-workflow/install.sh --target gemini --global
```

## 工具兼容说明

1. **无强制外部技能依赖**：`remotion-best-practices` 设为可选协同技能，未安装时不影响工作流执行。
2. **多模态视觉核查**：优先读取联系表与关键帧图片完成构图与样式审查；当运行环境支持视频直读时同步检查 MP4。
3. **独立评审兼容**：在 Gemini 反重力工具中优先通过 `invoke_subagent` 启动隔离评审上下文；在无原生子代理工具的 Pi 环境中，通过独立 CLI 会话或外部新会话生成 `.promptible/critic.json` 后执行门禁放行。

## 工作流概览

1. **需求确认**：明确画幅比例（`4:3`、`9:16` 或指定 `16:9`）与底色风格（`warm-light`、`clean-dark`、`light-grid`、`dark-grid`）。
2. **调研与素材校验**：编写 `.promptible/research-brief.md` 并执行 `promptible-gate.mjs research`。
3. **参考预检**：依次执行 `promptible-gate.mjs init` 与 `inspect`，通过后输出 `BUILD AUTHORIZED`。
4. **构建与取证**：编写 Remotion 场景代码、渲染 `out/candidate.mp4`、生成 3 帧联系表与 `ffprobe` 探测文件，执行 `promptible-gate.mjs candidate`。
5. **独立评审放行**：提交独立评审结果 JSON 并执行 `promptible-gate.mjs qa`，通过后输出 `DELIVERY AUTHORIZED`。

## 目录结构

```text
hakimi-4-video-workflow/
├── skills/               # 核心技能目录
├── docs/                 # 提示词示例
├── examples/             # 参考示例视频
├── previews/             # 预览动图
├── install.sh            # 本地安装脚本
├── LICENSE               # MIT 开源协议
└── README.md
```

## 开源协议

[MIT](LICENSE)
