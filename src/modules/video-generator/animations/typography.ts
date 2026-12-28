import { interpolate, spring } from 'remotion';

/**
 * Computes visible character substring for frame-accurate typewriter animation.
 */
export function getTypewriterText(
  fullText: string,
  frame: number,
  delay: number,
  duration: number
): { visibleText: string; showCursor: boolean } {
  const local = Math.max(0, frame - delay);
  const safeDur = Math.max(8, duration);
  const ratio = interpolate(local, [0, safeDur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const count = Math.floor(fullText.length * ratio);
  const showCursor = local >= 0 && (count < fullText.length || Math.floor(frame / 10) % 2 === 0);
  return {
    visibleText: fullText.slice(0, count),
    showCursor,
  };
}

/**
 * Computes per-word spring transform for kinetic typography animation.
 */
export function getKineticWordMotion(params: {
  wordIndex: number;
  frame: number;
  fps: number;
  delay: number;
  staggerFrames?: number;
}): { opacity: number; translateY: number; scale: number } {
  const { wordIndex, frame, fps, delay, staggerFrames = 4 } = params;
  const wordFrame = frame - delay - wordIndex * staggerFrames;
  if (wordFrame < 0) {
    return { opacity: 0, translateY: 36, scale: 0.88 };
  }
  const sp = spring({
    frame: wordFrame,
    fps,
    durationInFrames: 18,
    config: { damping: 13, stiffness: 150, mass: 0.8 },
  });
  return {
    opacity: interpolate(wordFrame, [0, 6], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
    translateY: interpolate(sp, [0, 1], [36, 0]),
    scale: interpolate(sp, [0, 1], [0.88, 1]),
  };
}

/**
 * Computes animated marker wipe progress (0..1) for word-highlight text.
 */
export function getWordHighlightProgress(
  wordIndex: number,
  frame: number,
  delay: number,
  duration: number
): number {
  const start = delay + wordIndex * 3;
  return interpolate(frame, [start, start + Math.max(8, Math.round(duration * 0.6))], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}
