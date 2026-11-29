# 启动制作视频提示词模板

复制下方内容，按需替换方括号或示例参数后直接发送给 Agent，即可跳过多轮追问直接进入调研、门禁、配音与渲染流程。

## 模板一：通用直出模板（短片插播与配音长视频通用）

```markdown
请使用 `motion-graphics` 与 `cinematic-camera` 技能直接制作视频，以下参数已全部确认，无需二次提问，直接执行全流程并交付最终 MP4：

- **视频主题**：[例如：介绍 Gemini 4 化学元素代际架构与多智能体协作能力]
- **制作类型**：[长视频配音解说 / 短片无声插播]
- **画幅比例**：16:9（可选 4:3 / 9:16）
- **底色风格**：warm-light（可选 clean-dark / light-grid / dark-grid / 自定义插画配色）
- **目标时长**：[例如：45 秒，或由配音测算自动决定]
- **参考依据**：[内置参考名如 openmontage-claude-pipeline / 自定义参考视频 ref.mp4 / 已反推风格档案 .hakimi-workflow/styles/xxx/style-profile.json]
- **配音设置（VoiceCraft 默认服务）**：
  - 是否配音：是（填 否 则跳过 TTS 与音频同步）
  - 音色：`zh-CN-YunxiNeural`（可选 `zh-CN-XiaoxiaoNeural` / `zh-CN-YunjianNeural` 等）
  - 语速：`1.0`，音调：`0`，风格：`newscast`
- **字幕设置**：[底部安全区字幕条 / 无字幕]
- **门禁模式**：fast（可选 strict，需独立评审时用 strict）
- **本地素材路径**：[如有本地图片、立绘或 Logo 请填路径，没有填 无]
- **分镜文案与核心数据**：
  1. Scene1：[第 1 幕旁白文案 + 画面重点]
  2. Scene2：[第 2 幕旁白文案 + 画面重点]
  3. Scene3：[第 3 幕旁白文案 + 画面重点]
```

## 模板二：极简一句话启动（套用已反推的风格档案）

```markdown
请直接复用风格档案 `.hakimi-workflow/styles/[填style-id]/style-profile.json`，使用 `motion-graphics` 与 `cinematic-camera` 制作一条新视频，无需再向我确认参数：

- **新视频主题**：[填写你的新主题]
- **新分镜旁白文案**：
  1. Scene1：[文案 1]
  2. Scene2：[文案 2]
  3. Scene3：[文案 3]
- **新本地素材**：[填写替换素材路径，没有填 沿用档案规则与内置图标]
- **门禁模式**：fast
```
