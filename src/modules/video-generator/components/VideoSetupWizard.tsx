import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileJson,
  Film,
  Image as ImageIcon,
  Mic,
  Music,
  Palette,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { Badge, Button, Card, Input, Label, Select, Textarea } from '@/components/ui/primitives';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { cn, generateId } from '@/lib/utils';
import { importAudioAsset, importImageAsset, toAssetRef } from '@/storage/assetManager';
import {
  applyBrandPreset,
  BRAND_PRESETS,
  resolveBrandDefaultLogo,
  type BrandConfig,
} from '@/types/studio';
import {
  buildImageGenerationPrompt,
  getImageSlotSpec,
  type RemotionVisualKind,
  type SceneImageFormat,
  type SceneVisualType,
} from '../core/autoSceneBuilder';
import {
  ANIMATION_STYLE_DESCRIPTIONS,
  generateOutlineAiPrompt,
  parseOutlineJson,
  type VideoOutlineParseResult,
} from '../core/scenePrompt';
import {
  generateVoiceoverGuidePrompt,
  VOICEOVER_TONES,
  type VoiceoverTone,
} from '../core/voiceoverPrompt';
import {
  ANIMATION_STYLES,
  type AnimationStyleId,
  type SubtitleStyleId,
} from '../schemas/video.schema';

function isHexLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.65;
}

export function deriveVideoThemeFromBrand(brand: BrandConfig): {
  background: string;
  primary: string;
  accent: string;
  text: string;
  font: string;
} {
  const isLightBrandBg =
    brand.defaultBackgroundId === 'brand-bg-white' ||
    brand.defaultBackgroundId === 'brand-bg-light-grey';
  const background = isLightBrandBg
    ? brand.defaultBackgroundId === 'brand-bg-light-grey'
      ? '#F2F2F2'
      : '#FFFFFF'
    : brand.primaryColor || '#0B023E';
  const primary = isLightBrandBg
    ? brand.primaryColor || '#0038A0'
    : brand.secondaryColor || '#1E293B';
  const accent = brand.accentColor || '#DF0B2B';
  const text = isLightBrandBg || isHexLight(background)
    ? brand.secondaryColor || '#0F172A'
    : '#FFFFFF';
  const fh = (brand.fontHeading || '').toLowerCase();
  const font = fh.includes('georgia')
    ? 'Georgia'
    : fh.includes('consolas') || fh.includes('mono')
      ? 'Consolas'
      : fh.includes('segoe')
        ? 'Segoe UI'
        : 'Inter';
  return { background, primary, accent, text, font };
}

