import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const PROJECT_DIR = import.meta.dirname;
const DEMO_DIR = path.resolve(PROJECT_DIR, "..");
const SERIES_DIR = path.join(DEMO_DIR, "series");
const ASSETS_CLIPS_DIR = path.join(PROJECT_DIR, "assets", "clips");
const GENERATED_COMPS_DIR = path.join(PROJECT_DIR, "compositions", "generated");

const config = JSON.parse(
  readFileSync(path.join(PROJECT_DIR, "trailer.config.json"), "utf8"),
);

const W = config.width ?? 1920;
const H = config.height ?? 1080;
const defaults = {
  trimMode: "gameplay",
  maxDurationSec: 14,
  playbackRate: 1.0,
  hasAudio: true,
  showChapterBanner: true,
  chapterBannerDurationSec: 3.0,
  showCallouts: true,
  maxCalloutsPerClip: 2,
  ...config.defaults,
};

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttrJson(obj) {
  return escapeHtml(JSON.stringify(obj));
}

function readJsonIfExists(filePath) {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Maps a normalized [0..1] point from a source video's viewport into the
 * destination 1920x1080 canvas when the video is displayed with
 * `object-fit: contain`.
 */
function mapContainPoint(srcViewport, normX, normY) {
  const srcW = srcViewport?.width || 1440;
  const srcH = srcViewport?.height || 1000;
  const scale = Math.min(W / srcW, H / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const offsetX = (W - drawW) / 2;
  const offsetY = (H - drawH) / 2;
  return {
    x: Math.round(offsetX + normX * drawW),
    y: Math.round(offsetY + normY * drawH),
  };
}

function syncClipAsset(slug, sourceVideoPath) {
  mkdirSync(ASSETS_CLIPS_DIR, { recursive: true });
  const destPath = path.join(ASSETS_CLIPS_DIR, `${slug}.mp4`);
  const needsCopy =
    !existsSync(destPath) ||
    statSync(sourceVideoPath).mtimeMs > statSync(destPath).mtimeMs ||
    statSync(sourceVideoPath).size !== statSync(destPath).size;
  if (needsCopy) {
    copyFileSync(sourceVideoPath, destPath);
  }
  return `assets/clips/${slug}.mp4`;
}

/**
 * Instantiates a reusable scene template into `compositions/generated/<id>.html`
 * with matching `data-composition-id`, `window.__timelines["<id>"]`, and
 * per-instance template placeholders so every banner/callout has isolated data.
 */
function writeInstancedScene(templateFile, instanceId, templateId, tokens = {}) {
  mkdirSync(GENERATED_COMPS_DIR, { recursive: true });
  const raw = readFileSync(
    path.join(PROJECT_DIR, "compositions", templateFile),
    "utf8",
  );
  let instanced = raw
    .replaceAll(
      `data-composition-id="${templateId}"`,
      `data-composition-id="${instanceId}"`,
    )
    .replaceAll(
      `window.__timelines["${templateId}"]`,
      `window.__timelines["${instanceId}"]`,
    )
    .replaceAll(
      `window.__timelines['${templateId}']`,
      `window.__timelines['${instanceId}']`,
    );
  for (const [k, v] of Object.entries(tokens)) {
    instanced = instanced.replaceAll(`__${k}__`, String(v));
  }
  writeFileSync(
    path.join(GENERATED_COMPS_DIR, `${instanceId}.html`),
    instanced,
    "utf8",
  );
  return `compositions/generated/${instanceId}.html`;
}

// Clean previously generated instanced scenes
rmSync(GENERATED_COMPS_DIR, { recursive: true, force: true });

// 1. Discover episodes from series.json (or trailer.config.json clips array)
const seriesManifest = readJsonIfExists(path.join(SERIES_DIR, "series.json"));
if (!seriesManifest || !Array.isArray(seriesManifest.episodes)) {
  throw new Error(
    `Missing or invalid ${path.join(SERIES_DIR, "series.json")}. Run 'npm run demo:series' first.`,
  );
}

const requestedClips =
  config.clips === "auto" || !Array.isArray(config.clips)
    ? seriesManifest.episodes
        .filter((ep) => ep.hasVideo)
        .map((ep) => ({ slug: ep.slug, label: ep.title }))
    : config.clips;

if (requestedClips.length === 0) {
  throw new Error(
    "No recorded episode videos found. Run 'npm run demo:series' (with DEMO_VIDEO=1) first.",
  );
}

// 2. Build timeline layout from each episode's timeline.json
const introDur = round3(config.intro?.durationSec ?? 3.2);
const outroDur = round3(config.outro?.durationSec ?? 3.8);

let cursor = introDur;
const videoTags = [];
const bannerTags = [];
const calloutTags = [];
let zVideo = 10;
let zBanner = 30;
let zCallout = 50;

requestedClips.forEach((clipSpec, idx) => {
  const epDir = path.join(SERIES_DIR, clipSpec.slug);
  const srcVideo = path.join(epDir, "video.mp4");
  if (!existsSync(srcVideo)) {
    console.warn(`[main-video] Skipping ${clipSpec.slug}: missing video.mp4`);
    return;
  }

  const timeline = readJsonIfExists(path.join(epDir, "timeline.json"));
  const episode = readJsonIfExists(path.join(epDir, "episode.json"));
  const assetSrc = syncClipAsset(clipSpec.slug, srcVideo);

  const trimMode = clipSpec.trimMode ?? defaults.trimMode;
  const playbackRate = clipSpec.playbackRate ?? defaults.playbackRate;
  const hasAudio = clipSpec.hasAudio ?? defaults.hasAudio;

  // Determine source trim window [mediaStartSec, mediaEndSec] from timeline.json
  const totalSrcSec =
    (timeline?.video?.durationMs ??
      (episode?.video?.durationSec ?? 15) * 1000) / 1000;
  let mediaStartSec = 0;
  let mediaEndSec = totalSrcSec;

  if (trimMode === "gameplay" && timeline?.segments?.gameplay) {
    mediaStartSec = timeline.segments.gameplay.startMs / 1000;
    mediaEndSec = timeline.segments.gameplay.endMs / 1000;
  }

  if (typeof clipSpec.offsetSec === "number" && clipSpec.offsetSec > 0) {
    mediaStartSec = Math.min(mediaEndSec - 1, mediaStartSec + clipSpec.offsetSec);
  }

  const availableSrcSec = Math.max(0.5, mediaEndSec - mediaStartSec);
  const maxDur = clipSpec.maxDurationSec ?? defaults.maxDurationSec;
  const rawClipDurSec = availableSrcSec / playbackRate;
  const clipDurSec = round3(
    maxDur > 0 ? Math.min(rawClipDurSec, maxDur) : rawClipDurSec,
  );
  const clipStartSec = round3(cursor);
  const clipId = `clip-${idx + 1}`;
  const audioAttrs = hasAudio
    ? `playsinline data-has-audio="true"`
    : `muted playsinline`;

  videoTags.push(
    `    <video id="${clipId}" class="clip" src="${escapeHtml(assetSrc)}" data-start="${clipStartSec}" data-duration="${clipDurSec}" data-media-start="${round3(mediaStartSec)}" data-playback-rate="${playbackRate}" data-track-index="1" ${audioAttrs} style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;object-fit:contain;z-index:${zVideo++};"></video>`,
  );

  // Chapter lower-third banner
  const showBanner = clipSpec.showChapterBanner ?? defaults.showChapterBanner;
  const bannerDur = round3(
    Math.min(
      clipDurSec - 0.2,
      clipSpec.chapterBannerDurationSec ?? defaults.chapterBannerDurationSec,
    ),
  );
  if (showBanner && bannerDur >= 1.2) {
    const bannerId = `banner-${idx + 1}`;
    const label = clipSpec.label ?? episode?.title ?? clipSpec.slug;
    const vars = {
      eyebrow: `0${idx + 1} · ${config.projectName}`,
      title: label.replace(/^Episode\s+\d+\s*[—:-]\s*/i, ""),
    };
    const bannerSrc = writeInstancedScene(
      "chapter-banner.html",
      bannerId,
      "chapter-banner",
      {
        EYEBROW: escapeHtml(vars.eyebrow),
        TITLE: escapeHtml(vars.title),
      },
    );
    bannerTags.push(
      `    <div id="${bannerId}" class="clip" data-composition-id="${bannerId}" data-composition-src="${bannerSrc}" data-variable-values="${escapeAttrJson(vars)}" data-start="${round3(clipStartSec + 0.15)}" data-duration="${bannerDur}" data-track-index="2" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="position:absolute;inset:0;z-index:${zBanner++};"></div>`,
    );
  }

  // Interaction callout overlays driven by timeline.json click/marker events
  const showCallouts = clipSpec.showCallouts ?? defaults.showCallouts;
  const maxCallouts =
    clipSpec.maxCalloutsPerClip ?? defaults.maxCalloutsPerClip;
  if (showCallouts && maxCallouts > 0 && Array.isArray(timeline?.events)) {
    const windowStartMs = mediaStartSec * 1000;
    const windowEndMs = windowStartMs + clipDurSec * playbackRate * 1000;
    const candidates = timeline.events
      .filter(
        (ev) =>
          (ev.kind === "click" || ev.kind === "marker") &&
          ev.point &&
          ev.startMs >= windowStartMs + 400 &&
          ev.startMs <= windowEndMs - 900,
      )
      .slice(0, maxCallouts);

    candidates.forEach((ev, cIdx) => {
      const localSec = (ev.startMs - windowStartMs) / 1000 / playbackRate;
      const absStart = round3(clipStartSec + localSec);
      const dur = round3(Math.min(1.1, clipStartSec + clipDurSec - absStart));
      if (dur < 0.4) return;
      const mapped = mapContainPoint(
        timeline.viewport,
        ev.point.normX,
        ev.point.normY,
      );
      const fxId = `fx-${idx + 1}-${cIdx + 1}`;
      const fxVars = {
        x: mapped.x,
        y: mapped.y,
        label: ev.target?.text || ev.label || "",
      };
      const fxSrc = writeInstancedScene("fx-overlay.html", fxId, "fx-overlay", {
        FX_X: mapped.x,
        FX_Y: mapped.y,
      });
      calloutTags.push(
        `    <div id="${fxId}" class="clip" data-composition-id="${fxId}" data-composition-src="${fxSrc}" data-variable-values="${escapeAttrJson(fxVars)}" data-start="${absStart}" data-duration="${dur}" data-track-index="3" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="position:absolute;inset:0;z-index:${zCallout++};"></div>`,
      );
    });
  }

  cursor = round3(cursor + clipDurSec);
});

const outroStart = round3(cursor);
const totalDuration = round3(outroStart + outroDur);

const t = config.theme ?? {};
const rootVars = [
  { id: "bgCanvas", type: "color", label: "Canvas", default: t.canvas ?? "#0f123c" },
  { id: "bgSurface", type: "color", label: "Surface", default: t.surface ?? "#231f4b" },
  { id: "brandColor", type: "color", label: "Brand", default: t.brand ?? "#a991ff" },
  { id: "accentColor", type: "color", label: "Accent", default: t.accent ?? "#d9d042" },
  { id: "textColor", type: "color", label: "Text", default: t.text ?? "#dfe5ff" },
  { id: "textMuted", type: "color", label: "Muted", default: t.textMuted ?? "#b5bee6" },
];

const indexHtml = `<!DOCTYPE html>
<html lang="en" data-composition-variables='${JSON.stringify(rootVars)}'>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(config.projectName)} — Main Demo Video</title>
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: var(--bgCanvas, #0f123c); overflow: hidden; }
    #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
    .backdrop { position: absolute; inset: 0; background: var(--bgCanvas, #0f123c); z-index: 0; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${totalDuration}" data-width="${W}" data-height="${H}">
    <div class="backdrop"></div>
    <div id="intro" class="clip" data-composition-id="intro" data-composition-src="compositions/intro.html" data-variable-values="${escapeAttrJson(config.intro ?? {})}" data-start="0" data-duration="${introDur}" data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="position:absolute;inset:0;z-index:20;"></div>
${videoTags.join("\n")}
${bannerTags.join("\n")}
${calloutTags.join("\n")}
    <div id="outro" class="clip" data-composition-id="outro" data-composition-src="compositions/outro.html" data-variable-values="${escapeAttrJson(config.outro ?? {})}" data-start="${outroStart}" data-duration="${outroDur}" data-track-index="1" data-track-kind="graphics" data-width="${W}" data-height="${H}" style="position:absolute;inset:0;z-index:80;"></div>
  </div>
  <script>
    window.__timelines = window.__timelines || {};
    window.__timelines["main"] = gsap.timeline({ paused: true });
  </script>
</body>
</html>
`;

writeFileSync(path.join(PROJECT_DIR, "index.html"), indexHtml, "utf8");
console.log(
  `[main-video] Generated index.html (${videoTags.length} clip(s), ${bannerTags.length} banner(s), ${calloutTags.length} callout(s), total ${totalDuration}s)`,
);
