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
    <footer className="flex-shrink-0 border-t border-slate-200 bg-white px-3 py-2 sm:px-4">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Video Specs */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Badge variant="outline">
            Durasi: {formatTimecode(timeline.totalDurationSec)}
          </Badge>
          <Badge variant="outline">
            {timeline.width} × {timeline.height}
          </Badge>
          <Badge variant="outline">{timeline.fps} FPS</Badge>
          <Badge variant="success">Browser Render Siap</Badge>
        </div>

        {/* Center: Live Browser Rendering Progress OR Result */}
        {renderProgress ? (
          <div className="flex min-w-[220px] flex-1 items-center gap-2.5 lg:max-w-md">
            {isRunning ? (
              <div className="w-full space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-ubsi-800">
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
              <div className="flex items-center gap-1.5 truncate rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-600" />
                <span className="truncate">{renderProgress.message}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 truncate rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700">
                <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="truncate">
                  {renderProgress.error || renderProgress.message}
                </span>
              </div>
            )}
          </div>
        ) : null}

        {/* Right: Quality Selector + Export JSON + Browser Render Button */}
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={quality}
            disabled={isRunning}
            onChange={(e) => onChangeQuality(e.target.value as BrowserRenderQuality)}
            className="h-8 w-36 text-[11px]"
          >
            <option value="540p">540p Cepat (20fps)</option>
            <option value="720p">720p HD (24fps)</option>
            <option value="1080p">1080p Full (30fps)</option>
          </Select>

          <Button size="sm" variant="outline" onClick={onExportJson}>
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </Button>

          {isRunning ? (
            <Button size="sm" variant="destructive" onClick={onCancelRender}>
              <Square className="h-3.5 w-3.5" />
              Batal
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={!isValid}
              onClick={onStartBrowserRender}
              title="Render dan unduh video langsung di browser Anda"
            >
              <Film className="h-3.5 w-3.5" />
              Render Video
            </Button>
          )}
        </div>
      </div>
    </footer>
  );
};
