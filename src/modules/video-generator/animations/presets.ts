import type React from 'react';
import { Easing, interpolate, spring } from 'remotion';
import type { AnimationPreset } from '../schemas/video.schema';

export interface LayerAnimationParams {
  frame: number;
  fps: number;
  sceneDurationInFrames: number;
  presetIn?: AnimationPreset;
  presetOut?: AnimationPreset;
  duration?: number;
  delay?: number;
}

export interface ComputedMotionStyle {
  opacity: number;
  transform: string;
  progress: number;
  clipPath?: string;
}

/**
 * Deterministic frame-based entrance/exit motion envelope for any video layer.
 */
export function computeLayerMotion(params: LayerAnimationParams): ComputedMotionStyle {
  const {
    frame,
    fps,
    sceneDurationInFrames,
    presetIn = 'fade-in',
    presetOut,
    duration = 20,
    delay = 0,
  } = params;

  const safeDur = Math.max(1, Math.round(duration));
  const localFrame = frame - delay;

  const linearProgress = interpolate(localFrame, [0, safeDur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const springProgress =
    localFrame < 0
      ? 0
      : spring({
          frame: localFrame,
          fps,
          durationInFrames: Math.max(12, safeDur),
          config: { damping: 14, stiffness: 130, mass: 0.9 },
        });

  let opacity = 1;
  let tx = 0;
  let ty = 0;
  let scale = 1;
  let clipPath: string | undefined;

  switch (presetIn) {
    case 'none':
      opacity = localFrame < 0 ? 0 : 1;
      break;
    case 'fade-in':
      opacity = linearProgress;
      break;
    case 'fade-out':
      opacity = interpolate(
        frame,
        [Math.max(0, sceneDurationInFrames - safeDur), sceneDurationInFrames],
        [1, 0],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      break;
    case 'slide-up':
      opacity = linearProgress;
      ty = interpolate(linearProgress, [0, 1], [68, 0]);
      break;
    case 'slide-down':
      opacity = linearProgress;
      ty = interpolate(linearProgress, [0, 1], [-68, 0]);
      break;
    case 'slide-left':
      opacity = linearProgress;
      tx = interpolate(linearProgress, [0, 1], [96, 0]);
      break;
    case 'slide-right':
      opacity = linearProgress;
      tx = interpolate(linearProgress, [0, 1], [-96, 0]);
      break;
    case 'spring-up':
      opacity = interpolate(localFrame, [0, Math.min(10, safeDur)], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      ty = interpolate(springProgress, [0, 1], [84, 0]);
      scale = interpolate(springProgress, [0, 1], [0.94, 1]);
      break;
    case 'scale-in':
      opacity = linearProgress;
      scale = interpolate(springProgress, [0, 1], [0.76, 1]);
      break;
    case 'image-reveal':
    case 'shape-reveal': {
      opacity = localFrame < 0 ? 0 : 1;
      const pct = Math.round((1 - linearProgress) * 100);
      clipPath = `inset(0 ${pct}% 0 0)`;
      break;
    }
    case 'image-zoom': {
      opacity = linearProgress;
      scale = interpolate(
        Math.max(0, localFrame),
        [0, Math.max(safeDur, sceneDurationInFrames)],
        [1, 1.12],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
      );
      break;
    }
    case 'typewriter':
    case 'kinetic-typography':
    case 'word-highlight':
    case 'animated-border':
      opacity = localFrame < 0 ? 0 : 1;
      break;
  }

  // Optional exit animation
  if (presetOut && presetOut !== 'none') {
    const outStart = Math.max(0, sceneDurationInFrames - safeDur);
    const outProgress = interpolate(frame, [outStart, sceneDurationInFrames], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.in(Easing.cubic),
    });
    if (presetOut === 'fade-out' || presetOut === 'fade-in') {
      opacity *= 1 - outProgress;
    } else if (presetOut === 'slide-up') {
      opacity *= 1 - outProgress;
      ty -= outProgress * 50;
    } else if (presetOut === 'slide-down') {
      opacity *= 1 - outProgress;
      ty += outProgress * 50;
    }
  }

  const transforms: string[] = [];
  if (tx !== 0 || ty !== 0) transforms.push(`translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`);
  if (scale !== 1) transforms.push(`scale(${scale.toFixed(3)})`);

  return {
    opacity,
    transform: transforms.join(' '),
    progress: linearProgress,
    clipPath,
  };
}

export function buildMotionCss(
  motion: ComputedMotionStyle,
  baseOpacity = 1
): React.CSSProperties {
  return {
    opacity: Math.max(0, Math.min(1, motion.opacity * baseOpacity)),
    transform: motion.transform || undefined,
    clipPath: motion.clipPath,
  };
}
