import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Mic, Music, Plus, Sliders, Sparkles, Subtitles, Trash2, Upload } from 'lucide-react';
import { Button, Input, Label, Select, Separator, Textarea } from '@/components/ui/primitives';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { cn } from '@/lib/utils';
import { importAudioAsset, importImageAsset, toAssetRef } from '@/storage/assetManager';
import type { BrandConfig } from '@/types/studio';
import { ANIMATION_STYLE_DESCRIPTIONS } from '../core/scenePrompt';
import {
  generateVoiceoverGuidePrompt,
  VOICEOVER_TONES,
  type VoiceoverTone,
} from '../core/voiceoverPrompt';
import { uploadLocalVideoAsset, type LocalRendererHealth } from '../renderer/render';
import { deriveVideoThemeFromBrand } from './VideoSetupWizard';
import {
  ANIMATION_PRESETS,
  ANIMATION_STYLES,
  CHART_VARIANTS,
  DIAGRAM_VARIANTS,
  ICON_NAMES,
  SHAPE_KINDS,
  TRANSITION_PRESETS,
  type AnimationPreset,
  type AnimationStyleId,
  type MotionVideoDocument,
  type SubtitleStyleId,
  type TransitionPreset,
  type VideoLayer,
  type VideoScene,
} from '../schemas/video.schema';

