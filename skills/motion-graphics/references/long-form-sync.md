# 长视频多分镜与音画同步规范

当项目为超过 15 秒的解说长视频、多场景串联或自带配音视频时，遵循本规范执行拆镜、TTS 生成、静音帧对齐、动态时间轴编排与安全区字幕。

## 一、外部参考视频拆帧分析

若用户提供了自己的参考 MP4，使用 `--reference custom --reference-video <path>` 走自定义参考分支，并先抽帧观察配色、版式、角色构图与转场节奏：

```bash
node <skill-dir>/scripts/audio-sync.mjs frames \
  --project . \
  --video ref.mp4 \
  --out-dir .hakimi-workflow/ref-frames \
  --count 16
```

抽帧结果可直接交给视觉理解工具读取，提炼配色表、字体层级、人物位置与节奏参数。

## 二、多分镜剧本拆分

在编码前先编写分镜文件，每个分镜写明：

1. 唯一编号：`scene1`、`scene2` ...
2. 旁白文本与音色参数
3. 主视觉元素、动画触发点与入退场方式
4. 涉及的真实本地素材路径，如 `public/assets/...`

## 三、批量配音与自动音画帧对齐

先调用 `audio-sync.mjs tts` 生成全部场景 MP3，再调用 `sync` 命令测量真实音频时长与句间停顿：

```bash
node <skill-dir>/scripts/audio-sync.mjs sync \
  --project . \
  --manifest .hakimi-workflow/tts-manifest.json \
  --fps 30 \
  --lead-in 12 \
  --lead-out 20 \
  --out-json .hakimi-workflow/sync-timeline.json \
  --out-md docs/sync-frames.md
```

时间轴换算标准公式：

- `audioFrames = Math.ceil(audioDurationSec * fps)`
- `durationInFrames = leadInFrames + audioFrames + leadOutFrames`
- `startFrame` 按前序分镜 `durationInFrames` 累加，彻底杜绝音画串场或截断
- 场景内部音频延迟起播：`<Sequence from={scene.audioDelayFrames}><Audio src={staticFile(scene.audioFile)} /></Sequence>`
- 场景内动画与旁白分句对齐：`sceneFrame = leadInFrames + Math.round(audioSec * fps)`

## 四、长视频安全区字幕规范

- 纯无声插播片段仍遵循“不重复旁白”原则，只展示数据、命令与界面文本。
- 带旁白解说的长视频允许在画面底部安全区放置清晰字幕条，但必须与主视觉、角色立绘和图表保持安全留白，不得遮挡核心信息，也禁止把整段长旁白平铺成大段标题墙。

## 五、定制角色立绘与插画风豁免

当用户明确提供角色立绘、IP 形象或指定定制暖色调、插画风配色时：

- 用户自带立绘与指定配色优先于极简编辑风兜底规则。
- 仍须严守清晰度、防裁切、层次有序与禁止廉价霓虹发光的底线。
