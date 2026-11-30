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

严禁预设固定 `5` 幕或 `7` 幕并把多段不同语义的台词堆在单一场景里。拆镜数量必须由实际口播文本量与语义转换点动态推导：

1. **按文本量推荐分镜数**：按中文口播每 `15` 至 `30` 字或单个独立语义动作拆为 `1` 个短镜头，单镜默认 `3` 至 `6` 秒，上限不超过 `8` 秒；过短碎句合并至 `15` 字左右，超长句按语义折分。
2. **动态推荐对照标尺**：
   - `100` 至 `180` 字约 `30` 至 `45` 秒：推荐 `6` 至 `10` 镜
   - `200` 至 `320` 字约 `60` 至 `80` 秒：推荐 `11` 至 `17` 镜
   - `350` 至 `600` 字约 `90` 至 `140` 秒：推荐 `18` 至 `28` 镜
   - `600` 字以上：按 `Math.round(有效字数 / 22)` 估算总镜头数并逐条对齐台词
3. **分镜清单必填字段**：在编码前先编写分镜文件，每个分镜写明：
   - 唯一编号：`shot1`、`shot2` 或 `scene1`、`scene2` ...
   - 旁白文本与音色参数
   - 主视觉元素、动画触发点与入退场方式
   - 涉及的真实本地素材路径，如 `public/assets/...`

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
