import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Code2,
  Copy,
  Download,
  FileJson,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { Badge, Button, Input, Label, Select, Textarea } from '@/components/ui/primitives';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { cn } from '@/lib/utils';
import { importImageAsset, toAssetRef } from '@/storage/assetManager';
import type { BrandConfig } from '@/types/studio';
import {
  buildImageGenerationPrompt,
  getImageSlotSpec,
  type RemotionVisualKind,
  type SceneImageFormat,
  type SceneVisualType,
} from '../core/autoSceneBuilder';
import {
  ANIMATION_STYLE_DESCRIPTIONS,
  generateSceneAiPrompt,
  parseSingleSceneJson,
  type SingleSceneParseResult,
} from '../core/scenePrompt';
import type { VideoValidationResult } from '../core/validator';
import type { MotionVideoDocument, VideoScene } from '../schemas/video.schema';

interface JsonImporterProps {
  document: MotionVideoDocument;
  brand: BrandConfig;
  activeSceneIndex: number;
  completedSceneIds: string[];
  sceneTitle: string;
  sceneDiscussion: string;
  sceneSubtitle?: string;
  sceneVisualType: SceneVisualType;
  sceneRemotionKind: RemotionVisualKind;
  sceneImageFormat: SceneImageFormat;
  sceneImagePrompt?: string;
  sceneImageSrc?: string;
  onSceneTitleChange: (val: string) => void;
  onSceneDiscussionChange: (val: string) => void;
  onSceneVisualTypeChange: (val: SceneVisualType) => void;
  onSceneRemotionKindChange: (val: RemotionVisualKind) => void;
  onSceneImageFormatChange: (val: SceneImageFormat) => void;
  onSceneImageSrcChange: (val: string) => void;
  onAutoBuildScene: () => void;
  onSelectScene: (idx: number, seekPlayer?: boolean) => void;
  onApplySingleScene: (scene: VideoScene, subtitleText?: string, advanceNext?: boolean) => void;
  onApplyFullDocument: (doc: MotionVideoDocument) => void;
  rawJson: string;
  validation: VideoValidationResult;
  onRawJsonChange: (nextRaw: string) => void;
  onLoadExample: () => void;
  onExportJson: () => void;
}

