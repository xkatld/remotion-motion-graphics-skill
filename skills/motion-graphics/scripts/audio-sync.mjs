import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const DEFAULT_TTS_ENDPOINT = 'https://tts-voice-magic.mr-k.workers.dev/v1/audio/speech';
const DEFAULT_VOICE = 'zh-CN-XiaoxiaoNeural';

function resolve_in_project(project_dir, target_path, label = 'output path') {
  const root = path.resolve(project_dir);
  const resolved = path.resolve(root, target_path);
  const rel = path.relative(root, resolved);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    die(`${label} must stay inside project directory (${root}): ${resolved}`);
  }
  return resolved;
}

function die(message) {
  console.error(`AUDIO SYNC ERROR: ${message}`);
  process.exit(1);
}

function parse_args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const value = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    out[key] = value;
  }
  return out;
}

function find_installer_bin(project_dir, pkg_name, bin_base) {
  const pkg_dir = path.join(project_dir, 'node_modules', pkg_name);
  if (!fs.existsSync(pkg_dir)) return null;
  const target_name = process.platform === 'win32' ? `${bin_base}.exe` : bin_base;
  const direct = path.join(pkg_dir, target_name);
  if (fs.existsSync(direct)) return direct;
  const entries = fs.readdirSync(pkg_dir, {withFileTypes: true});
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const candidate = path.join(pkg_dir, entry.name, target_name);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function resolve_media_bins(project_dir) {
  const ffmpeg_local = find_installer_bin(project_dir, '@ffmpeg-installer', 'ffmpeg');
  const ffprobe_local = find_installer_bin(project_dir, '@ffprobe-installer', 'ffprobe');
  return {
    ffmpeg: ffmpeg_local ?? 'ffmpeg',
    ffprobe: ffprobe_local ?? 'ffprobe'
  };
}

function run_bin(bin_path, args) {
  const res = spawnSync(bin_path, args, {encoding: 'utf8', maxBuffer: 20 * 1024 * 1024});
  if (res.error) die(`failed to run ${bin_path}: ${res.error.message}`);
  return res;
}

function probe_media(ffprobe_bin, media_path) {
  const res = run_bin(ffprobe_bin, [
    '-v', 'error',
    '-show_entries', 'stream=width,height,codec_type:format=duration',
    '-of', 'json',
    media_path
  ]);
  if (res.status !== 0) die(`ffprobe failed on ${media_path}: ${res.stderr}`);
  return JSON.parse(res.stdout);
}

async function synthesize_one(endpoint, payload, retries) {
  let last_err = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        const body_text = await response.text();
        throw new Error(`HTTP ${response.status}: ${body_text}`);
      }
      const arr = new Uint8Array(await response.arrayBuffer());
      if (arr.length < 512) throw new Error(`audio payload too small (${arr.length} bytes)`);
      return arr;
    } catch (err) {
      last_err = err;
    }
  }
  die(`TTS request failed after ${retries + 1} attempts: ${last_err?.message}`);
}

