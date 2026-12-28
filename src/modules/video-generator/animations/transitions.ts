import type React from 'react';
import { Easing, interpolate } from 'remotion';
import type { TransitionPreset } from '../schemas/video.schema';

export interface SceneTransitionSpec {
  type: TransitionPreset;
  durationInFrames: number;
  direction: 'left' | 'right' | 'up' | 'down';
}

/**
 * Computes deterministic enter & exit CSS styles for a single scene container.
 * Runs strictly within [0..durationInFrames] so scenes never overlap or alter total video length.
 */
export function computeSceneTransitionStyle(params: {
  frame: number;
  durationInFrames: number;
  width: number;
  height: number;
  enter: SceneTransitionSpec;
  exit: SceneTransitionSpec;
}): React.CSSProperties {
  const { frame, durationInFrames, width, height, enter, exit } = params;

  let opacity = 1;
  let tx = 0;
  let ty = 0;
  let scale = 1;
  let clipPath: string | undefined;

  // Enter envelope
  if (enter.type !== 'none' && enter.durationInFrames > 0 && frame < enter.durationInFrames) {
    const p = interpolate(frame, [0, enter.durationInFrames], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });

    switch (enter.type) {
      case 'fade':
        opacity *= p;
        break;
      case 'slide': {
        opacity *= Math.min(1, p * 1.4);
        if (enter.direction === 'left') tx += (1 - p) * width * 0.25;
        if (enter.direction === 'right') tx -= (1 - p) * width * 0.25;
        if (enter.direction === 'up') ty += (1 - p) * height * 0.2;
        if (enter.direction === 'down') ty -= (1 - p) * height * 0.2;
        break;
      }
      case 'zoom':
        opacity *= p;
        scale *= interpolate(p, [0, 1], [1.08, 1]);
        break;
      case 'wipe': {
        const remain = Math.round((1 - p) * 100);
        clipPath =
          enter.direction === 'right'
            ? `inset(0 0 0 ${remain}%)`
            : enter.direction === 'up'
              ? `inset(${remain}% 0 0 0)`
              : enter.direction === 'down'
                ? `inset(0 0 ${remain}% 0)`
                : `inset(0 ${remain}% 0 0)`;
        break;
      }
    }
  }

  // Exit envelope
  const exitStart = durationInFrames - exit.durationInFrames;
  if (exit.type !== 'none' && exit.durationInFrames > 0 && frame > exitStart) {
    const p = interpolate(frame, [exitStart, durationInFrames], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.in(Easing.cubic),
    });

    switch (exit.type) {
      case 'fade':
        opacity *= 1 - p;
        break;
      case 'slide': {
        opacity *= Math.max(0, 1 - p * 1.15);
        if (exit.direction === 'left') tx -= p * width * 0.22;
        if (exit.direction === 'right') tx += p * width * 0.22;
        if (exit.direction === 'up') ty -= p * height * 0.18;
        if (exit.direction === 'down') ty += p * height * 0.18;
        break;
      }
      case 'zoom':
        opacity *= 1 - p;
        scale *= interpolate(p, [0, 1], [1, 0.94]);
        break;
      case 'wipe': {
        const covered = Math.round(p * 100);
        clipPath = `inset(0 ${covered}% 0 0)`;
        break;
      }
    }
  }

  const transforms: string[] = [];
  if (tx !== 0 || ty !== 0) transforms.push(`translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`);
  if (scale !== 1) transforms.push(`scale(${scale.toFixed(3)})`);

  return {
    opacity: Math.max(0, Math.min(1, opacity)),
    transform: transforms.length ? transforms.join(' ') : undefined,
    clipPath,
  };
}
