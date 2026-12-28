import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { buildMotionCss, computeLayerMotion } from '../animations/presets';
import { buildPolygonPoints, getStrokeDrawProgress } from '../animations/shapes';
import type { MotionVideoDocument, ShapeLayerConfig } from '../schemas/video.schema';

interface ShapeLayerProps {
  layer: ShapeLayerConfig;
  theme: MotionVideoDocument['theme'];
  sceneDurationInFrames: number;
}

export const ShapeLayer: React.FC<ShapeLayerProps> = ({
  layer,
  theme,
  sceneDurationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const animIn = layer.animation?.in ?? 'fade-in';
  const duration = layer.animation?.duration ?? 20;
  const delay = layer.animation?.delay ?? 0;

  const motion = computeLayerMotion({
    frame,
    fps,
    sceneDurationInFrames,
    presetIn: animIn,
    presetOut: layer.animation?.out,
    duration,
    delay,
  });

  const drawProgress = getStrokeDrawProgress(frame, delay, duration);
  const { width, height } = layer.size;
  const style = layer.style ?? {};
  const fill = style.fill ?? 'transparent';
  const stroke = style.stroke ?? theme.accent;
  const strokeWidth = style.strokeWidth ?? 3;
  const radius = style.borderRadius ?? 16;
  const rotation = style.rotation ?? 0;
  const isAnimatedBorder = animIn === 'animated-border';

  const baseCss = buildMotionCss(motion, layer.opacity ?? 1);
  const perimeter = 2 * (width + height);
  const circleRadius = Math.max(2, Math.min(width, height) / 2 - strokeWidth);
  const circumference = 2 * Math.PI * circleRadius;

  const renderShapeSvg = () => {
    switch (layer.shape) {
      case 'circle':
        return (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible">
            <circle
              cx={width / 2}
              cy={height / 2}
              r={circleRadius}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={isAnimatedBorder || animIn === 'shape-reveal' ? circumference : undefined}
              strokeDashoffset={
                isAnimatedBorder || animIn === 'shape-reveal'
                  ? circumference * (1 - drawProgress)
                  : undefined
              }
            />
          </svg>
        );

      case 'rectangle':
        return (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible">
            <rect
              x={strokeWidth / 2}
              y={strokeWidth / 2}
              width={Math.max(2, width - strokeWidth)}
              height={Math.max(2, height - strokeWidth)}
              rx={radius}
              ry={radius}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={isAnimatedBorder ? perimeter : undefined}
              strokeDashoffset={isAnimatedBorder ? perimeter * (1 - drawProgress) : undefined}
            />
          </svg>
        );

      case 'line': {
        const lineLen = Math.hypot(width, 0);
        return (
          <svg width={width} height={Math.max(height, strokeWidth * 2)} viewBox={`0 0 ${width} ${Math.max(height, strokeWidth * 2)}`} overflow="visible">
            <line
              x1={0}
              y1={Math.max(height, strokeWidth * 2) / 2}
              x2={width}
              y2={Math.max(height, strokeWidth * 2) / 2}
              stroke={stroke}
              strokeWidth={Math.max(2, strokeWidth)}
              strokeLinecap="round"
              strokeDasharray={lineLen}
              strokeDashoffset={lineLen * (1 - drawProgress)}
            />
          </svg>
        );
      }

      case 'arrow': {
        const midY = Math.max(height, 24) / 2;
        const tipX = Math.max(12, width - 6);
        const arrowLen = tipX;
        const headOpacity = drawProgress > 0.72 ? (drawProgress - 0.72) / 0.28 : 0;
        return (
          <svg width={width} height={Math.max(height, 24)} viewBox={`0 0 ${width} ${Math.max(height, 24)}`} overflow="visible">
            <line
              x1={4}
              y1={midY}
              x2={tipX - 8}
              y2={midY}
              stroke={stroke}
              strokeWidth={Math.max(3, strokeWidth)}
              strokeLinecap="round"
              strokeDasharray={arrowLen}
              strokeDashoffset={arrowLen * (1 - drawProgress)}
            />
            <polygon
              points={`${tipX},${midY} ${tipX - 18},${midY - 10} ${tipX - 18},${midY + 10}`}
              fill={stroke}
              opacity={headOpacity}
            />
          </svg>
        );
      }

      case 'polygon': {
        const points = buildPolygonPoints(width, height, style.sides ?? 6);
        return (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} overflow="visible">
            <polygon
              points={points}
              fill={fill}
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinejoin="round"
              strokeDasharray={isAnimatedBorder ? perimeter : undefined}
              strokeDashoffset={isAnimatedBorder ? perimeter * (1 - drawProgress) : undefined}
            />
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
        zIndex: layer.zIndex ?? 10,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          ...baseCss,
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [baseCss.transform, rotation ? `rotate(${rotation}deg)` : '']
            .filter(Boolean)
            .join(' ') || undefined,
          filter: style.glowColor ? `drop-shadow(0 0 18px ${style.glowColor})` : undefined,
        }}
      >
        {renderShapeSvg()}
      </div>
    </div>
  );
};
