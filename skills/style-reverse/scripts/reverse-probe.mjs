import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const DEFAULT_STT_ENDPOINT = 'https://tts-voice-magic.mr-k.workers.dev/v1/audio/transcriptions';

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
  console.error(`REVERSE PROBE ERROR: ${message}`);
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
  return {
    ffmpeg: find_installer_bin(project_dir, '@ffmpeg-installer', 'ffmpeg') ?? 'ffmpeg',
    ffprobe: find_installer_bin(project_dir, '@ffprobe-installer', 'ffprobe') ?? 'ffprobe'
  };
}

function run_bin(bin_path, args) {
  const res = spawnSync(bin_path, args, {encoding: 'utf8', maxBuffer: 32 * 1024 * 1024});
  if (res.error) die(`failed to run ${bin_path}: ${res.error.message}`);
  return res;
}

function parse_fps(rate_str) {
  if (typeof rate_str !== 'string' || !rate_str.includes('/')) {
    const n = Number(rate_str);
    return Number.isFinite(n) && n > 0 ? Number(n.toFixed(3)) : 30;
  }
  const [num, den] = rate_str.split('/').map(Number);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return 30;
  return Number((num / den).toFixed(3));
}

function infer_aspect_label(width, height) {
  const ratio = width / height;
  if (Math.abs(ratio - 16 / 9) < 0.08) return '16:9';
  if (Math.abs(ratio - 9 / 16) < 0.08) return '9:16';
  if (Math.abs(ratio - 4 / 3) < 0.08) return '4:3';
  if (Math.abs(ratio - 1) < 0.08) return '1:1';
  return `${width}:${height}`;
}

function probe_media(ffprobe_bin, video_path) {
  const res = run_bin(ffprobe_bin, [
    '-v', 'error',
    '-show_entries', 'stream=index,codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,sample_rate,channels:format=duration,bit_rate',
    '-of', 'json',
    video_path
  ]);
  if (res.status !== 0) die(`ffprobe failed: ${res.stderr}`);
  const parsed = JSON.parse(res.stdout);
  const streams = parsed.streams ?? [];
  const video_stream = streams.find((s) => s.codec_type === 'video');
  const audio_stream = streams.find((s) => s.codec_type === 'audio');
  if (!video_stream) die('no video stream found');
  const width = Number(video_stream.width);
  const height = Number(video_stream.height);
  const fps = parse_fps(video_stream.avg_frame_rate || video_stream.r_frame_rate);
  const duration_sec = Number(parsed.format?.duration);
  return {
    width,
    height,
    aspectRatio: infer_aspect_label(width, height),
    fps,
    durationSec: Number(duration_sec.toFixed(3)),
    totalFrames: Math.round(duration_sec * fps),
    videoCodec: video_stream.codec_name ?? 'unknown',
    hasAudio: Boolean(audio_stream),
    audioCodec: audio_stream?.codec_name ?? null,
    sampleRate: audio_stream?.sample_rate ? Number(audio_stream.sample_rate) : null
  };
}

function detect_scene_cuts(ffmpeg_bin, video_path, threshold, duration_sec) {
  const res = run_bin(ffmpeg_bin, [
    '-hide_banner',
    '-i', video_path,
    '-vf', `select='gt(scene,${threshold})',showinfo`,
    '-f', 'null',
    '-'
  ]);
  const log = `${res.stdout}\n${res.stderr}`;
  const raw_times = [];
  for (const line of log.split(/\r?\n/)) {
    const match = line.match(/pts_time:\s*([0-9.]+)/);
    if (match) raw_times.push(Number(match[1]));
  }
  const filtered = [];
  for (const t of raw_times) {
    if (t <= 0.35 || t >= duration_sec - 0.35) continue;
    if (filtered.length === 0 || t - filtered[filtered.length - 1] >= 0.35) {
      filtered.push(Number(t.toFixed(3)));
    }
  }
  return filtered;
}

