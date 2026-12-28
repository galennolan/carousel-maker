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
  /** Optional subtle ambient idle float amplitude in px (e.g. 6) so elements stay alive after entrance */
  ambientFloatPx?: number;
}

export interface ComputedMotionStyle {
  opacity: number;
  transform: string;
  progress: number;
  clipPath?: string;
  filter?: string;
  textShadow?: string;
}

/**
 * Deterministic frame-based entrance, ambient idle, and exit motion envelope for any video layer.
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
    ambientFloatPx = 0,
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

  const bouncySpring =
    localFrame < 0
      ? 0
      : spring({
          frame: localFrame,
          fps,
          durationInFrames: Math.max(16, safeDur),
          config: { damping: 9, stiffness: 185, mass: 0.75 },
        });

  let opacity = 1;
  let tx = 0;
  let ty = 0;
  let scale = 1;
  let clipPath: string | undefined;
  let filter: string | undefined;
  let textShadow: string | undefined;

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
    case 'blur-reveal': {
      opacity = linearProgress;
      const blurPx = interpolate(linearProgress, [0, 1], [14, 0]);
      scale = interpolate(linearProgress, [0, 1], [1.08, 1]);
      if (blurPx > 0.2) filter = `blur(${blurPx.toFixed(1)}px)`;
      break;
    }
    case 'pop-bounce': {
      opacity = interpolate(localFrame, [0, 6], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      scale = interpolate(bouncySpring, [0, 1], [0.58, 1]);
      ty = interpolate(bouncySpring, [0, 1], [42, 0]);
      break;
    }
    case 'glitch-in': {
      opacity = interpolate(localFrame, [0, 4], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
      if (localFrame >= 0 && localFrame < Math.min(14, safeDur)) {
        const intensity = 1 - localFrame / Math.min(14, safeDur);
        const jitter = Math.sin(localFrame * 19.3) * 16 * intensity;
        tx = jitter;
        const rgbOff = Math.max(2, Math.round(8 * intensity));
        textShadow = `${rgbOff}px 0 0 rgba(76, 201, 216, 0.85), ${-rgbOff}px 0 0 rgba(244, 151, 166, 0.85)`;
      }
      break;
    }
    case 'mask-rise': {
      opacity = localFrame < 0 ? 0 : 1;
      const hiddenBottom = Math.round((1 - linearProgress) * 100);
      clipPath = `inset(0 0 ${hiddenBottom}% 0)`;
      ty = interpolate(linearProgress, [0, 1], [46, 0]);
      break;
    }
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

  // Subtle ambient idle float after entrance completes so screen never feels frozen!
  if (ambientFloatPx > 0 && localFrame > safeDur * 0.5) {
    const settle = Math.min(1, (localFrame - safeDur * 0.5) / 20);
    ty += Math.sin((frame / Math.max(1, fps)) * 2.1 + delay * 0.15) * ambientFloatPx * settle;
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
    filter,
    textShadow,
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
    filter: motion.filter,
    textShadow: motion.textShadow,
  };
}