const SceneImagePreviewChip: React.FC<{
  src: string;
  onRemove: () => void;
}> = ({ src, onRemove }) => {
  const isAsset = src.startsWith('asset:');
  const assetUrl = useAssetUrl(isAsset ? src : null, 'thumbnail');
  const displayUrl = isAsset ? assetUrl : `/${src.replace(/^\/+/, '')}`;

  return (
    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-1.5">
      {displayUrl ? (
        <img
          src={displayUrl}
          alt="Preview visual scene"
          className="h-10 w-10 flex-shrink-0 rounded object-cover ring-1 ring-slate-200"
        />
      ) : (
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded bg-slate-200 text-slate-500">
          <ImageIcon className="h-4 w-4" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-[10.5px] font-semibold text-emerald-900">
          {isAsset ? 'Gambar Lokal Browser (Siap Render)' : src}
        </div>
        <div className="truncate font-mono text-[9.5px] text-emerald-700">{src}</div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        title="Hapus gambar scene ini"
        className="rounded p-1 text-emerald-700 hover:bg-red-50 hover:text-red-600"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

export interface ScenePlanItem {
  id: string;
  title: string;
  discussion: string;
  subtitle: string;
  duration: number;
  visualType: SceneVisualType;
  remotionKind?: RemotionVisualKind;
  imageFormat?: SceneImageFormat;
  imagePrompt?: string;
  imageSrc?: string;
}

export interface VideoSetupDraft {
  title: string;
  width: number;
  height: number;
  fps: number;
  animationStyle: AnimationStyleId;
  subtitleStyle: SubtitleStyleId;
  showBrandOverlay: boolean;
  background: string;
  primary: string;
  accent: string;
  text: string;
  font: string;
  voiceoverSrc?: string;
  bgmSrc?: string;
  scenes: ScenePlanItem[];
}

interface VideoSetupWizardProps {
  initialDraft: VideoSetupDraft;
  brand: BrandConfig;
  onSaveBrand?: (next: BrandConfig) => Promise<void>;
  onBackDashboard?: () => void;
  onSkipToStudio: () => void;
  onCompleteSetup: (draft: VideoSetupDraft) => void;
}

const COLOR_PRESETS = [
  {
    id: 'neubrutalism',
    name: 'Neubrutalism',
    background: '#FFFBEB',
    primary: '#FFEB3B',
    accent: '#FF5252',
    text: '#000000',
  },
  {
    id: 'dark-tech',
    name: 'Dark Technical',
    background: '#090A0B',
    primary: '#1E293B',
    accent: '#4CC9D8',
    text: '#F3F4F6',
  },
  {
    id: 'ubsi',
    name: 'UBSI Resmi',
    background: '#0B023E',
    primary: '#1A1154',
    accent: '#DF0B2B',
    text: '#FFFFFF',
  },
  {
    id: 'cumangitu',
    name: 'CumanGitu.com',
    background: '#001347',
    primary: '#0B215C',
    accent: '#FAD900',
    text: '#FFFFFF',
  },
  {
    id: 'joyoalkes',
    name: 'Joyo Alkes',
    background: '#FFFFFF',
    primary: '#0038A0',
    accent: '#C81924',
    text: '#001E5A',
  },
];

const SCENE_COUNT_OPTIONS = [3, 4, 5, 6, 7] as const;

export const VideoSetupWizard: React.FC<VideoSetupWizardProps> = ({
  initialDraft,
  brand,
  onSaveBrand,
  onBackDashboard,
  onSkipToStudio,
  onCompleteSetup,
}) => {
  const [draft, setDraft] = useState<VideoSetupDraft>(initialDraft);
  const [topicInput, setTopicInput] = useState(initialDraft.title);
  const [targetSceneCount, setTargetSceneCount] = useState<number>(
    Math.max(3, Math.min(7, initialDraft.scenes.length || 5))
  );
  const [copiedOutlinePrompt, setCopiedOutlinePrompt] = useState(false);
  const [copiedImagePromptId, setCopiedImagePromptId] = useState<string | null>(null);
  const [showOutlinePrompt, setShowOutlinePrompt] = useState(false);
  const [outlineJsonInput, setOutlineJsonInput] = useState('');
  const [outlineResult, setOutlineResult] = useState<VideoOutlineParseResult | null>(null);

  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [uploadingAudioSlot, setUploadingAudioSlot] = useState<'voiceover' | 'bgm' | null>(null);
  const [voiceTone, setVoiceTone] = useState<VoiceoverTone>('energetic');
  const [copiedVoMode, setCopiedVoMode] = useState<'script' | 'full' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const audioFileRef = useRef<HTMLInputElement>(null);
  const pendingUploadSceneIdxRef = useRef<number>(0);
  const pendingAudioSlotRef = useRef<'voiceover' | 'bgm'>('voiceover');

  const uploadedLogoUrl = useAssetUrl(brand.logoAssetId, 'thumbnail');
  const defaultLogo = resolveBrandDefaultLogo(brand);
  const activeBrandLogoUrl = uploadedLogoUrl ?? defaultLogo.url;

  const aspectLabel =
    draft.width === draft.height
      ? '1:1 Feed'
      : draft.width > draft.height
        ? '16:9 YouTube'
        : '9:16 Reels/TikTok';

  const generatedOutlinePrompt = useMemo(
    () =>
      generateOutlineAiPrompt({
        topic: topicInput,
        sceneCount: targetSceneCount,
        animationStyle: draft.animationStyle,
        aspectRatioLabel: aspectLabel,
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
    [topicInput, targetSceneCount, draft.animationStyle, aspectLabel, brand]
  );

  const handleApplyBrandPalette = (targetBrand: BrandConfig) => {
    const theme = deriveVideoThemeFromBrand(targetBrand);
    setDraft((p) => ({
      ...p,
      ...theme,
    }));
  };

  const handleSelectBrandPreset = async (preset: (typeof BRAND_PRESETS)[number]) => {
    const nextBrand = applyBrandPreset(preset, brand);
    if (onSaveBrand) {
      await onSaveBrand(nextBrand);
    }
    handleApplyBrandPalette(nextBrand);
  };

  const handleCopyOutlinePrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedOutlinePrompt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = generatedOutlinePrompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedOutlinePrompt(true);
    window.setTimeout(() => setCopiedOutlinePrompt(false), 2200);
  };

  const handlePasteOutlineJson = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setOutlineJsonInput(text);
        setOutlineResult(null);
      }
    } catch {
      alert('Gunakan Ctrl+V langsung pada kotak JSON Outline di bawah.');
    }
  };

  const handleApplyOutlineJson = () => {
    const res = parseOutlineJson(outlineJsonInput);
    setOutlineResult(res);
    if (!res.valid || !res.scenes) return;

    const mappedScenes: ScenePlanItem[] = res.scenes.map((sc, idx) => ({
      id: `scene-${String(idx + 1).padStart(2, '0')}`,
      title: sc.title,
      discussion: sc.discussion,
      subtitle: sc.subtitle,
      duration: sc.duration,
      visualType: sc.visualType,
      remotionKind: sc.remotionKind ?? 'auto',
      imageFormat: sc.imageFormat ?? 'illustration',
      imagePrompt: sc.imagePrompt,
    }));

    setDraft((prev) => ({
      ...prev,
      title: res.videoTitle || topicInput.trim() || prev.title,
      scenes: mappedScenes,
    }));
  };

  const getEffectiveImagePrompt = (sc: ScenePlanItem) =>
    buildImageGenerationPrompt({
      sceneTitle: sc.title,
      sceneDiscussion: sc.discussion,
      imageFormat: sc.imageFormat ?? 'illustration',
      aspectRatioLabel: aspectLabel,
      canvasWidth: draft.width,
      canvasHeight: draft.height,
      animationStyle: draft.animationStyle,
      customHint: sc.imagePrompt,
      brand: {
        institutionName: brand.institutionName,
        shortName: brand.shortName,
        tagline: brand.tagline,
        primaryColor: brand.primaryColor,
        accentColor: brand.accentColor,
        secondaryColor: brand.secondaryColor,
      },
    });

  const voGuide = useMemo(
    () =>
      generateVoiceoverGuidePrompt({
        document: {
          version: '1.0',
          meta: { title: draft.title || 'Motion Video', category: 'education', description: '' },
          config: {
            width: draft.width,
            height: draft.height,
            fps: draft.fps,
            background: draft.background,
            animationStyle: draft.animationStyle,
            subtitleStyle: draft.subtitleStyle,
            showBrandOverlay: draft.showBrandOverlay,
          },
          theme: {
            font: draft.font,
            primary: draft.primary,
            accent: draft.accent,
            text: draft.text,
          },
          scenes: draft.scenes.map((sc) => ({
            id: sc.id,
            name: sc.title,
            duration: sc.duration,
            subtitle: sc.subtitle,
            layers: [],
          })),
          output: { format: 'mp4', codec: 'h264' },
        },
        brand: {
          institutionName: brand.institutionName,
          shortName: brand.shortName,
          tagline: brand.tagline,
        },
        tone: voiceTone,
      }),
    [draft, brand, voiceTone]
  );

  const handleCopyWizardVoiceover = async (mode: 'script' | 'full') => {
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

  const handleUploadWizardAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const slot = pendingAudioSlotRef.current;
    setUploadingAudioSlot(slot);
    try {
      const asset = await importAudioAsset(file);
      const ref = toAssetRef(asset.id);
      setDraft((prev) =>
        slot === 'voiceover' ? { ...prev, voiceoverSrc: ref } : { ...prev, bgmSrc: ref }
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan file audio MP3 lokal.');
    } finally {
      setUploadingAudioSlot(null);
      if (audioFileRef.current) audioFileRef.current.value = '';
    }
  };

  const handleCopySceneImagePrompt = async (sc: ScenePlanItem) => {
    const text = getEffectiveImagePrompt(sc);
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
    setCopiedImagePromptId(sc.id);
    window.setTimeout(() => {
      setCopiedImagePromptId((curr) => (curr === sc.id ? null : curr));
    }, 2000);
  };

  const updateScene = (idx: number, patch: Partial<ScenePlanItem>) => {
    setDraft((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const addScene = () => {
    setDraft((prev) => ({
      ...prev,
      scenes: [
        ...prev.scenes,
        {
          id: generateId('scene'),
          title: `Scene ${String(prev.scenes.length + 1).padStart(2, '0')}`,
          discussion: '',
          subtitle: '',
          duration: 5,
          visualType: 'remotion',
          remotionKind: 'auto',
          imageFormat: 'illustration',
        },
      ],
    }));
  };

  const removeScene = (idx: number) => {
    if (draft.scenes.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      scenes: prev.scenes.filter((_, i) => i !== idx),
    }));
  };

  const handleUploadSceneImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetIdx = pendingUploadSceneIdxRef.current;
    if (!file) return;
    setUploadingIdx(targetIdx);
    try {
      // Save directly in local browser IndexedDB — works 100% offline & renders directly in browser!
      const asset = await importImageAsset(file);
      updateScene(targetIdx, { imageSrc: toAssetRef(asset.id) });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan gambar lokal di browser.');
    } finally {
      setUploadingIdx(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const totalSec = draft.scenes.reduce((sum, s) => sum + (Number(s.duration) || 5), 0);
  const remotionCount = draft.scenes.filter((s) => s.visualType !== 'image').length;
  const imageCount = draft.scenes.length - remotionCount;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-50">
      {/* Top Bar */}
      <header className="flex h-13 flex-shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex items-center gap-2.5">
          {onBackDashboard ? (
            <>
              <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={onBackDashboard}>
                <ArrowLeft className="h-4 w-4" />
                Dashboard
              </Button>
              <div className="h-4 w-px bg-slate-200" />
            </>
          ) : null}
          <Film className="h-4 w-4 text-ubsi-600" />
          <span className="text-sm font-bold text-slate-900">
            Settingan Awal Motion Video
          </span>
          <Badge variant="default" className="hidden sm:inline-flex">
            Tahap 1 dari 2
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={onSkipToStudio}>
            <Play className="h-3.5 w-3.5" />
            Buka Studio / Demo
          </Button>
          <Button size="sm" onClick={() => onCompleteSetup(draft)}>
            Lanjut Produksi Scene
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </header>

      {/* Main Scrollable Setup Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* Section 1: Global Settings + Animation Style + Color Palette */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Animation Style, Format, Subtitle */}
            <Card className="space-y-4 p-4 sm:p-5 lg:col-span-7">
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Wand2 className="h-3.5 w-3.5 text-ubsi-600" />
                  Pilihan Gaya Animasi
                </Label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {ANIMATION_STYLES.map((styleId) => {
                    const info = ANIMATION_STYLE_DESCRIPTIONS[styleId];
                    const active = draft.animationStyle === styleId;
                    return (
                      <button
                        key={styleId}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, animationStyle: styleId }))}
                        className={cn(
                          'rounded-xl border p-3 text-left transition-all',
                          active
                            ? 'border-ubsi-600 bg-ubsi-50/70 ring-2 ring-ubsi-600/30'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">{info.label}</span>
                          {active ? (
                            <span className="rounded-full bg-ubsi-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              Dipilih
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-slate-500">
                          {info.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Format &amp; Rasio Video</Label>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { label: '9:16 Reels', w: 1080, h: 1920 },
                      { label: '16:9 YT', w: 1920, h: 1080 },
                      { label: '1:1 Feed', w: 1080, h: 1080 },
                    ].map((r) => {
                      const active = draft.width === r.w && draft.height === r.h;
                      return (
                        <button
                          key={r.label}
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, width: r.w, height: r.h }))}
                          className={cn(
                            'rounded-lg border py-1.5 text-[11px] font-semibold',
                            active
                              ? 'border-ubsi-600 bg-ubsi-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          )}
                        >
                          {r.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Gaya Subtitle Otomatis</Label>
                  <Select
                    value={draft.subtitleStyle}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        subtitleStyle: e.target.value as SubtitleStyleId,
                      }))
                    }
                    className="h-9 text-xs"
                  >
                    <option value="karaoke">Karaoke Highlight (3–5 kata aktif)</option>
                    <option value="classic">Classic Bar (1 kalimat rapi)</option>
                    <option value="off">Nonaktif (Tanpa Subtitle)</option>
                  </Select>
                </div>
              </div>
            </Card>

            {/* Right: Brand Strategy & Color Palette */}
            <Card className="space-y-3.5 p-4 sm:p-5 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <Label className="flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-ubsi-600" />
                  Brand Strategy &amp; Palet Video
                </Label>
                <Badge variant="default" className="text-[10px]">
                  {brand.shortName}
                </Badge>
              </div>

              {/* Active Brand Strategy Card */}
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5">
                <div className="flex items-center gap-2.5">
                  {activeBrandLogoUrl ? (
                    <img
                      src={activeBrandLogoUrl}
                      alt={brand.shortName}
                      className="h-9 w-9 flex-shrink-0 rounded-lg bg-white object-contain p-1 ring-1 ring-slate-200"
                    />
                  ) : (
                    <div
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold text-white"
                      style={{ backgroundColor: brand.primaryColor }}
                    >
                      {(brand.shortName || 'AI').slice(0, 4)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-slate-900">
                      {brand.institutionName}
                    </div>
                    <div className="truncate text-[10.5px] text-slate-500">
                      {brand.tagline}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 bg-white px-2 text-[10.5px]"
                    onClick={() => handleApplyBrandPalette(brand)}
                    title="Samakan warna video dengan Brand aktif"
                  >
                    Ikuti Brand
                  </Button>
                </div>

                {/* Quick Brand Preset Switcher */}
                <div className="grid grid-cols-3 gap-1">
                  {BRAND_PRESETS.map((preset) => {
                    const isCurrentBrand =
                      brand.shortName.toUpperCase() ===
                      preset.config.shortName.toUpperCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => void handleSelectBrandPreset(preset)}
                        className={cn(
                          'flex items-center justify-center gap-1 rounded-md border px-1.5 py-1 text-[10.5px] font-bold transition-colors',
                          isCurrentBrand
                            ? 'border-ubsi-600 bg-ubsi-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        )}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/60"
                          style={{ backgroundColor: preset.config.accentColor }}
                        />
                        <span className="truncate">{preset.config.shortName}</span>
                      </button>
                    );
                  })}
                </div>

                <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[11px] font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={draft.showBrandOverlay}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, showBrandOverlay: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-ubsi-600"
                  />
                  Tampilkan Header Logo &amp; Footer Brand di Video
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {COLOR_PRESETS.map((cp) => {
                  const active =
                    draft.background.toLowerCase() === cp.background.toLowerCase() &&
                    draft.accent.toLowerCase() === cp.accent.toLowerCase();
                  return (
                    <button
                      key={cp.id}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          background: cp.background,
                          primary: cp.primary,
                          accent: cp.accent,
                          text: cp.text,
                        }))
                      }
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-lg border p-2 text-left text-xs font-semibold transition-all',
                        active
                          ? 'border-ubsi-600 bg-ubsi-50 text-ubsi-800 ring-1 ring-ubsi-600'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      )}
                    >
                      <span className="truncate">{cp.name}</span>
                      <div className="flex items-center gap-1">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-slate-300"
                          style={{ backgroundColor: cp.background }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-slate-300"
                          style={{ backgroundColor: cp.accent }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { key: 'background', label: 'Background' },
                    { key: 'primary', label: 'Primary' },
                    { key: 'accent', label: 'Accent / Highlight' },
                    { key: 'text', label: 'Warna Teks' },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-600">{item.label}</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={draft[item.key]}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, [item.key]: e.target.value }))
                        }
                        className="h-8 w-9 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                      />
                      <Input
                        value={draft[item.key]}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, [item.key]: e.target.value }))
                        }
                        className="h-8 font-mono text-[11px] uppercase"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={draft.font}
                  onChange={(e) => setDraft((p) => ({ ...p, font: e.target.value }))}
                  className="h-8 text-xs"
                >
                  <option value="Inter">Inter (Offline)</option>
                  <option value="Space Grotesk">Space Grotesk (Neubrutalism)</option>
                  <option value="Segoe UI">Segoe UI</option>
                  <option value="Georgia">Georgia</option>
                  <option value="Consolas">Consolas</option>
                </Select>
                <Select
                  value={String(draft.fps)}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, fps: Number(e.target.value) || 30 }))
                  }
                  className="h-8 text-xs"
                >
                  <option value="24">24 FPS</option>
                  <option value="30">30 FPS (Default)</option>
                </Select>
              </div>
            </Card>
          </div>

          {/* Section 2: AI OUTLINE GENERATOR (Prompt -> Paste JSON -> Auto-fill Judul, Pembahasan & Subtitle!) */}
          <Card className="space-y-4 border-ubsi-200 bg-gradient-to-br from-ubsi-50/50 via-white to-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-bold text-ubsi-800">
                  <Sparkles className="h-4 w-4 text-ubsi-600" />
                  Generate Outline Scene Otomatis via AI → JSON (Tidak Perlu Ketik Manual)
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  Tulis topik video → <strong>Copy Prompt Outline</strong> → jalankan di
                  ChatGPT/Gemini/Claude → <strong>Paste JSON</strong> di bawah agar seluruh{' '}
                  <strong>Judul Scene, Pembahasan, dan Subtitle</strong> langsung terisi otomatis!
                </p>
              </div>
              <Badge variant="default">
                {draft.scenes.length} Scene • Est. {totalSec} dtk
              </Badge>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Step 1: Topic + Scene Count + Copy Prompt */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <Label>1. Topik Video &amp; Prompt Outline AI</Label>
                  <div className="flex items-center gap-1">
                    {SCENE_COUNT_OPTIONS.map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setTargetSceneCount(cnt)}
                        className={cn(
                          'rounded-md border px-2 py-0.5 text-[11px] font-bold',
                          targetSceneCount === cnt
                            ? 'border-ubsi-600 bg-ubsi-600 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        )}
                      >
                        {cnt}
                      </button>
                    ))}
                    <span className="ml-0.5 text-[10.5px] text-slate-500">scene</span>
                  </div>
                </div>

                <Textarea
                  rows={3}
                  value={topicInput}
                  onChange={(e) => {
                    setTopicInput(e.target.value);
                    setDraft((p) => ({ ...p, title: e.target.value }));
                  }}
                  placeholder="Contoh: Mengenal Embedding dalam NLP untuk mahasiswa pemula, sertakan contoh Python dan analogi sederhana..."
                  className="min-h-[76px] text-xs"
                />

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowOutlinePrompt((v) => !v)}
                    className="text-[11px] font-semibold text-ubsi-700 hover:underline"
                  >
                    {showOutlinePrompt ? 'Sembunyikan Prompt' : 'Lihat Prompt Outline'}
                  </button>
                  <span className="text-[10.5px] text-slate-400">
                    {generatedOutlinePrompt.length} karakter
                  </span>
                </div>

                {showOutlinePrompt ? (
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[10px] leading-relaxed text-slate-700">
                    {generatedOutlinePrompt}
                  </pre>
                ) : null}

                <Button className="w-full" size="sm" onClick={handleCopyOutlinePrompt}>
                  {copiedOutlinePrompt ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Prompt Outline ({targetSceneCount} Scene) Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Prompt Outline AI ({targetSceneCount} Scene)
                    </>
                  )}
                </Button>
              </div>

              {/* Step 2: Paste Outline JSON & Auto-Fill */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-1.5">
                    <FileJson className="h-3.5 w-3.5 text-ubsi-600" />
                    2. Paste JSON Outline dari AI
                  </Label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handlePasteOutlineJson}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                    >
                      <ClipboardPaste className="h-3 w-3" />
                      Paste
                    </button>
                    {outlineJsonInput ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOutlineJsonInput('');
                          setOutlineResult(null);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <Textarea
                  rows={4}
                  value={outlineJsonInput}
                  onChange={(e) => {
                    setOutlineJsonInput(e.target.value);
                    if (outlineResult) setOutlineResult(null);
                  }}
                  placeholder={'Tempel JSON Outline hasil AI di sini...\n{\n  "videoTitle": "...",\n  "scenes": [{ "title": "...", "discussion": "...", "subtitle": "...", "duration": 5 }]\n}'}
                  className="min-h-[104px] font-mono text-[10.5px]"
                />

                <Button
                  className="w-full"
                  size="sm"
                  variant="default"
                  disabled={!outlineJsonInput.trim()}
                  onClick={handleApplyOutlineJson}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Terapkan JSON ke Outline Scene
                </Button>

                {outlineResult && !outlineResult.valid ? (
                  <div className="space-y-0.5 rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] text-red-800">
                    <div className="flex items-center gap-1 font-bold">
                      <AlertCircle className="h-3.5 w-3.5 text-red-600" />
                      JSON Outline Tidak Valid:
                    </div>
                    {outlineResult.errors.slice(0, 4).map((e, i) => (
                      <div key={i}>
                        <span className="font-mono font-semibold">[{e.path}]</span> {e.message}
                      </div>
                    ))}
                  </div>
                ) : null}

                {outlineResult && outlineResult.valid ? (
                  <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-[11px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-600" />
                    Outline berhasil diisi ({outlineResult.scenes?.length ?? 0} scene beserta judul
                    &amp; subtitle)! Cek ringkasan di bawah lalu klik Lanjut Produksi Scene.
                  </div>
                ) : null}
              </div>
            </div>
          </Card>

          {/* Section 3: Auto-Filled Scene Outline Preview (Still Lightly Editable + Optional Image) */}
          <Card className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Hasil Outline Scene ({draft.scenes.length} Scene) — {draft.title}
                </h2>
                <p className="text-xs text-slate-500">
                  <strong>{remotionCount} Auto Remotion</strong> (langsung dibuatkan motion graphics
                  oleh app) • <strong>{imageCount} Gambar / PNG</strong> (siap Copy Prompt Gambar
                  lalu Upload lokal).
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={addScene}>
                <Plus className="h-3.5 w-3.5" />
                Tambah Scene
              </Button>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={handleUploadSceneImage}
            />

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {draft.scenes.map((sc, idx) => (
                <div
                  key={sc.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-ubsi-600 text-[11px] font-bold text-white">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-xs font-bold text-slate-800">Scene {idx + 1}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          min={1}
                          max={60}
                          step={0.5}
                          value={sc.duration}
                          onChange={(e) =>
                            updateScene(idx, {
                              duration: Math.max(1, Number(e.target.value) || 5),
                            })
                          }
                          className="h-7 w-14 bg-white px-1.5 text-center text-xs"
                        />
                        <span className="text-[11px] text-slate-500">dtk</span>
                      </div>
                      <button
                        type="button"
                        disabled={draft.scenes.length <= 1}
                        onClick={() => removeScene(idx)}
                        title="Hapus scene"
                        aria-label={`Hapus scene ${idx + 1}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <Input
                    value={sc.title}
                    onChange={(e) => updateScene(idx, { title: e.target.value })}
                    placeholder={`Judul Scene ${idx + 1}`}
                    className="h-8 bg-white text-xs font-semibold"
                  />

                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-ubsi-700">
                      Subtitle Karaoke
                    </span>
                    <Input
                      value={sc.subtitle}
                      onChange={(e) => updateScene(idx, { subtitle: e.target.value })}
                      placeholder="Kalimat subtitle untuk scene ini..."
                      className="h-8 bg-white text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Arahan Pembahasan / Visual
                    </span>
                    <Textarea
                      rows={2}
                      value={sc.discussion}
                      onChange={(e) => updateScene(idx, { discussion: e.target.value })}
                      placeholder="Poin pembahasan / jenis visual..."
                      className="min-h-[52px] bg-white text-xs"
                    />
                  </div>

                  {/* Dual Visual Type Selector: Remotion (Auto App) vs Gambar / PNG (Prompt + Upload) */}
                  <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        Tipe Arahan Visual
                      </span>
                      <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-0.5">
                        <button
                          type="button"
                          onClick={() => updateScene(idx, { visualType: 'remotion' })}
                          className={cn(
                            'inline-flex items-center justify-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-bold transition-colors',
                            sc.visualType !== 'image'
                              ? 'bg-ubsi-600 text-white shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          )}
                        >
                          <Zap className="h-3 w-3" />
                          Remotion (Auto)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateScene(idx, {
                              visualType: 'image',
                              imageFormat: sc.imageFormat ?? 'illustration',
                            })
                          }
                          className={cn(
                            'inline-flex items-center justify-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-bold transition-colors',
                            sc.visualType === 'image'
                              ? 'bg-amber-600 text-white shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          )}
                        >
                          <ImageIcon className="h-3 w-3" />
                          Gambar / PNG
                        </button>
                      </div>
                    </div>

                    {sc.visualType !== 'image' ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-2 py-1.5">
                        <span className="text-[10.5px] font-semibold text-emerald-800">
                          ⚡ Langsung dikerjakan otomatis oleh Remotion
                        </span>
                        <Select
                          value={sc.remotionKind ?? 'auto'}
                          onChange={(e) =>
                            updateScene(idx, {
                              remotionKind: e.target.value as RemotionVisualKind,
                            })
                          }
                          className="h-6 w-36 bg-white px-1.5 text-[10.5px]"
                        >
                          <option value="auto">Auto Deteksi</option>
                          <option value="diagram">Diagram Alur</option>
                          <option value="chart">Grafik / Chart</option>
                          <option value="code">Code / Terminal</option>
                          <option value="typography">Kinetic Teks &amp; Ikon</option>
                        </Select>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-semibold text-amber-800">
                            Format Aset:
                          </span>
                          <div className="flex gap-1">
                            {(
                              [
                                { id: 'illustration', label: 'Ilustrasi / Foto' },
                                { id: 'png-cutout', label: 'PNG Transparan' },
                              ] as const
                            ).map((fmt) => (
                              <button
                                key={fmt.id}
                                type="button"
                                onClick={() => updateScene(idx, { imageFormat: fmt.id })}
                                className={cn(
                                  'rounded border px-2 py-0.5 text-[10px] font-semibold',
                                  (sc.imageFormat ?? 'illustration') === fmt.id
                                    ? 'border-amber-600 bg-amber-50 text-amber-900'
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                )}
                              >
                                {fmt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Ready-to-copy Image / PNG Generation Prompt (Strict Size) */}
                        <div className="space-y-1 rounded-md border border-amber-200 bg-amber-50/50 p-2">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold text-amber-900">
                              {(() => {
                                const slot = getImageSlotSpec(
                                  draft.width,
                                  draft.height,
                                  sc.imageFormat ?? 'illustration'
                                );
                                return `Prompt Strict (${slot.aspectLabel} • ${slot.pixelLabel})`;
                              })()}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopySceneImagePrompt(sc)}
                              className="inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-amber-700"
                            >
                              {copiedImagePromptId === sc.id ? (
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
                          <p className="line-clamp-3 font-mono text-[9.5px] leading-relaxed text-slate-700">
                            {getEffectiveImagePrompt(sc)}
                          </p>
                        </div>

                        {sc.imageSrc ? (
                          <SceneImagePreviewChip
                            src={sc.imageSrc}
                            onRemove={() => updateScene(idx, { imageSrc: undefined })}
                          />
                        ) : null}

                        <Button
                          type="button"
                          size="sm"
                          variant={sc.imageSrc ? 'outline' : 'default'}
                          className="h-7 w-full px-2 text-[10.5px]"
                          disabled={uploadingIdx === idx}
                          onClick={() => {
                            pendingUploadSceneIdxRef.current = idx;
                            fileRef.current?.click();
                          }}
                        >
                          <Upload className="h-3 w-3" />
                          {uploadingIdx === idx
                            ? 'Menyimpan...'
                            : sc.imageSrc
                              ? 'Ganti Gambar / PNG Lokal'
                              : `Upload ${sc.imageFormat === 'png-cutout' ? 'PNG' : 'Gambar'} Lokal (Browser)`}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Voiceover Guide & Browser MP3 Upload Bar */}
            <div className="space-y-3 rounded-xl border border-ubsi-200 bg-ubsi-50/40 p-3.5">
              <input
                ref={audioFileRef}
                type="file"
                accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg,.mp3,.wav,.m4a,.ogg"
                className="hidden"
                onChange={handleUploadWizardAudio}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-ubsi-900">
                  <Mic className="h-4 w-4 text-ubsi-600" />
                  Audio &amp; Acuan Voiceover MP3 ({voGuide.totalDurationSec.toFixed(0)} dtk •{' '}
                  {voGuide.wordCount} kata)
                </div>
                <Select
                  value={voiceTone}
                  onChange={(e) => setVoiceTone(e.target.value as VoiceoverTone)}
                  className="h-7 w-48 bg-white text-[11px]"
                >
                  {VOICEOVER_TONES.map((t) => (
                    <option key={t.id} value={t.id}>
                      Gaya: {t.label}
                    </option>
                  ))}
                </Select>
              </div>
              <p className="text-[11px] text-slate-600">
                Agar video tidak sepi, salin <strong>Naskah TTS / Acuan Voiceover</strong> untuk
                dibuat jadi <strong>.mp3</strong> (ElevenLabs, Gemini TTS, CapCut, dll.), lalu
                upload langsung di browser. Audio otomatis ikut ter-render ke video!
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 bg-white text-xs"
                  onClick={() => void handleCopyWizardVoiceover('script')}
                >
                  {copiedVoMode === 'script' ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Naskah TTS Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Naskah TTS
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 bg-white text-xs"
                  onClick={() => void handleCopyWizardVoiceover('full')}
                >
                  {copiedVoMode === 'full' ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Acuan Lengkap Tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Acuan Lengkap + Timecode
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={draft.voiceoverSrc ? 'secondary' : 'default'}
                  className="h-8 text-xs"
                  disabled={uploadingAudioSlot === 'voiceover'}
                  onClick={() => {
                    pendingAudioSlotRef.current = 'voiceover';
                    audioFileRef.current?.click();
                  }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  {draft.voiceoverSrc ? 'Voiceover MP3 Terpasang ✓' : 'Upload Voiceover (.mp3)'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={draft.bgmSrc ? 'secondary' : 'outline'}
                  className="h-8 bg-white text-xs"
                  disabled={uploadingAudioSlot === 'bgm'}
                  onClick={() => {
                    pendingAudioSlotRef.current = 'bgm';
                    audioFileRef.current?.click();
                  }}
                >
                  <Music className="h-3.5 w-3.5" />
                  {draft.bgmSrc ? 'BGM MP3 Terpasang ✓' : 'Upload BGM (.mp3)'}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
              <Button variant="outline" onClick={onSkipToStudio}>
                Pakai Contoh Demo Langsung
              </Button>
              <Button onClick={() => onCompleteSetup(draft)}>
                <Sparkles className="h-4 w-4" />
                Lanjut ke Produksi Scene 01 →
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
