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
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { cn, generateId, slugify } from '@/lib/utils';
import embeddingDemoRaw from '../../../../examples/embedding-demo.json';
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

const STORAGE_PREF_KEY = 'ccs_video_generator_prefs_v2';
const DEFAULT_DEMO_DOC = embeddingDemoRaw as MotionVideoDocument;

interface VideoDashboardProps {
  onBackDashboard?: () => void;
}

function createDefaultLayer(type: VideoLayer['type']): VideoLayer {
  const id = generateId('layer');
  switch (type) {
    case 'text':
      return {
        id,
        type: 'text',
        text: 'Teks Baru',
        position: { x: 540, y: 960 },
        style: { fontSize: 56, fontWeight: 800, align: 'center', color: '#F3F4F6' },
        animation: { in: 'spring-up', duration: 20, delay: 0 },
      };
    case 'shape':
      return {
        id,
        type: 'shape',
        shape: 'rectangle',
        position: { x: 540, y: 960 },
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
        position: { x: 540, y: 600 },
        size: { width: 140, height: 140 },
        style: { color: '#4CC9D8', borderRadius: 24 },
        animation: { in: 'scale-in', duration: 20, delay: 0 },
      };
    case 'diagram':
      return {
        id,
        type: 'diagram',
        variant: 'process',
        position: { x: 540, y: 960 },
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
        position: { x: 540, y: 1120 },
        size: { width: 880, height: 420 },
        data: [
          { label: 'Model A', value: 78, suffix: '%' },
          { label: 'Model B', value: 92, suffix: '%' },
        ],
        animation: { in: 'slide-up', duration: 28, delay: 6 },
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
        position: { x: 540, y: 1080 },
        size: { width: 880, height: 320 },
        style: { theme: 'dark', fontSize: 26 },
        animation: { in: 'slide-up', duration: 22, delay: 4 },
      };
  }
}

export const VideoDashboard: React.FC<VideoDashboardProps> = ({
  onBackDashboard,
}) => {
  const [rawJson, setRawJson] = useState<string>(() =>
    JSON.stringify(DEFAULT_DEMO_DOC, null, 2)
  );
  const [validDoc, setValidDoc] = useState<MotionVideoDocument>(DEFAULT_DEMO_DOC);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    DEFAULT_DEMO_DOC.scenes[0]?.layers[0]?.id ?? null
  );
  const [mobilePane, setMobilePane] = useState<'preview' | 'scenes' | 'inspector'>('preview');
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);

  // Per-scene directed AI brief state (judul & pembahasan tersimpan per scene ID)
  const [sceneBriefs, setSceneBriefs] = useState<
    Record<string, { title: string; discussion: string }>
  >(() => {
    const initial: Record<string, { title: string; discussion: string }> = {};
    DEFAULT_DEMO_DOC.scenes.forEach((s, idx) => {
      initial[s.id] = {
        title: s.name || `Scene ${idx + 1}`,
        discussion: '',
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

  const activeBrief = activeScene
    ? sceneBriefs[activeScene.id] ?? {
        title: activeScene.name || `Scene ${activeSceneIndex + 1}`,
        discussion: '',
      }
    : { title: '', discussion: '' };

  const handleSceneTitleChange = (val: string) => {
    if (!activeScene) return;
    setSceneBriefs((prev) => ({
      ...prev,
      [activeScene.id]: {
        title: val,
        discussion: prev[activeScene.id]?.discussion ?? '',
      },
    }));
    // Also keep scene.name synced in JSON
    handleUpdateDocument((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s, i) =>
        i === activeSceneIndex ? { ...s, name: val } : s
      ),
    }));
  };

  const handleSceneDiscussionChange = (val: string) => {
    if (!activeScene) return;
    setSceneBriefs((prev) => ({
      ...prev,
      [activeScene.id]: {
        title: prev[activeScene.id]?.title ?? activeScene.name ?? '',
        discussion: val,
      },
    }));
  };

  const handleRawJsonChange = useCallback((nextRaw: string) => {
    setRawJson(nextRaw);
    const parsed = parseVideoJson(nextRaw);
    if (parsed.valid && parsed.data) {
      setValidDoc(parsed.data);
      setActiveSceneIndex((idx) => Math.min(idx, parsed.data!.scenes.length - 1));
    }
  }, []);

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

  const handleApplySingleScene = useCallback(
    (incomingScene: VideoScene, subtitleText?: string) => {
      handleUpdateDocument((prev) => {
        const currentTarget = prev.scenes[activeSceneIndex];
        const keptId = currentTarget?.id ?? incomingScene.id;
        const normalizedScene: VideoScene = {
          ...incomingScene,
          id: keptId,
          name: incomingScene.name || activeBrief.title || currentTarget?.name,
        };
        const nextScenes = prev.scenes.map((s, i) =>
          i === activeSceneIndex ? normalizedScene : s
        );

        let nextSubtitles = prev.subtitles;
        if (subtitleText) {
          let startSec = 0;
          for (let i = 0; i < activeSceneIndex; i++) {
            startSec += nextScenes[i].duration;
          }
          const endSec = Number((startSec + Math.max(0.5, normalizedScene.duration - 0.3)).toFixed(1));
          const subId = `sub-${keptId}`;
          const existing = prev.subtitles ?? [];
          const hasSub = existing.some((c) => c.id === subId);
          nextSubtitles = hasSub
            ? existing.map((c) =>
                c.id === subId
                  ? { ...c, startSec: Number((startSec + 0.3).toFixed(1)), endSec, text: subtitleText }
                  : c
              )
            : [
                ...existing,
                {
                  id: subId,
                  startSec: Number((startSec + 0.3).toFixed(1)),
                  endSec,
                  text: subtitleText,
                },
              ];
        }

        return {
          ...prev,
          scenes: nextScenes,
          subtitles: nextSubtitles,
        };
      });
      setSelectedLayerId(incomingScene.layers[0]?.id ?? null);
    },
    [activeSceneIndex, activeBrief.title, handleUpdateDocument]
  );

  const handleApplyFullDocument = useCallback((nextDoc: MotionVideoDocument) => {
    setValidDoc(nextDoc);
    setRawJson(JSON.stringify(nextDoc, null, 2));
    setActiveSceneIndex(0);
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
          playerRef.current?.seekTo(targetScene.startFrame);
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
      layers: [firstLayer],
      transition: { type: 'fade', duration: 15 },
    };
    const insertIdx = activeSceneIndex + 1;
    setSceneBriefs((prev) => ({
      ...prev,
      [newSceneId]: { title: defaultTitle, discussion: '' },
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

        {/* Desktop Panel Collapse Toggles for Maximum Preview Space */}
        <div className="hidden items-center gap-1.5 lg:flex">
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
            Panel Scene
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
      </header>

      {/* Main 3-Column Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden pb-11 lg:pb-0">
        {/* LEFT PANEL: Per-Scene AI Prompt + JSON Importer + Scene List + Layer List */}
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
              activeSceneIndex={activeSceneIndex}
              sceneTitle={activeBrief.title}
              sceneDiscussion={activeBrief.discussion}
              onSceneTitleChange={handleSceneTitleChange}
              onSceneDiscussionChange={handleSceneDiscussionChange}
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
