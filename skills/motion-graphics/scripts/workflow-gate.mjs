import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const SKILL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATE_DIR_NAME = '.hakimi-workflow';
const FORMATS = {
  '4:3': {width: 1440, height: 1080},
  '9:16': {width: 1080, height: 1920},
  '16:9': {width: 1920, height: 1080}
};
const BACKGROUNDS = new Set(['warm-light', 'clean-dark', 'light-grid', 'dark-grid']);
const VISUAL_MODES = new Set(['logo-system', 'product-ui', 'terminal', 'editorial', 'abstract']);
const REFERENCES = {
  'openmontage-hook': {video: 'openmontage-hook.mp4', videoSha: 'cd6f13666c7a812aa1114f004afc7131c5054a2f418d544d5f60a3788756418b', sheet: 'openmontage-hook-contact-sheet.jpg', sheetSha: '819b62a4edcd39a55671917a84334c000d124f60b3a7601d9b8f2b6fc1afc952'},
  'openmontage-claude-pipeline': {video: 'openmontage-claude-pipeline.mp4', videoSha: '3af51afa723465e1a074cacdb6a1a21fcce8d35d769d0d70ddb5e4d102f60a3b', sheet: 'openmontage-claude-pipeline-contact-sheet.jpg', sheetSha: '6f74e579e0f64c134b546e28c92bcbad9c3c68fa6094055dc4b50fa700a5d7de'},
  'tsenta-apply-faster': {video: 'tsenta-apply-faster.mp4', videoSha: 'b1c0a157358288f7abe4d98b1eef1a31277f2da8acaa57e334709372e3cc087d', sheet: 'tsenta-apply-faster-contact-sheet.jpg', sheetSha: 'eba56cb88bb846ac7655258d96faeb95e88c30c94206e1fbea2337a926585b2e'},
  'tsenta-one-click-wall': {video: 'tsenta-one-click-wall.mp4', videoSha: 'c8ee2b878406f42553acd43ed3cd4fb0de49f0fc2e4450bdeaaa05168122d2d1', sheet: 'tsenta-one-click-wall-contact-sheet.jpg', sheetSha: '927371a077071145f840cfb44f57c4dfa51d5d175be56ce7c05c50b6c46f1672'},
  'kickbacks-same-run-editor': {video: 'kickbacks-same-run-editor.mp4', videoSha: '046ead08cd510826973e8a020e092239095ab4a414982ffbec7117a4bc515172', sheet: 'kickbacks-same-run-editor-contact-sheet.jpg', sheetSha: '4d65cc76e13c0032f30207ece0a1660ef65f1ff74fc729d05070dd0de62710b8'},
  'smartlead-prewarmed-burn': {video: 'smartlead-prewarmed-burn.mp4', videoSha: '4513230b6af38e468206ff5659135ae706b26241674e1f0790db8977bd8d12f0', sheet: 'smartlead-prewarmed-burn-contact-sheet.jpg', sheetSha: 'd28e64ea8687e9046449f919ae1df37e7c2a896f74bc44957df57d137789f34e'}
};
const SCORE_KEYS = ['research_fidelity', 'reference_fidelity', 'concept_specificity', 'product_authenticity', 'mobile_readability', 'composition', 'motion_causality', 'material_restraint'];
const MULTI_FLAGS = new Set(['source', 'logo', 'surface']);
const BRIEF_HEADINGS = [['Product or concept', '产品或概念'], ['Authoritative sources', '权威来源'], ['Real visual language', '真实视觉语言'], ['Closest approved mechanism', '最接近的已核准机制'], ['Motion plan', '动效方案'], ['Avoid', '规避项']];
const OBS_HEADINGS = [['Composition', '构图'], ['Camera', '镜头'], ['Identity', '品牌识别'], ['Research match', '调研匹配'], ['Anti-pattern', '反模式规避']];

function die(message) {
  console.error(`GATE BLOCKED: ${message}`);
  process.exit(1);
}

