import React from 'react';
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { buildMotionCss, computeLayerMotion } from '../animations/presets';
import type { ChartLayerConfig, MotionVideoDocument } from '../schemas/video.schema';

interface ChartLayerProps {
  layer: ChartLayerConfig;
  theme: MotionVideoDocument['theme'];
  sceneDurationInFrames: number;
}

const DEFAULT_PALETTE = ['#4CC9D8', '#F497A6', '#8CB4F5', '#FDE6C4', '#A78BFA', '#34D399'];

function isHexLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
}

export const ChartLayer: React.FC<ChartLayerProps> = ({
  layer,
  theme,
  sceneDurationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const delay = layer.animation?.delay ?? 0;
  const duration = Math.max(16, layer.animation?.duration ?? 28);
  const motion = computeLayerMotion({
    frame,
    fps,
    sceneDurationInFrames,
    presetIn: layer.animation?.in ?? 'fade-in',
    presetOut: layer.animation?.out,
    duration,
    delay,
  });

  const grow = interpolate(frame - delay, [0, duration], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const { width, height } = layer.size;
  const style = layer.style ?? {};
  const accentColor = style.accentColor ?? theme.accent;
  const textColor = style.textColor ?? theme.text;
  const isLightTheme = !isHexLight(textColor);
  const gridColor =
    style.gridColor ?? (isLightTheme ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255,255,255,0.12)');
  const bgColor =
    style.backgroundColor ??
    (isLightTheme ? 'rgba(255, 255, 255, 0.94)' : 'rgba(18, 20, 23, 0.86)');
  const cardBorderColor = isLightTheme ? '#CBD5E1' : '#262B30';
  const counterTileBg = isLightTheme ? 'rgba(15, 23, 42, 0.04)' : 'rgba(255,255,255,0.04)';
  const maxVal =
    layer.maxValue ?? Math.max(1, ...layer.data.map((d) => Math.abs(d.value)));

  const baseCss = buildMotionCss(motion, layer.opacity ?? 1);

  const renderChartBody = () => {
    switch (layer.variant) {
      case 'bar': {
        return (
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-around',
              gap: 18,
              paddingTop: 26,
              borderBottom: `2px solid ${gridColor}`,
            }}
          >
            {layer.data.map((d, idx) => {
              const barColor = d.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
              const pct = Math.max(0.05, Math.min(1, Math.abs(d.value) / maxVal));
              const barH = Math.round(pct * grow * Math.max(120, height - 180));
              const shownVal = (d.value * grow).toFixed(Number.isInteger(d.value) ? 0 : 2);
              return (
                <div
                  key={idx}
                  style={{
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'Consolas, monospace',
                      fontSize: 20,
                      fontWeight: 800,
                      color: barColor,
                    }}
                  >
                    {d.prefix ?? ''}
                    {shownVal}
                    {d.suffix ?? ''}
                  </span>
                  <div
                    style={{
                      width: '72%',
                      height: barH,
                      borderRadius: '10px 10px 0 0',
                      backgroundColor: barColor,
                      boxShadow: `0 0 18px ${barColor}33`,
                    }}
                  />
                  <span
                    style={{
                      fontFamily: 'Inter, system-ui, sans-serif',
                      fontSize: 18,
                      fontWeight: 600,
                      color: textColor,
                      textAlign: 'center',
                      paddingBottom: 6,
                    }}
                  >
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        );
      }

      case 'progress': {
        return (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 20 }}>
            {layer.data.map((d, idx) => {
              const barColor = d.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
              const pct = Math.max(0, Math.min(100, (d.value / maxVal) * 100 * grow));
              const shown = (d.value * grow).toFixed(Number.isInteger(d.value) ? 0 : 2);
              return (
                <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 22, fontWeight: 700, color: textColor }}>
                    <span>{d.label}</span>
                    <span style={{ color: barColor, fontFamily: 'Consolas, monospace' }}>
                      {d.prefix ?? ''}
                      {shown}
                      {d.suffix ?? ''}
                    </span>
                  </div>
                  <div style={{ width: '100%', height: 22, borderRadius: 999, backgroundColor: gridColor, overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${pct.toFixed(1)}%`,
                        height: '100%',
                        borderRadius: 999,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'counter': {
        return (
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: `repeat(${Math.min(layer.data.length, 3)}, minmax(0, 1fr))`,
              gap: 18,
              alignItems: 'center',
            }}
          >
            {layer.data.map((d, idx) => {
              const col = d.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
              const shown = (d.value * grow).toFixed(Number.isInteger(d.value) ? 0 : 2);
              return (
                <div
                  key={idx}
                  style={{
                    padding: '24px 18px',
                    borderRadius: 14,
                    backgroundColor: counterTileBg,
                    borderTop: `4px solid ${col}`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: 52, fontWeight: 900, color: col, fontFamily: 'Inter, system-ui, sans-serif' }}>
                    {d.prefix ?? ''}
                    {shown}
                    {d.suffix ?? ''}
                  </span>
                  <span style={{ fontSize: 20, fontWeight: 600, color: textColor, textAlign: 'center' }}>
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        );
      }

      case 'pie': {
        const total = Math.max(1, layer.data.reduce((s, d) => s + Math.abs(d.value), 0));
        const r = Math.min(width * 0.24, (height - 100) * 0.42);
        const circ = 2 * Math.PI * r;
        let offset = 0;

        return (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: 24 }}>
            <svg width={r * 2 + 40} height={r * 2 + 40} viewBox={`0 0 ${r * 2 + 40} ${r * 2 + 40}`}>
              {layer.data.map((d, idx) => {
                const frac = Math.abs(d.value) / total;
                const segLen = frac * circ * grow;
                const curOffset = offset;
                offset += frac * circ;
                const col = d.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length];
                return (
                  <circle
                    key={idx}
                    cx={r + 20}
                    cy={r + 20}
                    r={r}
                    fill="none"
                    stroke={col}
                    strokeWidth={34}
                    strokeDasharray={`${segLen} ${circ}`}
                    strokeDashoffset={-curOffset}
                    transform={`rotate(-90 ${r + 20} ${r + 20})`}
                  />
                );
              })}
            </svg>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {layer.data.map((d, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 21, color: textColor }}>
                  <span
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 4,
                      backgroundColor: d.color ?? DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length],
                    }}
                  />
                  <span style={{ fontWeight: 700 }}>{d.label}:</span>
                  <span style={{ fontFamily: 'Consolas, monospace', opacity: 0.88 }}>
                    {d.prefix ?? ''}
                    {d.value}
                    {d.suffix ?? ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'line': {
        const plotW = Math.max(200, width - 88);
        const plotH = Math.max(120, height - 150);
        const pts = layer.data.map((d, i) => {
          const x =
            layer.data.length === 1
              ? plotW / 2
              : (i / (layer.data.length - 1)) * (plotW - 40) + 20;
          const y = plotH - 24 - (Math.abs(d.value) / maxVal) * (plotH - 54);
          return { x, y, d };
        });
        const pathD = pts
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ');
        const approxLen = plotW * 2;

        return (
          <svg width={plotW} height={plotH + 36} viewBox={`0 0 ${plotW} ${plotH + 36}`} overflow="visible">
            {[0.25, 0.5, 0.75, 1].map((g) => (
              <line
                key={g}
                x1={0}
                y1={plotH * g}
                x2={plotW}
                y2={plotH * g}
                stroke={gridColor}
                strokeWidth={1.5}
              />
            ))}
            <path
              d={pathD}
              fill="none"
              stroke={accentColor}
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={approxLen}
              strokeDashoffset={approxLen * (1 - grow)}
            />
            {pts.map((p, idx) => (
              <g key={idx} opacity={grow > idx / Math.max(1, pts.length) ? 1 : 0}>
                <circle cx={p.x} cy={p.y} r={8} fill={accentColor} stroke="#090A0B" strokeWidth={3} />
                <text
                  x={p.x}
                  y={plotH + 26}
                  textAnchor="middle"
                  fill={textColor}
                  fontSize={16}
                  fontWeight={600}
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {p.d.label}
                </text>
              </g>
            ))}
          </svg>
        );
      }
    }
  };

  return (
    <div
      style={{
        position: 'absolute',
        left: layer.position.x - width / 2,
        top: layer.position.y - height / 2,
        width,
        height,
        zIndex: layer.zIndex ?? 15,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          ...baseCss,
          width: '100%',
          height: '100%',
          backgroundColor: bgColor,
          border: `1.5px solid ${cardBorderColor}`,
          borderRadius: 16,
          padding: '24px 28px',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {layer.title ? (
          <div
            style={{
              fontFamily: 'Inter, system-ui, sans-serif',
              fontSize: 24,
              fontWeight: 800,
              color: textColor,
            }}
          >
            {layer.title}
          </div>
        ) : null}
        {renderChartBody()}
      </div>
    </div>
  );
};
