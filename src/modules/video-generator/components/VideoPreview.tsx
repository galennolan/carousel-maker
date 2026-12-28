import React, { useEffect, useState } from 'react';
import { Player, type PlayerRef } from '@remotion/player';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { CompiledTimeline } from '../core/compiler';
import { formatTimecode } from '../core/timeline';
import { MotionVideoComposition } from '../renderer/Composition';
import type { MotionVideoDocument } from '../schemas/video.schema';

interface VideoPreviewProps {
  document: MotionVideoDocument;
  timeline: CompiledTimeline;
  activeSceneIndex: number;
  playerRef: React.RefObject<PlayerRef>;
  onSelectScene: (index: number, seekPlayer?: boolean) => void;
}

export const VideoPreview: React.FC<VideoPreviewProps> = ({
  document: doc,
  timeline,
  activeSceneIndex,
  playerRef,
  onSelectScene,
}) => {
  const [previewScope, setPreviewScope] = useState<'full' | 'scene'>('full');
  const [previewQuality, setPreviewQuality] = useState<'540p' | '720p'>('540p');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);

  const activeScene = timeline.scenes[activeSceneIndex] ?? timeline.scenes[0];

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
  }, [playerRef, timeline.totalFrames]);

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

  // Compute comfortable responsive viewport container preserving video aspect ratio
  const isPortrait = timeline.height > timeline.width;
  const maxContainerWidth =
    previewQuality === '540p'
      ? isPortrait
        ? 300
        : 520
      : isPortrait
        ? 360
        : 640;

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-between overflow-y-auto bg-slate-100 p-3 sm:p-5">
      {/* Top Preview Controls Bar */}
      <div className="flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Badge variant="default">
            Scene {String(activeSceneIndex + 1).padStart(2, '0')} /{' '}
            {String(timeline.scenes.length).padStart(2, '0')}
          </Badge>
          <span className="max-w-[180px] truncate font-semibold text-slate-700">
            {activeScene?.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Full vs Active Scene Scope */}
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setPreviewScope('full')}
              className={cn(
                'rounded px-2 py-0.5 text-[11px] font-semibold',
                previewScope === 'full'
                  ? 'bg-ubsi-600 text-white'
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
                  : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              Scene Aktif
            </button>
          </div>

          {/* 540p (hemat RAM) vs 720p Preview Size */}
          <div className="hidden rounded-lg border border-slate-200 bg-white p-0.5 sm:flex">
            {(['540p', '720p'] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setPreviewQuality(q)}
                className={cn(
                  'rounded px-2 py-0.5 text-[11px] font-semibold',
                  previewQuality === q
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                )}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Center Remotion Player Canvas */}
      <div className="my-3 flex flex-1 items-center justify-center">
        <div
          className="overflow-hidden rounded-xl bg-black shadow-xl ring-1 ring-slate-900/15"
          style={{
            width: maxContainerWidth,
            maxWidth: '100%',
            aspectRatio: `${timeline.width} / ${timeline.height}`,
          }}
        >
          <Player
            ref={playerRef}
            component={MotionVideoComposition}
            inputProps={{ document: doc }}
            durationInFrames={timeline.totalFrames}
            compositionWidth={timeline.width}
            compositionHeight={timeline.height}
            fps={timeline.fps}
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
        </div>
      </div>

      {/* Bottom Playback & Scene Navigation Strip */}
      <div className="flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="default" className="h-8 px-3 text-xs" onClick={togglePlay}>
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8"
            title="Ulangi dari awal"
            onClick={restartPreview}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <span className="ml-1 font-mono text-xs font-semibold text-slate-700">
            {formatTimecode(currentFrame / timeline.fps)} /{' '}
            {formatTimecode(timeline.totalDurationSec)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="outline"
            className="h-8 px-2 text-xs"
            disabled={activeSceneIndex <= 0}
            onClick={() => onSelectScene(activeSceneIndex - 1, true)}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </Button>
          <Button
            size="sm"
            variant="outline"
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