function parse_args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const value = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    if (MULTI_FLAGS.has(key)) {
      out[key] ??= [];
      out[key].push(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

function required(args, key, min_len = 1) {
  const value = args[key];
  if (typeof value !== 'string' || value.trim().length < min_len) {
    die(`--${key} is required`);
  }
  return value.trim();
}

function paths_for(project_arg = '.') {
  const project = path.resolve(project_arg);
  const state = path.join(project, STATE_DIR_NAME);
  return {
    project,
    state,
    manifest: path.join(state, 'render-brief.json'),
    research: path.join(state, 'research-manifest.json')
  };
}

function read_json(file_path, label) {
  if (!fs.existsSync(file_path)) die(`${label} not found: ${file_path}`);
  try {
    return JSON.parse(fs.readFileSync(file_path, 'utf8'));
  } catch (error) {
    die(`${label} is invalid JSON: ${error.message}`);
  }
}

function write_json(file_path, data) {
  fs.mkdirSync(path.dirname(file_path), {recursive: true});
  fs.writeFileSync(file_path, `${JSON.stringify(data, null, 2)}\n`);
}

function file_sha256(file_path) {
  return crypto.createHash('sha256').update(fs.readFileSync(file_path)).digest('hex');
}

function verified_file(file_path, expected_sha, label) {
  if (!fs.existsSync(file_path)) die(`${label} missing: ${file_path}`);
  const actual = file_sha256(file_path);
  if (actual !== expected_sha) die(`${label} hash mismatch`);
  return actual;
}

function assert_inside_project(project_dir, resolved_path, label = 'path') {
  const root = path.resolve(project_dir);
  const target = path.resolve(resolved_path);
  const rel = path.relative(root, target);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    die(`${label} must stay inside project directory (${root}): ${target}`);
  }
  return target;
}

function resolve_in_project(project_dir, target_file, label = 'path') {
  return assert_inside_project(project_dir, path.resolve(project_dir, target_file), label);
}

function validate_source(value) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    die(`invalid source URL: ${value}`);
  }
  if (parsed.protocol !== 'https:') die(`source must use https: ${value}`);
  return parsed.href;
}

