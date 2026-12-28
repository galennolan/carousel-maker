import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { buildMotionCss, computeLayerMotion } from '../animations/presets';
import {
  getKineticWordMotion,
  getTypewriterText,
  getWordHighlightProgress,
} from '../animations/typography';
import type { MotionVideoDocument, TextLayerConfig } from '../schemas/video.schema';

interface TextLayerProps {
  layer: TextLayerConfig;
  theme: MotionVideoDocument['theme'];
  sceneDurationInFrames: number;
}

function isHexLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
}

export const TextLayer: React.FC<TextLayerProps> = ({
  layer,
  theme,
  sceneDurationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const animIn = layer.animation?.in ?? 'fade-in';
  const animOut = layer.animation?.out;
  const duration = layer.animation?.duration ?? 20;
  const delay = layer.animation?.delay ?? 0;

  const motion = computeLayerMotion({
    frame,
    fps,
    sceneDurationInFrames,
    presetIn: animIn,
    presetOut: animOut,
    duration,
    delay,
  });

  const style = layer.style ?? {};
  const align = style.align ?? 'center';
  const fontSize = style.fontSize ?? 52;
  const fontWeight = style.fontWeight ?? 700;
  const color = style.color ?? theme.text;
  const lineHeight = style.lineHeight ?? 1.24;
  const fontFamily = style.fontFamily ?? `"${theme.font}", Inter, system-ui, sans-serif`;
  const maxWidth = style.maxWidth ?? layer.size?.width ?? 940;
  const highlightColor = style.highlightColor ?? theme.accent;
  const highlightSet = new Set(
    (style.highlightWords ?? []).map((w) => w.toLowerCase())
  );

  const anchorTransform =
    align === 'center'
      ? 'translate(-50%, -50%)'
      : align === 'right'
        ? 'translate(-100%, -50%)'
        : 'translate(0, -50%)';

  const baseCss = buildMotionCss(motion, layer.opacity ?? 1);

  const renderContent = () => {
    if (animIn === 'typewriter') {
      const { visibleText, showCursor } = getTypewriterText(
        layer.text,
        frame,
        delay,
        Math.max(duration, 24)
      );
      return (
        <>
          <span>{visibleText}</span>
          {showCursor ? (
            <span
              style={{
                display: 'inline-block',
                width: Math.max(3, Math.round(fontSize * 0.08)),
                height: Math.round(fontSize * 0.92),
                backgroundColor: highlightColor,
                marginLeft: 4,
                verticalAlign: 'middle',
              }}
            />
          ) : null}
        </>
      );
    }

    if (animIn === 'kinetic-typography') {
      const words = layer.text.split(/(\s+)/);
      let wordIdx = 0;
      return (
        <span style={{ display: 'inline' }}>
          {words.map((token, idx) => {
            if (/^\s+$/.test(token)) {
              return <React.Fragment key={idx}>{token}</React.Fragment>;
            }
            const currentIdx = wordIdx++;
            const wm = getKineticWordMotion({
              wordIndex: currentIdx,
              frame,
              fps,
              delay,
              staggerFrames: Math.max(2, Math.round(duration / Math.max(4, words.length / 2))),
            });
            const cleanWord = token.replace(/[^\p{L}\p{N}-]/gu, '').toLowerCase();
            const isHighlighted = highlightSet.has(cleanWord);
            return (
              <span
                key={idx}
                style={{
                  display: 'inline-block',
                  opacity: wm.opacity,
                  transform: `translate3d(0, ${wm.translateY.toFixed(1)}px, 0) scale(${wm.scale.toFixed(3)})`,
                  color: isHighlighted ? highlightColor : undefined,
                }}
              >
                {token}
              </span>
            );
          })}
        </span>
      );
    }

    if (animIn === 'word-highlight' || highlightSet.size > 0) {
      const words = layer.text.split(/(\s+)/);
      let wordIdx = 0;
      return (
        <span>
          {words.map((token, idx) => {
            if (/^\s+$/.test(token)) return <React.Fragment key={idx}>{token}</React.Fragment>;
            const currentIdx = wordIdx++;
            const cleanWord = token.replace(/[^\p{L}\p{N}-]/gu, '').toLowerCase();
            const isHighlighted =
              highlightSet.size > 0 ? highlightSet.has(cleanWord) : currentIdx % 2 === 1;
            if (!isHighlighted) {
              return <React.Fragment key={idx}>{token}</React.Fragment>;
            }
            const progress = getWordHighlightProgress(currentIdx, frame, delay, duration);
            return (
              <span
                key={idx}
                style={{
                  position: 'relative',
                  display: 'inline-block',
                  padding: '0 8px',
                  borderRadius: 8,
                  backgroundImage: `linear-gradient(90deg, ${highlightColor} ${Math.round(progress * 100)}%, transparent ${Math.round(progress * 100)}%)`,
                  color: progress > 0.45 ? (isHexLight(highlightColor) ? '#090A0B' : '#FFFFFF') : color,
                }}
              >
                {token}
              </span>
            );
          })}
        </span>
      );
    }

    return layer.text;
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: layer.position.x,
        top: layer.position.y,
        width: maxWidth,
        transform: anchorTransform,
        zIndex: layer.zIndex ?? 20,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          ...baseCss,
          fontFamily,
          fontSize,
          fontWeight,
          color,
          textAlign: align,
          lineHeight,
          letterSpacing: style.letterSpacing ?? -0.5,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          backgroundColor: style.backgroundColor,
          padding: style.padding !== undefined ? `${style.padding}px ${style.padding * 1.4}px` : undefined,
          borderRadius: style.borderRadius,
          display: style.backgroundColor ? 'inline-block' : 'block',
          margin: align === 'center' && style.backgroundColor ? '0 auto' : undefined,
        }}
      >
        {renderContent()}
      </div>
    </div>
  );
};
