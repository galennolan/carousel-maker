import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { cn } from '@/lib/utils';
import { extractAssetId, resolveAssetUrl } from '@/storage/assetManager';
import { resolveBrandDefaultLogo, type BrandConfig } from '@/types/studio';
import type { CompiledTimeline } from '../core/compiler';
import { formatTimecode } from '../core/timeline';
import {
  VideoRuntimeContext,
  type VideoRuntimeContextValue,
} from '../renderer/assetContext';
import { MotionVideoComposition } from '../renderer/Composition';
import type { MotionVideoDocument } from '../schemas/video.schema';

interface VideoPreviewProps {
  document: MotionVideoDocument;
  brand: BrandConfig;
  timeline: CompiledTimeline;
  activeSceneIndex: number;
  playerRef: React.RefObject<PlayerRef>;
  onSelectScene: (index: number, seekPlayer?: boolean) => void;
}

export const VideoPreview: React.FC<VideoPreviewProps> = ({
  document: doc,
  brand,
  timeline,
  activeSceneIndex,
  playerRef,
  onSelectScene,
}) => {
  const [previewScope, setPreviewScope] = useState<'full' | 'scene'>('full');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 600, h: 720 });
  const stageRef = useRef<HTMLDivElement>(null);

  const activeScene = timeline.scenes[activeSceneIndex] ?? timeline.scenes[0];

  const uploadedBrandLogoUrl = useAssetUrl(brand.logoAssetId, 'thumbnail');
  const defaultBrandLogo = resolveBrandDefaultLogo(brand);
  const resolvedBrandLogoUrl = uploadedBrandLogoUrl ?? defaultBrandLogo.url;

  const runtimeContextValue = useMemo<VideoRuntimeContextValue>(
    () => ({
      resolveAssetRef: async (ref: string) => {
        const assetId = extractAssetId(ref);
        if (!assetId) return null;
        return resolveAssetUrl(assetId, 'original');
      },
      brand: {
        enabled: doc.config.showBrandOverlay !== false,
        institutionName: brand.institutionName,
        shortName: brand.shortName,
        tagline: brand.tagline,
        primaryColor: brand.primaryColor,
        accentColor: brand.accentColor,
        secondaryColor: brand.secondaryColor,
        website: brand.website,
        instagram: brand.instagram,
        whatsapp: brand.whatsapp,
        logoUrl: resolvedBrandLogoUrl,
        logoLayout: uploadedBrandLogoUrl ? 'square' : defaultBrandLogo.layout,
      },
    }),
    [
      brand,
      doc.config.showBrandOverlay,
      resolvedBrandLogoUrl,
      uploadedBrandLogoUrl,
      defaultBrandLogo.layout,
    ]
  );

  // Dynamically measure available desktop stage so preview fits full available area!
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ w: rect.width, h: rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFullscreen]);

  // ESC key closes fullscreen overlay
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);
    const onFrameUpdate = (e: { detail: { frame: number } }) => {
      setCurrentFrame(e.detail.frame);
    };

    player.addEventListener('play', onPlay);
    player.addEventListener('pause', onPause);
    player.addEventListener('ended', onEnded);
    player.addEventListener('frameupdate', onFrameUpdate);

    return () => {
      player.removeEventListener('play', onPlay);
      player.removeEventListener('pause', onPause);
      player.removeEventListener('ended', onEnded);
      player.removeEventListener('frameupdate', onFrameUpdate);
    };
  }, [playerRef, timeline.totalFrames, isFullscreen]);

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p) return;
    if (isPlaying) p.pause();
    else p.play();
  };

  const restartPreview = () => {
    const p = playerRef.current;
    if (!p) return;
    p.seekTo(previewScope === 'scene' && activeScene ? activeScene.startFrame : 0);
  };

  // Fit video aspect ratio cleanly to full available stage height & width
  const aspect = timeline.width / Math.max(1, timeline.height);
  const availW = Math.max(200, stageSize.w - (isFullscreen ? 32 : 24));
  const availH = Math.max(200, stageSize.h - (isFullscreen ? 24 : 16));
  const fittedWidth = Math.min(availW, availH * aspect);
  const fittedHeight = fittedWidth / aspect;

  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col items-center justify-between overflow-hidden',
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-950 p-3 sm:p-5'
          : 'bg-slate-100 p-2.5 sm:p-4'
      )}
    >
      {/* Top Preview Controls Bar */}
      <div
        className={cn(
          'flex w-full flex-shrink-0 flex-wrap items-center justify-between gap-2 text-xs',
          isFullscreen ? 'max-w-6xl text-white' : 'max-w-4xl'
        )}
      >
        <div className="flex items-center gap-2">
          <Badge variant="default">
            Scene {String(activeSceneIndex + 1).padStart(2, '0')} /{' '}
            {String(timeline.scenes.length).padStart(2, '0')}
          </Badge>
          <span
            className={cn(
              'max-w-[200px] truncate font-semibold',
              isFullscreen ? 'text-slate-100' : 'text-slate-700'
            )}
          >
            {activeScene?.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Full vs Active Scene Scope */}
          <div
            className={cn(
              'flex rounded-lg border p-0.5',
              isFullscreen
                ? 'border-slate-700 bg-slate-900'
                : 'border-slate-200 bg-white'
            )}
          >
            <button
              type="button"
              onClick={() => setPreviewScope('full')}
              className={cn(
                'rounded px-2 py-0.5 text-[11px] font-semibold',
                previewScope === 'full'
                  ? 'bg-ubsi-600 text-white'
                  : isFullscreen
                    ? 'text-slate-300 hover:bg-slate-800'
                    : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              Full Video
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewScope('scene');
                if (activeScene) playerRef.current?.seekTo(activeScene.startFrame);
              }}
              className={cn(
                'rounded px-2 py-0.5 text-[11px] font-semibold',
                previewScope === 'scene'
                  ? 'bg-ubsi-600 text-white'
                  : isFullscreen
                    ? 'text-slate-300 hover:bg-slate-800'
                    : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              Scene Aktif
            </button>
          </div>

          <Button
            size="sm"
            variant={isFullscreen ? 'secondary' : 'outline'}
            className="h-7 px-2.5 text-[11px]"
            onClick={() => setIsFullscreen((v) => !v)}
            title={isFullscreen ? 'Keluar Fullscreen (ESC)' : 'Preview Fullscreen Desktop'}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                Tutup Fullscreen
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                Full Screen
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Auto-Fitted Full-Stage Remotion Player Canvas */}
      <div
        ref={stageRef}
        className="my-2 flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden"
      >
        <div
          className="overflow-hidden rounded-xl bg-black shadow-2xl ring-1 ring-slate-900/20"
          style={{
            width: Math.round(fittedWidth),
            height: Math.round(fittedHeight),
          }}
        >
          <VideoRuntimeContext.Provider value={runtimeContextValue}>
            <Player
              ref={playerRef}
              component={MotionVideoComposition}
              inputProps={{ document: doc }}
              durationInFrames={timeline.totalFrames}
              compositionWidth={timeline.width}
              compositionHeight={timeline.height}
              fps={timeline.fps}
              initialFrame={Math.min(
                36,
                Math.max(0, Math.floor((timeline.scenes[0]?.durationInFrames ?? 60) * 0.4))
              )}
              inFrame={previewScope === 'scene' && activeScene ? activeScene.startFrame : undefined}
              outFrame={
                previewScope === 'scene' && activeScene
                  ? Math.max(activeScene.startFrame, activeScene.endFrame - 1)
                  : undefined
              }
              controls
              loop={previewScope === 'scene'}
              style={{ width: '100%', height: '100%' }}
              errorFallback={({ error }) => (
                <div className="flex h-full w-full flex-col items-center justify-center bg-slate-950 p-6 text-center text-xs text-red-300">
                  <p className="font-bold">Gagal memuat preview video</p>
                  <p className="mt-1 opacity-80">{error.message}</p>
                </div>
              )}
            />
          </VideoRuntimeContext.Provider>
        </div>
      </div>

      {/* Bottom Playback & Scene Navigation Strip */}
      <div
        className={cn(
          'flex w-full flex-shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 shadow-sm',
          isFullscreen
            ? 'max-w-4xl border-slate-800 bg-slate-900 text-white'
            : 'max-w-3xl border-slate-200 bg-white'
        )}
      >
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="default" className="h-8 px-3 text-xs" onClick={togglePlay}>
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className={cn('h-8 w-8', isFullscreen && 'text-slate-200 hover:bg-slate-800')}
            title="Ulangi dari awal"
            onClick={restartPreview}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <span
            className={cn(
              'ml-1 font-mono text-xs font-semibold',
              isFullscreen ? 'text-slate-200' : 'text-slate-700'
            )}
          >
            {formatTimecode(currentFrame / timeline.fps)} /{' '}
            {formatTimecode(timeline.totalDurationSec)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant={isFullscreen ? 'secondary' : 'outline'}
            className="h-8 px-2 text-xs"
            disabled={activeSceneIndex <= 0}
            onClick={() => onSelectScene(activeSceneIndex - 1, true)}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </Button>
          <Button
            size="sm"
            variant={isFullscreen ? 'secondary' : 'outline'}
            className="h-8 px-2 text-xs"
            disabled={activeSceneIndex >= timeline.scenes.length - 1}
            onClick={() => onSelectScene(activeSceneIndex + 1, true)}
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
};