export const JsonImporter: React.FC<JsonImporterProps> = ({
  document: doc,
  brand,
  activeSceneIndex,
  completedSceneIds,
  sceneTitle,
  sceneDiscussion,
  sceneSubtitle,
  sceneVisualType,
  sceneRemotionKind,
  sceneImageFormat,
  sceneImagePrompt,
  sceneImageSrc,
  onSceneTitleChange,
  onSceneDiscussionChange,
  onSceneVisualTypeChange,
  onSceneRemotionKindChange,
  onSceneImageFormatChange,
  onSceneImageSrcChange,
  onAutoBuildScene,
  onSelectScene,
  onApplySingleScene,
  onApplyFullDocument,
  rawJson,
  validation,
  onRawJsonChange,
  onLoadExample,
  onExportJson,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const imageUploadRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'per-scene' | 'full-json'>('per-scene');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedImgPrompt, setCopiedImgPrompt] = useState(false);
  const [autoBuiltFlash, setAutoBuiltFlash] = useState(false);
  const [showFullPrompt, setShowFullPrompt] = useState(false);
  const [showAiJsonOverride, setShowAiJsonOverride] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [sceneJsonInput, setSceneJsonInput] = useState('');
  const [sceneResult, setSceneResult] = useState<SingleSceneParseResult | null>(null);

  const isAssetImg = Boolean(sceneImageSrc?.startsWith('asset:'));
  const resolvedSceneAssetUrl = useAssetUrl(isAssetImg ? sceneImageSrc : null, 'thumbnail');
  const sceneImgPreviewUrl = sceneImageSrc
    ? isAssetImg
      ? resolvedSceneAssetUrl
      : `/${sceneImageSrc.replace(/^\/+/, '')}`
    : null;

  const activeScene = doc.scenes[activeSceneIndex] ?? doc.scenes[0];
  const sceneNum = String(activeSceneIndex + 1).padStart(2, '0');
  const hasNextScene = activeSceneIndex < doc.scenes.length - 1;
  const styleLabel =
    ANIMATION_STYLE_DESCRIPTIONS[doc.config.animationStyle ?? 'tech-dynamic'].label;

  // Clear paste input & feedback when user advances to a new scene
  useEffect(() => {
    setSceneJsonInput('');
    setSceneResult(null);
    setCopiedPrompt(false);
  }, [activeSceneIndex]);

  const generatedScenePrompt = useMemo(
    () =>
      generateSceneAiPrompt({
        document: doc,
        sceneIndex: activeSceneIndex,
        sceneTitle,
        sceneDiscussion,
        sceneSubtitle,
        sceneImageSrc,
        prevSceneTitle: activeSceneIndex > 0 ? doc.scenes[activeSceneIndex - 1]?.name : undefined,
        nextSceneTitle: hasNextScene ? doc.scenes[activeSceneIndex + 1]?.name : undefined,
        brand: {
          institutionName: brand.institutionName,
          shortName: brand.shortName,
          tagline: brand.tagline,
          primaryColor: brand.primaryColor,
          accentColor: brand.accentColor,
          secondaryColor: brand.secondaryColor,
          website: brand.website,
          instagram: brand.instagram,
        },
      }),
    [
      doc,
      activeSceneIndex,
      sceneTitle,
      sceneDiscussion,
      sceneSubtitle,
      sceneImageSrc,
      hasNextScene,
      brand,
    ]
  );

  const aspectLabel =
    doc.config.width === doc.config.height
      ? '1:1 Feed'
      : doc.config.width > doc.config.height
        ? '16:9 YouTube'
        : '9:16 Reels/TikTok';

  const imageSlot = useMemo(
    () => getImageSlotSpec(doc.config.width, doc.config.height, sceneImageFormat),
    [doc.config.width, doc.config.height, sceneImageFormat]
  );

  const generatedImagePrompt = useMemo(
    () =>
      buildImageGenerationPrompt({
        sceneTitle,
        sceneDiscussion,
        imageFormat: sceneImageFormat,
        aspectRatioLabel: aspectLabel,
        canvasWidth: doc.config.width,
        canvasHeight: doc.config.height,
        animationStyle: doc.config.animationStyle ?? 'tech-dynamic',
        customHint: sceneImagePrompt,
        brand: {
          institutionName: brand.institutionName,
          shortName: brand.shortName,
          tagline: brand.tagline,
          primaryColor: brand.primaryColor,
          accentColor: brand.accentColor,
          secondaryColor: brand.secondaryColor,
        },
      }),
    [
      sceneTitle,
      sceneDiscussion,
      sceneImageFormat,
      aspectLabel,
      doc.config.width,
      doc.config.height,
      doc.config.animationStyle,
      sceneImagePrompt,
      brand,
    ]
  );

  const handleCopyImagePrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedImagePrompt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = generatedImagePrompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedImgPrompt(true);
    window.setTimeout(() => setCopiedImgPrompt(false), 2000);
  };

  const handleTriggerAutoBuild = () => {
    onAutoBuildScene();
    setAutoBuiltFlash(true);
    window.setTimeout(() => setAutoBuiltFlash(false), 1800);
  };

  const handleUploadSceneImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const asset = await importImageAsset(file);
      onSceneImageSrcChange(toAssetRef(asset.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan gambar lokal di browser.');
    } finally {
      setUploadingImg(false);
      if (imageUploadRef.current) imageUploadRef.current.value = '';
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onRawJsonChange(text);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleCopyScenePrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedScenePrompt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = generatedScenePrompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handlePasteSceneJson = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setSceneJsonInput(text);
        setSceneResult(null);
      }
    } catch {
      alert('Gunakan Ctrl+V langsung pada kotak JSON Scene di bawah.');
    }
  };

  const handleApplySceneJson = (advanceNext: boolean) => {
    const res = parseSingleSceneJson(
      sceneJsonInput,
      activeScene?.id ?? `scene-${sceneNum}`
    );
    setSceneResult(res);
    if (res.valid) {
      if (res.fullDocument) {
        onApplyFullDocument(res.fullDocument);
      } else if (res.scene) {
        onApplySingleScene(res.scene, res.subtitleText, advanceNext);
      }
    }
  };

  return (
    <div className="space-y-2.5 border-b border-slate-200 p-3">
      {/* Header + Mode Switch */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
          <FileJson className="h-3.5 w-3.5 text-ubsi-600" />
          Produksi AI Prompt
        </div>
        <Badge variant={validation.valid ? 'success' : 'warning'}>
          {validation.valid ? (
            <>
              <CheckCircle2 className="h-3 w-3" /> Valid
            </>
          ) : (
            <>
              <AlertCircle className="h-3 w-3" /> {validation.errors.length} Error
            </>
          )}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setMode('per-scene')}
          className={cn(
            'rounded-md py-1 text-[11px] font-bold transition-colors',
            mode === 'per-scene'
              ? 'bg-ubsi-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          )}
        >
          Per Scene ({sceneNum}/{String(doc.scenes.length).padStart(2, '0')})
        </button>
        <button
          type="button"
          onClick={() => setMode('full-json')}
          className={cn(
            'rounded-md py-1 text-[11px] font-bold transition-colors',
            mode === 'full-json'
              ? 'bg-white text-ubsi-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          )}
        >
          Full Video JSON
        </button>
      </div>

      {/* TAB A: GUIDED PER-SCENE AI PROMPT & JSON WORKFLOW */}
      {mode === 'per-scene' ? (
        <div className="space-y-2">
          {/* Scene Stepper Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {doc.scenes.map((sc, idx) => {
              const isCurrent = idx === activeSceneIndex;
              const isDone = completedSceneIds.includes(sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(idx, true)}
                  className={cn(
                    'flex flex-shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold transition-colors',
                    isCurrent
                      ? 'border-ubsi-600 bg-ubsi-600 text-white'
                      : isDone
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  )}
                >
                  {isDone ? <Check className="h-2.5 w-2.5" /> : null}
                  S{String(idx + 1).padStart(2, '0')}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between rounded-md bg-ubsi-50/70 px-2 py-1 text-[10.5px] text-ubsi-800">
            <span className="truncate">
              <strong>{brand.shortName}</strong> • {styleLabel}
            </span>
            <span className="ml-1 flex-shrink-0 font-mono">{activeScene?.duration ?? 5}s</span>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] text-slate-700">Judul Scene {sceneNum}</Label>
            <Input
              value={sceneTitle}
              onChange={(e) => onSceneTitleChange(e.target.value)}
              placeholder={`Judul Scene ${activeSceneIndex + 1}...`}
              className="h-10 text-base font-medium md:h-8 md:text-xs"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] text-slate-700">
              Arahan Pembahasan / Visual Scene {sceneNum}
            </Label>
            <Textarea
              rows={2}
              value={sceneDiscussion}
              onChange={(e) => onSceneDiscussionChange(e.target.value)}
              placeholder="Poin pembahasan, contoh kode, chart, atau diagram untuk scene ini..."
              className="min-h-[72px] text-base leading-snug md:min-h-[60px] md:text-[11.5px]"
            />
          </div>

          {/* Dual Visual Type Switcher */}
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2">
            <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-200/70 p-0.5">
              <button
                type="button"
                onClick={() => onSceneVisualTypeChange('remotion')}
                className={cn(
                  'inline-flex items-center justify-center gap-1 rounded py-1 text-[10.5px] font-bold transition-colors',
                  sceneVisualType !== 'image'
                    ? 'bg-ubsi-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <Zap className="h-3 w-3" />
                Remotion (Auto)
              </button>
              <button
                type="button"
                onClick={() => onSceneVisualTypeChange('image')}
                className={cn(
                  'inline-flex items-center justify-center gap-1 rounded py-1 text-[10.5px] font-bold transition-colors',
                  sceneVisualType === 'image'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <ImageIcon className="h-3 w-3" />
                Gambar / PNG
              </button>
            </div>

            {sceneVisualType !== 'image' ? (
              /* TYPE 1: REMOTION AUTO-BUILD DIRECTLY IN APP */
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10.5px] font-semibold text-slate-600">Visual:</span>
                  <Select
                    value={sceneRemotionKind}
                    onChange={(e) =>
                      onSceneRemotionKindChange(e.target.value as RemotionVisualKind)
                    }
                    className="h-10 flex-1 bg-white text-base md:h-7 md:text-[11px]"
                  >
                    <option value="auto">Auto Deteksi dari Pembahasan</option>
                    <option value="diagram">Diagram Alur (Node &amp; Arrow)</option>
                    <option value="chart">Grafik / Chart Perbandingan</option>
                    <option value="code">Code Editor / Terminal</option>
                    <option value="typography">Kinetic Teks + Ikon</option>
                  </Select>
                </div>

                <Button
                  type="button"
                  size="sm"
                  className="h-10 w-full text-base md:h-8 md:text-xs"
                  onClick={handleTriggerAutoBuild}
                >
                  {autoBuiltFlash ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Scene {sceneNum} Dikerjakan oleh Remotion!
                    </>
                  ) : (
                    <>
                      <Zap className="h-3.5 w-3.5" />
                      Kerjakan Otomatis via Remotion
                    </>
                  )}
                </Button>
                <p className="text-[10px] leading-snug text-slate-500">
                  App langsung merakit visual motion graphics selaras brand{' '}
                  <strong>{brand.shortName}</strong>.
                </p>
              </div>
            ) : (
              /* TYPE 2: IMAGE / PNG — READY-TO-COPY PROMPT + LOCAL BROWSER UPLOAD */
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'illustration', label: 'Ilustrasi / Foto' },
                      { id: 'png-cutout', label: 'PNG Transparan' },
                    ] as const
                  ).map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => onSceneImageFormatChange(fmt.id)}
                      className={cn(
                        'rounded border py-1 text-[10px] font-bold',
                        sceneImageFormat === fmt.id
                          ? 'border-amber-600 bg-amber-50 text-amber-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>

                {/* Ready-to-copy Image Prompt */}
                <div className="space-y-1 rounded-md border border-amber-200 bg-amber-50/70 p-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold text-amber-900">
                      1. Prompt ({imageSlot.aspectLabel} • {imageSlot.pixelLabel})
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyImagePrompt()}
                      className="inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-amber-700"
                    >
                      {copiedImgPrompt ? (
                        <>
                          <Check className="h-3 w-3" /> Tersalin!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy Prompt
                        </>
                      )}
                    </button>
                  </div>
                  <p className="max-h-20 overflow-y-auto whitespace-pre-wrap font-mono text-[9.5px] leading-relaxed text-slate-700">
                    {generatedImagePrompt}
                  </p>
                </div>

                <input
                  ref={imageUploadRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={handleUploadSceneImage}
                />

                {sceneImageSrc ? (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-1.5">
                    {sceneImgPreviewUrl ? (
                      <img
                        src={sceneImgPreviewUrl}
                        alt="Gambar scene"
                        className="h-9 w-9 flex-shrink-0 rounded object-cover ring-1 ring-slate-200"
                      />
                    ) : (
                      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded bg-slate-200 text-slate-500">
                        <ImageIcon className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10px] font-bold text-emerald-900">
                        {isAssetImg ? 'Siap Render di Browser' : sceneImageSrc}
                      </div>
                      <div className="truncate font-mono text-[9.5px] text-emerald-700">
                        {sceneImageSrc}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSceneImageSrcChange('')}
                      title="Hapus gambar"
                      className="rounded p-1 text-emerald-700 hover:bg-red-50 hover:text-red-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  variant={sceneImageSrc ? 'outline' : 'default'}
                  className="h-10 w-full text-base md:h-8 md:text-xs"
                  disabled={uploadingImg}
                  onClick={() => imageUploadRef.current?.click()}
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingImg
                    ? 'Menyimpan gambar lokal...'
                    : sceneImageSrc
                      ? 'Ganti Gambar / PNG Lokal'
                      : `2. Upload ${sceneImageFormat === 'png-cutout' ? 'PNG' : 'Gambar'} Lokal`}
                </Button>
              </div>
            )}
          </div>

          {/* Optional Advanced AI JSON Override (Collapsible so UI stays clean!) */}
          <div className="border-t border-slate-200 pt-2">
            <button
              type="button"
              onClick={() => setShowAiJsonOverride((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-semibold text-ubsi-700 hover:underline"
            >
              <span>Opsional: Custom Scene via AI Prompt → JSON</span>
              <span>{showAiJsonOverride ? 'Tutup' : 'Buka'}</span>
            </button>
          </div>

          {showAiJsonOverride ? (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowFullPrompt((v) => !v)}
                  className="text-[10.5px] font-semibold text-ubsi-700 hover:underline"
                >
                  {showFullPrompt ? 'Sembunyikan Prompt' : 'Lihat Prompt Scene JSON'}
                </button>
                <span className="text-[10px] text-slate-400">
                  {generatedScenePrompt.length} kar
                </span>
              </div>

              {showFullPrompt ? (
                <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-2 font-mono text-[10px] leading-relaxed text-slate-700">
                  {generatedScenePrompt}
                </pre>
              ) : null}

              <Button
                size="sm"
                variant="outline"
                className="h-10 w-full bg-white text-base md:h-7 md:text-[11px]"
                onClick={handleCopyScenePrompt}
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Prompt JSON Scene {sceneNum} Tersalin!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Prompt JSON Scene {sceneNum}
                  </>
                )}
              </Button>

              {/* Paste Single-Scene JSON */}
              <div className="space-y-1.5 border-t border-slate-200 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold text-slate-700">
                    Paste JSON Scene {sceneNum}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handlePasteSceneJson}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600 hover:bg-slate-100"
                    >
                      <ClipboardPaste className="h-3 w-3" />
                      Paste
                    </button>
                    {sceneJsonInput ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSceneJsonInput('');
                          setSceneResult(null);
                        }}
                        className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <Textarea
                  rows={3}
                  value={sceneJsonInput}
                  onChange={(e) => {
                    setSceneJsonInput(e.target.value);
                    if (sceneResult) setSceneResult(null);
                  }}
                  placeholder={`Tempel JSON Scene ${sceneNum} dari ChatGPT/Gemini/Claude di sini...`}
                  className="min-h-[120px] bg-white font-mono text-base md:min-h-[60px] md:text-[10.5px]"
                />

                <div className="grid grid-cols-1 gap-1.5">
                  {hasNextScene ? (
                    <Button
                      size="sm"
                      variant="default"
                      className="h-7 w-full text-[11px]"
                      disabled={!sceneJsonInput.trim()}
                      onClick={() => handleApplySceneJson(true)}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Terapkan &amp; Lanjut Scene {String(activeSceneIndex + 2).padStart(2, '0')}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}

                  <Button
                    size="sm"
                    variant={hasNextScene ? 'outline' : 'default'}
                    className="h-7 w-full text-[11px]"
                    disabled={!sceneJsonInput.trim()}
                    onClick={() => handleApplySceneJson(false)}
                  >
                    Terapkan ke Scene {sceneNum} Saja
                  </Button>
                </div>

                {sceneResult && !sceneResult.valid ? (
                  <div className="space-y-0.5 rounded-lg border border-red-200 bg-red-50 p-2 text-[10.5px] text-red-800">
                    <div className="font-bold">JSON Scene tidak valid:</div>
                    {sceneResult.errors.slice(0, 4).map((e, i) => (
                      <div key={i}>
                        <span className="font-mono font-semibold">[{e.path}]</span> {e.message}
                      </div>
                    ))}
                  </div>
                ) : null}

                {sceneResult && sceneResult.valid ? (
                  <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-[10.5px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-600" />
                    {sceneResult.fullDocument
                      ? `Seluruh video (${sceneResult.fullDocument.scenes.length} scene) diperbarui!`
                      : `Scene ${sceneNum} diperbarui (${sceneResult.scene?.layers.length ?? 0} layer)!`}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Quick Prev / Next Scene Navigation */}
          <div className="flex items-center justify-between pt-0.5">
            <button
              type="button"
              disabled={activeSceneIndex <= 0}
              onClick={() => onSelectScene(activeSceneIndex - 1, true)}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-600 hover:text-ubsi-700 disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Scene Prev
            </button>
            <button
              type="button"
              disabled={!hasNextScene}
              onClick={() => onSelectScene(activeSceneIndex + 1, true)}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-ubsi-700 hover:underline disabled:opacity-35"
            >
              Lanjut Scene Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        /* TAB B: FULL VIDEO JSON IMPORT / RAW EDITOR / EXAMPLE */
        <div className="space-y-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileUpload}
          />

          <div className="grid grid-cols-2 gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-[11px]"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              Import .json
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-[11px]"
              onClick={onLoadExample}
            >
              <Sparkles className="h-3.5 w-3.5 text-ubsi-600" />
              Contoh NLP
            </Button>
          </div>

          <div className="flex items-center justify-between text-[10.5px] text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium">
              <Code2 className="h-3 w-3" /> Raw JSON ({rawJson.length.toLocaleString('id-ID')} kar)
            </span>
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1 font-semibold text-ubsi-700 hover:underline"
            >
              <Download className="h-3 w-3" />
              Download .json
            </button>
          </div>

          <Textarea
            rows={8}
            value={rawJson}
            onChange={(e) => onRawJsonChange(e.target.value)}
            placeholder="Tempel Full JSON Video Schema v1.0 di sini..."
            className="min-h-[220px] font-mono text-base leading-relaxed md:min-h-[160px] md:text-[10.5px]"
          />
        </div>
      )}

      {/* Global Validation Diagnostics */}
      {!validation.valid ? (
        <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-2 text-[10.5px] text-red-800">
          <div className="flex items-center gap-1 font-bold">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 text-red-600" />
            Validasi JSON Gagal:
          </div>
          <ul className="list-disc space-y-0.5 pl-4">
            {validation.errors.slice(0, 5).map((err, i) => (
              <li key={i}>
                <span className="font-mono font-semibold">[{err.path}]</span> {err.message}
              </li>
            ))}
          </ul>
        </div>
      ) : validation.warnings.length > 0 ? (
        <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[10.5px] text-amber-800">
          <div className="flex items-center gap-1 font-semibold">
            <AlertTriangle className="h-3 w-3 flex-shrink-0 text-amber-600" />
            Catatan Performa:
          </div>
          {validation.warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </div>
      ) : null}
    </div>
  );
};
