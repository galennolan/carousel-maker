import React from 'react';
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { buildMotionCss, computeLayerMotion } from '../animations/presets';
import type { DiagramLayerConfig, MotionVideoDocument } from '../schemas/video.schema';

interface DiagramLayerProps {
  layer: DiagramLayerConfig;
  theme: MotionVideoDocument['theme'];
  sceneDurationInFrames: number;
}

interface PlacedNode {
  id: string;
  label: string;
  sublabel?: string;
  cx: number;
  cy: number;
  w: number;
  h: number;
  color: string;
  highlight: boolean;
}

function layoutDiagramNodes(
  layer: DiagramLayerConfig,
  defaultNodeColor: string
): PlacedNode[] {
  const { width, height } = layer.size;
  const count = layer.nodes.length;

  return layer.nodes.map((node, i) => {
    const color = node.color ?? defaultNodeColor;
    const highlight = Boolean(node.highlight);

    // Explicit coordinates normalized to layer bounding box if provided
    if (node.x !== undefined && node.y !== undefined) {
      return {
        id: node.id,
        label: node.label,
        sublabel: node.sublabel,
        cx: node.x,
        cy: node.y,
        w: layer.variant === 'node' ? 148 : 220,
        h: layer.variant === 'node' ? 148 : 88,
        color,
        highlight,
      };
    }

    switch (layer.variant) {
      case 'process': {
        const w = Math.min(260, Math.floor((width - 40) / Math.max(1, count) - 24));
        const h = Math.min(130, height * 0.45);
        const step = width / Math.max(1, count);
        return {
          id: node.id,
          label: node.label,
          sublabel: node.sublabel,
          cx: step * i + step / 2,
          cy: height / 2,
          w,
          h,
          color,
          highlight,
        };
      }

      case 'flowchart':
      case 'architecture': {
        const w = Math.min(width - 80, 620);
        const h = Math.min(118, Math.floor((height - 40) / Math.max(1, count) - 24));
        const step = height / Math.max(1, count);
        return {
          id: node.id,
          label: node.label,
          sublabel: node.sublabel,
          cx: width / 2,
          cy: step * i + step / 2,
          w,
          h,
          color,
          highlight,
        };
      }

      case 'tree': {
        if (i === 0) {
          return {
            id: node.id,
            label: node.label,
            sublabel: node.sublabel,
            cx: width / 2,
            cy: height * 0.2,
            w: Math.min(340, width * 0.45),
            h: 92,
            color,
            highlight: true,
          };
        }
        const children = Math.max(1, count - 1);
        const childIdx = i - 1;
        const step = width / children;
        return {
          id: node.id,
          label: node.label,
          sublabel: node.sublabel,
          cx: step * childIdx + step / 2,
          cy: height * 0.72,
          w: Math.min(240, step - 24),
          h: 96,
          color,
          highlight,
        };
      }

      case 'sequence': {
        const step = width / Math.max(1, count);
        return {
          id: node.id,
          label: node.label,
          sublabel: node.sublabel,
          cx: step * i + step / 2,
          cy: 64,
          w: Math.min(220, step - 24),
          h: 76,
          color,
          highlight,
        };
      }

      case 'node':
      default: {
        // Radial or vector-space constellation placement
        const angle = (Math.PI * 2 * i) / Math.max(1, count) - Math.PI / 2;
        const rx = width * 0.34;
        const ry = height * 0.34;
        return {
          id: node.id,
          label: node.label,
          sublabel: node.sublabel,
          cx: width / 2 + rx * Math.cos(angle),
          cy: height / 2 + ry * Math.sin(angle),
          w: 148,
          h: 148,
          color,
          highlight,
        };
      }
    }
  });
}

function isHexLight(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
}

