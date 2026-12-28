import type {
  MotionVideoDocument,
  SubtitleCue,
  TransitionPreset,
  VideoLayer,
  VideoScene,
} from '../schemas/video.schema';
import { secToFrames } from './timeline';

export interface CompiledScene {
  id: string;
  name: string;
  index: number;
  startFrame: number;
  endFrame: number;
  durationInFrames: number;
  durationSec: number;
  background: string;
  subtitle?: string;
  layers: VideoLayer[];
  enterTransition: {
    type: TransitionPreset;
    durationInFrames: number;
    direction: 'left' | 'right' | 'up' | 'down';
  };
  exitTransition: {
    type: TransitionPreset;
    durationInFrames: number;
    direction: 'left' | 'right' | 'up' | 'down';
  };
}

export interface CompiledSubtitle {
  id: string;
  startFrame: number;
  endFrame: number;
  text: string;
}

export interface CompiledTimeline {
  version: string;
  title: string;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  totalDurationSec: number;
  defaultBackground: string;
  scenes: CompiledScene[];
  subtitles: CompiledSubtitle[];
}

function clampTransitionFrames(rawFrames: number, sceneFrames: number): number {
  const maxAllowed = Math.max(0, Math.floor(sceneFrames * 0.35));
  return Math.max(0, Math.min(Math.round(rawFrames), maxAllowed));
}

/**
 * Deterministic frame-based scene compiler.
 * Computes exact non-overlapping frame spans so totalDuration = sum(scene durations)
 * and transitions never cause frame drift or overlap bugs.
 */
export function compileVideoTimeline(doc: MotionVideoDocument): CompiledTimeline {
  const fps = doc.config.fps;
  const scenes: CompiledScene[] = [];
  let cursor = 0;

  doc.scenes.forEach((scene: VideoScene, index: number) => {
    const durationInFrames = secToFrames(scene.duration, fps);
    const startFrame = cursor;
    const endFrame = cursor + durationInFrames;
    cursor = endFrame;

    const prevScene = index > 0 ? doc.scenes[index - 1] : null;
    const enterType: TransitionPreset = prevScene?.transition?.type ?? 'none';
    const enterRawFrames = prevScene?.transition?.duration ?? 0;
    const enterDir = prevScene?.transition?.direction ?? 'left';

    const exitType: TransitionPreset =
      index < doc.scenes.length - 1 ? (scene.transition?.type ?? 'none') : 'none';
    const exitRawFrames =
      index < doc.scenes.length - 1 ? (scene.transition?.duration ?? 0) : 0;
    const exitDir = scene.transition?.direction ?? 'left';

    // Sort layers deterministically by zIndex (preserving source order on ties)
    const sortedLayers = [...scene.layers]
      .map((layer, originalIdx) => ({ layer, originalIdx }))
      .sort((a, b) => (a.layer.zIndex ?? 10) - (b.layer.zIndex ?? 10) || a.originalIdx - b.originalIdx)
      .map((entry) => entry.layer);

    scenes.push({
      id: scene.id,
      name: scene.name?.trim() || `Scene ${String(index + 1).padStart(2, '0')}`,
      index,
      startFrame,
      endFrame,
      durationInFrames,
      durationSec: scene.duration,
      background: scene.background ?? doc.config.background,
      subtitle: scene.subtitle,
      layers: sortedLayers,
      enterTransition: {
        type: enterType,
        durationInFrames: clampTransitionFrames(enterRawFrames, durationInFrames),
        direction: enterDir,
      },
      exitTransition: {
        type: exitType,
        durationInFrames: clampTransitionFrames(exitRawFrames, durationInFrames),
        direction: exitDir,
      },
    });
  });

  const totalFrames = Math.max(1, cursor);
  const subtitles: CompiledSubtitle[] = (doc.subtitles ?? []).map((cue: SubtitleCue) => ({
    id: cue.id,
    startFrame: Math.max(0, Math.round(cue.startSec * fps)),
    endFrame: Math.min(totalFrames, Math.max(1, Math.round(cue.endSec * fps))),
    text: cue.text,
  }));

  return {
    version: doc.version,
    title: doc.meta.title,
    width: doc.config.width,
    height: doc.config.height,
    fps,
    totalFrames,
    totalDurationSec: totalFrames / fps,
    defaultBackground: doc.config.background,
    scenes,
    subtitles,
  };
}
