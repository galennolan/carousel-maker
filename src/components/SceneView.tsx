import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { SceneItem, VideoTheme } from '../types';

interface SceneViewProps {
  scene: SceneItem;
  theme: VideoTheme;
  durationInFrames: number;
  index: number;
  totalScenes: number;
}

export const SceneView: React.FC<SceneViewProps> = ({
  scene,
  theme,
  durationInFrames,
  index,
  totalScenes,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isVertical = height > width;
  const accent = scene.accentColor ?? theme.accent;
  const transition = scene.transition ?? 'slide';

  const enterProgress = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 120, mass: 0.8 },
    durationInFrames: Math.min(20, durationInFrames),
  });

  const fadeOutFrames = Math.min(10, Math.floor(durationInFrames / 4));
  const exitOpacity =
    transition === 'none'
      ? 1
      : interpolate(
          frame,
          [durationInFrames - fadeOutFrames, durationInFrames],
          [1, 0],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
        );

  const enterOpacity =
    transition === 'none'
      ? 1
      : interpolate(enterProgress, [0, 1], [0, 1]);

  const opacity = enterOpacity * exitOpacity;

  let transform = 'none';
  if (transition === 'slide') {
    const y = interpolate(enterProgress, [0, 1], [36, 0]);
    transform = `translateY(${y}px)`;
  } else if (transition === 'zoom') {
    const scale = interpolate(enterProgress, [0, 1], [0.92, 1]);
    transform = `scale(${scale})`;
  }

  const isIntroOrOutro = scene.type === 'intro' || scene.type === 'outro';
  const isHighlight = scene.type === 'highlight';
  const basePadding = isVertical ? '80px 56px' : '64px 96px';
  const headingSize = isVertical
    ? isIntroOrOutro
      ? 60
      : 48
    : isIntroOrOutro
      ? 64
      : 50;
  const bodySize = isVertical ? 28 : 26;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: isHighlight ? accent : theme.background,
        color: isHighlight ? '#0f172a' : theme.text,
        fontFamily:
          'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        justifyContent: 'center',
        alignItems: isIntroOrOutro || isHighlight ? 'center' : 'flex-start',
        padding: basePadding,
        overflow: 'hidden',
      }}
    >
      {scene.image ? (
        <AbsoluteFill style={{ opacity: 0.28 }}>
          <Img
            src={
              scene.image.startsWith('http')
                ? scene.image
                : staticFile(scene.image)
            }
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        </AbsoluteFill>
      ) : null}

      {/* Dekorasi aksen ringan tanpa blur/filter berat */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: isVertical ? '100%' : '8px',
          height: isVertical ? '8px' : '100%',
          backgroundColor: isHighlight ? theme.background : accent,
          opacity: 0.9,
        }}
      />

      <div
        style={{
          position: 'relative',
          zIndex: 1,
          maxWidth: isVertical ? '100%' : '85%',
          textAlign: isIntroOrOutro || isHighlight ? 'center' : 'left',
          opacity,
          transform,
          display: 'flex',
          flexDirection: 'column',
          alignItems: isIntroOrOutro || isHighlight ? 'center' : 'flex-start',
          gap: 20,
        }}
      >
        {scene.badge ? (
          <div
            style={{
              display: 'inline-block',
              padding: '8px 18px',
              borderRadius: 999,
              backgroundColor: isHighlight ? 'rgba(15, 23, 42, 0.14)' : theme.surface,
              border: `1px solid ${isHighlight ? 'rgba(15, 23, 42, 0.25)' : accent}`,
              color: isHighlight ? '#0f172a' : accent,
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
            }}
          >
            {scene.badge}
          </div>
        ) : null}

        <h1
          style={{
            margin: 0,
            fontSize: headingSize,
            fontWeight: 800,
            lineHeight: 1.15,
            letterSpacing: '-0.02em',
          }}
        >
          {scene.heading}
        </h1>

        {scene.body ? (
          <p
            style={{
              margin: 0,
              fontSize: bodySize,
              lineHeight: 1.5,
              color: isHighlight ? 'rgba(15, 23, 42, 0.85)' : theme.muted,
              maxWidth: '900px',
              whiteSpace: 'pre-line',
            }}
          >
            {scene.body}
          </p>
        ) : null}
      </div>

      {/* Nomor slide minimalis */}
      <div
        style={{
          position: 'absolute',
          bottom: 28,
          right: 36,
          fontSize: 16,
          fontWeight: 600,
          color: isHighlight ? 'rgba(15, 23, 42, 0.6)' : theme.muted,
          opacity: 0.75,
        }}
      >
        {index + 1} / {totalScenes}
      </div>
    </AbsoluteFill>
  );
};
