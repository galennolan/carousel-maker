#!/usr/bin/env node
/**
 * Campus Content Studio — Local Motion Video MP4 Renderer
 *
 * Uses @remotion/bundler + @remotion/renderer locally (zero cloud, zero database).
 * Tuned for Windows i3 / 8 GB RAM:
 *  - Default concurrency: 1 (no parallel rendering)
 *  - disallowParallelEncoding: true
 *  - hardwareAcceleration: 'disable'
 *  - chromeMode: 'headless-shell'
 *
 * Usage:
 *   node scripts/render-video.mjs --input=examples/embedding-demo.json
 *   node scripts/render-video.mjs --input=examples/embedding-demo.json --draft
 *   node scripts/render-video.mjs --input=examples/embedding-demo.json --output=output/generated-videos/custom.mp4 --json-progress
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const args = process.argv.slice(2);
const getArg = (name, fallback = null) => {
  const prefix = `--${name}=`;
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
};
const hasFlag = (name) => args.includes(`--${name}`);

const jsonProgress = hasFlag('json-progress');
const isDraft = hasFlag('draft');
const inputArg = getArg('input', 'examples/embedding-demo.json');
const concurrency = Math.max(1, Number(getArg('concurrency', '1')) || 1);

function emit(event) {
  if (jsonProgress) {
    process.stdout.write(`__RENDER_EVENT__${JSON.stringify(event)}\n`);
  } else if (event.message) {
    console.log(`[render-video] ${event.message}`);
  }
}

function slugify(text) {
  return (
    String(text || 'motion-video')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'motion-video'
  );
}

function collectReferencedAssets(doc) {
  const assets = new Set();
  if (doc?.audio?.bgm?.src) assets.add(doc.audio.bgm.src);
  if (doc?.audio?.voiceover?.src) assets.add(doc.audio.voiceover.src);
  if (Array.isArray(doc?.scenes)) {
    for (const scene of doc.scenes) {
      if (!Array.isArray(scene?.layers)) continue;
      for (const layer of scene.layers) {
        if (layer?.type === 'image' && layer?.mediaType !== 'icon' && layer?.src) {
          assets.add(layer.src);
        }
      }
    }
  }
  return Array.from(assets);
}

function validateSafeLocalAssets(assets, publicDir) {
  const missing = [];
  const resolvedPublic = path.resolve(publicDir);

  for (const relPath of assets) {
    if (
      typeof relPath !== 'string' ||
      relPath.includes('..') ||
      path.isAbsolute(relPath) ||
      /^[a-zA-Z]:/.test(relPath)
    ) {
      missing.push(`${relPath} (path tidak aman)`);
      continue;
    }
    const target = path.resolve(resolvedPublic, relPath);
    if (!target.startsWith(resolvedPublic + path.sep) && target !== resolvedPublic) {
      missing.push(`${relPath} (di luar folder public/)`);
      continue;
    }
    if (!fs.existsSync(target)) {
      missing.push(relPath);
    }
  }
  return missing;
}

async function main() {
  const cwd = process.cwd();
  const inputPath = path.resolve(cwd, inputArg);
  const publicDir = path.resolve(cwd, 'public');
  const defaultOutDir = path.resolve(cwd, 'output', 'generated-videos');

  if (!fs.existsSync(inputPath)) {
    throw new Error(`File JSON tidak ditemukan: ${inputPath}`);
  }

  emit({ phase: 'validating', progress: 0.02, message: `Membaca JSON: ${inputArg}` });
  const rawContent = fs.readFileSync(inputPath, 'utf8');
  let doc;
  try {
    doc = JSON.parse(rawContent);
  } catch (err) {
    throw new Error(`JSON tidak valid: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (!doc || doc.version !== '1.0' || !Array.isArray(doc.scenes) || doc.scenes.length === 0) {
    throw new Error('Struktur JSON video tidak valid (wajib version "1.0" dan minimal 1 scene).');
  }

  // Verify every local asset referenced by JSON exists in public/
  const assets = collectReferencedAssets(doc);
  const missingAssets = validateSafeLocalAssets(assets, publicDir);
  if (missingAssets.length > 0) {
    throw new Error(`Aset lokal tidak ditemukan di folder public/: ${missingAssets.join(', ')}`);
  }

  const outArg = getArg('output', null);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const baseName = slugify(doc.output?.filename || doc.meta?.title || 'motion-video');
  const outputPath = outArg
    ? path.resolve(cwd, outArg)
    : path.join(defaultOutDir, `${baseName}${isDraft ? '-draft' : ''}-${stamp}.mp4`);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  emit({
    phase: 'bundling',
    progress: 0.06,
    message: 'Mem-bundle komposisi Remotion lokal...',
  });

  const entryPoint = path.resolve(cwd, 'src', 'index.ts');
  const serveUrl = await bundle({
    entryPoint,
    publicDir,
    onProgress: (p) => {
      emit({
        phase: 'bundling',
        progress: Number((0.06 + (p / 100) * 0.14).toFixed(3)),
        message: `Bundling Remotion (${p}%)...`,
      });
    },
  });

  const inputProps = { document: doc };

  emit({
    phase: 'selecting',
    progress: 0.22,
    message: 'Menghitung timeline & metadata komposisi...',
  });

  const composition = await selectComposition({
    serveUrl,
    id: 'MotionVideo',
    inputProps,
    chromeMode: 'headless-shell',
  });

  const totalFrames = composition.durationInFrames;
  const scale = isDraft ? 0.5 : doc.output?.scale ?? 1;
  const crf = isDraft ? 28 : doc.output?.crf ?? 23;
  const jpegQuality = isDraft ? 65 : 80;
  const hasAudio = Boolean(doc.audio?.bgm?.src || doc.audio?.voiceover?.src);

  emit({
    phase: 'rendering',
    progress: 0.25,
    renderedFrames: 0,
    totalFrames,
    message: `Merender ${totalFrames} frame (${composition.width}×${composition.height} @ ${composition.fps}fps, concurrency=${concurrency})...`,
  });

  const startedAt = Date.now();

  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    audioCodec: hasAudio ? 'aac' : undefined,
    outputLocation: outputPath,
    inputProps,
    concurrency,
    scale,
    crf,
    x264Preset: 'veryfast',
    imageFormat: 'jpeg',
    jpegQuality,
    hardwareAcceleration: 'disable',
    chromeMode: 'headless-shell',
    disallowParallelEncoding: true,
    offthreadVideoCacheSizeInBytes: 256 * 1024 * 1024,
    overwrite: true,
    onProgress: ({ progress, renderedFrames, encodedFrames, stitchStage }) => {
      const scaled = 0.25 + progress * 0.74;
      emit({
        phase: 'rendering',
        progress: Number(scaled.toFixed(3)),
        renderedFrames,
        encodedFrames,
        totalFrames,
        stitchStage,
        message:
          stitchStage === 'muxing'
            ? 'Menggabungkan video & audio ke MP4...'
            : `Rendering frame ${renderedFrames}/${totalFrames} (${Math.round(progress * 100)}%)`,
      });
    },
  });

  const stat = fs.statSync(outputPath);
  const sizeMb = Number((stat.size / (1024 * 1024)).toFixed(2));
  const elapsedSec = Number(((Date.now() - startedAt) / 1000).toFixed(1));
  const relativeOut = path.relative(cwd, outputPath).replace(/\\/g, '/');

  emit({
    phase: 'done',
    progress: 1,
    renderedFrames: totalFrames,
    totalFrames,
    outputPath: relativeOut,
    sizeMb,
    elapsedSec,
    message: `Selesai! Video tersimpan di ${relativeOut} (${sizeMb} MB, ${elapsedSec}s).`,
  });
}

main().catch((err) => {
  const msg = err instanceof Error ? err.message : String(err);
  if (jsonProgress) {
    process.stdout.write(`__RENDER_EVENT__${JSON.stringify({ phase: 'error', error: msg })}\n`);
  } else {
    console.error(`[render-video] ERROR: ${msg}`);
  }
  process.exit(1);
});
