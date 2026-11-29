---
name: "style-reverse"
description: "在需要分析、拆解或反推任意参考视频的视觉风格、运镜节奏、字幕包装与配音气质，并生成可复用风格档案用于 Remotion 新视频制作时启用（video style reverse / analyze / remake）。"
---

# 视频风格反推与复刻规范

配合 `motion-graphics` 与 `cinematic-camera` 使用。本技能实现两件事：第一，把任意参考视频拆解为可验证的风格档案 `style-profile.json` 与说明书 `STYLE.md`；第二，将该风格档案直接喂给后续新视频制作流程，做到“能反推、能用反推出来的风格做新内容”。

## 强制原则

- **所有产物必须落在当前项目目录内**：探测报告、抽样帧、提取音轨、`STYLE.md` 与 `style-profile.json` 一律保存在当前项目 `.hakimi-workflow/styles/<style-id>/` 下，严禁写入系统临时目录、家目录或技能目录，方便人工查看与清理。
- **先测算、再看图、最后写结论**：任何时长、帧率、分辨率、切镜时间点与停顿数必须由脚本实测得到，严禁凭空估算。
- **事实与推断分离**：看到什么写什么；无法从抽帧和音频确定的项明确标记为待确认。
- **结构与内容剥离**：反推提取的是视觉风格、排版规则、运镜语法、包装方式与配音气质，制作新视频时替换的是主题文案与真实素材。

## 第一步：运行媒体与切镜探针

定位 `<reverse-skill-dir>`（按 `.agents/skills/style-reverse`、`.pi/skills/style-reverse`、`~/.pi/agent/skills/style-reverse` 或 `~/.gemini/config/skills/style-reverse` 顺序），执行探测脚本：

```bash
node <reverse-skill-dir>/scripts/reverse-probe.mjs analyze \
  --project . \
  --video ref.mp4 \
  --style-id my-ref-style
```

若需要同步提取音轨并尝试语音转写辅助判断叙事结构，可追加 `--transcribe`。

脚本会在 `.hakimi-workflow/styles/<style-id>/` 下生成：

- `probe-report.json`：媒体基线、切镜时间戳、镜头区间与音频停顿分布
- `shots-contact-sheet.jpg`：全部抽样镜头的拼图联系表
- `shots/shot_01.png` ...：每个镜头或分段的中点高清关键帧

## 第二步：分层语义收敛与看图复核

先阅读 `references/style-taxonomy.md` 与 `templates/style-profile.example.json`。随后查看 `probe-report.json`、`shots-contact-sheet.jpg` 以及关键 `shots/shot_*.png`（运行环境支持视频直读时也可辅助查看原 MP4），按 6 个层级逐层收敛：

1. **媒体基线层**：直接采纳 `probe-report.json` 的分辨率、比例、fps、总时长、总帧数与音轨状态。
2. **内容与画面来源层**：从 `style-taxonomy.md` 的 11 类底层来源中判定主类型及叙事驱动力。
3. **视觉与色彩骨架层**：从关键帧提取主背景色、次背景色、卡片底色、主副文字色、主副点缀色精确 HEX，总结字体层级与版面留白规律。
4. **运镜与动效语法层**：结合切镜间隔与画面变化判定是 `continuous-world`、`scene-sequence` 还是 `beat-cut`，记录入场、退场、缓动与停留帧节奏。
5. **包装与字幕层**：记录顶部常驻条、底部字幕位置、描边配色、关键词高亮方式与贴纸或角标用法。
6. **声音与配音映射层**：根据音轨停顿密度与听感特征，给出最匹配的 `VoiceCraft` 音色、`speed`、`pitch` 与 `style`。

## 第三步：输出可复用风格档案

在同一目录 `.hakimi-workflow/styles/<style-id>/` 下写出两个文件：

1. `style-profile.json`：严格参照 `templates/style-profile.example.json` 结构生成完整 JSON。
2. `STYLE.md`：面向人类阅读的反推总结报告，包含一句话风格定位、镜头表、配色与字体规范、运镜与动效规则、配音参数建议、必须保留项与禁止项。

## 第四步：用反推风格直接做新视频

当用户要求“用刚才反推的风格做一条新视频”时，直接进入 `motion-graphics` 工作流，并通过 `--style-profile` 绑定该档案：

```bash
node <mg-skill-dir>/scripts/workflow-gate.mjs research \
  --project . \
  --research-mode abstract \
  --visual-mode abstract \
  --product "新视频主题" \
  --reference custom \
  --reference-video ref.mp4 \
  --style-profile .hakimi-workflow/styles/<style-id>/style-profile.json \
  --brief .hakimi-workflow/research-brief.md

node <mg-skill-dir>/scripts/workflow-gate.mjs init \
  --project . \
  --research .hakimi-workflow/research-manifest.json \
  --style-profile .hakimi-workflow/styles/<style-id>/style-profile.json \
  --format 16:9 \
  --background warm-light \
  --claim-source user \
  --beat "基于反推风格档案制作的新视频核心画面" \
  --duration 35
```

编码与配音阶段严格读取 `style-profile.json`：

- `visualStyle.palette` 直接写入新项目的 `theme.ts` 配色常量；
- `motionGrammar.leadInFrames` 与 `leadOutFrames` 传入 `audio-sync.mjs sync` 计算新时间轴；
- `voicecraft` 中的 `voice`、`speed`、`pitch`、`style` 直接传入 `audio-sync.mjs tts` 生成新文案配音；
- `packaging` 决定新视频的字幕位置、描边样式与常驻元素；
- `hardConstraints.mustKeep` 与 `mustAvoid` 同步作为交付前自检或评审依据。