interface InspectorPanelProps {
  document: MotionVideoDocument;
  brand: BrandConfig;
  activeSceneIndex: number;
  selectedLayerId: string | null;
  health: LocalRendererHealth;
  onUpdateDocument: (updater: (doc: MotionVideoDocument) => MotionVideoDocument) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  document: doc,
  brand,
  activeSceneIndex,
  selectedLayerId,
  health,
  onUpdateDocument,
}) => {
  const [tab, setTab] = useState<'scene' | 'audio' | 'project'>('scene');
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [voiceTone, setVoiceTone] = useState<VoiceoverTone>('energetic');
  const [showVoPrompt, setShowVoPrompt] = useState(false);
  const [copiedVoMode, setCopiedVoMode] = useState<'script' | 'full' | null>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const pendingAudioSlotRef = useRef<'bgm' | 'voiceover'>('bgm');

  const voGuide = useMemo(
    () =>
      generateVoiceoverGuidePrompt({
        document: doc,
        brand: {
          institutionName: brand.institutionName,
          shortName: brand.shortName,
          tagline: brand.tagline,
        },
        tone: voiceTone,
      }),
    [doc, brand, voiceTone]
  );

  const voAssetUrl = useAssetUrl(
    doc.audio?.voiceover?.src?.startsWith('asset:') ? doc.audio.voiceover.src : null,
    'original'
  );
  const bgmAssetUrl = useAssetUrl(
    doc.audio?.bgm?.src?.startsWith('asset:') ? doc.audio.bgm.src : null,
    'original'
  );
  const voPlayableUrl = doc.audio?.voiceover?.src
    ? doc.audio.voiceover.src.startsWith('asset:')
      ? voAssetUrl
      : `/${doc.audio.voiceover.src.replace(/^\/+/, '')}`
    : null;
  const bgmPlayableUrl = doc.audio?.bgm?.src
    ? doc.audio.bgm.src.startsWith('asset:')
      ? bgmAssetUrl
      : `/${doc.audio.bgm.src.replace(/^\/+/, '')}`
    : null;

  const handleCopyVoiceover = async (mode: 'script' | 'full') => {
    const text = mode === 'script' ? voGuide.cleanScript : voGuide.fullPrompt;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedVoMode(mode);
    window.setTimeout(() => setCopiedVoMode(null), 2000);
  };

  const scene: VideoScene | undefined = doc.scenes[activeSceneIndex];
  const selectedLayer: VideoLayer | undefined = scene?.layers.find(
    (l) => l.id === selectedLayerId
  );

  const selectedImgSrc =
    selectedLayer?.type === 'image' ? selectedLayer.src ?? null : null;
  const selectedImgAssetUrl = useAssetUrl(
    selectedImgSrc?.startsWith('asset:') ? selectedImgSrc : null,
    'thumbnail'
  );
  const selectedImgPreview = selectedImgSrc
    ? selectedImgSrc.startsWith('asset:')
      ? selectedImgAssetUrl
      : `/${selectedImgSrc.replace(/^\/+/, '')}`
    : null;

  const patchScene = (updater: (s: VideoScene) => VideoScene) => {
    onUpdateDocument((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, idx) => (idx === activeSceneIndex ? updater(s) : s)),
    }));
  };

  const patchLayer = (updater: (l: VideoLayer) => VideoLayer) => {
    if (!selectedLayerId) return;
    patchScene((s) => ({
      ...s,
      layers: s.layers.map((l) => (l.id === selectedLayerId ? updater(l) : l)),
    }));
  };

  const handleUploadMediaToLayer = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedLayer || selectedLayer.type !== 'image') return;
    setUploadingAsset(true);
    try {
      if (file.type.startsWith('video/')) {
        const saved = await uploadLocalVideoAsset(file);
        patchLayer((l) =>
          l.type === 'image'
            ? { ...l, mediaType: 'video-background', src: saved.path }
            : l
        );
      } else {
        // Store image directly in local browser IndexedDB — works offline & renders directly in browser!
        const asset = await importImageAsset(file);
        patchLayer((l) =>
          l.type === 'image'
            ? { ...l, mediaType: 'image', src: toAssetRef(asset.id) }
            : l
        );
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan media lokal.');
    } finally {
      setUploadingAsset(false);
      if (mediaInputRef.current) mediaInputRef.current.value = '';
    }
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const slot = pendingAudioSlotRef.current;
    setUploadingAsset(true);
    try {
      // Save MP3/WAV directly in local browser IndexedDB — works 100% offline & muxes into browser video render!
      const asset = await importAudioAsset(file);
      onUpdateDocument((prev) => ({
        ...prev,
        audio: {
          ...(prev.audio ?? {}),
          [slot]: {
            ...(prev.audio?.[slot] ?? {
              volume: slot === 'bgm' ? 0.3 : 0.95,
              ...(slot === 'bgm' ? { loop: true } : { startSec: 0 }),
            }),
            src: toAssetRef(asset.id),
          },
        },
      }));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan file audio lokal di browser.');
    } finally {
      setUploadingAsset(false);
      if (audioInputRef.current) audioInputRef.current.value = '';
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/70 p-1.5">
        {(
          [
            { id: 'scene', label: 'Scene & Layer', icon: <Sliders className="h-3 w-3" /> },
            { id: 'audio', label: 'Audio & Sub', icon: <Music className="h-3 w-3" /> },
            { id: 'project', label: 'Video & Tema', icon: <Subtitles className="h-3 w-3" /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors',
              tab === t.id
                ? 'bg-white text-ubsi-700 shadow-sm ring-1 ring-slate-200'
                : 'text-slate-500 hover:text-slate-800'
            )}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
        {/* TAB 1: SCENE & LAYER CONFIGURATION */}
        {tab === 'scene' && scene ? (
          <>
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <Label className="text-slate-800">Konfigurasi Scene ({scene.id})</Label>
              <Input
                value={scene.name ?? ''}
                onChange={(e) => patchScene((s) => ({ ...s, name: e.target.value }))}
                placeholder="Nama scene..."
                className="h-8 bg-white text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10.5px] font-medium text-slate-600">Durasi (detik)</span>
                  <Input
                    type="number"
                    step={0.5}
                    min={0.5}
                    max={120}
                    value={scene.duration}
                    onChange={(e) => {
                      const num = Math.max(0.5, Math.min(120, Number(e.target.value) || 1));
                      patchScene((s) => ({ ...s, duration: num }));
                    }}
                    className="h-8 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10.5px] font-medium text-slate-600">Background</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={scene.background ?? doc.config.background}
                      onChange={(e) => patchScene((s) => ({ ...s, background: e.target.value }))}
                      className="h-8 w-9 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                    />
                    <Input
                      value={scene.background ?? doc.config.background}
                      onChange={(e) => patchScene((s) => ({ ...s, background: e.target.value }))}
                      className="h-8 bg-white font-mono text-[10.5px]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10.5px] font-medium text-slate-600">Transisi Keluar</span>
                  <Select
                    value={scene.transition?.type ?? 'fade'}
                    onChange={(e) =>
                      patchScene((s) => ({
                        ...s,
                        transition: {
                          type: e.target.value as TransitionPreset,
                          duration: s.transition?.duration ?? 15,
                          direction: s.transition?.direction ?? 'left',
                        },
                      }))
                    }
                    className="h-8 bg-white text-xs"
                  >
                    {TRANSITION_PRESETS.map((tr) => (
                      <option key={tr} value={tr}>
                        {tr}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <span className="text-[10.5px] font-medium text-slate-600">Frame Transisi</span>
                  <Input
                    type="number"
                    min={0}
                    max={45}
                    value={scene.transition?.duration ?? 15}
                    onChange={(e) =>
                      patchScene((s) => ({
                        ...s,
                        transition: {
                          type: s.transition?.type ?? 'fade',
                          duration: Math.max(0, Math.min(45, Number(e.target.value) || 0)),
                          direction: s.transition?.direction ?? 'left',
                        },
                      }))
                    }
                    className="h-8 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10.5px] font-medium text-slate-600">
                  Subtitle Scene Ini (Otomatis Sinkron)
                </span>
                <Textarea
                  rows={2}
                  value={scene.subtitle ?? ''}
                  onChange={(e) =>
                    patchScene((s) => ({
                      ...s,
                      subtitle: e.target.value || undefined,
                    }))
                  }
                  placeholder="Tulis kalimat narasi untuk karaoke subtitle scene ini..."
                  className="min-h-[52px] bg-white text-[11px]"
                />
              </div>
            </div>

            <Separator />

            {/* Selected Layer Configuration */}
            {selectedLayer ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-ubsi-800">
                    Layer: {selectedLayer.type.toUpperCase()} ({selectedLayer.id})
                  </Label>
                </div>

                {/* Position X & Y */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10.5px] text-slate-600">Posisi X (px)</span>
                    <Input
                      type="number"
                      value={selectedLayer.position.x}
                      onChange={(e) =>
                        patchLayer((l) => ({
                          ...l,
                          position: { ...l.position, x: Number(e.target.value) || 0 },
                        }))
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10.5px] text-slate-600">Posisi Y (px)</span>
                    <Input
                      type="number"
                      value={selectedLayer.position.y}
                      onChange={(e) =>
                        patchLayer((l) => ({
                          ...l,
                          position: { ...l.position, y: Number(e.target.value) || 0 },
                        }))
                      }
                      className="h-8 text-xs"
                    />
                  </div>
                </div>

                {/* Animation Config */}
                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
                  <span className="text-[11px] font-bold text-slate-700">Animasi Layer</span>
                  <Select
                    value={selectedLayer.animation?.in ?? 'fade-in'}
                    onChange={(e) =>
                      patchLayer((l) => ({
                        ...l,
                        animation: {
                          in: e.target.value as AnimationPreset,
                          duration: l.animation?.duration ?? 20,
                          delay: l.animation?.delay ?? 0,
                          out: l.animation?.out,
                        },
                      }))
                    }
                    className="h-8 bg-white text-xs"
                  >
                    {ANIMATION_PRESETS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-slate-500">Durasi (frame)</span>
                      <Input
                        type="number"
                        min={1}
                        max={240}
                        value={selectedLayer.animation?.duration ?? 20}
                        onChange={(e) =>
                          patchLayer((l) => ({
                            ...l,
                            animation: {
                              in: l.animation?.in ?? 'fade-in',
                              duration: Math.max(1, Number(e.target.value) || 20),
                              delay: l.animation?.delay ?? 0,
                            },
                          }))
                        }
                        className="h-7 bg-white text-xs"
                      />
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-slate-500">Delay (frame)</span>
                      <Input
                        type="number"
                        min={0}
                        max={300}
                        value={selectedLayer.animation?.delay ?? 0}
                        onChange={(e) =>
                          patchLayer((l) => ({
                            ...l,
                            animation: {
                              in: l.animation?.in ?? 'fade-in',
                              duration: l.animation?.duration ?? 20,
                              delay: Math.max(0, Number(e.target.value) || 0),
                            },
                          }))
                        }
                        className="h-7 bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Type-Specific Layer Controls */}
                {selectedLayer.type === 'text' ? (
                  <div className="space-y-2">
                    <Label>Teks &amp; Tipografi</Label>
                    <Textarea
                      rows={3}
                      value={selectedLayer.text}
                      onChange={(e) =>
                        patchLayer((l) => (l.type === 'text' ? { ...l, text: e.target.value } : l))
                      }
                      className="min-h-[72px] text-xs"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-slate-500">Font Size</span>
                        <Input
                          type="number"
                          min={14}
                          max={200}
                          value={selectedLayer.style?.fontSize ?? 52}
                          onChange={(e) =>
                            patchLayer((l) =>
                              l.type === 'text'
                                ? {
                                    ...l,
                                    style: {
                                      ...(l.style ?? {}),
                                      fontSize: Math.max(14, Number(e.target.value) || 52),
                                    },
                                  }
                                : l
                            )
                          }
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-slate-500">Perataan</span>
                        <Select
                          value={selectedLayer.style?.align ?? 'center'}
                          onChange={(e) =>
                            patchLayer((l) =>
                              l.type === 'text'
                                ? {
                                    ...l,
                                    style: {
                                      ...(l.style ?? {}),
                                      align: e.target.value as 'left' | 'center' | 'right',
                                    },
                                  }
                                : l
                            )
                          }
                          className="h-8 text-xs"
                        >
                          <option value="left">Kiri</option>
                          <option value="center">Tengah</option>
                          <option value="right">Kanan</option>
                        </Select>
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-slate-500">Warna</span>
                        <input
                          type="color"
                          value={selectedLayer.style?.color ?? doc.theme.text}
                          onChange={(e) =>
                            patchLayer((l) =>
                              l.type === 'text'
                                ? { ...l, style: { ...(l.style ?? {}), color: e.target.value } }
                                : l
                            )
                          }
                          className="h-8 w-full cursor-pointer rounded border border-slate-200 p-0.5"
                        />
                      </div>
                    </div>
                  </div>
                ) : null}

                {selectedLayer.type === 'shape' ? (
                  <div className="space-y-2">
                    <Label>Bentuk &amp; Warna</Label>
                    <Select
                      value={selectedLayer.shape}
                      onChange={(e) =>
                        patchLayer((l) =>
                          l.type === 'shape'
                            ? { ...l, shape: e.target.value as typeof l.shape }
                            : l
                        )
                      }
                      className="h-8 text-xs"
                    >
                      {SHAPE_KINDS.map((sk) => (
                        <option key={sk} value={sk}>
                          {sk}
                        </option>
                      ))}
                    </Select>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-slate-500">Stroke</span>
                        <input
                          type="color"
                          value={
                            selectedLayer.style?.stroke?.startsWith('#')
                              ? selectedLayer.style.stroke
                              : doc.theme.accent
                          }
                          onChange={(e) =>
                            patchLayer((l) =>
                              l.type === 'shape'
                                ? { ...l, style: { ...(l.style ?? {}), stroke: e.target.value } }
                                : l
                            )
                          }
                          className="h-8 w-full cursor-pointer rounded border border-slate-200 p-0.5"
                        />
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-slate-500">Width / Height</span>
                        <div className="flex gap-1">
                          <Input
                            type="number"
                            value={selectedLayer.size.width}
                            onChange={(e) =>
                              patchLayer((l) =>
                                l.type === 'shape'
                                  ? {
                                      ...l,
                                      size: { ...l.size, width: Math.max(10, Number(e.target.value) || 100) },
                                    }
                                  : l
                              )
                            }
                            className="h-8 px-1.5 text-xs"
                          />
                          <Input
                            type="number"
                            value={selectedLayer.size.height}
                            onChange={(e) =>
                              patchLayer((l) =>
                                l.type === 'shape'
                                  ? {
                                      ...l,
                                      size: { ...l.size, height: Math.max(4, Number(e.target.value) || 100) },
                                    }
                                  : l
                              )
                            }
                            className="h-8 px-1.5 text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

                {selectedLayer.type === 'image' ? (
                  <div className="space-y-2">
                    <Label>Media / Icon Lokal</Label>
                    <Select
                      value={selectedLayer.mediaType}
                      onChange={(e) =>
                        patchLayer((l) =>
                          l.type === 'image'
                            ? {
                                ...l,
                                mediaType: e.target.value as 'image' | 'icon' | 'video-background',
                                iconName: e.target.value === 'icon' ? l.iconName ?? 'sparkles' : l.iconName,
                              }
                            : l
                        )
                      }
                      className="h-8 text-xs"
                    >
                      <option value="icon">Built-in Icon SVG</option>
                      <option value="image">Gambar Lokal (public/...)</option>
                      <option value="video-background">Video Lokal (MP4/WebM)</option>
                    </Select>

                    {selectedLayer.mediaType === 'icon' ? (
                      <Select
                        value={selectedLayer.iconName ?? 'sparkles'}
                        onChange={(e) =>
                          patchLayer((l) =>
                            l.type === 'image'
                              ? { ...l, iconName: e.target.value as typeof l.iconName }
                              : l
                          )
                        }
                        className="h-8 text-xs"
                      >
                        {ICON_NAMES.map((ic) => (
                          <option key={ic} value={ic}>
                            {ic}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedLayer.mediaType === 'image' && selectedImgPreview ? (
                          <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-1">
                            <img
                              src={selectedImgPreview}
                              alt="Preview layer gambar"
                              className="max-h-28 w-full rounded object-contain"
                            />
                          </div>
                        ) : null}
                        <Input
                          value={selectedLayer.src ?? ''}
                          onChange={(e) =>
                            patchLayer((l) =>
                              l.type === 'image' ? { ...l, src: e.target.value } : l
                            )
                          }
                          placeholder="asset:... atau video-assets/gambar.png"
                          className="h-8 font-mono text-[11px]"
                        />
                        <input
                          ref={mediaInputRef}
                          type="file"
                          accept={
                            selectedLayer.mediaType === 'video-background'
                              ? 'video/mp4,video/webm'
                              : 'image/png,image/jpeg,image/webp,image/svg+xml'
                          }
                          className="hidden"
                          onChange={handleUploadMediaToLayer}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full text-xs"
                          disabled={
                            uploadingAsset ||
                            (selectedLayer.mediaType === 'video-background' && !health.available)
                          }
                          onClick={() => mediaInputRef.current?.click()}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          {uploadingAsset
                            ? 'Menyimpan...'
                            : selectedLayer.mediaType === 'video-background'
                              ? 'Import Video Lokal'
                              : 'Upload Gambar Lokal (Browser)'}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : null}

                {selectedLayer.type === 'diagram' ? (
                  <div className="space-y-2">
                    <Label>Diagram ({selectedLayer.nodes.length} node)</Label>
                    <Select
                      value={selectedLayer.variant}
                      onChange={(e) =>
                        patchLayer((l) =>
                          l.type === 'diagram'
                            ? { ...l, variant: e.target.value as typeof l.variant }
                            : l
                        )
                      }
                      className="h-8 text-xs"
                    >
                      {DIAGRAM_VARIANTS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </Select>
                    <p className="text-[10.5px] text-slate-500">
                      Edit label &amp; edges detail lewat <strong>Edit / Paste JSON</strong> di panel kiri.
                    </p>
                  </div>
                ) : null}

                {selectedLayer.type === 'chart' ? (
                  <div className="space-y-2">
                    <Label>Chart ({selectedLayer.data.length} data)</Label>
                    <Select
                      value={selectedLayer.variant}
                      onChange={(e) =>
                        patchLayer((l) =>
                          l.type === 'chart'
                            ? { ...l, variant: e.target.value as typeof l.variant }
                            : l
                        )
                      }
                      className="h-8 text-xs"
                    >
                      {CHART_VARIANTS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </Select>
                    <Input
                      value={selectedLayer.title ?? ''}
                      onChange={(e) =>
                        patchLayer((l) =>
                          l.type === 'chart' ? { ...l, title: e.target.value } : l
                        )
                      }
                      placeholder="Judul chart..."
                      className="h-8 text-xs"
                    />
                  </div>
                ) : null}

                {selectedLayer.type === 'code' ? (
                  <div className="space-y-2">
                    <Label>Code / Terminal</Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <Select
                        value={selectedLayer.variant}
                        onChange={(e) =>
                          patchLayer((l) =>
                            l.type === 'code'
                              ? { ...l, variant: e.target.value as 'editor' | 'terminal' }
                              : l
                          )
                        }
                        className="h-8 text-xs"
                      >
                        <option value="editor">Code Editor</option>
                        <option value="terminal">Terminal</option>
                      </Select>
                      <Input
                        value={selectedLayer.filename ?? ''}
                        onChange={(e) =>
                          patchLayer((l) =>
                            l.type === 'code' ? { ...l, filename: e.target.value } : l
                          )
                        }
                        placeholder="script.py"
                        className="h-8 text-xs"
                      />
                    </div>
                    <Textarea
                      rows={5}
                      value={selectedLayer.code}
                      onChange={(e) =>
                        patchLayer((l) =>
                          l.type === 'code' ? { ...l, code: e.target.value } : l
                        )
                      }
                      className="min-h-[100px] font-mono text-[11px]"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedLayer.typing)}
                        onChange={(e) =>
                          patchLayer((l) =>
                            l.type === 'code' ? { ...l, typing: e.target.checked } : l
                          )
                        }
                        className="rounded border-slate-300 text-ubsi-600"
                      />
                      Aktifkan animasi Code Typing
                    </label>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Pilih layer di panel kiri untuk mengonfigurasi.</p>
            )}
          </>
        ) : null}

        {/* TAB 2: AUDIO & SUBTITLES */}
        {tab === 'audio' ? (
          <div className="space-y-4">
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg,.mp3,.wav,.m4a,.ogg"
              className="hidden"
              onChange={handleUploadAudio}
            />

            {/* Voiceover Guide & TTS Prompt Generator */}
            <div className="space-y-2 rounded-xl border border-ubsi-200 bg-ubsi-50/50 p-3">
              <div className="flex items-center justify-between gap-1">
                <Label className="flex items-center gap-1.5 text-ubsi-800">
                  <Mic className="h-3.5 w-3.5 text-ubsi-600" />
                  Acuan &amp; Prompt Voiceover (MP3)
                </Label>
                <span className="font-mono text-[10px] font-semibold text-ubsi-700">
                  {voGuide.totalDurationSec.toFixed(0)}s • {voGuide.wordCount} kata
                </span>
              </div>
              <p className="text-[10.5px] leading-snug text-slate-600">
                Salin acuan/naskah di bawah ke ElevenLabs, Gemini TTS, CapCut, atau rekam suara
                → export <strong>.mp3</strong> → upload di kotak Voiceover di bawah.
              </p>

              <Select
                value={voiceTone}
                onChange={(e) => setVoiceTone(e.target.value as VoiceoverTone)}
                className="h-7 bg-white text-[11px]"
              >
                {VOICEOVER_TONES.map((t) => (
                  <option key={t.id} value={t.id}>
                    Gaya Suara: {t.label}
                  </option>
                ))}
              </Select>

              <div className="grid grid-cols-2 gap-1.5">
                <Button
                  size="sm"
                  variant="default"
                  className="h-7 px-2 text-[10.5px]"
                  onClick={() => void handleCopyVoiceover('script')}
                >
                  {copiedVoMode === 'script' ? (
                    <>
                      <Check className="h-3 w-3" /> Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy Naskah TTS
                    </>
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 bg-white px-2 text-[10.5px]"
                  onClick={() => void handleCopyVoiceover('full')}
                >
                  {copiedVoMode === 'full' ? (
                    <>
                      <Check className="h-3 w-3" /> Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy Acuan Lengkap
                    </>
                  )}
                </Button>
              </div>

              <button
                type="button"
                onClick={() => setShowVoPrompt((v) => !v)}
                className="text-[10.5px] font-semibold text-ubsi-700 hover:underline"
              >
                {showVoPrompt ? 'Sembunyikan Acuan Voiceover' : 'Lihat Timecode & Naskah Voiceover'}
              </button>

              {showVoPrompt ? (
                <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-2 font-mono text-[9.5px] leading-relaxed text-slate-700">
                  {voGuide.fullPrompt}
                </pre>
              ) : null}
            </div>

            {/* Voiceover Upload (Browser Local MP3!) */}
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <Label>Voiceover MP3 (Browser Lokal)</Label>
                {doc.audio?.voiceover?.src ? (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDocument((prev) => ({
                        ...prev,
                        audio: { ...(prev.audio ?? {}), voiceover: undefined },
                      }))
                    }
                    className="text-[10.5px] font-semibold text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
              <Button
                size="sm"
                variant={doc.audio?.voiceover?.src ? 'outline' : 'default'}
                className="w-full text-xs"
                disabled={uploadingAsset}
                onClick={() => {
                  pendingAudioSlotRef.current = 'voiceover';
                  audioInputRef.current?.click();
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadingAsset
                  ? 'Menyimpan audio...'
                  : doc.audio?.voiceover?.src
                    ? 'Ganti File Voiceover (.mp3 / .wav)'
                    : 'Upload Voiceover MP3 (Browser)'}
              </Button>
              {voPlayableUrl ? (
                <audio controls src={voPlayableUrl} className="h-8 w-full" />
              ) : null}
              {doc.audio?.voiceover?.src ? (
                <div className="space-y-0.5">
                  <div className="flex justify-between text-[10.5px] text-slate-600">
                    <span>Volume Voiceover</span>
                    <span className="font-mono">
                      {Math.round((doc.audio.voiceover.volume ?? 0.95) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((doc.audio.voiceover.volume ?? 0.95) * 100)}
                    onChange={(e) =>
                      onUpdateDocument((prev) => ({
                        ...prev,
                        audio: {
                          ...(prev.audio ?? {}),
                          voiceover: prev.audio?.voiceover
                            ? { ...prev.audio.voiceover, volume: Number(e.target.value) / 100 }
                            : undefined,
                        },
                      }))
                    }
                    className="w-full accent-ubsi-600"
                  />
                </div>
              ) : null}
            </div>

            {/* Background Music Upload (Browser Local MP3!) */}
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <Label>Background Music / BGM (Browser Lokal)</Label>
                {doc.audio?.bgm?.src ? (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDocument((prev) => ({
                        ...prev,
                        audio: { ...(prev.audio ?? {}), bgm: undefined },
                      }))
                    }
                    className="text-[10.5px] font-semibold text-red-600 hover:underline"
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
              <Button
                size="sm"
                variant="outline"
                className="w-full bg-white text-xs"
                disabled={uploadingAsset}
                onClick={() => {
                  pendingAudioSlotRef.current = 'bgm';
                  audioInputRef.current?.click();
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                {doc.audio?.bgm?.src
                  ? 'Ganti BGM Lokal (.mp3 / .wav)'
                  : 'Upload BGM MP3 (Browser)'}
              </Button>
              {bgmPlayableUrl ? (
                <audio controls src={bgmPlayableUrl} className="h-8 w-full" />
              ) : null}
              {doc.audio?.bgm?.src ? (
                <div className="space-y-0.5">
                  <div className="flex justify-between text-[10.5px] text-slate-600">
                    <span>Volume BGM (Saran: 15–30% jika ada Voiceover)</span>
                    <span className="font-mono">{Math.round((doc.audio.bgm.volume ?? 0.3) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((doc.audio.bgm.volume ?? 0.3) * 100)}
                    onChange={(e) =>
                      onUpdateDocument((prev) => ({
                        ...prev,
                        audio: {
                          ...(prev.audio ?? {}),
                          bgm: prev.audio?.bgm
                            ? { ...prev.audio.bgm, volume: Number(e.target.value) / 100 }
                            : undefined,
                        },
                      }))
                    }
                    className="w-full accent-ubsi-600"
                  />
                </div>
              ) : null}
            </div>

            <Separator />

            {/* Subtitles Editor */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Subtitles ({doc.subtitles?.length ?? 0})</Label>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-[10.5px]"
                  onClick={() =>
                    onUpdateDocument((prev) => {
                      const list = prev.subtitles ?? [];
                      const lastEnd = list.length > 0 ? list[list.length - 1].endSec : 0;
                      return {
                        ...prev,
                        subtitles: [
                          ...list,
                          {
                            id: `sub-${list.length + 1}`,
                            startSec: Number((lastEnd + 0.3).toFixed(1)),
                            endSec: Number((lastEnd + 3.5).toFixed(1)),
                            text: 'Teks subtitle baru...',
                          },
                        ],
                      };
                    })
                  }
                >
                  <Plus className="h-3 w-3" />
                  Tambah
                </Button>
              </div>

              <div className="space-y-2">
                {(doc.subtitles ?? []).map((cue, idx) => (
                  <div
                    key={cue.id}
                    className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          step={0.1}
                          min={0}
                          value={cue.startSec}
                          onChange={(e) =>
                            onUpdateDocument((prev) => ({
                              ...prev,
                              subtitles: (prev.subtitles ?? []).map((c, i) =>
                                i === idx ? { ...c, startSec: Math.max(0, Number(e.target.value) || 0) } : c
                              ),
                            }))
                          }
                          className="h-6 w-16 px-1.5 text-[10.5px]"
                        />
                        <span className="text-[10px] text-slate-400">–</span>
                        <Input
                          type="number"
                          step={0.1}
                          min={0.2}
                          value={cue.endSec}
                          onChange={(e) =>
                            onUpdateDocument((prev) => ({
                              ...prev,
                              subtitles: (prev.subtitles ?? []).map((c, i) =>
                                i === idx
                                  ? { ...c, endSec: Math.max(c.startSec + 0.2, Number(e.target.value) || c.startSec + 1) }
                                  : c
                              ),
                            }))
                          }
                          className="h-6 w-16 px-1.5 text-[10.5px]"
                        />
                        <span className="text-[10px] text-slate-400">dtk</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDocument((prev) => ({
                            ...prev,
                            subtitles: (prev.subtitles ?? []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <Textarea
                      rows={2}
                      value={cue.text}
                      onChange={(e) =>
                        onUpdateDocument((prev) => ({
                          ...prev,
                          subtitles: (prev.subtitles ?? []).map((c, i) =>
                            i === idx ? { ...c, text: e.target.value } : c
                          ),
                        }))
                      }
                      className="min-h-[44px] text-[11px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* TAB 3: VIDEO CONFIG & THEME */}
        {tab === 'project' ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Judul Proyek Video</Label>
              <Input
                value={doc.meta.title}
                onChange={(e) =>
                  onUpdateDocument((prev) => ({
                    ...prev,
                    meta: { ...prev.meta, title: e.target.value },
                  }))
                }
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-2">
              <Label>Preset Resolusi &amp; FPS</Label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: '9:16 Reels', w: 1080, h: 1920 },
                  { label: '16:9 YouTube', w: 1920, h: 1080 },
                  { label: '1:1 Feed', w: 1080, h: 1080 },
                ].map((preset) => {
                  const active =
                    doc.config.width === preset.w && doc.config.height === preset.h;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdateDocument((prev) => ({
                          ...prev,
                          config: { ...prev.config, width: preset.w, height: preset.h },
                        }))
                      }
                      className={cn(
                        'rounded-lg border py-1.5 text-[10.5px] font-semibold',
                        active
                          ? 'border-ubsi-600 bg-ubsi-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div className="space-y-0.5">
                  <span className="text-[10px] text-slate-500">Width</span>
                  <Input
                    type="number"
                    value={doc.config.width}
                    onChange={(e) =>
                      onUpdateDocument((prev) => ({
                        ...prev,
                        config: { ...prev.config, width: Math.max(360, Number(e.target.value) || 1080) },
                      }))
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-slate-500">Height</span>
                  <Input
                    type="number"
                    value={doc.config.height}
                    onChange={(e) =>
                      onUpdateDocument((prev) => ({
                        ...prev,
                        config: { ...prev.config, height: Math.max(360, Number(e.target.value) || 1920) },
                      }))
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-slate-500">FPS</span>
                  <Select
                    value={String(doc.config.fps)}
                    onChange={(e) =>
                      onUpdateDocument((prev) => ({
                        ...prev,
                        config: { ...prev.config, fps: Number(e.target.value) || 30 },
                      }))
                    }
                    className="h-8 text-xs"
                  >
                    <option value="24">24 fps</option>
                    <option value="30">30 fps</option>
                    <option value="60">60 fps</option>
                  </Select>
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Gaya Animasi &amp; Subtitle</Label>
              <div className="space-y-1.5">
                <Select
                  value={doc.config.animationStyle ?? 'tech-dynamic'}
                  onChange={(e) =>
                    onUpdateDocument((prev) => ({
                      ...prev,
                      config: {
                        ...prev.config,
                        animationStyle: e.target.value as AnimationStyleId,
                      },
                    }))
                  }
                  className="h-8 text-xs"
                >
                  {ANIMATION_STYLES.map((st) => (
                    <option key={st} value={st}>
                      {ANIMATION_STYLE_DESCRIPTIONS[st].label}
                    </option>
                  ))}
                </Select>
                <Select
                  value={doc.config.subtitleStyle ?? 'karaoke'}
                  onChange={(e) =>
                    onUpdateDocument((prev) => ({
                      ...prev,
                      config: {
                        ...prev.config,
                        subtitleStyle: e.target.value as SubtitleStyleId,
                      },
                    }))
                  }
                  className="h-8 text-xs"
                >
                  <option value="karaoke">Subtitle: Karaoke Highlight (3–5 kata)</option>
                  <option value="classic">Subtitle: Classic Bar</option>
                  <option value="off">Subtitle: Nonaktif</option>
                </Select>
              </div>
            </div>

            <Separator />

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              <div className="flex items-center justify-between">
                <Label>Brand Strategy ({brand.shortName})</Label>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 bg-white px-2 text-[10.5px]"
                  onClick={() => {
                    const derived = deriveVideoThemeFromBrand(brand);
                    onUpdateDocument((prev) => ({
                      ...prev,
                      config: {
                        ...prev.config,
                        background: derived.background,
                      },
                      theme: {
                        ...prev.theme,
                        primary: derived.primary,
                        accent: derived.accent,
                        text: derived.text,
                        font: derived.font,
                      },
                      scenes: prev.scenes.map((s) => ({
                        ...s,
                        background: derived.background,
                      })),
                    }));
                  }}
                >
                  <Sparkles className="h-3 w-3 text-ubsi-600" />
                  Samakan Warna
                </Button>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-700">
                <input
                  type="checkbox"
                  checked={doc.config.showBrandOverlay !== false}
                  onChange={(e) =>
                    onUpdateDocument((prev) => ({
                      ...prev,
                      config: {
                        ...prev.config,
                        showBrandOverlay: e.target.checked,
                      },
                    }))
                  }
                  className="rounded border-slate-300 text-ubsi-600"
                />
                Tampilkan Header Logo &amp; Footer Brand
              </label>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Tema Warna &amp; Tipografi</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'primary', label: 'Primary' },
                    { key: 'accent', label: 'Accent' },
                    { key: 'text', label: 'Text' },
                  ] as const
                ).map((c) => (
                  <div key={c.key} className="space-y-1">
                    <span className="text-[10px] text-slate-500">{c.label}</span>
                    <input
                      type="color"
                      value={doc.theme[c.key]}
                      onChange={(e) =>
                        onUpdateDocument((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, [c.key]: e.target.value },
                        }))
                      }
                      className="h-8 w-full cursor-pointer rounded border border-slate-200 p-0.5"
                    />
                  </div>
                ))}
              </div>
              <Select
                value={doc.theme.font}
                onChange={(e) =>
                  onUpdateDocument((prev) => ({
                    ...prev,
                    theme: { ...prev.theme, font: e.target.value },
                  }))
                }
                className="h-8 text-xs"
              >
                <option value="Inter">Inter (Offline)</option>
                <option value="Space Grotesk">Space Grotesk (Neubrutalism)</option>
                <option value="Segoe UI">Segoe UI</option>
                <option value="Georgia">Georgia</option>
                <option value="Consolas">Consolas</option>
              </Select>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