function validate_asset(project_dir, target_file, kind) {
  const resolved = resolve_in_project(project_dir, target_file);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    die(`${kind} asset missing: ${resolved}`);
  }
  const size = fs.statSync(resolved).size;
  if (size < 32 || size > 20 * 1024 * 1024) {
    die(`${kind} asset size invalid: ${resolved}`);
  }
  const ext = path.extname(resolved).toLowerCase();
  if (!['.svg', '.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    die(`${kind} asset must be SVG, PNG, JPG, or WebP: ${resolved}`);
  }
  if (ext === '.svg') {
    const text = fs.readFileSync(resolved, 'utf8');
    if (!/<svg[\s>]/i.test(text)) die(`invalid SVG: ${resolved}`);
    if (/<script|<foreignObject|\bon\w+\s*=|(?:href|xlink:href)\s*=\s*["']\s*(?:https?:|data:|javascript:)/i.test(text)) {
      die(`unsafe or externally-referenced SVG: ${resolved}`);
    }
  }
  return {kind, path: resolved, sha256: file_sha256(resolved), bytes: size};
}

function verify_asset(record) {
  verified_file(record.path, record.sha256, `${record.kind} asset`);
}

function escape_regex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validate_brief(file_path, heading_pairs, min_chars = 200) {
  if (!fs.existsSync(file_path)) die(`brief not found: ${file_path}`);
  const text = fs.readFileSync(file_path, 'utf8');
  if (text.trim().length < min_chars) {
    die(`brief requires at least ${min_chars} characters`);
  }
  for (const pair of heading_pairs) {
    const list = Array.isArray(pair) ? pair : [pair];
    const pattern = list.map(escape_regex).join('|');
    if (!new RegExp(`^## (?:${pattern})\\s*$`, 'mi').test(text)) {
      die(`missing heading: ## ${list.join(' / ')}`);
    }
  }
  return file_sha256(file_path);
}

function load_style_profile(project_dir, file_arg) {
  const resolved = resolve_in_project(project_dir, file_arg);
  const parsed = read_json(resolved, 'style profile');
  if (!parsed.styleId || !parsed.visualStyle || !parsed.motionGrammar) {
    die('style profile must include styleId, visualStyle, and motionGrammar');
  }
  return {path: resolved, sha256: file_sha256(resolved), styleId: parsed.styleId};
}

function cmd_research(args) {
  const p = paths_for(args.project);
  const research_mode = required(args, 'research-mode');
  const visual_mode = required(args, 'visual-mode');
  const product = required(args, 'product', 2);
  const reference_id = required(args, 'reference');
  if (!['authentic', 'abstract'].includes(research_mode)) {
    die('--research-mode must be authentic or abstract');
  }
  if (!VISUAL_MODES.has(visual_mode)) {
    die(`--visual-mode must be one of ${[...VISUAL_MODES].join(', ')}`);
  }
  if (reference_id !== 'custom' && !REFERENCES[reference_id]) {
    die(`--reference must be custom or one of ${Object.keys(REFERENCES).join(', ')}`);
  }
  if (research_mode === 'abstract' && visual_mode !== 'abstract') {
    die('abstract research requires --visual-mode abstract');
  }
  if (research_mode === 'authentic' && visual_mode === 'abstract') {
    die('authentic research cannot use --visual-mode abstract');
  }
  const brief = resolve_in_project(p.project, required(args, 'brief'));
  const brief_sha = validate_brief(brief, BRIEF_HEADINGS, 200);
  const sources = [...new Set((args.source ?? []).map(validate_source))];
  if (sources.length > 4) die('use at most four authoritative sources');
  const logos = (args.logo ?? []).map((f) => validate_asset(p.project, f, 'logo'));
  const surfaces = (args.surface ?? []).map((f) => validate_asset(p.project, f, 'surface'));
  if (logos.length + surfaces.length > 8) die('use at most eight research assets');
  if (research_mode === 'authentic' && sources.length === 0 && logos.length === 0) {
    die('authentic research requires at least one --source or --logo');
  }
  if (['product-ui', 'editorial'].includes(visual_mode) && surfaces.length === 0) {
    die(`${visual_mode} requires at least one --surface`);
  }
  let custom_video = null;
  if (typeof args['reference-video'] === 'string') {
    const resolved_video = resolve_in_project(p.project, args['reference-video']);
    if (!fs.existsSync(resolved_video)) die(`custom reference video missing: ${resolved_video}`);
    custom_video = {path: resolved_video, sha256: file_sha256(resolved_video)};
  }
  const style_profile = typeof args['style-profile'] === 'string'
    ? load_style_profile(p.project, args['style-profile'])
    : null;
  const cache_key = crypto.createHash('sha256').update(JSON.stringify({
    research_mode, visual_mode, product, reference_id, brief_sha, sources, logos, surfaces, custom_video, style_profile
  })).digest('hex');
  if (fs.existsSync(p.research)) {
    const old = read_json(p.research, 'research manifest');
    if (old.cacheKey === cache_key) {
      verified_file(old.brief, old.briefSha, 'research brief');
      for (const item of [...old.logos, ...old.surfaces]) verify_asset(item);
      if (old.customReferenceVideo) {
        verified_file(old.customReferenceVideo.path, old.customReferenceVideo.sha256, 'custom reference video');
      }
      if (old.styleProfile) {
        verified_file(old.styleProfile.path, old.styleProfile.sha256, 'style profile');
      }
      console.log('RESEARCH CACHE HIT');
      return;
    }
  }
  write_json(p.research, {
    version: 4,
    status: 'RESEARCH_READY',
    createdAt: new Date().toISOString(),
    cacheKey: cache_key,
    researchMode: research_mode,
    visualMode: visual_mode,
    product,
    referenceId: reference_id,
    customReferenceVideo: custom_video,
    styleProfile: style_profile,
    brief,
    briefSha: brief_sha,
    sources,
    logos,
    surfaces
  });
  console.log('RESEARCH READY');
  console.log(`Reference selected: ${reference_id}`);
  if (style_profile) console.log(`Style profile bound: ${style_profile.styleId}`);
}

function load_research(p, file_arg) {
  const file_path = resolve_in_project(p.project, file_arg);
  const data = read_json(file_path, 'research manifest');
  if (data.status !== 'RESEARCH_READY') die(`research blocked from status ${data.status}`);
  verified_file(data.brief, data.briefSha, 'research brief');
  for (const item of [...(data.logos ?? []), ...(data.surfaces ?? [])]) verify_asset(item);
  if (data.customReferenceVideo) {
    verified_file(data.customReferenceVideo.path, data.customReferenceVideo.sha256, 'custom reference video');
  }
  if (data.styleProfile) {
    verified_file(data.styleProfile.path, data.styleProfile.sha256, 'style profile');
  }
  if (data.referenceId !== 'custom' && !REFERENCES[data.referenceId]) {
    die('research reference is invalid');
  }
  return {file: file_path, data, sha256: file_sha256(file_path)};
}

function cmd_init(args) {
  const p = paths_for(args.project);
  const research_arg = typeof args.research === 'string' ? args.research : path.join(STATE_DIR_NAME, 'research-manifest.json');
  const research_record = load_research(p, research_arg);
  const format = required(args, 'format');
  const background = required(args, 'background');
  const claim_source = required(args, 'claim-source', 3);
  const beat = required(args, 'beat', 10);
  const duration = Number(required(args, 'duration'));
  const tolerance = args.tolerance !== undefined ? Number(args.tolerance) : (duration > 15 ? 1.0 : 0.3);
  if (!FORMATS[format]) die(`--format must be one of ${Object.keys(FORMATS).join(', ')}`);
  if (!BACKGROUNDS.has(background)) die(`--background must be one of ${[...BACKGROUNDS].join(', ')}`);
  if (!Number.isFinite(duration) || duration < 2 || duration > 600) {
    die('--duration must be 2–600 seconds');
  }
  if (!Number.isFinite(tolerance) || tolerance <= 0 || tolerance > 10) {
    die('--tolerance must be between 0 and 10 seconds');
  }
  const style_profile = typeof args['style-profile'] === 'string'
    ? load_style_profile(p.project, args['style-profile'])
    : research_record.data.styleProfile ?? null;
  if (style_profile) {
    verified_file(style_profile.path, style_profile.sha256, 'style profile');
  }
  const ref_id = research_record.data.referenceId;
  let reference_video;
  let reference_sheet = null;
  let reference_video_sha;
  let reference_sheet_sha = null;
  if (ref_id === 'custom') {
    const custom_arg = typeof args['reference-video'] === 'string'
      ? resolve_in_project(p.project, args['reference-video'])
      : research_record.data.customReferenceVideo?.path;
    if (!custom_arg || !fs.existsSync(custom_arg)) {
      die('custom reference requires --reference-video pointing to an existing media file');
    }
    reference_video = custom_arg;
    reference_video_sha = file_sha256(reference_video);
    if (typeof args['reference-sheet'] === 'string') {
      reference_sheet = resolve_in_project(p.project, args['reference-sheet']);
      if (!fs.existsSync(reference_sheet)) die(`custom reference sheet missing: ${reference_sheet}`);
      reference_sheet_sha = file_sha256(reference_sheet);
    }
  } else {
    const ref = REFERENCES[ref_id];
    reference_video = path.join(SKILL_DIR, 'assets', 'references', ref.video);
    reference_sheet = path.join(SKILL_DIR, 'assets', 'references', ref.sheet);
    reference_video_sha = verified_file(reference_video, ref.videoSha, 'approved reference video');
    reference_sheet_sha = verified_file(reference_sheet, ref.sheetSha, 'approved reference contact sheet');
  }
  write_json(p.manifest, {
    version: 4,
    status: 'REFERENCE_READY',
    createdAt: new Date().toISOString(),
    format,
    dimensions: FORMATS[format],
    background,
    referenceId: ref_id,
    referenceVideo: reference_video,
    referenceSheet: reference_sheet,
    referenceVideoSha: reference_video_sha,
    referenceSheetSha: reference_sheet_sha,
    styleProfile: style_profile,
    researchManifest: research_record.file,
    researchManifestSha: research_record.sha256,
    researchMode: research_record.data.researchMode,
    visualMode: research_record.data.visualMode,
    product: research_record.data.product,
    claimSource: claim_source,
    beat,
    requestedDuration: duration,
    durationTolerance: tolerance
  });
  console.log(`REFERENCE READY: ${reference_video}`);
  if (reference_sheet) console.log(`CONTACT SHEET READY: ${reference_sheet}`);
  if (style_profile) console.log(`STYLE PROFILE READY: ${style_profile.styleId}`);
  console.log('Build is not authorized. Inspect research and reference media, then run inspect.');
}

function verify_research_from_manifest(manifest) {
  verified_file(manifest.researchManifest, manifest.researchManifestSha, 'research manifest');
  const research_data = read_json(manifest.researchManifest, 'research manifest');
  verified_file(research_data.brief, research_data.briefSha, 'research brief');
  for (const item of [...(research_data.logos ?? []), ...(research_data.surfaces ?? [])]) {
    verify_asset(item);
  }
  if (manifest.styleProfile) {
    verified_file(manifest.styleProfile.path, manifest.styleProfile.sha256, 'style profile');
  }
  return research_data;
}

function verify_reference_files(manifest) {
  verified_file(manifest.referenceVideo, manifest.referenceVideoSha, 'reference video');
  if (manifest.referenceSheet && manifest.referenceSheetSha) {
    verified_file(manifest.referenceSheet, manifest.referenceSheetSha, 'reference contact sheet');
  }
}

function cmd_inspect(args) {
  const p = paths_for(args.project);
  const manifest = read_json(p.manifest, 'render manifest');
  if (!['REFERENCE_READY', 'BUILD_AUTHORIZED'].includes(manifest.status)) {
    die(`inspect blocked from status ${manifest.status}`);
  }
  verify_research_from_manifest(manifest);
  verify_reference_files(manifest);
  const observations = resolve_in_project(p.project, required(args, 'observations'));
  const observations_sha = validate_brief(observations, OBS_HEADINGS, 200);
  manifest.status = 'BUILD_AUTHORIZED';
  manifest.referenceObservations = observations;
  manifest.referenceObservationsSha = observations_sha;
  manifest.referenceInspectedAt = new Date().toISOString();
  write_json(p.manifest, manifest);
  console.log('BUILD AUTHORIZED');
}

function cmd_candidate(args) {
  const p = paths_for(args.project);
  const manifest = read_json(p.manifest, 'render manifest');
  if (!['BUILD_AUTHORIZED', 'AWAITING_CRITIC', 'QA_REJECTED'].includes(manifest.status)) {
    die(`candidate blocked from status ${manifest.status}`);
  }
  verify_research_from_manifest(manifest);
  verified_file(manifest.referenceObservations, manifest.referenceObservationsSha, 'reference observations');
  const render_file = resolve_in_project(p.project, required(args, 'render'));
  const sheet_file = resolve_in_project(p.project, required(args, 'contact-sheet'));
  const probe_file = resolve_in_project(p.project, required(args, 'probe'));
  if (!fs.existsSync(render_file)) die(`candidate render missing: ${render_file}`);
  if (!fs.existsSync(sheet_file)) die(`candidate contact sheet missing: ${sheet_file}`);
  const probe = read_json(probe_file, 'candidate probe');
  const stream = probe.streams?.[0];
  const width = Number(stream?.width);
  const height = Number(stream?.height);
  const duration = Number(probe.format?.duration);
  const tolerance = Number(manifest.durationTolerance ?? 0.5);
  if (width !== manifest.dimensions.width || height !== manifest.dimensions.height) {
    die(`candidate dimensions ${width}x${height} do not match ${manifest.dimensions.width}x${manifest.dimensions.height}`);
  }
  if (!Number.isFinite(duration) || Math.abs(duration - manifest.requestedDuration) > tolerance) {
    die(`candidate duration ${duration}s differs from ${manifest.requestedDuration}s (tolerance ${tolerance}s)`);
  }
  manifest.status = 'AWAITING_CRITIC';
  manifest.candidateRender = render_file;
  manifest.candidateRenderSha = file_sha256(render_file);
  manifest.candidateSheet = sheet_file;
  manifest.candidateSheetSha = file_sha256(sheet_file);
  manifest.candidateProbe = probe_file;
  manifest.candidateCreatedAt = new Date().toISOString();
  write_json(p.manifest, manifest);
  console.log('CANDIDATE EVIDENCE READY');
  console.log('Delivery is blocked pending visual critic.');
}

function cmd_qa(args) {
  const p = paths_for(args.project);
  const manifest = read_json(p.manifest, 'render manifest');
  if (!['AWAITING_CRITIC', 'QA_REJECTED'].includes(manifest.status)) {
    die(`QA blocked from status ${manifest.status}`);
  }
  const qa_mode = typeof args.mode === 'string' ? args.mode.trim() : 'strict';
  if (!['strict', 'fast'].includes(qa_mode)) {
    die('--mode must be strict or fast');
  }
  verify_research_from_manifest(manifest);
  verify_reference_files(manifest);
  verified_file(manifest.referenceObservations, manifest.referenceObservationsSha, 'reference observations');
  verified_file(manifest.candidateRender, manifest.candidateRenderSha, 'candidate render');
  verified_file(manifest.candidateSheet, manifest.candidateSheetSha, 'candidate sheet');
  const critic_path = resolve_in_project(p.project, required(args, 'critic'));
  const critic = read_json(critic_path, 'critic JSON');
  const failures = [];
  const min_item_score = qa_mode === 'fast' ? 7 : 8;
  const min_avg_score = qa_mode === 'fast' ? 7.5 : 8.5;
  if (qa_mode === 'strict' && critic.critic !== 'independent') {
    failures.push('critic must be independent in strict mode');
  }
  if (qa_mode === 'fast' && !['independent', 'self'].includes(critic.critic)) {
    failures.push('critic must be independent or self in fast mode');
  }
  if (critic.referenceId !== manifest.referenceId) failures.push('critic referenceId mismatch');
  if (critic.verdict !== 'pass') failures.push('critic verdict is not pass');
  if (!Array.isArray(critic.hardFailures)) {
    failures.push('hardFailures must be an array');
  } else if (critic.hardFailures.length) {
    failures.push(...critic.hardFailures.map((item) => `hard failure: ${item}`));
  }
  if (!Array.isArray(critic.notes) || critic.notes.length === 0) {
    failures.push('critic notes are required');
  }
  const values = [];
  for (const key of SCORE_KEYS) {
    const value = Number(critic.scores?.[key]);
    if (!Number.isInteger(value) || value < 0 || value > 10) {
      failures.push(`invalid score: ${key}`);
    } else {
      values.push(value);
      if (value < min_item_score) failures.push(`${key} below ${min_item_score} (${value})`);
    }
  }
  const average = values.length === SCORE_KEYS.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  if (average < min_avg_score) failures.push(`average below ${min_avg_score} (${average.toFixed(2)})`);
  if (failures.length) {
    manifest.status = 'QA_REJECTED';
    manifest.lastQaAt = new Date().toISOString();
    manifest.lastQaFailures = failures;
    write_json(p.manifest, manifest);
    die(failures.join('; '));
  }
  manifest.status = 'DELIVERY_AUTHORIZED';
  manifest.qaMode = qa_mode;
  manifest.deliveryAuthorizedAt = new Date().toISOString();
  manifest.critic = critic_path;
  manifest.criticSha = file_sha256(critic_path);
  manifest.scoreAverage = average;
  write_json(p.manifest, manifest);
  console.log(`DELIVERY AUTHORIZED (${qa_mode}, average ${average.toFixed(2)})`);
}

function cmd_clean(args) {
  const project_dir = path.resolve(typeof args.project === 'string' ? args.project : '.');
  const scope = typeof args.scope === 'string' ? args.scope.trim() : 'all';
  const dry_run = Boolean(args['dry-run']);
  const scope_map = {
    cache: [STATE_DIR_NAME],
    assets: ['public/audio', 'public/assets', 'public/research'],
    out: ['out']
  };
  if (scope !== 'all' && !scope_map[scope]) {
    die('--scope must be one of cache, assets, out, all');
  }
  const targets = scope === 'all'
    ? [...scope_map.cache, ...scope_map.assets, ...scope_map.out]
    : scope_map[scope];
  const processed = [];
  for (const rel_path of targets) {
    const abs_path = resolve_in_project(project_dir, rel_path, 'clean target');
    if (!fs.existsSync(abs_path)) continue;
    if (!dry_run) {
      fs.rmSync(abs_path, {recursive: true, force: true});
    }
    processed.push(rel_path);
  }
  console.log(JSON.stringify({
    ok: true,
    projectDir: project_dir,
    scope,
    dryRun: dry_run,
    items: processed
  }, null, 2));
}

const [command, ...rest] = process.argv.slice(2);
const args = parse_args(rest);
if (!['research', 'init', 'inspect', 'candidate', 'qa', 'clean'].includes(command)) {
  die('usage: workflow-gate.mjs <research|init|inspect|candidate|qa|clean> [options]');
}
if (command === 'research') cmd_research(args);
if (command === 'init') cmd_init(args);
if (command === 'inspect') cmd_inspect(args);
if (command === 'candidate') cmd_candidate(args);
if (command === 'qa') cmd_qa(args);
if (command === 'clean') cmd_clean(args);
