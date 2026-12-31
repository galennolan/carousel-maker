import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Square,
} from 'lucide-react';
import { Badge, Button, Select } from '@/components/ui/primitives';
import type { CompiledTimeline } from '../core/compiler';
import { formatTimecode } from '../core/timeline';
import type {
  BrowserRenderProgress,
  BrowserRenderQuality,
} from '../renderer/browserRender';

interface RenderPanelProps {
  timeline: CompiledTimeline;
  isValid: boolean;
  quality: BrowserRenderQuality;
  renderProgress: BrowserRenderProgress | null;
  onChangeQuality: (q: BrowserRenderQuality) => void;
  onStartBrowserRender: () => void;
  onCancelRender: () => void;
  onExportJson: () => void;
}

export const RenderPanel: React.FC<RenderPanelProps> = ({
  timeline,
  isValid,
  quality,
  renderProgress,
  onChangeQuality,
  onStartBrowserRender,
  onCancelRender,
  onExportJson,
}) => {
  const isRunning =
    renderProgress?.phase === 'preparing' ||
    renderProgress?.phase === 'capturing' ||
    renderProgress?.phase === 'encoding';

  return (
    <footer className="flex-shrink-0 border-t border-slate-200 bg-white px-3 pb-14 pt-2 shadow-[0_-4px_12px_rgba(15,23,42,0.04)] sm:px-4 lg:pb-2">
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Render & Export
              </p>
              <Badge variant="success" className="hidden sm:inline-flex">
                Browser Render Siap
              </Badge>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                Durasi {formatTimecode(timeline.totalDurationSec)}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                {timeline.width}×{timeline.height}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                {timeline.fps} FPS
              </span>
              {!isValid ? (
                <span className="text-[11px] font-medium text-amber-700">
                  Lengkapi JSON valid sebelum render
                </span>
              ) : null}
            </div>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <Select
              value={quality}
              disabled={isRunning}
              onChange={(e) => onChangeQuality(e.target.value as BrowserRenderQuality)}
              className="h-9 w-40 text-[11px]"
              aria-label="Kualitas render"
            >
              <option value="480p">480p Kilat (15fps)</option>
              <option value="540p">540p Cepat (20fps)</option>
              <option value="720p">720p HD (24fps)</option>
              <option value="1080p">1080p Full (30fps)</option>
            </Select>

            <Button size="sm" variant="outline" onClick={onExportJson} className="h-9">
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </Button>

            {isRunning ? (
              <Button size="sm" variant="destructive" onClick={onCancelRender} className="h-9">
                <Square className="h-3.5 w-3.5" />
                Batal Render
              </Button>
            ) : (
              <Button
                disabled={!isValid}
                onClick={onStartBrowserRender}
                title="Render dan unduh video langsung di browser Anda"
                className="h-9 min-w-[140px]"
              >
                <Film className="h-4 w-4" />
                Render Video
              </Button>
            )}
          </div>
        </div>

        {renderProgress ? (
          <div className="w-full">
            {isRunning ? (
              <div className="space-y-1 rounded-lg border border-ubsi-100 bg-ubsi-50/50 px-3 py-2">
                <div className="flex items-center justify-between gap-3 text-[11px] font-semibold text-ubsi-800">
                  <span className="flex items-center gap-1.5 truncate">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-ubsi-600" />
                    {renderProgress.message}
                  </span>
                  <span className="font-mono">
                    {Math.round(renderProgress.progress * 100)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-ubsi-600 transition-all"
                    style={{
                      width: `${Math.max(4, Math.round(renderProgress.progress * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ) : renderProgress.phase === 'done' ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-600" />
                <span className="truncate">{renderProgress.message}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
                <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="truncate">
                  {renderProgress.error || renderProgress.message}
                </span>
              </div>
            )}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] lg:hidden">
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Kualitas
            </span>
            <Select
              value={quality}
              disabled={isRunning}
              onChange={(e) => onChangeQuality(e.target.value as BrowserRenderQuality)}
              className="h-10 w-full text-xs"
              aria-label="Kualitas render"
            >
              <option value="480p">480p Kilat (15fps)</option>
              <option value="540p">540p Cepat (20fps)</option>
              <option value="720p">720p HD (24fps)</option>
              <option value="1080p">1080p Full (30fps)</option>
            </Select>
          </label>

          <Button
            size="sm"
            variant="outline"
            onClick={onExportJson}
            className="h-10 self-end px-4"
          >
            <Download className="h-4 w-4" />
            Export JSON
          </Button>

          {isRunning ? (
            <Button
              size="sm"
              variant="destructive"
              onClick={onCancelRender}
              className="h-10 self-end px-4"
            >
              <Square className="h-4 w-4" />
              Batal
            </Button>
          ) : (
            <Button
              disabled={!isValid}
              onClick={onStartBrowserRender}
              title="Render dan unduh video langsung di browser Anda"
              className="h-11 self-end px-5 text-sm font-semibold"
            >
              <Film className="h-4 w-4" />
              Render Video
            </Button>
          )}
        </div>
      </div>
    </footer>
  );
};
