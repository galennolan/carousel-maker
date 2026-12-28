import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

const ALLOWED_MEDIA_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.mp4',
  '.webm',
]);

interface LocalJobState {
  jobId: string;
  status: 'queued' | 'bundling' | 'rendering' | 'done' | 'error' | 'cancelled';
  progress: number;
  renderedFrames?: number;
  totalFrames?: number;
  message: string;
  outputPath?: string;
  sizeMb?: number;
  error?: string;
  proc?: ChildProcess;
  tempJsonPath?: string;
}

function readJsonBody(req: IncomingMessage, maxBytes = 25 * 1024 * 1024): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload terlalu besar (maks 25 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('Body JSON tidak valid.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, statusCode: number, data: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function safeResolveInPublic(publicDir: string, relPath: string): string | null {
  if (
    typeof relPath !== 'string' ||
    !relPath ||
    relPath.includes('..') ||
    path.isAbsolute(relPath) ||
    /^[a-zA-Z]:/.test(relPath)
  ) {
    return null;
  }
  const base = path.resolve(publicDir);
  const full = path.resolve(base, relPath);
  if (!full.startsWith(base + path.sep) && full !== base) return null;
  return full;
}

/**
 * Local-only Node rendering bridge for Motion Video Generator.
 * Runs ONLY under `vite dev` (`apply: 'serve'`) — zero server code enters dist/ or Cloudflare.
 * Enforces strictly 1 concurrent render child process for Windows i3 / 8 GB RAM safety.
 */
function localVideoRenderPlugin(): Plugin {
  const jobs = new Map<string, LocalJobState>();
  let activeJobId: string | null = null;

  return {
    name: 'campus-local-video-render',
    apply: 'serve',
    configureServer(server) {
      const cwd = process.cwd();
      const publicDir = path.resolve(cwd, 'public');
      const tmpDir = path.resolve(cwd, '.remotion', 'tmp');

      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0];
        if (!url.startsWith('/__local-render/')) {
          return next();
        }

        // 1. Health check
        if (req.method === 'GET' && url === '/__local-render/health') {
          return sendJson(res, 200, {
            ok: true,
            mode: 'local-node-renderer',
            outputDir: 'output/generated-videos',
          });
        }

        // 2. Check referenced local assets exist under public/
        if (req.method === 'POST' && url === '/__local-render/assets/check') {
          try {
            const body = await readJsonBody(req);
            const paths = Array.isArray(body.paths) ? (body.paths as string[]) : [];
            const missing: string[] = [];
            const existing: string[] = [];
            for (const p of paths) {
              const resolved = safeResolveInPublic(publicDir, p);
              if (resolved && fs.existsSync(resolved)) existing.push(p);
              else missing.push(String(p));
            }
            return sendJson(res, 200, { ok: missing.length === 0, missing, existing });
          } catch (err) {
            return sendJson(res, 400, {
              ok: false,
              error: err instanceof Error ? err.message : 'Gagal memeriksa aset.',
            });
          }
        }

        // 3. Upload local media into public/video-assets/
        if (req.method === 'POST' && url === '/__local-render/assets/upload') {
          try {
            const body = await readJsonBody(req);
            const rawName = String(body.filename || 'asset');
            const base64 = String(body.base64 || '');
            const ext = path.extname(rawName).toLowerCase();
            if (!ALLOWED_MEDIA_EXTS.has(ext)) {
              return sendJson(res, 400, {
                ok: false,
                error: `Ekstensi file "${ext}" tidak didukung. Gunakan PNG/JPG/WebP/SVG/MP3/WAV/M4A/OGG/MP4/WebM.`,
              });
            }
            const cleanBase = path
              .basename(rawName, ext)
              .toLowerCase()
              .replace(/[^a-z0-9_-]+/g, '-')
              .replace(/^-+|-+$/g, '')
              .slice(0, 48) || 'media';
            const finalName = `${cleanBase}-${Date.now().toString(36)}${ext}`;
            const targetDir = path.join(publicDir, 'video-assets');
            fs.mkdirSync(targetDir, { recursive: true });
            const targetPath = path.join(targetDir, finalName);
            const buf = Buffer.from(base64, 'base64');
            fs.writeFileSync(targetPath, buf);
            return sendJson(res, 200, {
              ok: true,
              path: `video-assets/${finalName}`,
              name: finalName,
              size: buf.length,
            });
          } catch (err) {
            return sendJson(res, 500, {
              ok: false,
              error: err instanceof Error ? err.message : 'Gagal menyimpan media lokal.',
            });
          }
        }

        // 4. Start local MP4 rendering child process (strictly 1 at a time)
        if (req.method === 'POST' && url === '/__local-render/start') {
          try {
            if (activeJobId) {
              const running = jobs.get(activeJobId);
              if (
                running &&
                (running.status === 'queued' ||
                  running.status === 'bundling' ||
                  running.status === 'rendering')
              ) {
                return sendJson(res, 409, {
                  ok: false,
                  error: 'Masih ada proses rendering berjalan. Tunggu selesai atau batalkan terlebih dahulu.',
                });
              }
            }

            const body = await readJsonBody(req);
            const doc = body.document;
            const draft = Boolean(body.draft);
            if (!doc || typeof doc !== 'object') {
              return sendJson(res, 400, { ok: false, error: 'Document JSON tidak ditemukan.' });
            }

            const jobId = `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
            fs.mkdirSync(tmpDir, { recursive: true });
            const tempJsonPath = path.join(tmpDir, `${jobId}.json`);
            fs.writeFileSync(tempJsonPath, JSON.stringify(doc, null, 2), 'utf8');

            const scriptPath = path.resolve(cwd, 'scripts', 'render-video.mjs');
            const cliArgs = [
              scriptPath,
              `--input=${tempJsonPath}`,
              '--concurrency=1',
              '--json-progress',
            ];
            if (draft) cliArgs.push('--draft');

            const child = spawn(process.execPath, cliArgs, {
              cwd,
              stdio: ['ignore', 'pipe', 'pipe'],
            });

            const job: LocalJobState = {
              jobId,
              status: 'bundling',
              progress: 0.04,
              message: 'Memulai proses rendering lokal...',
              proc: child,
              tempJsonPath,
            };
            jobs.set(jobId, job);
            activeJobId = jobId;

            let stdoutBuf = '';
            let stderrBuf = '';

            child.stdout.on('data', (chunk: Buffer) => {
              stdoutBuf += chunk.toString('utf8');
              const lines = stdoutBuf.split(/\r?\n/);
              stdoutBuf = lines.pop() ?? '';
              for (const line of lines) {
                if (!line.startsWith('__RENDER_EVENT__')) continue;
                try {
                  const ev = JSON.parse(line.slice('__RENDER_EVENT__'.length)) as Record<string, unknown>;
                  if (ev.phase === 'bundling' || ev.phase === 'validating' || ev.phase === 'selecting') {
                    job.status = 'bundling';
                  } else if (ev.phase === 'rendering') {
                    job.status = 'rendering';
                  } else if (ev.phase === 'done') {
                    job.status = 'done';
                  } else if (ev.phase === 'error') {
                    job.status = 'error';
                    job.error = String(ev.error || 'Render error');
                  }
                  if (typeof ev.progress === 'number') job.progress = ev.progress;
                  if (typeof ev.renderedFrames === 'number') job.renderedFrames = ev.renderedFrames;
                  if (typeof ev.totalFrames === 'number') job.totalFrames = ev.totalFrames;
                  if (typeof ev.message === 'string') job.message = ev.message;
                  if (typeof ev.outputPath === 'string') job.outputPath = ev.outputPath;
                  if (typeof ev.sizeMb === 'number') job.sizeMb = ev.sizeMb;
                } catch {
                  // ignore malformed progress line
                }
              }
            });

            child.stderr.on('data', (chunk: Buffer) => {
              stderrBuf += chunk.toString('utf8');
              if (stderrBuf.length > 4000) stderrBuf = stderrBuf.slice(-4000);
            });

            child.on('close', (code) => {
              if (activeJobId === jobId) activeJobId = null;
              if (job.tempJsonPath && fs.existsSync(job.tempJsonPath)) {
                try {
                  fs.unlinkSync(job.tempJsonPath);
                } catch {
                  // ignore cleanup error
                }
              }
              if (job.status !== 'done' && job.status !== 'cancelled' && job.status !== 'error') {
                job.status = code === 0 ? 'done' : 'error';
                if (code !== 0) {
                  job.error = stderrBuf.trim().slice(-400) || `Renderer keluar dengan kode ${code}`;
                  job.message = 'Rendering gagal.';
                }
              }
            });

            return sendJson(res, 200, { ok: true, jobId });
          } catch (err) {
            return sendJson(res, 500, {
              ok: false,
              error: err instanceof Error ? err.message : 'Gagal menjalankan render.',
            });
          }
        }

        // 5. Status check
        if (req.method === 'GET' && url.startsWith('/__local-render/status/')) {
          const jobId = decodeURIComponent(url.slice('/__local-render/status/'.length));
          const job = jobs.get(jobId);
          if (!job) {
            return sendJson(res, 404, { ok: false, error: 'Render job tidak ditemukan.' });
          }
          return sendJson(res, 200, {
            jobId: job.jobId,
            status: job.status,
            progress: job.progress,
            renderedFrames: job.renderedFrames,
            totalFrames: job.totalFrames,
            message: job.message,
            outputPath: job.outputPath,
            sizeMb: job.sizeMb,
            error: job.error,
          });
        }

        // 6. Cancel job
        if (req.method === 'POST' && url.startsWith('/__local-render/cancel/')) {
          const jobId = decodeURIComponent(url.slice('/__local-render/cancel/'.length));
          const job = jobs.get(jobId);
          if (job && job.proc && !job.proc.killed) {
            job.status = 'cancelled';
            job.message = 'Rendering dibatalkan oleh pengguna.';
            job.proc.kill('SIGTERM');
          }
          if (activeJobId === jobId) activeJobId = null;
          return sendJson(res, 200, { ok: true });
        }

        return next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localVideoRenderPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src/app'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'lucide-react'],
          export: ['html-to-image', 'jszip'],
        },
      },
    },
  },
});
