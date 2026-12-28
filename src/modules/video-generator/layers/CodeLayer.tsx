import React from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { buildMotionCss, computeLayerMotion } from '../animations/presets';
import type { CodeLayerConfig, MotionVideoDocument } from '../schemas/video.schema';

interface CodeLayerProps {
  layer: CodeLayerConfig;
  theme: MotionVideoDocument['theme'];
  sceneDurationInFrames: number;
}

const KEYWORDS = new Set([
  'import',
  'from',
  'def',
  'return',
  'class',
  'const',
  'let',
  'var',
  'function',
  'async',
  'await',
  'for',
  'in',
  'if',
  'else',
  'print',
  'true',
  'false',
  'null',
  'None',
]);

/**
 * Lightweight, 100% deterministic token colorizer (zero eval, zero heavy dependencies).
 */
function highlightLineTokens(line: string, isDark: boolean): React.ReactNode {
  if (/^\s*(#|\/\/)/.test(line)) {
    return <span style={{ color: isDark ? '#6B7280' : '#64748B', fontStyle: 'italic' }}>{line}</span>;
  }

  const regex = /("[^"]*"|'[^']*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    let color: string | undefined;
    if (token.startsWith('"') || token.startsWith("'")) {
      color = isDark ? '#FDE6C4' : '#B45309';
    } else if (/^\d/.test(token)) {
      color = isDark ? '#F497A6' : '#BE123C';
    } else if (KEYWORDS.has(token)) {
      color = isDark ? '#4CC9D8' : '#0369A1';
    }
    parts.push(
      color ? (
        <span key={match.index} style={{ color, fontWeight: KEYWORDS.has(token) ? 700 : 500 }}>
          {token}
        </span>
      ) : (
        <React.Fragment key={match.index}>{token}</React.Fragment>
      )
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

export const CodeLayer: React.FC<CodeLayerProps> = ({
  layer,
  theme,
  sceneDurationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const delay = layer.animation?.delay ?? 0;
  const duration = layer.animation?.duration ?? 24;
  const motion = computeLayerMotion({
    frame,
    fps,
    sceneDurationInFrames,
    presetIn: layer.animation?.in ?? 'slide-up',
    presetOut: layer.animation?.out,
    duration,
    delay,
  });

  const { width, height } = layer.size;
  const style = layer.style ?? {};
  const isDark = (style.theme ?? 'dark') === 'dark';
  const isTerminal = layer.variant === 'terminal';
  const fontSize = style.fontSize ?? 22;
  const accent = style.accentColor ?? theme.accent;
  const highlightList = layer.highlightLines ?? [];
  const activeHighlightLine =
    highlightList.length > 1
      ? highlightList[Math.floor((frame / Math.max(1, fps)) / 1.4) % highlightList.length]
      : highlightList[0];
  const cursorVisible = Math.floor(frame / 10) % 2 === 0;

  // Optional typing effect across characters
  const displayedCode = layer.typing
    ? layer.code.slice(
        0,
        Math.floor(
          layer.code.length *
            interpolate(frame - delay, [0, Math.max(24, duration * 2)], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
        )
      )
    : layer.code;

  const lines = displayedCode.split('\n');
  const baseCss = buildMotionCss(motion, layer.opacity ?? 1);

  return (
    <div
      style={{
        position: 'absolute',
        left: layer.position.x - width / 2,
        top: layer.position.y - height / 2,
        width,
        height,
        zIndex: layer.zIndex ?? 16,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          ...baseCss,
          width: '100%',
          height: '100%',
          borderRadius: 16,
          overflow: 'hidden',
          backgroundColor: isDark ? '#121417' : '#F8FAFC',
          border: `1.5px solid ${isDark ? '#262B30' : '#CBD5E1'}`,
          boxShadow: '0 20px 44px rgba(0, 0, 0, 0.35)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            backgroundColor: isDark ? '#111316' : '#E2E8F0',
            borderBottom: `1px solid ${isDark ? '#262B30' : '#CBD5E1'}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: '#F497A6' }} />
            <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: '#FDE6C4' }} />
            <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: '#4CC9D8' }} />
            <span
              style={{
                marginLeft: 10,
                fontFamily: 'Consolas, "Courier New", monospace',
                fontSize: 16,
                fontWeight: 600,
                color: isDark ? '#CBD5E1' : '#334155',
              }}
            >
              {layer.filename || (isTerminal ? 'terminal — bash' : 'snippet.py')}
            </span>
          </div>

          {layer.language ? (
            <span
              style={{
                padding: '3px 12px',
                borderRadius: 999,
                backgroundColor: accent,
                color: '#090A0B',
                fontFamily: 'Consolas, "Courier New", monospace',
                fontSize: 13,
                fontWeight: 800,
                textTransform: 'uppercase',
              }}
            >
              {layer.language}
            </span>
          ) : null}
        </div>

        {/* Code / Terminal Body */}
        <div
          style={{
            flex: 1,
            padding: '22px 24px',
            fontFamily: 'Consolas, "Courier New", monospace',
            fontSize,
            lineHeight: 1.62,
            color: isDark ? '#F3F4F6' : '#0F172A',
            overflow: 'hidden',
          }}
        >
          {lines.map((line, i) => {
            const lineNum = i + 1;
            const isHighlighted =
              highlightList.length > 0 && lineNum === activeHighlightLine;
            const isLastLine = i === lines.length - 1;
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 16,
                  padding: '2px 10px',
                  marginLeft: -10,
                  marginRight: -10,
                  borderRadius: 6,
                  backgroundColor: isHighlighted ? `${accent}26` : 'transparent',
                  borderLeft: isHighlighted ? `3px solid ${accent}` : '3px solid transparent',
                }}
              >
                <span
                  style={{
                    minWidth: 28,
                    textAlign: 'right',
                    color: isDark ? '#6B7280' : '#94A3B8',
                    userSelect: 'none',
                  }}
                >
                  {isTerminal ? '$' : lineNum}
                </span>
                <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', flex: 1 }}>
                  {highlightLineTokens(line, isDark)}
                  {isLastLine && cursorVisible ? (
                    <span
                      style={{
                        display: 'inline-block',
                        width: 10,
                        height: Math.round(fontSize * 0.9),
                        backgroundColor: accent,
                        marginLeft: 4,
                        verticalAlign: 'middle',
                      }}
                    />
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
