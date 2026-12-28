import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Code2,
  Copy,
  Film,
  Image as ImageIcon,
  Layers,
  Network,
  Plus,
  Shapes,
  Trash2,
  Type,
} from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { CompiledTimeline } from '../core/compiler';
import { formatTimecode } from '../core/timeline';
import type { VideoLayer } from '../schemas/video.schema';

interface SceneListProps {
  timeline: CompiledTimeline;
  activeSceneIndex: number;
  selectedLayerId: string | null;
  onSelectScene: (index: number, seekPlayer?: boolean) => void;
  onAddScene: () => void;
  onDuplicateScene: (index: number) => void;
  onDeleteScene: (index: number) => void;
  onMoveScene: (index: number, dir: -1 | 1) => void;
  onSelectLayer: (layerId: string) => void;
  onAddLayer: (type: VideoLayer['type']) => void;
  onDeleteLayer: (layerId: string) => void;
}

const LAYER_ICONS: Record<VideoLayer['type'], React.ReactNode> = {
  text: <Type className="h-3.5 w-3.5" />,
  shape: <Shapes className="h-3.5 w-3.5" />,
  image: <ImageIcon className="h-3.5 w-3.5" />,
  diagram: <Network className="h-3.5 w-3.5" />,
  chart: <BarChart3 className="h-3.5 w-3.5" />,
  code: <Code2 className="h-3.5 w-3.5" />,
};

function summarizeLayer(layer: VideoLayer): string {
  switch (layer.type) {
    case 'text':
      return layer.text.slice(0, 32);
    case 'shape':
      return `Shape: ${layer.shape}`;
    case 'image':
      return layer.mediaType === 'icon'
        ? `Icon: ${layer.iconName ?? 'icon'}`
        : layer.src ?? 'Media';
    case 'diagram':
      return `${layer.variant} (${layer.nodes.length} node)`;
    case 'chart':
      return `${layer.variant} (${layer.data.length} data)`;
    case 'code':
      return layer.filename || layer.language || 'Code block';
  }
}

export const SceneList: React.FC<SceneListProps> = ({
  timeline,
  activeSceneIndex,
  selectedLayerId,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
  onSelectLayer,
  onAddLayer,
  onDeleteLayer,
}) => {
  const activeScene = timeline.scenes[activeSceneIndex] ?? timeline.scenes[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Scenes Section */}
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
          <Film className="h-3.5 w-3.5 text-ubsi-600" />
          Scenes ({timeline.scenes.length})
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-6 px-2 text-[10.5px]"
          disabled={timeline.scenes.length >= 30}
          onClick={onAddScene}
        >
          <Plus className="h-3 w-3" />
          Scene
        </Button>
      </div>

      <div className="max-h-[46%] space-y-1.5 overflow-y-auto border-b border-slate-200 p-2.5">
        {timeline.scenes.map((scene, idx) => {
          const active = idx === activeSceneIndex;
          return (
            <div
              key={scene.id}
              onClick={() => onSelectScene(idx, true)}
              className={cn(
                'cursor-pointer rounded-lg border p-2 transition-colors',
                active
                  ? 'border-ubsi-600 bg-ubsi-50/70 ring-1 ring-ubsi-600/40'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-3 w-3 flex-shrink-0 rounded-full border border-slate-300"
                    style={{ backgroundColor: scene.background }}
                  />
                  <span className="truncate text-xs font-bold text-slate-900">
                    {String(idx + 1).padStart(2, '0')}. {scene.name}
                  </span>
                </div>
                <span className="flex-shrink-0 font-mono text-[10.5px] font-semibold text-ubsi-700">
                  {scene.durationSec}s
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                <span>
                  {formatTimecode(scene.startFrame / timeline.fps)} • {scene.layers.length} layer
                </span>
                <div
                  className="flex items-center gap-0.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveScene(idx, -1)}
                    title="Naik"
                    className="rounded p-0.5 hover:bg-slate-200 disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === timeline.scenes.length - 1}
                    onClick={() => onMoveScene(idx, 1)}
                    title="Turun"
                    className="rounded p-0.5 hover:bg-slate-200 disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={timeline.scenes.length >= 30}
                    onClick={() => onDuplicateScene(idx)}
                    title="Duplikasi"
                    className="rounded p-0.5 hover:bg-slate-200 disabled:opacity-30"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={timeline.scenes.length <= 1}
                    onClick={() => onDeleteScene(idx)}
                    title="Hapus"
                    className="rounded p-0.5 hover:bg-red-100 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Layers of Active Scene */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-3 py-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
          <Layers className="h-3.5 w-3.5 text-ubsi-600" />
          Layers ({activeScene?.layers.length ?? 0})
        </div>
        <select
          value=""
          onChange={(e) => {
            const val = e.target.value as VideoLayer['type'] | '';
            if (val) onAddLayer(val);
          }}
          className="h-6 rounded border border-slate-200 bg-white px-1.5 text-[10.5px] font-semibold text-ubsi-700 focus:border-ubsi-600 focus:outline-none"
        >
          <option value="">+ Layer</option>
          <option value="text">Text</option>
          <option value="shape">Shape</option>
          <option value="image">Image / Icon</option>
          <option value="diagram">Diagram</option>
          <option value="chart">Chart</option>
          <option value="code">Code</option>
        </select>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
        {activeScene?.layers.map((layer) => {
          const isSelected = layer.id === selectedLayerId;
          return (
            <div
              key={layer.id}
              onClick={() => onSelectLayer(layer.id)}
              className={cn(
                'flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 transition-colors',
                isSelected
                  ? 'border-ubsi-600 bg-ubsi-50 text-ubsi-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-ubsi-600">{LAYER_ICONS[layer.type]}</span>
                <div className="min-w-0">
                  <div className="truncate text-[11.5px] font-semibold">
                    {summarizeLayer(layer)}
                  </div>
                  <div className="font-mono text-[9.5px] text-slate-400">
                    {layer.id} • {layer.animation?.in ?? 'fade-in'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={(activeScene?.layers.length ?? 0) <= 1}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteLayer(layer.id);
                }}
                title="Hapus layer"
                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
