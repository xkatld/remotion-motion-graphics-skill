# VoiceCraft 默认语音合成接口说明

本项目默认使用 **VoiceCraft** 作为配音合成方案，优先直接请求已部署的 Cloudflare Workers 在线接口，无需本地安装 Python 环境或 API Key；也可切换为本地 `xkatld/VoiceCraft` 服务。

- 仓库地址：`https://github.com/xkatld/VoiceCraft`
- 默认在线服务：`https://tts-voice-magic.mr-k.workers.dev/`

## 一、在线 Worker 接口规范

### 1. 文字转语音接口

- 地址：`POST https://tts-voice-magic.mr-k.workers.dev/v1/audio/speech`
- 请求头：`Content-Type: application/json`
- 响应格式：成功时返回 `audio/mpeg` 二进制 MP3 音频流

请求体 JSON 参数：

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|---|---|---|---|---|
| `input` | string | 是 | 无 | 需要合成语音的文本内容 |
| `voice` | string | 否 | `zh-CN-XiaoxiaoNeural` | Edge TTS 音色标识符 |
| `speed` | number | 否 | `1.0` | 语速倍率，可选 `0.5`、`0.75`、`1.0`、`1.25`、`1.5`、`2.0` |
| `pitch` | string | 否 | `"0"` | 音调偏移，可选 `"-50"`、`"-25"`、`"0"`、`"25"`、`"50"` |
| `style` | string | 否 | `"general"` | 语音情感风格 |

同时支持 `multipart/form-data` 上传文本文件合成，字段为 `file`、`voice`、`speed`、`pitch`、`style`。

### 2. 语音转文字接口

- 地址：`POST https://tts-voice-magic.mr-k.workers.dev/v1/audio/transcriptions`
- 请求格式：`multipart/form-data`，包含音频文件字段 `file` 与可选 `token` 字段

## 二、内置可用中文音色与风格枚举

### 可用中文音色清单

| 音色 ID | 名称与特征 |
|---|---|
| `zh-CN-XiaoxiaoNeural` | 晓晓 女声 温柔 |
| `zh-CN-YunxiNeural` | 云希 男声 清朗 |
| `zh-CN-YunyangNeural` | 云扬 男声 阳光 |
| `zh-CN-XiaoyiNeural` | 晓伊 女声 甜美 |
| `zh-CN-YunjianNeural` | 云健 男声 稳重 |
| `zh-CN-XiaochenNeural` | 晓辰 女声 知性 |
| `zh-CN-XiaohanNeural` | 晓涵 女声 优雅 |
| `zh-CN-XiaomengNeural` | 晓梦 女声 梦幻 |
| `zh-CN-XiaomoNeural` | 晓墨 女声 文艺 |
| `zh-CN-XiaoqiuNeural` | 晓秋 女声 成熟 |
| `zh-CN-XiaoruiNeural` | 晓睿 女声 智慧 |
| `zh-CN-XiaoshuangNeural` | 晓双 女声 活泼 |
| `zh-CN-XiaoxuanNeural` | 晓萱 女声 清新 |
| `zh-CN-XiaoyanNeural` | 晓颜 女声 柔美 |
| `zh-CN-XiaoyouNeural` | 晓悠 女声 悠扬 |
| `zh-CN-XiaozhenNeural` | 晓甄 女声 端庄 |
| `zh-CN-YunfengNeural` | 云枫 男声 磁性 |
| `zh-CN-YunhaoNeural` | 云皓 男声 豪迈 |
| `zh-CN-YunxiaNeural` | 云夏 男声 热情 |
| `zh-CN-YunyeNeural` | 云野 男声 野性 |
| `zh-CN-YunzeNeural` | 云泽 男声 深沉 |

### 可用风格枚举

- `general`：通用风格
- `assistant`：智能助手
- `chat`：聊天对话
- `customerservice`：客服专业
- `newscast`：新闻播报
- `affectionate`：亲切温暖
- `calm`：平静舒缓
- `cheerful`：愉快欢乐
- `gentle`：温和柔美
- `lyrical`：抒情诗意
- `serious`：严肃正式

## 三、通过工作流脚本批量生成配音

准备分镜文案 JSON 文件 `docs/voiceover.json`：

```json
{
  "scenes": [
    { "id": "scene1", "text": "开场旁白文案", "voice": "zh-CN-YunxiNeural", "style": "newscast" },
    { "id": "scene2", "text": "第二幕旁白文案", "voice": "zh-CN-YunxiNeural", "speed": 1.05 }
  ]
}
```

执行合成命令：

```bash
node <skill-dir>/scripts/audio-sync.mjs tts \
  --project . \
  --input docs/voiceover.json \
  --out-dir public/audio/main \
  --manifest .hakimi-workflow/tts-manifest.json
```

单句快速试听：

```bash
node <skill-dir>/scripts/audio-sync.mjs tts \
  --project . \
  --text "这是一段测试配音" \
  --voice zh-CN-XiaoxiaoNeural \
  --out public/audio/test.mp3
```

## 四、本地 VoiceCraft 备选方案

若离线环境无法访问在线 Worker，可安装并运行本地 `xkatld/VoiceCraft`：

```bash
pip install voicecraft
voicecraft speak "你好，世界" --voice zh-CN-XiaoxiaoNeural -o output.mp3
voicecraft serve --port 8080
```

本地服务启动后暴露 `POST /api/synthesize`、`POST /api/stream`、`GET /api/voices`、`POST /api/batch` 接口。
