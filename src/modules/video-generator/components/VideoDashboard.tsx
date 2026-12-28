import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerRef } from '@remotion/player';
import { Eye, Film, Layers, SlidersHorizontal } from 'lucide-react';
import { cn, generateId, slugify } from '@/lib/utils';
import embeddingDemoRaw from '../../../../examples/embedding-demo.json';
import { compileVideoTimeline } from '../core/compiler';
import { parseVideoJson } from '../core/parser';
import { validateVideoDocument } from '../core/validator';
import {
  cancelLocalRender,
  checkLocalAssets,
  checkLocalRendererHealth,
  getLocalRenderStatus,
  startLocalVideoRender,
  type LocalRendererHealth,
  type RenderJobStatus,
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

const STORAGE_PREF_KEY = 'ccs_video_generator_prefs_v1';

const DEFAULT_DEMO_DOC = embeddingDemoRaw as MotionVideoDocument;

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

export const VideoDashboard: React.FC = () => {
  const [rawJson, setRawJson] = useState<string>(() =>
    JSON.stringify(DEFAULT_DEMO_DOC, null, 2)
  );
  const [validDoc, setValidDoc] = useState<MotionVideoDocument>(DEFAULT_DEMO_DOC);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    DEFAULT_DEMO_DOC.scenes[0]?.layers[0]?.id ?? null
  );
  const [mobilePane, setMobilePane] = useState<'preview' | 'scenes' | 'inspector'>('preview');

  const [draftMode, setDraftMode] = useState<boolean>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_PREF_KEY) || '{}') as {
        draftMode?: boolean;
      };
      return saved.draftMode ?? true;
    } catch {
      return true;
    }
  });

  const [health, setHealth] = useState<LocalRendererHealth>({ available: false });
  const [renderJob, setRenderJob] = useState<RenderJobStatus | null>(null);

  const playerRef = useRef<PlayerRef>(null);
  const pollRef = useRef<number | null>(null);

  const validation = useMemo(() => parseVideoJson(rawJson), [rawJson]);
  const timeline = useMemo(() => compileVideoTimeline(validDoc), [validDoc]);

  useEffect(() => {
    void checkLocalRendererHealth().then(setHealth);
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREF_KEY, JSON.stringify({ draftMode }));
    } catch {
      // ignore storage quota
    }
  }, [draftMode]);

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

  const handleLoadExample = () => {
    const serialized = JSON.stringify(DEFAULT_DEMO_DOC, null, 2);
    setRawJson(serialized);
    setValidDoc(DEFAULT_DEMO_DOC);
    setActiveSceneIndex(0);
    setSelectedLayerId(DEFAULT_DEMO_DOC.scenes[0]?.layers[0]?.id ?? null);
    playerRef.current?.seekTo(0);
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
    const newScene: VideoScene = {
      id: newSceneId,
      name: `Scene ${String(validDoc.scenes.length + 1).padStart(2, '0')}`,
      duration: 5,
      background: validDoc.config.background,
      layers: [firstLayer],
      transition: { type: 'fade', duration: 15 },
    };
    const insertIdx = activeSceneIndex + 1;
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
    const cloned: VideoScene = {
      ...target,
      id: generateId('scene'),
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

  const handleStartRender = async () => {
    if (!validation.valid || !validation.data) return;
    setRenderJob({
      jobId: 'pending',
      status: 'queued',
      progress: 0.02,
      message: 'Memeriksa aset lokal...',
    });

    try {
      if (validation.referencedAssets.length > 0) {
        const assetCheck = await checkLocalAssets(validation.referencedAssets);
        if (!assetCheck.ok) {
          setRenderJob({
            jobId: 'asset-error',
            status: 'error',
            progress: 0,
            message: 'Aset lokal hilang',
            error: `Aset tidak ditemukan di public/: ${assetCheck.missing.join(', ')}`,
          });
          return;
        }
      }

      const { jobId } = await startLocalVideoRender({
        document: validation.data,
        draft: draftMode,
        outputFilename: slugify(validation.data.meta.title),
      });

      if (pollRef.current) window.clearInterval(pollRef.current);
      pollRef.current = window.setInterval(async () => {
        try {
          const status = await getLocalRenderStatus(jobId);
          setRenderJob(status);
          if (
            status.status === 'done' ||
            status.status === 'error' ||
            status.status === 'cancelled'
          ) {
            if (pollRef.current) {
              window.clearInterval(pollRef.current);
              pollRef.current = null;
            }
          }
        } catch (err) {
          if (pollRef.current) {
            window.clearInterval(pollRef.current);
            pollRef.current = null;
          }
          setRenderJob({
            jobId,
            status: 'error',
            progress: 0,
            message: 'Koneksi render terputus',
            error: err instanceof Error ? err.message : 'Error polling render',
          });
        }
      }, 900);
    } catch (err) {
      setRenderJob({
        jobId: 'err',
        status: 'error',
        progress: 0,
        message: 'Render gagal dimulai',
        error: err instanceof Error ? err.message : 'Terjadi kesalahan',
      });
    }
  };

  const handleCancelRender = async () => {
    if (!renderJob?.jobId) return;
    await cancelLocalRender(renderJob.jobId);
    if (pollRef.current) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
    setRenderJob((prev) =>
      prev ? { ...prev, status: 'cancelled', message: 'Rendering dibatalkan.' } : null
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-100">
      {/* Compact Module Header */}
      <div className="flex h-12 flex-shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Film className="h-4 w-4 flex-shrink-0 text-ubsi-600" />
          <h1 className="truncate text-sm font-bold text-slate-900">
            Motion Video Generator
          </h1>
          <span className="hidden text-xs text-slate-400 sm:inline">•</span>
          <span className="hidden truncate text-xs font-medium text-slate-500 sm:inline">
            {validDoc.meta.title}
          </span>
        </div>
        <span className="text-[11px] font-medium text-slate-400">
          JSON → Remotion → Local MP4
        </span>
      </div>

      {/* Main 3-Column Body */}
      <div className="flex min-h-0 flex-1 overflow-hidden pb-12 lg:pb-0">
        {/* LEFT PANEL: JSON Importer + Scene List + Layer List */}
        <aside
          className={cn(
            'flex-shrink-0 flex-col border-r border-slate-200 bg-white lg:flex lg:w-72',
            mobilePane === 'scenes' ? 'flex w-full' : 'hidden'
          )}
        >
          <JsonImporter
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
        </aside>

        {/* CENTER PANEL: Video Canvas Preview + Playback */}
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
            'flex-shrink-0 flex-col border-l border-slate-200 bg-white lg:flex lg:w-80',
            mobilePane === 'inspector' ? 'flex w-full' : 'hidden'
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

      {/* BOTTOM PANEL: Duration, Resolution, FPS, Render Status, Render MP4, Export JSON */}
      <RenderPanel
        timeline={timeline}
        isValid={validation.valid}
        health={health}
        renderJob={renderJob}
        draftMode={draftMode}
        onToggleDraft={setDraftMode}
        onStartRender={handleStartRender}
        onCancelRender={handleCancelRender}
        onExportJson={handleExportJson}
      />

      {/* Mobile Sub-Pane Switcher */}
      <div className="fixed inset-x-0 bottom-14 z-30 grid h-11 grid-cols-3 border-t border-slate-200 bg-white lg:hidden">
        {(
          [
            { id: 'preview', label: 'Preview', icon: <Eye className="h-3.5 w-3.5" /> },
            { id: 'scenes', label: 'JSON & Scene', icon: <Layers className="h-3.5 w-3.5" /> },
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