async function cmd_tts(args) {
  const project_dir = path.resolve(typeof args.project === 'string' ? args.project : '.');
  const endpoint = typeof args.endpoint === 'string' ? args.endpoint : DEFAULT_TTS_ENDPOINT;
  const default_voice = typeof args.voice === 'string' ? args.voice : DEFAULT_VOICE;
  const default_speed = args.speed !== undefined ? Number(args.speed) : 1.0;
  const default_pitch = args.pitch !== undefined ? String(args.pitch) : '0';
  const default_style = typeof args.style === 'string' ? args.style : 'general';
  const retries = args.retries !== undefined ? Number(args.retries) : 2;
  const out_dir = resolve_in_project(project_dir, typeof args['out-dir'] === 'string' ? args['out-dir'] : 'public/audio', 'tts out-dir');

  let items = [];
  if (typeof args.input === 'string') {
    const input_path = path.resolve(project_dir, args.input);
    if (!fs.existsSync(input_path)) die(`input JSON missing: ${input_path}`);
    const parsed = JSON.parse(fs.readFileSync(input_path, 'utf8'));
    items = Array.isArray(parsed) ? parsed : (parsed.scenes ?? []);
  } else if (typeof args.text === 'string') {
    const out_file = typeof args.out === 'string' ? args.out : 'public/audio/speech.mp3';
    items = [{id: 'single', text: args.text, out: out_file}];
  } else {
    die('tts requires --input <scenes.json> or --text "..."');
  }

  if (items.length === 0) die('no TTS items found');
  fs.mkdirSync(out_dir, {recursive: true});

  const results = [];
  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    const id = item.id || `scene${idx + 1}`;
    const text = item.text ?? item.input;
    if (typeof text !== 'string' || !text.trim()) die(`empty text for item ${id}`);
    const out_path = item.out
      ? resolve_in_project(project_dir, item.out, 'tts output file')
      : path.join(out_dir, `vo-${id}.mp3`);
    fs.mkdirSync(path.dirname(out_path), {recursive: true});
    const payload = {
      input: text.trim(),
      voice: item.voice ?? default_voice,
      speed: item.speed !== undefined ? Number(item.speed) : default_speed,
      pitch: item.pitch !== undefined ? String(item.pitch) : default_pitch,
      style: item.style ?? default_style
    };
    const audio_bytes = await synthesize_one(endpoint, payload, retries);
    fs.writeFileSync(out_path, audio_bytes);
    results.push({
      id,
      file: path.relative(project_dir, out_path).replace(/\\/g, '/'),
      bytes: audio_bytes.length,
      voice: payload.voice,
      style: payload.style,
      text: payload.input
    });
  }

  if (typeof args.manifest === 'string') {
    const manifest_path = resolve_in_project(project_dir, args.manifest, 'tts manifest');
    fs.mkdirSync(path.dirname(manifest_path), {recursive: true});
    fs.writeFileSync(manifest_path, `${JSON.stringify({endpoint, scenes: results}, null, 2)}\n`);
  }
  console.log(JSON.stringify({ok: true, count: results.length, scenes: results}, null, 2));
}

function detect_silences(ffmpeg_bin, audio_path, noise_db, silence_dur) {
  const res = run_bin(ffmpeg_bin, [
    '-hide_banner',
    '-i', audio_path,
    '-af', `silencedetect=noise=${noise_db}:d=${silence_dur}`,
    '-f', 'null',
    '-'
  ]);
  const log = `${res.stdout}\n${res.stderr}`;
  const pauses = [];
  let open_start = null;
  for (const line of log.split(/\r?\n/)) {
    const start_match = line.match(/silence_start:\s*([0-9.]+)/);
    if (start_match) open_start = Number(start_match[1]);
    const end_match = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (end_match) {
      const end = Number(end_match[1]);
      const dur = Number(end_match[2]);
      const start = open_start !== null ? open_start : Math.max(0, end - dur);
      pauses.push({start: Number(start.toFixed(3)), end: Number(end.toFixed(3)), duration: Number(dur.toFixed(3))});
      open_start = null;
    }
  }
  return pauses;
}

function build_speech_segments(total_sec, pauses, fps, lead_in) {
  const segments = [];
  let cursor = 0;
  for (const p of pauses) {
    if (p.start - cursor > 0.12) {
      const s_frame = lead_in + Math.round(cursor * fps);
      const e_frame = lead_in + Math.round(p.start * fps);
      segments.push({
        startSec: Number(cursor.toFixed(3)),
        endSec: Number(p.start.toFixed(3)),
        sceneStartFrame: s_frame,
        sceneEndFrame: e_frame
      });
    }
    cursor = Math.max(cursor, p.end);
  }
  if (total_sec - cursor > 0.12) {
    segments.push({
      startSec: Number(cursor.toFixed(3)),
      endSec: Number(total_sec.toFixed(3)),
      sceneStartFrame: lead_in + Math.round(cursor * fps),
      sceneEndFrame: lead_in + Math.round(total_sec * fps)
    });
  }
  return segments;
}

