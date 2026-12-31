import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerRef } from '@remotion/player';
import {
  ArrowLeft,
  Eye,
  Film,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Settings2,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { cn, generateId, slugify } from '@/lib/utils';
import type { BrandConfig } from '@/types/studio';
import embeddingDemoRaw from '../../../../examples/embedding-demo.json';
import {
  buildAutoRemotionScene,
  buildAutoSceneForDocument,
  inferVisualTypeFromText,
  safeHexColor,
  sanitizeNaturalCopy,
  type RemotionVisualKind,
  type SceneImageFormat,
  type SceneVisualType,
} from '../core/autoSceneBuilder';
import { compileVideoTimeline } from '../core/compiler';
import { parseVideoJson } from '../core/parser';
import { validateVideoDocument } from '../core/validator';
import {
  renderVideoInBrowser,
  type BrowserRenderProgress,
  type BrowserRenderQuality,
} from '../renderer/browserRender';
import {
  checkLocalRendererHealth,
  type LocalRendererHealth,
} from '../renderer/render';
import type {
  MotionVideoDocument,
  VideoLayer,
  VideoScene,
} from '../schemas/video.schema';
import { InspectorPanel } from './InspectorPanel';
import { JsonImporter } from './JsonImporter';
import { RenderPanel } from './RenderPanel';
import { SceneList } from './SceneList';
import { VideoPreview } from './VideoPreview';
import { VideoSetupWizard, type VideoSetupDraft } from './VideoSetupWizard';

const STORAGE_PREF_KEY = 'ccs_video_generator_prefs_v2';
const DEFAULT_DEMO_DOC = embeddingDemoRaw as MotionVideoDocument;

interface VideoDashboardProps {
  brand: BrandConfig;
  onSaveBrand?: (next: BrandConfig) => Promise<void>;
  onBackDashboard?: () => void;
}

interface SceneBriefState {
  title: string;
  discussion: string;
  subtitle: string;
  visualType: SceneVisualType;
  remotionKind: RemotionVisualKind;
  imageFormat: SceneImageFormat;
  imagePrompt?: string;
  imageSrc?: string;
}

function createDefaultLayer(type: VideoLayer['type']): VideoLayer {
  const id = generateId('layer');
  switch (type) {
    case 'text':
      return {
        id,
        type: 'text',
        text: 'Teks Baru',
        position: { x: 540, y: 900 },
        style: { fontSize: 56, fontWeight: 800, align: 'center', color: '#F3F4F6' },
        animation: { in: 'mask-rise', duration: 20, delay: 0 },
      };
    case 'shape':
      return {
        id,
        type: 'shape',
        shape: 'rectangle',
        position: { x: 540, y: 900 },
        size: { width: 420, height: 180 },
        style: { fill: 'transparent', stroke: '#4CC9D8', strokeWidth: 4, borderRadius: 16 },
        animation: { in: 'animated-border', duration: 24, delay: 0 },
      };
    case 'image':
      return {
        id,
        type: 'image',
        mediaType: 'icon',
        iconName: 'sparkles',
        position: { x: 540, y: 580 },
        size: { width: 140, height: 140 },
        style: { color: '#4CC9D8', borderRadius: 24 },
        animation: { in: 'pop-bounce', duration: 20, delay: 0 },
      };
    case 'diagram':
      return {
        id,
        type: 'diagram',
        variant: 'process',
        position: { x: 540, y: 920 },
        size: { width: 880, height: 240 },
        nodes: [
          { id: 'n1', label: 'Input' },
          { id: 'n2', label: 'Proses', highlight: true },
          { id: 'n3', label: 'Output' },
        ],
        animation: { in: 'fade-in', duration: 24, delay: 4 },
      };
    case 'chart':
      return {
        id,
        type: 'chart',
        variant: 'bar',
        title: 'Metrik Perbandingan',
        position: { x: 540, y: 1100 },
        size: { width: 880, height: 420 },
        data: [
          { label: 'Model A', value: 78, suffix: '%' },
          { label: 'Model B', value: 92, suffix: '%' },
        ],
        animation: { in: 'pop-bounce', duration: 28, delay: 6 },
      };
    case 'code':
      return {
        id,
        type: 'code',
        variant: 'editor',
        language: 'python',
        filename: 'demo.py',
        typing: true,
        code: 'print("Halo Motion Video!")',
        position: { x: 540, y: 1060 },
        size: { width: 880, height: 320 },
        style: { theme: 'dark', fontSize: 26 },
        animation: { in: 'slide-up', duration: 22, delay: 4 },
      };
  }
}

export const VideoDashboard: React.FC<VideoDashboardProps> = ({
  brand,
  onSaveBrand,
  onBackDashboard,
}) => {
  const [stage, setStage] = useState<'setup' | 'studio'>('setup');
  const [rawJson, setRawJson] = useState<string>(() =>
    JSON.stringify(DEFAULT_DEMO_DOC, null, 2)
  );
  const [validDoc, setValidDoc] = useState<MotionVideoDocument>(DEFAULT_DEMO_DOC);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [completedSceneIds, setCompletedSceneIds] = useState<string[]>([]);
  const [customJsonSceneIds, setCustomJsonSceneIds] = useState<string[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    DEFAULT_DEMO_DOC.scenes[0]?.layers[0]?.id ?? null
  );
  const [mobilePane, setMobilePane] = useState<'preview' | 'scenes' | 'inspector'>('preview');
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);

  const [sceneBriefs, setSceneBriefs] = useState<Record<string, SceneBriefState>>(() => {
    const initial: Record<string, SceneBriefState> = {};
    DEFAULT_DEMO_DOC.scenes.forEach((s, idx) => {
      const inferred = inferVisualTypeFromText(s.name || `Scene ${idx + 1}`, s.subtitle || '');
      initial[s.id] = {
        title: s.name || `Scene ${idx + 1}`,
        discussion: s.subtitle || '',
        subtitle: s.subtitle || '',
        visualType: 'remotion',
        remotionKind: inferred.remotionKind,
        imageFormat: inferred.imageFormat,
      };
    });
    return initial;
  });

  const [quality, setQuality] = useState<BrowserRenderQuality>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_PREF_KEY) || '{}') as {
        quality?: BrowserRenderQuality;
      };
      return saved.quality ?? '540p';
    } catch {
      return '540p';
    }
  });

  const [health, setHealth] = useState<LocalRendererHealth>({ available: false });
  const [renderProgress, setRenderProgress] = useState<BrowserRenderProgress | null>(null);

  const playerRef = useRef<PlayerRef>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const validation = useMemo(() => parseVideoJson(rawJson), [rawJson]);
  const timeline = useMemo(() => compileVideoTimeline(validDoc), [validDoc]);
  const activeScene = validDoc.scenes[activeSceneIndex] ?? validDoc.scenes[0];

  useEffect(() => {
    void checkLocalRendererHealth().then(setHealth);
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREF_KEY, JSON.stringify({ quality }));
    } catch {
      // ignore storage quota
    }
  }, [quality]);

  const currentSetupDraft: VideoSetupDraft = useMemo(
    () => ({
      title: validDoc.meta.title,
      width: validDoc.config.width,
      height: validDoc.config.height,
      fps: validDoc.config.fps,
      animationStyle: validDoc.config.animationStyle ?? 'tech-dynamic',
      subtitleStyle: validDoc.config.subtitleStyle ?? 'karaoke',
      showBrandOverlay: validDoc.config.showBrandOverlay !== false,
      background: validDoc.config.background,
      primary: validDoc.theme.primary,
      accent: validDoc.theme.accent,
      text: validDoc.theme.text,
      font: validDoc.theme.font,
      voiceoverSrc: validDoc.audio?.voiceover?.src,
      bgmSrc: validDoc.audio?.bgm?.src,
      scenes: validDoc.scenes.map((sc, idx) => ({
        id: sc.id,
        title: sceneBriefs[sc.id]?.title ?? sc.name ?? `Scene ${idx + 1}`,
        discussion: sceneBriefs[sc.id]?.discussion ?? sc.subtitle ?? '',
        subtitle: sceneBriefs[sc.id]?.subtitle ?? sc.subtitle ?? '',
        duration: sc.duration,
        visualType: sceneBriefs[sc.id]?.visualType ?? 'remotion',
        remotionKind: sceneBriefs[sc.id]?.remotionKind ?? 'auto',
        imageFormat: sceneBriefs[sc.id]?.imageFormat ?? 'illustration',
        imagePrompt: sceneBriefs[sc.id]?.imagePrompt,
        imageSrc: sceneBriefs[sc.id]?.imageSrc,
      })),
    }),
    [validDoc, sceneBriefs]
  );

  const handleCompleteSetup = (draft: VideoSetupDraft) => {
    const nextBriefs: Record<string, SceneBriefState> = {};
    const existingById = new Map(validDoc.scenes.map((s) => [s.id, s]));
    const autoDoneIds = new Set<string>(customJsonSceneIds);

    const builtScenes: VideoScene[] = draft.scenes.map((plan, idx) => {
      nextBriefs[plan.id] = {
        title: plan.title,
        discussion: plan.discussion,
        subtitle: plan.subtitle,
        visualType: plan.visualType ?? 'remotion',
        remotionKind: plan.remotionKind ?? 'auto',
        imageFormat: plan.imageFormat ?? 'illustration',
        imagePrompt: plan.imagePrompt,
        imageSrc: plan.imageSrc,
      };

      const existing = existingById.get(plan.id);
      // Only preserve manually pasted Custom JSON scenes; ALWAYS rebuild auto Remotion & Image scenes fresh!
      if (existing && customJsonSceneIds.includes(plan.id)) {
        return {
          ...existing,
          name: plan.title || existing.name,
          subtitle: plan.subtitle || existing.subtitle,
          duration: plan.duration,
          background: draft.background,
        };
      }

      if (plan.visualType !== 'image' || plan.imageSrc?.trim()) {
        autoDoneIds.add(plan.id);
      }

      return buildAutoRemotionScene({
        id: plan.id,
        index: idx,
        title: plan.title,
        discussion: plan.discussion,
        subtitle: plan.subtitle,
        duration: plan.duration,
        visualType: plan.visualType ?? 'remotion',
        remotionKind: plan.remotionKind ?? 'auto',
        imageFormat: plan.imageFormat ?? 'illustration',
        imageSrc: plan.imageSrc,
        width: draft.width,
        height: draft.height,
        fps: draft.fps,
        background: safeHexColor(draft.background, '#0B023E'),
        primary: safeHexColor(draft.primary, '#1A1154'),
        accent: safeHexColor(draft.accent, '#4CC9D8'),
        text: safeHexColor(draft.text, '#FFFFFF'),
        animationStyle: draft.animationStyle,
      });
    });

    const safeBg = safeHexColor(draft.background, '#0B023E');
    const safePrimary = safeHexColor(draft.primary, '#1A1154');
    const safeAccent = safeHexColor(draft.accent, '#4CC9D8');
    const safeText = safeHexColor(draft.text, '#FFFFFF');
    const safeMetaTitle = (sanitizeNaturalCopy(draft.title) || 'Video Motion Baru').slice(0, 175);

    const nextDoc: MotionVideoDocument = {
      ...validDoc,
      meta: {
        ...validDoc.meta,
        title: safeMetaTitle,
      },
      config: {
        width: draft.width,
        height: draft.height,
        fps: draft.fps,
        background: safeBg,
        animationStyle: draft.animationStyle,
        subtitleStyle: draft.subtitleStyle,
        showBrandOverlay: draft.showBrandOverlay,
      },
      theme: {
        ...validDoc.theme,
        font: draft.font,
        primary: safePrimary,
        accent: safeAccent,
        text: safeText,
      },
      // Clear stale legacy demo subtitles when applying a fresh setup outline
      subtitles: undefined,
      audio: {
        ...(validDoc.audio ?? {}),
        voiceover: draft.voiceoverSrc
          ? {
              src: draft.voiceoverSrc,
              volume: validDoc.audio?.voiceover?.volume ?? 0.95,
              startSec: validDoc.audio?.voiceover?.startSec ?? 0,
            }
          : validDoc.audio?.voiceover,
        bgm: draft.bgmSrc
          ? {
              src: draft.bgmSrc,
              volume: validDoc.audio?.bgm?.volume ?? 0.25,
              loop: true,
            }
          : validDoc.audio?.bgm,
      },
      scenes: builtScenes,
    };

    setSceneBriefs(nextBriefs);
    setCompletedSceneIds(Array.from(autoDoneIds));
    setValidDoc(nextDoc);
    setRawJson(JSON.stringify(nextDoc, null, 2));
    setActiveSceneIndex(0);
    setSelectedLayerId(builtScenes[0]?.layers[0]?.id ?? null);
    setStage('studio');
    const firstShowcase = Math.min(36, Math.max(12, Math.floor((builtScenes[0]?.duration ?? 5) * draft.fps * 0.35)));
    window.setTimeout(() => {
      playerRef.current?.seekTo(firstShowcase);
    }, 80);
  };

  const activeBrief: SceneBriefState = activeScene
    ? sceneBriefs[activeScene.id] ?? {
        title: activeScene.name || `Scene ${activeSceneIndex + 1}`,
        discussion: activeScene.subtitle ?? '',
        subtitle: activeScene.subtitle ?? '',
        visualType: 'remotion',
        remotionKind: 'auto',
        imageFormat: 'illustration',
      }
    : {
        title: '',
        discussion: '',
        subtitle: '',
        visualType: 'remotion',
        remotionKind: 'auto',
        imageFormat: 'illustration',
      };

  const handleUpdateDocument = useCallback(
    (updater: (doc: MotionVideoDocument) => MotionVideoDocument) => {
      setValidDoc((prev) => {
        const next = updater(prev);
        const check = validateVideoDocument(next);
        const finalDoc = check.valid && check.data ? check.data : next;
        setRawJson(JSON.stringify(finalDoc, null, 2));
        return finalDoc;
      });
    },
    []
  );

  const updateActiveBrief = (patch: Partial<SceneBriefState>) => {
    if (!activeScene) return;
    setSceneBriefs((prev) => ({
      ...prev,
      [activeScene.id]: {
        ...(prev[activeScene.id] ?? activeBrief),
        ...patch,
      },
    }));
  };

  const rebuildActiveSceneAuto = (override?: Partial<SceneBriefState>) => {
    if (!activeScene) return;
    const merged: SceneBriefState = { ...activeBrief, ...override };
    const rebuilt = buildAutoSceneForDocument({
      document: validDoc,
      sceneIndex: activeSceneIndex,
      title: merged.title,
      discussion: merged.discussion,
      subtitle: merged.subtitle || activeScene.subtitle,
      visualType: merged.visualType,
      remotionKind: merged.remotionKind,
      imageFormat: merged.imageFormat,
      imageSrc: merged.imageSrc,
    });
    handleUpdateDocument((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, i) => (i === activeSceneIndex ? rebuilt : s)),
    }));
    // Scene is now auto-built (not locked to old custom JSON)
    setCustomJsonSceneIds((prev) => prev.filter((id) => id !== activeScene.id));
    setSelectedLayerId(rebuilt.layers[0]?.id ?? null);
    if (merged.visualType === 'remotion' || merged.imageSrc?.trim()) {
      setCompletedSceneIds((prev) =>
        prev.includes(activeScene.id) ? prev : [...prev, activeScene.id]
      );
    }
    // Seek to showcase frame (~1.2s inside active scene) so all animated visuals are immediately visible!
    const compiledTarget = timeline.scenes[activeSceneIndex];
    if (compiledTarget) {
      const showcaseFrame =
        compiledTarget.startFrame +
        Math.min(36, Math.max(12, Math.floor(compiledTarget.durationInFrames * 0.4)));
      window.setTimeout(() => {
        playerRef.current?.seekTo(showcaseFrame);
      }, 40);
    }
  };

  const handleSceneTitleChange = (val: string) => {
    if (!activeScene) return;
    updateActiveBrief({ title: val });
    const cleaned = sanitizeNaturalCopy(val).slice(0, 118);
    handleUpdateDocument((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, i) => {
        if (i !== activeSceneIndex) return s;
        // Also live-update the main title TextLayer on canvas so edits reflect immediately!
        const titleLayerId = `${s.id}-title`;
        const hasTitleLayer = s.layers.some((l) => l.id === titleLayerId && l.type === 'text');
        const nextLayers =
          cleaned && hasTitleLayer
            ? s.layers.map((l) =>
                l.id === titleLayerId && l.type === 'text' ? { ...l, text: cleaned } : l
              )
            : s.layers;
        return { ...s, name: cleaned || s.name, layers: nextLayers };
      }),
    }));
  };

  const handleSceneDiscussionChange = (val: string) => {
    if (!activeScene) return;
    updateActiveBrief({ discussion: val });
  };

  const handleSceneVisualTypeChange = (val: SceneVisualType) => {
    if (!activeScene) return;
    updateActiveBrief({ visualType: val });
    rebuildActiveSceneAuto({ visualType: val });
  };

  const handleSceneRemotionKindChange = (val: RemotionVisualKind) => {
    if (!activeScene) return;
    updateActiveBrief({ remotionKind: val });
    rebuildActiveSceneAuto({ visualType: 'remotion', remotionKind: val });
  };

  const handleSceneImageFormatChange = (val: SceneImageFormat) => {
    if (!activeScene) return;
    updateActiveBrief({ imageFormat: val });
    rebuildActiveSceneAuto({ visualType: 'image', imageFormat: val });
  };

  const handleSceneImageSrcChange = (val: string) => {
    if (!activeScene) return;
    const trimmed = val.trim();
    updateActiveBrief({
      visualType: trimmed ? 'image' : activeBrief.visualType,
      imageSrc: trimmed || undefined,
    });
    rebuildActiveSceneAuto({
      visualType: 'image',
      imageSrc: trimmed || undefined,
    });
  };

  const handleRawJsonChange = useCallback((nextRaw: string) => {
    setRawJson(nextRaw);
    const parsed = parseVideoJson(nextRaw);
    if (parsed.valid && parsed.data) {
      setValidDoc(parsed.data);
      setActiveSceneIndex((idx) => Math.min(idx, parsed.data!.scenes.length - 1));
    }
  }, []);

  const handleApplySingleScene = useCallback(
    (incomingScene: VideoScene, subtitleText?: string, advanceNext = false) => {
      const currentTarget = validDoc.scenes[activeSceneIndex];
      const keptId = currentTarget?.id ?? incomingScene.id;

      handleUpdateDocument((prev) => {
        const normalizedScene: VideoScene = {
          ...incomingScene,
          id: keptId,
          name: incomingScene.name || activeBrief.title || currentTarget?.name,
          subtitle: subtitleText ?? incomingScene.subtitle ?? currentTarget?.subtitle,
        };
        return {
          ...prev,
          scenes: prev.scenes.map((s, i) =>
            i === activeSceneIndex ? normalizedScene : s
          ),
        };
      });

      setCompletedSceneIds((prev) => (prev.includes(keptId) ? prev : [...prev, keptId]));
      setCustomJsonSceneIds((prev) => (prev.includes(keptId) ? prev : [...prev, keptId]));

      if (advanceNext && activeSceneIndex < validDoc.scenes.length - 1) {
        const nextIdx = activeSceneIndex + 1;
        setActiveSceneIndex(nextIdx);
        const nextScene = timeline.scenes[nextIdx];
        if (nextScene) {
          setSelectedLayerId(nextScene.layers[0]?.id ?? null);
          const showcaseFrame =
            nextScene.startFrame +
            Math.min(36, Math.max(12, Math.floor(nextScene.durationInFrames * 0.4)));
          playerRef.current?.seekTo(showcaseFrame);
        }
      } else {
        setSelectedLayerId(incomingScene.layers[0]?.id ?? null);
        const curScene = timeline.scenes[activeSceneIndex];
        if (curScene) {
          const showcaseFrame =
            curScene.startFrame +
            Math.min(36, Math.max(12, Math.floor(curScene.durationInFrames * 0.4)));
          playerRef.current?.seekTo(showcaseFrame);
        }
      }
    },
    [validDoc.scenes, activeSceneIndex, activeBrief.title, handleUpdateDocument, timeline.scenes]
  );

  const handleApplyFullDocument = useCallback((nextDoc: MotionVideoDocument) => {
    setValidDoc(nextDoc);
    setRawJson(JSON.stringify(nextDoc, null, 2));
    setActiveSceneIndex(0);
    setCompletedSceneIds(nextDoc.scenes.map((s) => s.id));
    setSelectedLayerId(nextDoc.scenes[0]?.layers[0]?.id ?? null);
    playerRef.current?.seekTo(0);
  }, []);

  const handleLoadExample = () => {
    handleApplyFullDocument(DEFAULT_DEMO_DOC);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(validDoc, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugify(validDoc.meta.title)}.video.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  };

  const handleSelectScene = useCallback(
    (index: number, seekPlayer = false) => {
      const clamped = Math.max(0, Math.min(index, timeline.scenes.length - 1));
      setActiveSceneIndex(clamped);
      const targetScene = timeline.scenes[clamped];
      if (targetScene) {
        setSelectedLayerId(targetScene.layers[0]?.id ?? null);
        if (seekPlayer) {
          const showcaseFrame =
            targetScene.startFrame +
            Math.min(36, Math.max(12, Math.floor(targetScene.durationInFrames * 0.4)));
          playerRef.current?.seekTo(showcaseFrame);
        }
      }
    },
    [timeline.scenes]
  );

  const handleAddScene = () => {
    const newSceneId = generateId('scene');
    const firstLayer = createDefaultLayer('text');
    const defaultTitle = `Scene ${String(validDoc.scenes.length + 1).padStart(2, '0')}`;
    const newScene: VideoScene = {
      id: newSceneId,
      name: defaultTitle,
      duration: 5,
      background: validDoc.config.background,
      subtitle: '',
      layers: [firstLayer],
      transition: { type: 'slide-push', duration: 15, direction: 'left' },
    };
    const insertIdx = activeSceneIndex + 1;
    setSceneBriefs((prev) => ({
      ...prev,
      [newSceneId]: {
        title: defaultTitle,
        discussion: '',
        subtitle: '',
        visualType: 'remotion',
        remotionKind: 'auto',
        imageFormat: 'illustration',
      },
    }));
    handleUpdateDocument((prev) => {
      const next = [...prev.scenes];
      next.splice(insertIdx, 0, newScene);
      return { ...prev, scenes: next };
    });
    setActiveSceneIndex(insertIdx);
    setSelectedLayerId(firstLayer.id);
  };

  const handleDuplicateScene = (index: number) => {
    const target = validDoc.scenes[index];
    if (!target) return;
    const newId = generateId('scene');
    const cloned: VideoScene = {
      ...target,
      id: newId,
      name: `${target.name || target.id} (Copy)`,
      layers: target.layers.map((l) => ({ ...l, id: generateId('layer') })),
    };
    handleUpdateDocument((prev) => {
      const next = [...prev.scenes];
      next.splice(index + 1, 0, cloned);
      return { ...prev, scenes: next };
    });
    setActiveSceneIndex(index + 1);
    setSelectedLayerId(cloned.layers[0]?.id ?? null);
  };

  const handleDeleteScene = (index: number) => {
    if (validDoc.scenes.length <= 1) return;
    handleUpdateDocument((prev) => ({
      ...prev,
      scenes: prev.scenes.filter((_, i) => i !== index),
    }));
    setActiveSceneIndex((curr) => Math.max(0, Math.min(curr, validDoc.scenes.length - 2)));
  };

  const handleMoveScene = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= validDoc.scenes.length) return;
    handleUpdateDocument((prev) => {
      const next = [...prev.scenes];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, scenes: next };
    });
    setActiveSceneIndex(target);
  };

  const handleAddLayer = (type: VideoLayer['type']) => {
    const layer = createDefaultLayer(type);
    handleUpdateDocument((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, idx) =>
        idx === activeSceneIndex ? { ...s, layers: [...s.layers, layer] } : s
      ),
    }));
    setSelectedLayerId(layer.id);
  };

  const handleDeleteLayer = (layerId: string) => {
    handleUpdateDocument((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, idx) => {
        if (idx !== activeSceneIndex || s.layers.length <= 1) return s;
        return { ...s, layers: s.layers.filter((l) => l.id !== layerId) };
      }),
    }));
  };

  const handleStartBrowserRender = async () => {
    if (!validation.valid || !validation.data) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await renderVideoInBrowser({
        document: validation.data,
        brand,
        quality,
        signal: controller.signal,
        onProgress: setRenderProgress,
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'CANCELLED') {
        setRenderProgress({
          phase: 'cancelled',
          progress: 0,
          currentFrame: 0,
          totalFrames: 0,
          message: 'Rendering dibatalkan.',
        });
      } else {
        setRenderProgress({
          phase: 'error',
          progress: 0,
          currentFrame: 0,
          totalFrames: 0,
          message: 'Gagal merender video di browser.',
          error: err instanceof Error ? err.message : 'Terjadi kesalahan browser render.',
        });
      }
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleCancelRender = () => {
    abortControllerRef.current?.abort();
  };

  if (stage === 'setup') {
    return (
      <VideoSetupWizard
        initialDraft={currentSetupDraft}
        brand={brand}
        onSaveBrand={onSaveBrand}
        onBackDashboard={onBackDashboard}
        onSkipToStudio={() => setStage('studio')}
        onCompleteSetup={handleCompleteSetup}
      />
    );
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-100">
      {/* Compact Full-Width Top Header (Sidebar Auto-Hidden!) */}
      <header className="flex h-12 flex-shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          {onBackDashboard ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs"
                onClick={onBackDashboard}
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Dashboard</span>
              </Button>
              <div className="h-4 w-px bg-slate-200" />
            </>
          ) : null}
          <Film className="h-4 w-4 flex-shrink-0 text-ubsi-600" />
          <h1 className="truncate text-xs font-bold text-slate-900 sm:text-sm">
            Motion Video Generator
          </h1>
          <span className="hidden text-xs text-slate-400 md:inline">•</span>
          <span className="hidden truncate text-xs font-medium text-slate-500 md:inline">
            {validDoc.meta.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2.5 text-[11px]"
            onClick={() => setStage('setup')}
            title="Ubah Settingan Awal, Outline Pembahasan Scene, Gaya Animasi & Warna"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Settingan Awal</span>
          </Button>

          <div className="hidden items-center gap-1 lg:flex">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-[11px]"
              onClick={() => setShowLeftPanel((v) => !v)}
              title={showLeftPanel ? 'Sembunyikan Panel Kiri' : 'Tampilkan Panel Kiri'}
            >
              {showLeftPanel ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
              Scene
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-[11px]"
              onClick={() => setShowRightPanel((v) => !v)}
              title={showRightPanel ? 'Sembunyikan Panel Kanan' : 'Tampilkan Panel Kanan'}
            >
              {showRightPanel ? (
                <PanelRightClose className="h-4 w-4" />
              ) : (
                <PanelRightOpen className="h-4 w-4" />
              )}
              Inspector
            </Button>
          </div>
        </div>
      </header>

      {/* Main 3-Column Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden pb-11 lg:pb-0">
        {/* LEFT PANEL: Guided Per-Scene AI Prompt + JSON + Scene List + Layer List */}
        <aside
          className={cn(
            'flex-shrink-0 flex-col border-r border-slate-200 bg-white lg:w-80',
            mobilePane === 'scenes' ? 'flex w-full' : 'hidden',
            showLeftPanel ? 'lg:flex' : 'lg:hidden'
          )}
        >
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <JsonImporter
              document={validDoc}
              brand={brand}
              activeSceneIndex={activeSceneIndex}
              completedSceneIds={completedSceneIds}
              sceneTitle={activeBrief.title}
              sceneDiscussion={activeBrief.discussion}
              sceneSubtitle={activeBrief.subtitle}
              sceneVisualType={activeBrief.visualType}
              sceneRemotionKind={activeBrief.remotionKind}
              sceneImageFormat={activeBrief.imageFormat}
              sceneImagePrompt={activeBrief.imagePrompt}
              sceneImageSrc={activeBrief.imageSrc}
              onSceneTitleChange={handleSceneTitleChange}
              onSceneDiscussionChange={handleSceneDiscussionChange}
              onSceneVisualTypeChange={handleSceneVisualTypeChange}
              onSceneRemotionKindChange={handleSceneRemotionKindChange}
              onSceneImageFormatChange={handleSceneImageFormatChange}
              onSceneImageSrcChange={handleSceneImageSrcChange}
              onAutoBuildScene={() => rebuildActiveSceneAuto()}
              onSelectScene={handleSelectScene}
              onApplySingleScene={handleApplySingleScene}
              onApplyFullDocument={handleApplyFullDocument}
              rawJson={rawJson}
              validation={validation}
              onRawJsonChange={handleRawJsonChange}
              onLoadExample={handleLoadExample}
              onExportJson={handleExportJson}
            />
            <SceneList
              timeline={timeline}
              activeSceneIndex={activeSceneIndex}
              selectedLayerId={selectedLayerId}
              onSelectScene={handleSelectScene}
              onAddScene={handleAddScene}
              onDuplicateScene={handleDuplicateScene}
              onDeleteScene={handleDeleteScene}
              onMoveScene={handleMoveScene}
              onSelectLayer={(id) => {
                setSelectedLayerId(id);
                if (window.innerWidth < 1024) setMobilePane('inspector');
              }}
              onAddLayer={handleAddLayer}
              onDeleteLayer={handleDeleteLayer}
            />
          </div>
        </aside>

        {/* CENTER PANEL: Auto-Fitted Full-Stage Video Canvas Preview */}
        <main
          className={cn(
            'min-w-0 flex-1 flex-col overflow-hidden lg:flex',
            mobilePane === 'preview' ? 'flex' : 'hidden'
          )}
        >
          <VideoPreview
            document={validDoc}
            brand={brand}
            timeline={timeline}
            activeSceneIndex={activeSceneIndex}
            playerRef={playerRef}
            onSelectScene={handleSelectScene}
          />
        </main>

        {/* RIGHT PANEL: Scene / Layer / Animation / Audio / Theme Inspector */}
        <aside
          className={cn(
            'flex-shrink-0 flex-col border-l border-slate-200 bg-white lg:w-80',
            mobilePane === 'inspector' ? 'flex w-full' : 'hidden',
            showRightPanel ? 'lg:flex' : 'lg:hidden'
          )}
        >
          <InspectorPanel
            document={validDoc}
            brand={brand}
            activeSceneIndex={activeSceneIndex}
            selectedLayerId={selectedLayerId}
            health={health}
            onUpdateDocument={handleUpdateDocument}
          />
        </aside>
      </div>

      {/* BOTTOM PANEL: Browser Video Renderer + Export JSON */}
      <RenderPanel
        timeline={timeline}
        isValid={validation.valid}
        quality={quality}
        renderProgress={renderProgress}
        onChangeQuality={setQuality}
        onStartBrowserRender={handleStartBrowserRender}
        onCancelRender={handleCancelRender}
        onExportJson={handleExportJson}
      />

      {/* Mobile Sub-Pane Switcher */}
      <div className="fixed inset-x-0 bottom-0 z-30 grid h-11 grid-cols-3 border-t border-slate-200 bg-white lg:hidden">
        {(
          [
            { id: 'preview', label: 'Preview', icon: <Eye className="h-3.5 w-3.5" /> },
            { id: 'scenes', label: 'Prompt & Scene', icon: <Layers className="h-3.5 w-3.5" /> },
            { id: 'inspector', label: 'Edit Layer', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMobilePane(m.id)}
            className={cn(
              'flex items-center justify-center gap-1 text-[11px] font-semibold',
              mobilePane === m.id ? 'text-ubsi-600' : 'text-slate-500'
            )}
          >
            {m.icon}
            <span>{m.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
