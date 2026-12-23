import React from 'react';
import { ArrowDown, ArrowUp, Layers, RotateCcw } from 'lucide-react';
import { Label } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import {
  DEFAULT_LAYER_ORDER,
  LAYER_LABELS,
  type SlideImageLayerStyle,
  type SlideLayerId,
} from '@/types/studio';

interface LayerStylePanelProps {
  layerOrder?: SlideLayerId[];
  imageLayerStyle?: SlideImageLayerStyle;
  hasImage: boolean;
  onChangeLayerOrder: (nextOrder: SlideLayerId[]) => void;
  onApplyLayerOrderAll: () => void;
  onChangeImageStyle: (patch: Partial<SlideImageLayerStyle>) => void;
  onResetLayers: () => void;
}

/**
 * Interactive Layer Stack & Image Layer Style panel.
 * Internally `layerOrder` is bottom-to-top (index 0 = paling belakang, last = paling depan).
 * In the UI we display top-to-bottom (Paling Depan di atas) just like Figma/Photoshop/Canva.
 */
export const LayerStylePanel: React.FC<LayerStylePanelProps> = ({
  layerOrder,
  imageLayerStyle,
  hasImage,
  onChangeLayerOrder,
  onApplyLayerOrderAll,
  onChangeImageStyle,
  onResetLayers,
}) => {
  const order: SlideLayerId[] =
    layerOrder && layerOrder.length === DEFAULT_LAYER_ORDER.length
      ? layerOrder
      : DEFAULT_LAYER_ORDER;

  // Display top-most layer first (reverse order)
  const displayLayers = [...order].reverse();

  const moveLayer = (id: SlideLayerId, dir: 'up' | 'down') => {
    const idx = order.indexOf(id);
    if (idx === -1) return;
    // "up" = closer to front = higher index in `order`
    const targetIdx = dir === 'up' ? idx + 1 : idx - 1;
    if (targetIdx < 0 || targetIdx >= order.length) return;
    const next = [...order];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onChangeLayerOrder(next);
  };

  const applyPreset = (preset: 'image-front' | 'text-front' | 'png-over-all') => {
    if (preset === 'image-front') {
      onChangeLayerOrder(['pattern', 'text', 'image', 'header', 'footer']);
    } else if (preset === 'text-front') {
      onChangeLayerOrder(['pattern', 'image', 'text', 'header', 'footer']);
    } else {
      onChangeLayerOrder(['pattern', 'text', 'header', 'footer', 'image']);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-slate-800">
          <Layers className="h-3.5 w-3.5 text-ubsi-600" />
          Susunan & Style Layer
        </Label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetLayers}
            title="Reset susunan layer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
          <button
            type="button"
            onClick={onApplyLayerOrderAll}
            className="text-[11px] font-semibold text-ubsi-700 hover:underline"
          >
            Ke Semua Slide
          </button>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="grid grid-cols-3 gap-1">
        <button
          type="button"
          onClick={() => applyPreset('image-front')}
          className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-semibold text-slate-700 hover:border-ubsi-600 hover:text-ubsi-700"
        >
          Gambar Depan
        </button>
        <button
          type="button"
          onClick={() => applyPreset('text-front')}
          className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-semibold text-slate-700 hover:border-ubsi-600 hover:text-ubsi-700"
        >
          Teks Depan
        </button>
        <button
          type="button"
          onClick={() => applyPreset('png-over-all')}
          className="rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-semibold text-slate-700 hover:border-ubsi-600 hover:text-ubsi-700"
        >
          PNG Paling Atas
        </button>
      </div>

      {/* Reorderable Layer Stack (Top = Paling Depan) */}
      <div className="space-y-1">
        {displayLayers.map((id, displayIdx) => {
          const isTop = displayIdx === 0;
          const isBottom = displayIdx === displayLayers.length - 1;
          return (
            <div
              key={id}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-bold text-slate-500">
                  {displayLayers.length - displayIdx}
                </span>
                <span className="truncate font-medium text-slate-800">
                  {LAYER_LABELS[id]}
                </span>
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={isTop}
                  onClick={() => moveLayer(id, 'up')}
                  title="Naikkan layer (lebih ke depan)"
                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isBottom}
                  onClick={() => moveLayer(id, 'down')}
                  title="Turunkan layer (lebih ke belakang)"
                  className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Image Layer Visual Styling */}
      {hasImage ? (
        <div className="space-y-2.5 border-t border-slate-200 pt-2.5">
          <span className="text-[11px] font-semibold text-slate-700">Style Layer Gambar</span>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <span className="text-[10px] font-medium text-slate-500">Bayangan (Shadow)</span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'none', label: 'Off' },
                    { id: 'soft', label: 'Halus' },
                    { id: 'strong', label: 'Tegas' },
                  ] as const
                ).map((s) => {
                  const active = (imageLayerStyle?.shadow ?? 'soft') === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onChangeImageStyle({ shadow: s.id })}
                      className={cn(
                        'rounded border py-1 text-[10px] font-semibold',
                        active
                          ? 'border-ubsi-600 bg-ubsi-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600'
                      )}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-medium text-slate-500">Sudut (Radius)</span>
              <div className="grid grid-cols-4 gap-1">
                {[0, 8, 24, 999].map((r) => {
                  const active = (imageLayerStyle?.borderRadius ?? 0) === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onChangeImageStyle({ borderRadius: r })}
                      className={cn(
                        'rounded border py-1 text-[10px] font-semibold',
                        active
                          ? 'border-ubsi-600 bg-ubsi-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600'
                      )}
                    >
                      {r === 999 ? 'Bulat' : `${r}`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-medium text-slate-600">
              <span>Opasitas Gambar</span>
              <span>{Math.round((imageLayerStyle?.opacity ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              value={Math.round((imageLayerStyle?.opacity ?? 1) * 100)}
              onChange={(e) =>
                onChangeImageStyle({ opacity: Number(e.target.value) / 100 })
              }
              className="w-full accent-ubsi-600"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};
