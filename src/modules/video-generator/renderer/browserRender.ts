import React from 'react';
import { createRoot } from 'react-dom/client';
import { Player, type PlayerRef } from '@remotion/player';
import { toBlob } from 'html-to-image';
import { extractAssetId } from '@/storage/assetManager';
import { getAsset } from '@/storage/db';
import { resolveBrandDefaultLogo, type BrandConfig } from '@/types/studio';
import { compileVideoTimeline } from '../core/compiler';
import { extractLocalAssetPaths, type MotionVideoDocument } from '../schemas/video.schema';
import { VideoRuntimeContext, type VideoBrandOverlay } from './assetContext';
import { MotionVideoComposition } from './Composition';

export type BrowserRenderQuality = '540p' | '720p' | '1080p';

export interface BrowserRenderProgress {
  phase: 'preparing' | 'capturing' | 'encoding' | 'done' | 'error' | 'cancelled';
  progress: number;
  currentFrame: number;
  totalFrames: number;
  message: string;
  filename?: string;
  sizeMb?: number;
  mimeType?: string;
  error?: string;
}

export interface BrowserRenderResult {
  filename: string;
  sizeMb: number;
  mimeType: string;
}

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function pickSupportedMimeType(hasAudio: boolean): { mimeType: string; ext: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Browser Anda tidak mendukung MediaRecorder API. Gunakan Chrome atau Edge terbaru.');
  }
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = hasAudio
    ? [
        { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
        { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mimeType: 'video/mp4', ext: 'mp4' },
        { mimeType: 'video/webm', ext: 'webm' },
      ]
    : [
        { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
        { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
        { mimeType: 'video/mp4', ext: 'mp4' },
        { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
        { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
        { mimeType: 'video/webm', ext: 'webm' },
      ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

async function loadAudioArrayBuffer(src: string): Promise<ArrayBuffer | null> {
  try {
    const assetId = extractAssetId(src);
    if (assetId) {
      const rec = await getAsset(assetId);
      if (!rec?.blob) return null;
      return await rec.blob.arrayBuffer();
    }
    const resp = await fetch(`/${src.replace(/^\/+/, '')}`);
    if (!resp.ok) return null;
    return await resp.arrayBuffer();
  } catch {
    return null;
  }
}

function computeExportDimensions(
  docWidth: number,
  docHeight: number,
  quality: BrowserRenderQuality
): { width: number; height: number; exportFps: number } {
  const shortSideTarget =
    quality === '540p' ? 540 : quality === '720p' ? 720 : 1080;
  const exportFps = quality === '540p' ? 20 : quality === '720p' ? 24 : 30;
  const currentShort = Math.min(docWidth, docHeight);
  const scale = Math.min(1, shortSideTarget / Math.max(1, currentShort));
  // Ensure even dimensions for H.264 / VP9 encoders
  const width = Math.max(2, Math.round((docWidth * scale) / 2) * 2);
  const height = Math.max(2, Math.round((docHeight * scale) / 2) * 2);
  return { width, height, exportFps };
}

function slugifyName(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'motion-video'
  );
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Gagal membaca file gambar lokal.'));
    reader.readAsDataURL(blob);
  });
}

async function waitForImagesLoaded(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
        });
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // ignore decode error
        }
      }
    })
  );
}

/**
 * Renders a MotionVideoDocument 100% locally inside the user's browser (zero server/CLI needed).
 * Pre-inlines all IndexedDB `asset:<id>` images and active Brand logo as data: URLs so
 * every uploaded local image renders crisply with zero canvas tainting.
 */