function cmd_sync(args) {
  const project_dir = path.resolve(typeof args.project === 'string' ? args.project : '.');
  const bins = resolve_media_bins(project_dir);
  const fps = args.fps !== undefined ? Number(args.fps) : 30;
  const lead_in = args['lead-in'] !== undefined ? Number(args['lead-in']) : 12;
  const lead_out = args['lead-out'] !== undefined ? Number(args['lead-out']) : 20;
  const noise_db = typeof args.noise === 'string' ? args.noise : '-35dB';
  const silence_dur = args['silence-dur'] !== undefined ? Number(args['silence-dur']) : 0.15;

  let entries = [];
  if (typeof args.manifest === 'string') {
    const m = JSON.parse(fs.readFileSync(path.resolve(project_dir, args.manifest), 'utf8'));
    entries = (m.scenes ?? []).map((s) => ({id: s.id, file: s.file, text: s.text}));
  } else if (typeof args.files === 'string') {
    entries = args.files.split(',').map((f, i) => ({id: `scene${i + 1}`, file: f.trim()}));
  } else if (typeof args.dir === 'string') {
    const dir_path = path.resolve(project_dir, args.dir);
    if (!fs.existsSync(dir_path)) die(`audio dir missing: ${dir_path}`);
    const mp3s = fs.readdirSync(dir_path)
      .filter((name) => /\.(mp3|wav|m4a|aac)$/i.test(name))
      .sort((a, b) => a.localeCompare(b, undefined, {numeric: true}));
    entries = mp3s.map((name) => ({
      id: path.basename(name, path.extname(name)).replace(/^vo-/, ''),
      file: path.relative(project_dir, path.join(dir_path, name)).replace(/\\/g, '/')
    }));
  } else {
    die('sync requires --manifest, --files, or --dir');
  }

  if (entries.length === 0) die('no audio files found to sync');

  let cursor_frame = 0;
  const timeline = [];
  for (const item of entries) {
    const abs_audio = path.resolve(project_dir, item.file);
    if (!fs.existsSync(abs_audio)) die(`audio missing: ${abs_audio}`);
    const probe = probe_media(bins.ffprobe, abs_audio);
    const duration_sec = Number(probe.format?.duration);
    const audio_frames = Math.ceil(duration_sec * fps);
    const duration_in_frames = lead_in + audio_frames + lead_out;
    const pauses = detect_silences(bins.ffmpeg, abs_audio, noise_db, silence_dur);
    const segments = build_speech_segments(duration_sec, pauses, fps, lead_in);
    const row = {
      id: item.id,
      audioFile: item.file.replace(/\\/g, '/'),
      audioDurationSec: Number(duration_sec.toFixed(3)),
      audioFrames: audio_frames,
      startFrame: cursor_frame,
      durationInFrames: duration_in_frames,
      audioDelayFrames: lead_in,
      pauses,
      speechSegments: segments
    };
    if (item.text) row.text = item.text;
    timeline.push(row);
    cursor_frame += duration_in_frames;
  }

  const summary = {
    fps,
    leadInFrames: lead_in,
    leadOutFrames: lead_out,
    totalFrames: cursor_frame,
    totalDurationSec: Number((cursor_frame / fps).toFixed(3)),
    scenes: timeline
  };

  if (typeof args['out-json'] === 'string') {
    const out_json = resolve_in_project(project_dir, args['out-json'], 'sync out-json');
    fs.mkdirSync(path.dirname(out_json), {recursive: true});
    fs.writeFileSync(out_json, `${JSON.stringify(summary, null, 2)}\n`);
  }

  if (typeof args['out-md'] === 'string') {
    const out_md = resolve_in_project(project_dir, args['out-md'], 'sync out-md');
    fs.mkdirSync(path.dirname(out_md), {recursive: true});
    const lines = [
      '# 音画同步时间轴与停顿帧表',
      '',
      `- 帧率：${fps} fps，入场偏移：+${lead_in} 帧，退场留白：+${lead_out} 帧`,
      `- 总帧数：${cursor_frame} 帧，总时长：${summary.totalDurationSec} 秒`,
      '',
      '| 分镜 | 音频文件 | 音频秒数 | 音频帧数 | 起始帧 | 分镜总帧数 | 语音段落数 |',
      '|---|---|---:|---:|---:|---:|---:|'
    ];
    for (const s of timeline) {
      lines.push(`| ${s.id} | ${s.audioFile} | ${s.audioDurationSec} | ${s.audioFrames} | ${s.startFrame} | ${s.durationInFrames} | ${s.speechSegments.length} |`);
    }
    for (const s of timeline) {
      lines.push('', `## ${s.id}`, '', '| 段落 | 音频起止秒 | 场景内帧范围 |', '|---|---|---|');
      s.speechSegments.forEach((seg, idx) => {
        lines.push(`| ${idx + 1} | ${seg.startSec}s - ${seg.endSec}s | ${seg.sceneStartFrame} - ${seg.sceneEndFrame} |`);
      });
    }
    fs.writeFileSync(out_md, `${lines.join('\n')}\n`);
  }

  console.log(JSON.stringify(summary, null, 2));
}

