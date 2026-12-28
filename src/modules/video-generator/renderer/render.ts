import type { MotionVideoDocument } from '../schemas/video.schema';

export interface LocalRendererHealth {
  available: boolean;
  outputDir?: string;
  reason?: string;
}

export interface LocalAssetCheckResult {
  ok: boolean;
  missing: string[];
  existing: string[];
}

export interface RenderJobStatus {
  jobId: string;
  status: 'queued' | 'bundling' | 'rendering' | 'done' | 'error' | 'cancelled';
  progress: number;
  renderedFrames?: number;
  totalFrames?: number;
  message: string;
  outputPath?: string;
  sizeMb?: number;
  error?: string;
}

export interface StartRenderOptions {
  document: MotionVideoDocument;
  draft?: boolean;
  outputFilename?: string;
}

const BASE = '/__local-render';

/**
 * Probes the Vite local-only rendering bridge.
 * Strictly checks JSON content-type & sentinel field to avoid SPA HTML fallback false positives
 * on Cloudflare Workers / static preview builds.
 */
export async function checkLocalRendererHealth(): Promise<LocalRendererHealth> {
  try {
    const res = await fetch(`${BASE}/health`, { cache: 'no-store' });
    const ct = res.headers.get('content-type') ?? '';
    if (!res.ok || !ct.includes('application/json')) {
      return {
        available: false,
        reason:
          'Rendering MP4 lokal membutuhkan server lokal (jalankan `npm run dev` di komputer Anda, atau gunakan perintah CLI `npm run render:video`).',
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      mode?: string;
      outputDir?: string;
    };
    if (data.ok && data.mode === 'local-node-renderer') {
      return { available: true, outputDir: data.outputDir };
    }
    return { available: false, reason: 'Endpoint local renderer tidak dikenali.' };
  } catch {
    return {
      available: false,
      reason: 'Server lokal tidak terdeteksi.',
    };
  }
}

export async function checkLocalAssets(
  paths: string[]
): Promise<LocalAssetCheckResult> {
  if (paths.length === 0) {
    return { ok: true, missing: [], existing: [] };
  }
  const res = await fetch(`${BASE}/assets/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paths }),
  });
  const ct = res.headers.get('content-type') ?? '';
  if (!res.ok || !ct.includes('application/json')) {
    throw new Error('Gagal memeriksa aset lokal (server lokal tidak aktif).');
  }
  return (await res.json()) as LocalAssetCheckResult;
}

export async function uploadLocalVideoAsset(
  file: File
): Promise<{ path: string; name: string; size: number }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);

  const res = await fetch(`${BASE}/assets/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: file.name,
      mimeType: file.type,
      base64,
    }),
  });
  const ct = res.headers.get('content-type') ?? '';
  if (!res.ok || !ct.includes('application/json')) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || 'Gagal menyimpan aset media ke folder lokal public/video-assets/.');
  }
  const data = (await res.json()) as {
    ok: boolean;
    path?: string;
    name?: string;
    size?: number;
    error?: string;
  };
  if (!data.ok || !data.path) {
    throw new Error(data.error || 'Upload media lokal gagal.');
  }
  return { path: data.path, name: data.name ?? file.name, size: data.size ?? file.size };
}

export async function startLocalVideoRender(
  options: StartRenderOptions
): Promise<{ jobId: string }> {
  const res = await fetch(`${BASE}/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });
  const ct = res.headers.get('content-type') ?? '';
  if (!ct.includes('application/json')) {
    throw new Error('Server render lokal tidak tersedia.');
  }
  const data = (await res.json()) as { ok?: boolean; jobId?: string; error?: string };
  if (!res.ok || !data.ok || !data.jobId) {
    throw new Error(data.error || 'Gagal memulai rendering lokal.');
  }
  return { jobId: data.jobId };
}

export async function getLocalRenderStatus(jobId: string): Promise<RenderJobStatus> {
  const res = await fetch(`${BASE}/status/${encodeURIComponent(jobId)}`, {
    cache: 'no-store',
  });
  const ct = res.headers.get('content-type') ?? '';
  if (!res.ok || !ct.includes('application/json')) {
    throw new Error('Gagal membaca status rendering.');
  }
  return (await res.json()) as RenderJobStatus;
}

export async function cancelLocalRender(jobId: string): Promise<void> {
  await fetch(`${BASE}/cancel/${encodeURIComponent(jobId)}`, { method: 'POST' });
}

export function buildCliRenderCommand(filename = 'project-video.json', draft = false): string {
  return `npm run render:video -- --input=${filename}${draft ? ' --draft' : ''}`;
}
