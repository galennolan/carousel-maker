import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { computeSceneTransitionStyle } from '../animations/transitions';
import type { CompiledScene } from '../core/compiler';
import { ChartLayer } from '../layers/ChartLayer';
import { CodeLayer } from '../layers/CodeLayer';
import { DiagramLayer } from '../layers/DiagramLayer';
import { ImageLayer } from '../layers/ImageLayer';
import { ShapeLayer } from '../layers/ShapeLayer';
import { TextLayer } from '../layers/TextLayer';
import type {
  AnimationStyleId,
  MotionVideoDocument,
  SubtitleStyleId,
  VideoLayer,
} from '../schemas/video.schema';

interface SceneRendererProps {
  scene: CompiledScene;
  theme: MotionVideoDocument['theme'];
  animationStyle: AnimationStyleId;
  subtitleStyle: SubtitleStyleId;
}

function isHexLight(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 >= 0.55;
}

/**
 * Animated ambient backdrop per animationStyle so scenes always have depth & life.
 */
const AnimatedSceneBackdrop: React.FC<{
  styleId: AnimationStyleId;
  accent: string;
  primary: string;
  frame: number;
  fps: number;
  width: number;
  height: number;
}> = ({ styleId, accent, primary, frame, fps, width, height }) => {
  const t = frame / Math.max(1, fps);

  if (styleId === 'neubrutalism') {
    const shiftX = Math.sin(t * 1.1) * 26;
    const shiftY = Math.cos(t * 1.3) * 20;
    return (
      <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
        {/* Crisp black dot grid on flat paper background — zero gradients, zero blur */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'radial-gradient(rgba(0,0,0,0.16) 2px, transparent 2px)',
            backgroundSize: '36px 36px',
          }}
        />
        {/* Playful hard-bordered Neubrutalism corner blocks */}
        <div
          style={{
            position: 'absolute',
            left: -24 + shiftX,
            top: height * 0.14 + shiftY,
            width: 110,
            height: 110,
            backgroundColor: '#FFEB3B',
            border: '4px solid #000000',
            boxShadow: '8px 8px 0 #000000',
          }}
        />
        <div
          style={{
            position: 'absolute',
            right: -28 - shiftX,
            top: height * 0.62 - shiftY,
            width: 120,
            height: 120,
            backgroundColor: '#2196F3',
            border: '4px solid #000000',
            boxShadow: '8px 8px 0 #000000',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 36 + shiftY * 0.6,
            bottom: height * 0.1 + shiftX * 0.4,
            width: 68,
            height: 68,
            backgroundColor: '#FF5252',
            border: '4px solid #000000',
            boxShadow: '6px 6px 0 #000000',
          }}
        />
      </AbsoluteFill>
    );
  }

  if (styleId === 'minimalist-editorial') {
    const breathe = 0.14 + Math.sin(t * 1.4) * 0.04;
    return (
      <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '28%',
            width: Math.round(width * 1.1),
            height: Math.round(width * 1.1),
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: `radial-gradient(circle, ${accent} 0%, transparent 68%)`,
            opacity: breathe,
          }}
        />
      </AbsoluteFill>
    );
  }

  if (styleId === 'kinetic-energetic') {
    const ox1 = Math.sin(t * 1.3) * 90;
    const oy1 = Math.cos(t * 1.1) * 70;
    const ox2 = Math.cos(t * 1.0) * 110;
    const oy2 = Math.sin(t * 1.4) * 80;
    return (
      <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            left: width * 0.18 + ox1,
            top: height * 0.22 + oy1,
            width: 540,
            height: 540,
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: `radial-gradient(circle, ${accent} 0%, transparent 66%)`,
            opacity: 0.22,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: width * 0.82 + ox2,
            top: height * 0.78 + oy2,
            width: 600,
            height: 600,
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            background: `radial-gradient(circle, ${primary} 0%, transparent 66%)`,
            opacity: 0.34,
          }}
        />
      </AbsoluteFill>
    );
  }

  if (styleId === 'dark-glitch') {
    const scanY = ((frame * 9) % (height + 240)) - 120;
    const gridShift = (frame * 0.8) % 64;
    return (
      <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
        <div
          style={{
            position: 'absolute',
            inset: -64,
            backgroundImage: `linear-gradient(to right, rgba(76,201,216,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(76,201,216,0.08) 1px, transparent 1px)`,
            backgroundSize: '64px 64px',
            transform: `translate3d(0, ${gridShift.toFixed(1)}px, 0)`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: scanY,
            height: 110,
            background: `linear-gradient(180deg, transparent 0%, ${accent}22 50%, transparent 100%)`,
          }}
        />
      </AbsoluteFill>
    );
  }

  // Default: 'tech-dynamic' — subtle moving parallax dot-grid + dual soft spotlight
  const gx = Math.sin(t * 0.9) * 80;
  const gy = Math.cos(t * 0.8) * 65;
  const gridOffset = (frame * 0.5) % 52;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          inset: -52,
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.09) 1.5px, transparent 1.5px)',
          backgroundSize: '52px 52px',
          transform: `translate3d(${(-gridOffset * 0.5).toFixed(1)}px, ${(-gridOffset).toFixed(1)}px, 0)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: width * 0.25 + gx,
          top: height * 0.2 + gy,
          width: 640,
          height: 640,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accent} 0%, transparent 68%)`,
          opacity: 0.16,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: width * 0.78 - gx * 0.8,
          top: height * 0.82 - gy * 0.8,
          width: 580,
          height: 580,
          transform: 'translate(-50%, -50%)',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${primary} 0%, transparent 68%)`,
          opacity: 0.26,
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * Per-scene synced subtitle overlay (never drifts out of sync when scenes change!).
 * Supports 'karaoke' (Reels/TikTok 4-word dynamic chunks with active-word highlight) and 'classic'.
 */
const SceneSubtitleOverlay: React.FC<{
  text: string;
  subtitleStyle: SubtitleStyleId;
  animationStyle: AnimationStyleId;
  accent: string;
  frame: number;
  fps: number;
  durationInFrames: number;
  width: number;
  height: number;
}> = ({
  text,
  subtitleStyle,
  animationStyle,
  accent,
  frame,
  fps,
  durationInFrames,
  width,
  height,
}) => {
  if (subtitleStyle === 'off' || !text.trim()) return null;

  const isBrutal = animationStyle === 'neubrutalism';

  const isPortrait = height > width;
  const isSquare = height === width;
  // Safe-zone vertical lift so subtitles stay cleanly above Instagram Reels & TikTok bottom caption/UI!
  const bottomPx = isPortrait
    ? Math.round(height * 0.19)
    : isSquare
      ? 112
      : 84;
  // Extra right margin on 9:16 portrait avoids TikTok / IG Reels right-side Like/Comment icons
  const leftPx = isPortrait ? 52 : 56;
  const rightPx = isPortrait ? 120 : 56;

  const padFrames = Math.min(10, Math.floor(durationInFrames * 0.08));
  const activeStart = padFrames;
  const activeEnd = Math.max(activeStart + 1, durationInFrames - padFrames);
  if (frame < activeStart || frame > activeEnd) return null;

  const fadeIn = interpolate(frame, [activeStart, activeStart + 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(frame, [activeEnd - 8, activeEnd], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const envelopeOpacity = Math.min(fadeIn, fadeOut);
  const accentTextColor = isHexLight(accent) ? '#090A0B' : '#FFFFFF';

  if (subtitleStyle === 'classic') {
    return (
      <div
        style={{
          position: 'absolute',
          left: leftPx,
          right: rightPx,
          bottom: bottomPx,
          display: 'flex',
          justifyContent: 'center',
          pointerEvents: 'none',
          zIndex: 82,
          opacity: envelopeOpacity,
        }}
      >
        <div
          style={{
            backgroundColor: isBrutal ? '#FFFFFF' : 'rgba(9, 10, 11, 0.86)',
            border: isBrutal ? '4px solid #000000' : '1.5px solid rgba(255, 255, 255, 0.16)',
            borderRadius: isBrutal ? 0 : 14,
            padding: '14px 24px',
            color: isBrutal ? '#000000' : '#F3F4F6',
            fontSize: isPortrait ? 28 : 30,
            fontWeight: isBrutal ? 700 : 600,
            lineHeight: 1.35,
            textAlign: 'center',
            maxWidth: '100%',
            boxShadow: isBrutal ? '6px 6px 0 #000000' : '0 10px 28px rgba(0, 0, 0, 0.45)',
          }}
        >
          {text}
        </div>
      </div>
    );
  }

  // Dynamic Reels / TikTok Karaoke Mode: 4 words per chunk with spring pop & active-word highlight
  const words = text.trim().split(/\s+/);
  const chunkSize = words.length <= 6 ? words.length : 4;
  const chunks: string[][] = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    chunks.push(words.slice(i, i + chunkSize));
  }

  const activeDuration = Math.max(1, activeEnd - activeStart);
  const progress = (frame - activeStart) / activeDuration;
  const totalWords = Math.max(1, words.length);
  const activeGlobalWordIdx = Math.min(
    totalWords - 1,
    Math.floor(progress * totalWords)
  );
  const chunkIdx = Math.min(chunks.length - 1, Math.floor(activeGlobalWordIdx / chunkSize));
  const currentChunk = chunks[chunkIdx] ?? [];
  const localWordIdx = activeGlobalWordIdx - chunkIdx * chunkSize;

  const chunkStartFrame =
    activeStart + Math.floor((chunkIdx * chunkSize / totalWords) * activeDuration);
  const pop = spring({
    frame: Math.max(0, frame - chunkStartFrame),
    fps,
    durationInFrames: 12,
    config: { damping: 13, stiffness: 190, mass: 0.7 },
  });
  const popScale = interpolate(pop, [0, 1], [0.9, 1]);

  return (
    <div
      style={{
        position: 'absolute',
        left: leftPx,
        right: rightPx,
        bottom: bottomPx,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 82,
        opacity: envelopeOpacity,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px 10px',
          padding: '13px 22px',
          borderRadius: isBrutal ? 0 : 18,
          backgroundColor: isBrutal ? '#FFFFFF' : 'rgba(9, 10, 11, 0.84)',
          border: isBrutal ? '4px solid #000000' : '1.5px solid rgba(255, 255, 255, 0.14)',
          boxShadow: isBrutal ? '8px 8px 0 #000000' : '0 14px 36px rgba(0, 0, 0, 0.5)',
          transform: `scale(${popScale.toFixed(3)})`,
          maxWidth: '100%',
        }}
      >
        {currentChunk.map((word, idx) => {
          const isCurrent = idx === localWordIdx;
          const isPast = idx < localWordIdx;
          return (
            <span
              key={`${chunkIdx}_${idx}`}
              style={{
                fontFamily: isBrutal
                  ? '"Space Grotesk", Inter, system-ui, sans-serif'
                  : 'Inter, system-ui, sans-serif',
                fontSize: isCurrent ? (isPortrait ? 36 : 38) : (isPortrait ? 32 : 34),
                fontWeight: isCurrent ? 900 : 700,
                lineHeight: 1.2,
                padding: isCurrent ? '3px 12px' : '3px 4px',
                borderRadius: isBrutal ? 0 : 10,
                border: isBrutal && isCurrent ? '3px solid #000000' : undefined,
                backgroundColor: isCurrent
                  ? isBrutal
                    ? '#FFEB3B'
                    : accent
                  : 'transparent',
                color: isCurrent
                  ? isBrutal
                    ? '#000000'
                    : accentTextColor
                  : isBrutal
                    ? '#000000'
                    : isPast
                      ? '#FFFFFF'
                      : 'rgba(243, 244, 246, 0.72)',
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const SceneRenderer: React.FC<SceneRendererProps> = ({
  scene,
  theme,
  animationStyle,
  subtitleStyle,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const transitionStyle = computeSceneTransitionStyle({
    frame,
    durationInFrames: scene.durationInFrames,
    width,
    height,
    enter: scene.enterTransition,
    exit: scene.exitTransition,
  });

  // Subtle slow camera push (1.00 -> 1.032) so the frame feels alive from start to end
  const cameraEndScale =
    animationStyle === 'kinetic-energetic'
      ? 1.045
      : animationStyle === 'minimalist-editorial'
        ? 1.022
        : 1.032;
  const cameraScale = interpolate(
    frame,
    [0, Math.max(1, scene.durationInFrames)],
    [1, cameraEndScale],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const renderLayer = (layer: VideoLayer) => {
    switch (layer.type) {
      case 'text':
        return (
          <TextLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'shape':
        return (
          <ShapeLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'image':
        return (
          <ImageLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'diagram':
        return (
          <DiagramLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'chart':
        return (
          <ChartLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'code':
        return (
          <CodeLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
    }
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: scene.background,
        overflow: 'hidden',
      }}
    >
      <AnimatedSceneBackdrop
        styleId={animationStyle}
        accent={theme.accent}
        primary={theme.primary}
        frame={frame}
        fps={fps}
        width={width}
        height={height}
      />

      <AbsoluteFill style={transitionStyle}>
        <AbsoluteFill
          style={{
            transform: `scale(${cameraScale.toFixed(4)})`,
            transformOrigin: 'center center',
          }}
        >
          {scene.layers.map((layer) => renderLayer(layer))}
        </AbsoluteFill>
      </AbsoluteFill>

      {scene.subtitle ? (
        <SceneSubtitleOverlay
          text={scene.subtitle}
          subtitleStyle={subtitleStyle}
          animationStyle={animationStyle}
          accent={theme.accent}
          frame={frame}
          fps={fps}
          durationInFrames={scene.durationInFrames}
          width={width}
          height={height}
        />
      ) : null}
    </AbsoluteFill>
  );
};
