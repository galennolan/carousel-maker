import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Film,
  Loader2,
  Square,
  Terminal,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import type { CompiledTimeline } from '../core/compiler';
import { formatTimecode } from '../core/timeline';
import {
  buildCliRenderCommand,
  type LocalRendererHealth,
  type RenderJobStatus,
} from '../renderer/render';

interface RenderPanelProps {
  timeline: CompiledTimeline;
  isValid: boolean;
  health: LocalRendererHealth;
  renderJob: RenderJobStatus | null;
  draftMode: boolean;
  onToggleDraft: (draft: boolean) => void;
  onStartRender: () => void;
  onCancelRender: () => void;
  onExportJson: () => void;
}

export const RenderPanel: React.FC<RenderPanelProps> = ({
  timeline,
  isValid,
  health,
  renderJob,
  draftMode,
  onToggleDraft,
  onStartRender,
  onCancelRender,
  onExportJson,
}) => {
  const [copiedCli, setCopiedCli] = useState(false);

  const isRunning =
    renderJob?.status === 'queued' ||
    renderJob?.status === 'bundling' ||
    renderJob?.status === 'rendering';

  const cliCmd = buildCliRenderCommand('examples/embedding-demo.json', draftMode);

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliCmd);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = cliCmd;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedCli(true);
    window.setTimeout(() => setCopiedCli(false), 2000);
  };

  return (
    <footer className="flex-shrink-0 border-t border-slate-200 bg-white px-3 py-2.5 sm:px-4">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Video Specs + Status */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="outline">
            Durasi: {formatTimecode(timeline.totalDurationSec)} ({timeline.totalFrames}f)
          </Badge>
          <Badge variant="outline">
            {timeline.width} × {timeline.height}
          </Badge>
          <Badge variant="outline">{timeline.fps} FPS</Badge>
          <Badge variant={health.available ? 'success' : 'secondary'}>
            {health.available ? 'Local Renderer Ready (Concurrency: 1)' : 'Mode Preview Web'}
          </Badge>
        </div>

        {/* Center: Live Rendering Progress OR Result */}
        {renderJob ? (
          <div className="flex min-w-[220px] flex-1 items-center gap-2.5 lg:max-w-md">
            {isRunning ? (
              <div className="w-full space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-ubsi-800">
                  <span className="flex items-center gap-1.5 truncate">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-ubsi-600" />
                    {renderJob.message}
                  </span>
                  <span className="font-mono">{Math.round(renderJob.progress * 100)}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-ubsi-600 transition-all"
                    style={{ width: `${Math.max(4, Math.round(renderJob.progress * 100))}%` }}
                  />
                </div>
              </div>
            ) : renderJob.status === 'done' ? (
              <div className="flex items-center gap-1.5 truncate rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-600" />
                <span className="truncate">
                  MP4 tersimpan: {renderJob.outputPath} ({renderJob.sizeMb} MB)
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 truncate rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700">
                <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="truncate">{renderJob.error || renderJob.message}</span>
              </div>
            )}
          </div>
        ) : !health.available ? (
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600">
            <Terminal className="h-3.5 w-3.5 flex-shrink-0 text-slate-500" />
            <span className="hidden truncate sm:inline">Render MP4 lokal via CLI:</span>
            <code className="truncate font-mono text-[10.5px] font-semibold text-slate-800">
              {cliCmd}
            </code>
            <button
              type="button"
              onClick={handleCopyCli}
              className="rounded px-1.5 py-0.5 text-[10px] font-bold text-ubsi-700 hover:bg-ubsi-50"
            >
              {copiedCli ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            </button>
          </div>
        ) : null}

        {/* Right: Draft Toggle + Render Video + Export JSON */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={draftMode}
              disabled={isRunning}
              onChange={(e) => onToggleDraft(e.target.checked)}
              className="rounded border-slate-300 text-ubsi-600"
            />
            Draft 540p (Cepat)
          </label>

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
              disabled={!isValid || !health.available}
              title={
                !health.available
                  ? 'Jalankan aplikasi secara lokal (npm run dev) untuk merender MP4 langsung'
                  : 'Render video MP4 lokal (concurrency: 1)'
              }
              onClick={onStartRender}
            >
              <Film className="h-3.5 w-3.5" />
              Render Video (MP4)
            </Button>
          )}
        </div>
      </div>
    </footer>
  );
};