export const DiagramLayer: React.FC<DiagramLayerProps> = ({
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
    presetIn: layer.animation?.in ?? 'fade-in',
    presetOut: layer.animation?.out,
    duration,
    delay,
  });

  const { width, height } = layer.size;
  const style = layer.style ?? {};
  const textColor = style.textColor ?? theme.text;
  const isLightTheme = !isHexLight(textColor);
  const nodeColor =
    style.nodeColor ??
    (isLightTheme ? '#FFFFFF' : theme.surface ?? '#121417');
  const highlightFill = isLightTheme ? '#EFF6FF' : '#1A2035';
  const idleStroke = isLightTheme ? '#CBD5E1' : '#262B30';
  const sublabelColor = isLightTheme ? '#475569' : '#CBD5E1';
  const accentColor = style.accentColor ?? theme.accent;
  const lineColor = style.lineColor ?? (isLightTheme ? theme.primary : '#8CB4F5');
  const fontSize = style.fontSize ?? 24;

  const placedNodes = layoutDiagramNodes(layer, nodeColor);
  const nodeMap = new Map(placedNodes.map((n) => [n.id, n]));

  // Auto-connect consecutive nodes if edges omitted
  const edges: Array<{ from: string; to: string; label?: string; dashed?: boolean }> =
    layer.edges && layer.edges.length > 0
      ? layer.edges
      : layer.variant === 'tree'
        ? placedNodes.slice(1).map((n) => ({ from: placedNodes[0].id, to: n.id }))
        : placedNodes.slice(0, -1).map((n, i) => ({ from: n.id, to: placedNodes[i + 1].id }));

  const markerId = `arrow_${layer.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const baseCss = buildMotionCss(motion, layer.opacity ?? 1);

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
      <div style={{ ...baseCss, width: '100%', height: '100%', position: 'relative' }}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible">
          <defs>
            <marker
              id={markerId}
              markerWidth="10"
              markerHeight="10"
              refX="8"
              refY="5"
              orient="auto"
            >
              <path d="M0,1 L9,5 L0,9 Z" fill={lineColor} />
            </marker>
          </defs>

          {/* Sequence lifelines */}
          {layer.variant === 'sequence'
            ? placedNodes.map((n) => (
                <line
                  key={`life_${n.id}`}
                  x1={n.cx}
                  y1={n.cy + n.h / 2}
                  x2={n.cx}
                  y2={height - 24}
                  stroke={lineColor}
                  strokeWidth={2}
                  strokeDasharray="8 8"
                  opacity={0.45}
                />
              ))
            : null}

          {/* Animated Edges */}
          {edges.map((edge, idx) => {
            const from = nodeMap.get(edge.from);
            const to = nodeMap.get(edge.to);
            if (!from || !to) return null;

            const edgeStart = delay + 10 + idx * 6;
            const progress = interpolate(frame, [edgeStart, edgeStart + 14], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            });

            let x1 = from.cx;
            let y1 = from.cy;
            let x2 = to.cx;
            let y2 = to.cy;

            if (layer.variant === 'sequence') {
              y1 = 140 + idx * Math.max(70, (height - 200) / Math.max(1, edges.length));
              y2 = y1;
            } else if (layer.variant === 'flowchart' || layer.variant === 'architecture') {
              y1 = from.cy + from.h / 2;
              y2 = to.cy - to.h / 2;
            } else if (layer.variant === 'process') {
              x1 = from.cx + from.w / 2;
              x2 = to.cx - to.w / 2;
            } else if (layer.variant === 'tree') {
              y1 = from.cy + from.h / 2;
              y2 = to.cy - to.h / 2;
            }

            const curX2 = x1 + (x2 - x1) * progress;
            const curY2 = y1 + (y2 - y1) * progress;
            // Moving data pulse dot traveling along each finished connector!
            const pulseT = ((frame / Math.max(1, fps)) * 0.75 + idx * 0.27) % 1;
            const pulseX = x1 + (x2 - x1) * pulseT;
            const pulseY = y1 + (y2 - y1) * pulseT;

            return (
              <g key={`${edge.from}_${edge.to}_${idx}`} opacity={progress > 0.02 ? 1 : 0}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={curX2}
                  y2={curY2}
                  stroke={lineColor}
                  strokeWidth={3}
                  strokeDasharray={edge.dashed ? '8 6' : undefined}
                  markerEnd={progress > 0.85 ? `url(#${markerId})` : undefined}
                />
                {progress > 0.95 ? (
                  <circle
                    cx={pulseX}
                    cy={pulseY}
                    r={6.5}
                    fill={accentColor}
                    opacity={0.92}
                  />
                ) : null}
                {edge.label && progress > 0.6 ? (
                  <g opacity={(progress - 0.6) / 0.4}>
                    <rect
                      x={(x1 + x2) / 2 - 58}
                      y={(y1 + y2) / 2 - 16}
                      width={116}
                      height={30}
                      rx={8}
                      fill="#090A0B"
                      stroke={lineColor}
                      strokeWidth={1.2}
                    />
                    <text
                      x={(x1 + x2) / 2}
                      y={(y1 + y2) / 2 + 5}
                      textAnchor="middle"
                      fill={textColor}
                      fontSize={16}
                      fontWeight={700}
                      fontFamily="Inter, system-ui, sans-serif"
                    >
                      {edge.label}
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}

          {/* Animated Nodes */}
          {placedNodes.map((node, idx) => {
            const nodeFrame = frame - delay - idx * 6;
            const sp =
              nodeFrame < 0
                ? 0
                : spring({
                    frame: nodeFrame,
                    fps,
                    durationInFrames: 18,
                    config: { damping: 14, stiffness: 140 },
                  });
            const nodeScale =
              interpolate(sp, [0, 1], [0.78, 1]) *
              (node.highlight ? 1 + Math.sin((frame / Math.max(1, fps)) * 3.2 + idx) * 0.025 : 1);
            const nodeOpacity = interpolate(nodeFrame, [0, 8], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const isCircle = layer.variant === 'node';

            return (
              <g
                key={node.id}
                opacity={nodeOpacity}
                transform={`translate(${node.cx}, ${node.cy}) scale(${nodeScale.toFixed(3)})`}
              >
                {isCircle ? (
                  <circle
                    cx={0}
                    cy={0}
                    r={node.w / 2}
                    fill={node.highlight ? accentColor : node.color}
                    stroke={node.highlight ? '#FDE6C4' : accentColor}
                    strokeWidth={node.highlight ? 3.5 : 2.5}
                  />
                ) : (
                  <rect
                    x={-node.w / 2}
                    y={-node.h / 2}
                    width={node.w}
                    height={node.h}
                    rx={14}
                    fill={node.highlight ? highlightFill : node.color}
                    stroke={node.highlight ? accentColor : idleStroke}
                    strokeWidth={node.highlight ? 3 : 2}
                  />
                )}
                {!isCircle ? (
                  <rect
                    x={-node.w / 2}
                    y={-node.h / 2}
                    width={5}
                    height={node.h}
                    rx={2}
                    fill={node.highlight ? accentColor : lineColor}
                  />
                ) : null}
                <text
                  x={0}
                  y={node.sublabel ? -4 : 7}
                  textAnchor="middle"
                  fill={isCircle && node.highlight ? (isHexLight(accentColor) ? '#090A0B' : '#FFFFFF') : textColor}
                  fontSize={fontSize}
                  fontWeight={800}
                  fontFamily="Inter, system-ui, sans-serif"
                >
                  {node.label}
                </text>
                {node.sublabel ? (
                  <text
                    x={0}
                    y={24}
                    textAnchor="middle"
                    fill={isCircle && node.highlight ? '#111827' : sublabelColor}
                    fontSize={Math.max(14, fontSize - 7)}
                    fontWeight={500}
                    fontFamily="Consolas, monospace"
                  >
                    {node.sublabel}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
