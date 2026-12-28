import React, { useContext, useEffect, useState } from 'react';
import { Img, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { buildMotionCss, computeLayerMotion } from '../animations/presets';
import { VideoRuntimeContext } from '../renderer/assetContext';
import type { ImageLayerConfig, MotionVideoDocument } from '../schemas/video.schema';

interface ImageLayerProps {
  layer: ImageLayerConfig;
  theme: MotionVideoDocument['theme'];
  sceneDurationInFrames: number;
}

const BuiltInIconSvg: React.FC<{ name: NonNullable<ImageLayerConfig['iconName']>; color: string; size: number }> = ({
  name,
  color,
  size,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (name) {
    case 'cpu':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
        </svg>
      );
    case 'brain':
      return (
        <svg {...common}>
          <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-1.54Z" />
          <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-1.54Z" />
        </svg>
      );
    case 'sparkles':
      return (
        <svg {...common}>
          <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z" />
        </svg>
      );
    case 'code':
      return (
        <svg {...common}>
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    case 'database':
      return (
        <svg {...common}>
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M3 5v14a9 3 0 0 0 18 0V5" />
          <path d="M3 12a9 3 0 0 0 18 0" />
        </svg>
      );
    case 'network':
      return (
        <svg {...common}>
          <circle cx="12" cy="5" r="3" />
          <circle cx="5" cy="19" r="3" />
          <circle cx="19" cy="19" r="3" />
          <path d="M10.5 7.5 6.5 16.5M13.5 7.5l4 9M8 19h8" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'zap':
      return (
        <svg {...common}>
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
    case 'layers':
      return (
        <svg {...common}>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      );
    case 'arrow-right':
      return (
        <svg {...common}>
          <path d="M5 12h14M13 5l7 7-7 7" />
        </svg>
      );
  }
};

export const ImageLayer: React.FC<ImageLayerProps> = ({
  layer,
  theme,
  sceneDurationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const runtime = useContext(VideoRuntimeContext);
  const [resolvedBrowserUrl, setResolvedBrowserUrl] = useState<string | null>(null);

  const isIndexedDbRef = Boolean(layer.src && layer.src.startsWith('asset:'));
  const assetId = isIndexedDbRef && layer.src ? layer.src.slice(6) : null;
  const overrideUrl = assetId ? runtime.assetOverrides?.[assetId] : undefined;

  useEffect(() => {
    if (!isIndexedDbRef || !layer.src || overrideUrl || !runtime.resolveAssetRef) {
      setResolvedBrowserUrl(null);
      return;
    }
    let alive = true;
    void runtime.resolveAssetRef(layer.src).then((url) => {
      if (alive) setResolvedBrowserUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [isIndexedDbRef, layer.src, overrideUrl, runtime]);

  const motion = computeLayerMotion({
    frame,
    fps,
    sceneDurationInFrames,
    presetIn: layer.animation?.in ?? 'image-reveal',
    presetOut: layer.animation?.out,
    duration: layer.animation?.duration ?? 22,
    delay: layer.animation?.delay ?? 0,
    ambientFloatPx: layer.mediaType === 'icon' ? 7 : 0,
  });

  const { width, height } = layer.size;
  const style = layer.style ?? {};
  const borderRadius = style.borderRadius ?? 16;
  const baseCss = buildMotionCss(motion, layer.opacity ?? 1);

  if (layer.mediaType === 'icon' && layer.iconName) {
    const iconColor = style.color ?? theme.accent;
    return (
      <div
        style={{
          position: 'absolute',
          left: layer.position.x - width / 2,
          top: layer.position.y - height / 2,
          width,
          height,
          zIndex: layer.zIndex ?? 15,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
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
            borderRadius,
            border: style.borderColor ? `2px solid ${style.borderColor}` : undefined,
          }}
        >
          <BuiltInIconSvg
            name={layer.iconName}
            color={iconColor}
            size={Math.round(Math.min(width, height) * 0.72)}
          />
        </div>
      </div>
    );
  }

  const resolvedSrc = !layer.src
    ? ''
    : isIndexedDbRef
      ? overrideUrl || resolvedBrowserUrl || ''
      : staticFile(layer.src);

  const isInlineOrBlobUrl =
    resolvedSrc.startsWith('data:') || resolvedSrc.startsWith('blob:');

  const isPngCutout =
    layer.mediaType === 'image' && style.objectFit === 'contain' && borderRadius === 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: layer.position.x - width / 2,
        top: layer.position.y - height / 2,
        width,
        height,
        zIndex: layer.zIndex ?? 12,
        overflow: isPngCutout ? 'visible' : 'hidden',
        borderRadius,
        border: style.borderColor ? `2px solid ${style.borderColor}` : undefined,
        boxShadow:
          style.shadow && !isPngCutout ? '0 22px 48px rgba(0, 0, 0, 0.35)' : undefined,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          ...baseCss,
          width: '100%',
          height: '100%',
          position: 'relative',
        }}
      >
        {layer.mediaType === 'video-background' && resolvedSrc ? (
          <OffthreadVideo
            src={resolvedSrc}
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: style.objectFit ?? 'cover',
            }}
          />
        ) : resolvedSrc ? (
          isInlineOrBlobUrl ? (
            <img
              src={resolvedSrc}
              alt=""
              style={{
                width: '100%',
                height: '100%',
                objectFit: style.objectFit ?? 'cover',
                display: 'block',
                filter:
                  style.shadow && isPngCutout
                    ? 'drop-shadow(0 18px 28px rgba(0, 0, 0, 0.42))'
                    : undefined,
              }}
            />
          ) : (
            <Img
              src={resolvedSrc}
              style={{
                width: '100%',
                height: '100%',
                objectFit: style.objectFit ?? 'cover',
                filter:
                  style.shadow && isPngCutout
                    ? 'drop-shadow(0 18px 28px rgba(0, 0, 0, 0.42))'
                    : undefined,
              }}
            />
          )
        ) : null}

        {style.overlayColor ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: style.overlayColor,
              opacity: style.overlayOpacity ?? 0.45,
            }}
          />
        ) : null}
      </div>
    </div>
  );
};