function cmd_sheet(args) {
  const project_dir = path.resolve(typeof args.project === 'string' ? args.project : '.');
  const bins = resolve_media_bins(project_dir);
  const video_arg = args.video ?? 'out/candidate.mp4';
  const video_path = path.resolve(project_dir, video_arg);
  if (!fs.existsSync(video_path)) die(`video missing: ${video_path}`);
  const out_sheet = resolve_in_project(project_dir, typeof args['out-sheet'] === 'string' ? args['out-sheet'] : '.hakimi-workflow/candidate-contact-sheet.jpg', 'out-sheet');
  const out_probe = resolve_in_project(project_dir, typeof args['out-probe'] === 'string' ? args['out-probe'] : '.hakimi-workflow/candidate-probe.json', 'out-probe');
  fs.mkdirSync(path.dirname(out_sheet), {recursive: true});
  fs.mkdirSync(path.dirname(out_probe), {recursive: true});

  const probe = probe_media(bins.ffprobe, video_path);
  fs.writeFileSync(out_probe, `${JSON.stringify(probe, null, 2)}\n`);

  const duration = Number(probe.format?.duration);
  if (!Number.isFinite(duration) || duration <= 0) die(`invalid video duration: ${duration}`);
  let cols = args.cols !== undefined ? Number(args.cols) : 3;
  let rows = args.rows !== undefined ? Number(args.rows) : (duration <= 15 ? 1 : (duration <= 45 ? 2 : 3));
  const total_thumbs = cols * rows;
  const sample_fps = (total_thumbs / duration).toFixed(6);
  const res = run_bin(bins.ffmpeg, [
    '-y',
    '-hide_banner',
    '-loglevel', 'error',
    '-i', video_path,
    '-vf', `fps=${sample_fps},scale=480:-1,tile=${cols}x${rows}:padding=12:margin=12:color=white`,
    '-frames:v', '1',
    out_sheet
  ]);
  if (res.status !== 0) die(`ffmpeg contact sheet failed: ${res.stderr}`);
  console.log(JSON.stringify({
    ok: true,
    durationSec: Number(duration.toFixed(3)),
    grid: `${cols}x${rows}`,
    sheet: path.relative(project_dir, out_sheet).replace(/\\/g, '/'),
    probe: path.relative(project_dir, out_probe).replace(/\\/g, '/')
  }, null, 2));
}

function cmd_frames(args) {
  const project_dir = path.resolve(typeof args.project === 'string' ? args.project : '.');
  const bins = resolve_media_bins(project_dir);
  const video_path = path.resolve(project_dir, typeof args.video === 'string' ? args.video : die('--video is required'));
  if (!fs.existsSync(video_path)) die(`video missing: ${video_path}`);
  const out_dir = resolve_in_project(project_dir, typeof args['out-dir'] === 'string' ? args['out-dir'] : '.hakimi-workflow/ref-frames', 'frames out-dir');
  const count = args.count !== undefined ? Number(args.count) : 12;
  const width = args.width !== undefined ? Number(args.width) : 960;
  fs.mkdirSync(out_dir, {recursive: true});
  const probe = probe_media(bins.ffprobe, video_path);
  const duration = Number(probe.format?.duration);
  if (!Number.isFinite(duration) || duration <= 0) die(`invalid video duration: ${duration}`);
  const sample_fps = args.fps !== undefined ? String(args.fps) : (count / duration).toFixed(6);
  const pattern = path.join(out_dir, 'frame_%02d.png');
  const res = run_bin(bins.ffmpeg, [
    '-y',
    '-hide_banner',
    '-loglevel', 'error',
    '-i', video_path,
    '-vf', `fps=${sample_fps},scale=${width}:-1`,
    pattern
  ]);
  if (res.status !== 0) die(`ffmpeg frame extraction failed: ${res.stderr}`);
  const files = fs.readdirSync(out_dir).filter((f) => f.endsWith('.png')).sort();
  console.log(JSON.stringify({
    ok: true,
    durationSec: Number(duration.toFixed(3)),
    frameCount: files.length,
    outDir: path.relative(project_dir, out_dir).replace(/\\/g, '/')
  }, null, 2));
}

const [command, ...rest] = process.argv.slice(2);
const args = parse_args(rest);
if (!['tts', 'sync', 'sheet', 'frames'].includes(command)) {
  die('usage: audio-sync.mjs <tts|sync|sheet|frames> [options]');
}
if (command === 'tts') await cmd_tts(args);
if (command === 'sync') cmd_sync(args);
if (command === 'sheet') cmd_sheet(args);
if (command === 'frames') cmd_frames(args);