export async function renderVideoInBrowser(params: {
  document: MotionVideoDocument;
  brand?: BrandConfig;
  quality: BrowserRenderQuality;
  signal?: AbortSignal;
  onProgress: (p: BrowserRenderProgress) => void;
}): Promise<BrowserRenderResult> {
  const { document: doc, brand, quality, signal, onProgress } = params;
  const timeline = compileVideoTimeline(doc);
  const { width, height, exportFps } = computeExportDimensions(
    timeline.width,
    timeline.height,
    quality
  );
  const hasAudioSources = Boolean(doc.audio?.voiceover?.src || doc.audio?.bgm?.src);
  const { mimeType, ext } = pickSupportedMimeType(hasAudioSources);

  const totalExportFrames = Math.max(
    1,
    Math.round(timeline.totalDurationSec * exportFps)
  );
  const frameStepRatio = timeline.fps / exportFps;

  onProgress({
    phase: 'preparing',
    progress: 0.02,
    currentFrame: 0,
    totalFrames: totalExportFrames,
    message: `Menyiapkan gambar lokal & kanvas (${width}×${height} @ ${exportFps}fps)...`,
  });

  // Pre-inline all IndexedDB local assets referenced by the video (skipping audio blobs for DOM capture) + active brand logo
  const assetOverrides: Record<string, string> = {};
  const assetRefs = extractLocalAssetPaths(doc);
  for (const ref of assetRefs) {
    const id = extractAssetId(ref);
    if (!id) continue;
    const rec = await getAsset(id);
    if (rec?.blob && !rec.mimeType.startsWith('audio/')) {
      assetOverrides[id] = await blobToDataUrl(rec.blob);
    }
  }

  let brandOverlay: VideoBrandOverlay | undefined;
  if (brand && doc.config.showBrandOverlay !== false) {
    let logoUrl: string | null = null;
    let logoLayout: 'square' | 'wide' = 'square';
    if (brand.logoAssetId) {
      const logoAsset = await getAsset(brand.logoAssetId);
      if (logoAsset?.blob) {
        logoUrl = await blobToDataUrl(logoAsset.blob);
      }
    } else {
      const defLogo = resolveBrandDefaultLogo(brand);
      logoUrl = defLogo.url;
      logoLayout = defLogo.layout;
    }

    brandOverlay = {
      enabled: true,
      institutionName: brand.institutionName,
      shortName: brand.shortName,
      tagline: brand.tagline,
      primaryColor: brand.primaryColor,
      accentColor: brand.accentColor,
      secondaryColor: brand.secondaryColor,
      website: brand.website,
      instagram: brand.instagram,
      whatsapp: brand.whatsapp,
      logoUrl,
      logoLayout,
    };
  }

  // Mount off-screen Remotion Player at exact export resolution with controls hidden
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-20000px';
  host.style.top = '0';
  host.style.width = `${width}px`;
  host.style.height = `${height}px`;
  host.style.overflow = 'hidden';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  document.body.appendChild(host);

  const playerRef = React.createRef<PlayerRef>();
  const root = createRoot(host);

  const frameBlobs: Blob[] = [];

  try {
    root.render(
      React.createElement(
        VideoRuntimeContext.Provider,
        { value: { assetOverrides, brand: brandOverlay } },
        React.createElement(Player, {
          ref: playerRef,
          component: MotionVideoComposition as unknown as React.ComponentType<Record<string, unknown>>,
          inputProps: { document: doc },
          durationInFrames: timeline.totalFrames,
          compositionWidth: timeline.width,
          compositionHeight: timeline.height,
          fps: timeline.fps,
          controls: false,
          autoPlay: false,
          style: { width: `${width}px`, height: `${height}px` },
        })
      )
    );

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    await nextAnimationFrame();
    await nextAnimationFrame();
    await waitForImagesLoaded(host);
    await nextAnimationFrame();

    const captureTarget = host.firstElementChild as HTMLElement | null;
    if (!captureTarget || !playerRef.current) {
      throw new Error('Gagal menginisialisasi Remotion Player off-screen.');
    }

    // PASS 1: Sequential frame capture (1 frame at a time — flat memory footprint)
    for (let i = 0; i < totalExportFrames; i++) {
      if (signal?.aborted) {
        throw new Error('CANCELLED');
      }

      const sourceFrame = Math.min(
        timeline.totalFrames - 1,
        Math.round(i * frameStepRatio)
      );
      playerRef.current.seekTo(sourceFrame);
      await nextAnimationFrame();
      await nextAnimationFrame();

      const blob = await toBlob(captureTarget, {
        width,
        height,
        pixelRatio: 1,
        cacheBust: false,
        type: 'image/jpeg',
        quality: quality === '540p' ? 0.84 : 0.9,
        backgroundColor: doc.config.background || '#090A0B',
      });

      if (!blob) {
        throw new Error(`Gagal menangkap frame ke-${i + 1}.`);
      }
      frameBlobs.push(blob);

      if (i % 3 === 0 || i === totalExportFrames - 1) {
        onProgress({
          phase: 'capturing',
          progress: 0.04 + ((i + 1) / totalExportFrames) * 0.68,
          currentFrame: i + 1,
          totalFrames: totalExportFrames,
          message: `Merender frame ${i + 1}/${totalExportFrames} (${Math.round(((i + 1) / totalExportFrames) * 100)}%)...`,
        });
      }
    }
  } finally {
    root.unmount();
    document.body.removeChild(host);
  }

  if (signal?.aborted) {
    throw new Error('CANCELLED');
  }

  // PASS 2: Clock-locked real-time encoding via HTML5 Canvas + Web Audio API + MediaRecorder
  onProgress({
    phase: 'encoding',
    progress: 0.74,
    currentFrame: 0,
    totalFrames: totalExportFrames,
    message: hasAudioSources
      ? `Menggabungkan audio & video ${ext.toUpperCase()} di browser...`
      : `Mengemas video ${ext.toUpperCase()} di browser...`,
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context tidak tersedia.');
  }

  const videoStream = canvas.captureStream(exportFps);
  const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  // Optional Web Audio mixing for uploaded Voiceover + BGM MP3/WAV!
  let audioCtx: AudioContext | null = null;
  const scheduledSources: Array<{
    buffer: AudioBuffer;
    volume: number;
    loop: boolean;
    startOffsetSec: number;
  }> = [];

  if (hasAudioSources && typeof AudioContext !== 'undefined') {
    try {
      audioCtx = new AudioContext();
      if (doc.audio?.bgm?.src) {
        const buf = await loadAudioArrayBuffer(doc.audio.bgm.src);
        if (buf) {
          const decoded = await audioCtx.decodeAudioData(buf.slice(0));
          scheduledSources.push({
            buffer: decoded,
            volume: doc.audio.bgm.volume ?? 0.35,
            loop: doc.audio.bgm.loop ?? true,
            startOffsetSec: 0,
          });
        }
      }
      if (doc.audio?.voiceover?.src) {
        const buf = await loadAudioArrayBuffer(doc.audio.voiceover.src);
        if (buf) {
          const decoded = await audioCtx.decodeAudioData(buf.slice(0));
          scheduledSources.push({
            buffer: decoded,
            volume: doc.audio.voiceover.volume ?? 0.9,
            loop: false,
            startOffsetSec: Math.max(0, doc.audio.voiceover.startSec ?? 0),
          });
        }
      }

      if (scheduledSources.length > 0) {
        const dest = audioCtx.createMediaStreamDestination();
        combinedTracks.push(...dest.stream.getAudioTracks());
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }
        const t0 = audioCtx.currentTime + 0.04;
        for (const item of scheduledSources) {
          const srcNode = audioCtx.createBufferSource();
          srcNode.buffer = item.buffer;
          srcNode.loop = item.loop;
          const gainNode = audioCtx.createGain();
          gainNode.gain.value = Math.max(0, Math.min(1.5, item.volume));
          srcNode.connect(gainNode);
          gainNode.connect(dest);
          srcNode.start(t0 + item.startOffsetSec);
          srcNode.stop(t0 + timeline.totalDurationSec + 0.3);
        }
      }
    } catch {
      // Fallback cleanly to video-only if audio decode fails
      if (audioCtx) {
        void audioCtx.close();
        audioCtx = null;
      }
    }
  }

  const outputStream = new MediaStream(combinedTracks);
  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(
    outputStream,
    mimeType
      ? {
          mimeType,
          videoBitsPerSecond:
            quality === '1080p' ? 5_500_000 : quality === '720p' ? 3_200_000 : 1_800_000,
          ...(scheduledSources.length > 0 ? { audioBitsPerSecond: 128_000 } : {}),
        }
      : undefined
  );

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const recordingDone = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: recorder.mimeType || mimeType || 'video/webm' }));
    };
    recorder.onerror = () => reject(new Error('MediaRecorder gagal mengemas video.'));
  });

  // Draw frame 0 before starting recorder so stream starts non-blank
  const firstBmp = await createImageBitmap(frameBlobs[0]);
  ctx.drawImage(firstBmp, 0, 0, width, height);
  firstBmp.close();

  recorder.start(250);
  const frameIntervalMs = 1000 / exportFps;
  const startTime = performance.now();

  try {
    for (let i = 1; i < frameBlobs.length; i++) {
      if (signal?.aborted) {
        recorder.stop();
        throw new Error('CANCELLED');
      }

      const bmp = await createImageBitmap(frameBlobs[i]);
      const targetTime = startTime + i * frameIntervalMs;
      const waitMs = targetTime - performance.now();
      if (waitMs > 2) {
        await new Promise((r) => setTimeout(r, waitMs));
      }
      ctx.drawImage(bmp, 0, 0, width, height);
      bmp.close();

      if (i % 6 === 0 || i === frameBlobs.length - 1) {
        onProgress({
          phase: 'encoding',
          progress: 0.74 + ((i + 1) / frameBlobs.length) * 0.25,
          currentFrame: i + 1,
          totalFrames: frameBlobs.length,
          message: `Mengemas video ${ext.toUpperCase()} (${Math.round(((i + 1) / frameBlobs.length) * 100)}%)...`,
        });
      }
    }

    // Hold final frame briefly so MediaRecorder flushes cleanly
    await new Promise((r) => setTimeout(r, Math.ceil(frameIntervalMs * 2)));
    recorder.stop();
  } finally {
    if (audioCtx) {
      void audioCtx.close();
    }
  }

  const videoBlob = await recordingDone;
  videoStream.getTracks().forEach((t) => t.stop());
  outputStream.getTracks().forEach((t) => t.stop());

  const finalExt = videoBlob.type.includes('mp4') ? 'mp4' : ext;
  const filename = `${slugifyName(doc.meta.title)}-${quality}.${finalExt}`;
  const sizeMb = Number((videoBlob.size / (1024 * 1024)).toFixed(2));

  triggerBrowserDownload(videoBlob, filename);

  onProgress({
    phase: 'done',
    progress: 1,
    currentFrame: totalExportFrames,
    totalFrames: totalExportFrames,
    filename,
    sizeMb,
    mimeType: videoBlob.type,
    message: `Selesai! ${filename} (${sizeMb} MB) otomatis diunduh.`,
  });

  return {
    filename,
    sizeMb,
    mimeType: videoBlob.type,
  };
}