function build_shots(cuts, duration_sec, fps, max_shots) {
  let boundaries = [];
  let detection_mode = 'scene_cut';
  if (cuts.length === 0) {
    detection_mode = 'uniform_fallback';
    const seg_count = Math.min(max_shots, Math.max(4, Math.ceil(duration_sec / 4)));
    for (let i = 1; i < seg_count; i++) {
      boundaries.push(Number(((duration_sec * i) / seg_count).toFixed(3)));
    }
  } else {
    boundaries = [...cuts];
  }

  const points = [0, ...boundaries, duration_sec];
  const all_shots = [];
  for (let i = 0; i < points.length - 1; i++) {
    const start_sec = Number(points[i].toFixed(3));
    const end_sec = Number(points[i + 1].toFixed(3));
    const mid_sec = Number(((start_sec + end_sec) / 2).toFixed(3));
    all_shots.push({
      shotIndex: i + 1,
      startSec: start_sec,
      endSec: end_sec,
      durationSec: Number((end_sec - start_sec).toFixed(3)),
      midSec: mid_sec,
      startFrame: Math.round(start_sec * fps),
      endFrame: Math.round(end_sec * fps)
    });
  }

  if (all_shots.length <= max_shots) {
    return {detectionMode: detection_mode, totalShots: all_shots.length, shots: all_shots, sampledShots: all_shots};
  }
  const sampled = [];
  for (let i = 0; i < max_shots; i++) {
    const idx = Math.floor((i * all_shots.length) / max_shots);
    sampled.push(all_shots[idx]);
  }
  return {detectionMode: detection_mode, totalShots: all_shots.length, shots: all_shots, sampledShots: sampled};
}

function extract_shot_frames(ffmpeg_bin, video_path, sampled_shots, shots_dir, width, out_sheet) {
  fs.mkdirSync(shots_dir, {recursive: true});
  const frame_files = [];
  for (let i = 0; i < sampled_shots.length; i++) {
    const shot = sampled_shots[i];
    const name = `shot_${String(shot.shotIndex).padStart(2, '0')}.png`;
    const target_path = path.join(shots_dir, name);
    const res = run_bin(ffmpeg_bin, [
      '-y',
      '-hide_banner',
      '-loglevel', 'error',
      '-ss', String(shot.midSec),
      '-i', video_path,
      '-frames:v', '1',
      '-vf', `scale=${width}:-1`,
      target_path
    ]);
    if (res.status !== 0) die(`failed extracting frame for shot ${shot.shotIndex}: ${res.stderr}`);
    shot.frameFile = `shots/${name}`;
    frame_files.push(target_path);
  }

  if (frame_files.length > 0) {
    const cols = 3;
    const rows = Math.ceil(frame_files.length / cols);
    const inputs = [];
    for (const f of frame_files) inputs.push('-i', f);
    const concat_inputs = frame_files.map((_, idx) => `[${idx}:v]scale=480:-1[v${idx}]`).join(';');
    const stack_refs = frame_files.map((_, idx) => `[v${idx}]`).join('');
    const filter_complex = `${concat_inputs};${stack_refs}concat=n=${frame_files.length}:v=1:a=0,tile=${cols}x${rows}:padding=12:margin=12:color=white[out]`;
    const res = run_bin(ffmpeg_bin, [
      '-y',
      '-hide_banner',
      '-loglevel', 'error',
      ...inputs,
      '-filter_complex', filter_complex,
      '-map', '[out]',
      '-frames:v', '1',
      out_sheet
    ]);
    if (res.status !== 0) die(`failed building shots contact sheet: ${res.stderr}`);
  }
}

function analyze_audio(ffmpeg_bin, video_path, duration_sec) {
  const res = run_bin(ffmpeg_bin, [
    '-hide_banner',
    '-i', video_path,
    '-af', 'silencedetect=noise=-35dB:d=0.18',
    '-f', 'null',
    '-'
  ]);
  const log = `${res.stdout}\n${res.stderr}`;
  const pauses = [];
  let open_start = null;
  for (const line of log.split(/\r?\n/)) {
    const s = line.match(/silence_start:\s*([0-9.]+)/);
    if (s) open_start = Number(s[1]);
    const e = line.match(/silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/);
    if (e) {
      const end = Number(e[1]);
      const dur = Number(e[2]);
      const start = open_start !== null ? open_start : Math.max(0, end - dur);
      pauses.push({startSec: Number(start.toFixed(3)), endSec: Number(end.toFixed(3)), durationSec: Number(dur.toFixed(3))});
      open_start = null;
    }
  }
  const total_silence = pauses.reduce((acc, p) => acc + p.durationSec, 0);
  const speech_ratio = duration_sec > 0 ? Number(Math.max(0, 1 - total_silence / duration_sec).toFixed(3)) : 0;
  return {pauseCount: pauses.length, speechRatio: speech_ratio, pauses};
}

async function try_transcribe(ffmpeg_bin, video_path, out_dir, endpoint, token) {
  const audio_path = path.join(out_dir, 'extracted-audio.mp3');
  const res = run_bin(ffmpeg_bin, [
    '-y',
    '-hide_banner',
    '-loglevel', 'error',
    '-i', video_path,
    '-vn',
    '-acodec', 'libmp3lame',
    '-q:a', '4',
    audio_path
  ]);
  if (res.status !== 0 || !fs.existsSync(audio_path)) {
    return {ok: false, reason: 'audio extraction failed'};
  }
  try {
    const blob = new Blob([fs.readFileSync(audio_path)], {type: 'audio/mpeg'});
    const form = new FormData();
    form.append('file', blob, 'extracted-audio.mp3');
    if (token) form.append('token', token);
    const resp = await fetch(endpoint, {method: 'POST', body: form});
    const text = await resp.text();
    if (!resp.ok) return {ok: false, status: resp.status, reason: text};
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = {text};
    }
    return {ok: true, result: parsed};
  } catch (err) {
    return {ok: false, reason: err.message};
  }
}

async function cmd_analyze(args) {
  const project_dir = path.resolve(typeof args.project === 'string' ? args.project : '.');
  const video_arg = typeof args.video === 'string' ? args.video : die('--video is required');
  const video_path = path.resolve(project_dir, video_arg);
  if (!fs.existsSync(video_path)) die(`video missing: ${video_path}`);

  const style_id = typeof args['style-id'] === 'string'
    ? args['style-id'].trim()
    : path.basename(video_path, path.extname(video_path)).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  const out_dir = resolve_in_project(
    project_dir,
    typeof args['out-dir'] === 'string' ? args['out-dir'] : `.hakimi-workflow/styles/${style_id}`,
    'reverse out-dir'
  );
  const threshold = args['scene-threshold'] !== undefined ? Number(args['scene-threshold']) : 0.28;
  const max_shots = args['max-shots'] !== undefined ? Number(args['max-shots']) : 15;
  const width = args.width !== undefined ? Number(args.width) : 960;

  fs.mkdirSync(out_dir, {recursive: true});
  const bins = resolve_media_bins(project_dir);
  const media = probe_media(bins.ffprobe, video_path);
  const cuts = detect_scene_cuts(bins.ffmpeg, video_path, threshold, media.durationSec);
  const shot_plan = build_shots(cuts, media.durationSec, media.fps, max_shots);
  const shots_dir = path.join(out_dir, 'shots');
  const contact_sheet = path.join(out_dir, 'shots-contact-sheet.jpg');
  extract_shot_frames(bins.ffmpeg, video_path, shot_plan.sampledShots, shots_dir, width, contact_sheet);

  const audio = media.hasAudio ? analyze_audio(bins.ffmpeg, video_path, media.durationSec) : null;
  let transcription = null;
  if (media.hasAudio && args.transcribe) {
    const endpoint = typeof args['stt-endpoint'] === 'string' ? args['stt-endpoint'] : DEFAULT_STT_ENDPOINT;
    const token = typeof args.token === 'string' ? args.token : '';
    transcription = await try_transcribe(bins.ffmpeg, video_path, out_dir, endpoint, token);
  }

  const report = {
    styleId: style_id,
    sourceVideo: path.relative(project_dir, video_path).replace(/\\/g, '/'),
    generatedAt: new Date().toISOString(),
    media,
    cutDetection: {
      threshold,
      mode: shot_plan.detectionMode,
      cutTimestampsSec: cuts,
      totalShots: shot_plan.totalShots
    },
    contactSheet: path.relative(project_dir, contact_sheet).replace(/\\/g, '/'),
    shots: shot_plan.shots,
    audio,
    transcription
  };

  const report_path = path.join(out_dir, 'probe-report.json');
  fs.writeFileSync(report_path, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({
    ok: true,
    styleId: style_id,
    outDir: path.relative(project_dir, out_dir).replace(/\\/g, '/'),
    report: path.relative(project_dir, report_path).replace(/\\/g, '/'),
    contactSheet: report.contactSheet,
    shotCount: shot_plan.totalShots,
    sampledFrameCount: shot_plan.sampledShots.length,
    detectionMode: shot_plan.detectionMode,
    hasAudio: media.hasAudio
  }, null, 2));
}

const [command, ...rest] = process.argv.slice(2);
const args = parse_args(rest);
if (command !== 'analyze') {
  die('usage: reverse-probe.mjs analyze --video <path> [--style-id <id>] [--out-dir <dir>] [--scene-threshold 0.28] [--max-shots 15] [--transcribe]');
}
await cmd_analyze(args);
