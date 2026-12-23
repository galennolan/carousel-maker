import React, { useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import {
  LockedBrandFooter,
  LockedBrandHeader,
} from '@/components/canvas/LockedBrandElements';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import {
  DEFAULT_LAYER_ORDER,
  brandBackgroundToOverride,
  findBrandBackground,
  type BackgroundPattern,
  type BackgroundPreset,
  type BrandConfig,
  type SlideBackgroundOverride,
  type SlideData,
  type SlideImageLayerStyle,
  type SlideImagePosition,
  type SlideLayerId,
  type SlideLayoutDefinition,
  type TemplateConfig,
  type VisualStyleVariant,
} from '@/types/studio';

export interface SlideCanvasProps {
  template: TemplateConfig;
  slide: SlideData;
  slideIndex: number;
  totalSlides: number;
  brand: BrandConfig;
  imageQuality?: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
  interactive?: boolean;
  canvasScale?: number;
  onImagePositionChange?: (pos: SlideImagePosition, commit: boolean) => void;
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return 0.5;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function isColorDark(hex: string): boolean {
  return hexLuminance(hex) < 0.52;
}

function resolvePalette(
  preset: BackgroundPreset,
  brand: BrandConfig,
  bgOverride?: SlideBackgroundOverride
) {
  const mode = bgOverride?.mode ?? 'preset';

  let backgroundColor = preset.useBrandPrimary
    ? brand.primaryColor
    : preset.useBrandSecondary
      ? brand.secondaryColor
      : preset.backgroundColor;

  let backgroundGradient: string | undefined;

  if (mode === 'custom-color' && bgOverride?.customColor) {
    backgroundColor = bgOverride.customColor;
  } else if (mode === 'gradient') {
    const from = bgOverride?.gradientFrom ?? brand.primaryColor ?? '#0B023E';
    const to = bgOverride?.gradientTo ?? brand.accentColor ?? '#DF0B2B';
    const angle = bgOverride?.gradientAngle ?? 135;
    backgroundColor = from;
    backgroundGradient = `linear-gradient(${angle}deg, ${from} 0%, ${to} 100%)`;
  } else if (mode === 'image') {
    backgroundColor = bgOverride?.overlayColor ?? '#0B023E';
  }

  let isDark = isColorDark(backgroundColor);
  if (mode === 'gradient') {
    const from = bgOverride?.gradientFrom ?? brand.primaryColor ?? '#0B023E';
    const to = bgOverride?.gradientTo ?? brand.accentColor ?? '#DF0B2B';
    isDark = (hexLuminance(from) + hexLuminance(to)) / 2 < 0.52;
  } else if (mode === 'image') {
    const overlayColor = bgOverride?.overlayColor ?? '#0B023E';
    isDark = isColorDark(overlayColor);
  }
  if (bgOverride?.textTone === 'light') isDark = true;
  if (bgOverride?.textTone === 'dark') isDark = false;

  const navy = brand.primaryColor || '#0B023E';
  const red = brand.accentColor || '#DF0B2B';
  const charcoal = brand.secondaryColor || '#1A1A1A';
  const lightGrey = '#F2F2F2';
  const bgIsRed =
    mode !== 'gradient' && backgroundColor.toLowerCase() === red.toLowerCase();

  return {
    backgroundColor,
    backgroundGradient,
    navy,
    red,
    charcoal,
    lightGrey,
    cardBg: isDark
      ? '#FFFFFF'
      : mode !== 'gradient' && backgroundColor.toLowerCase() === '#ffffff'
        ? '#F2F2F2'
        : '#FFFFFF',
    cardText: navy,
    cardMuted: charcoal,
    textColor: isDark ? '#FFFFFF' : navy,
    mutedColor: isDark ? 'rgba(255,255,255,0.84)' : charcoal,
    ruleColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(11,2,62,0.14)',
    accentColor: bgIsRed ? '#FFFFFF' : red,
    isDark,
  };
}

function getPatternStyle(
  pattern: BackgroundPattern | undefined,
  isDark: boolean
): React.CSSProperties | null {
  if (!pattern || pattern === 'none') return null;
  const ink = isDark ? 'rgba(255,255,255,0.065)' : 'rgba(11,2,62,0.055)';
  if (pattern === 'grid') {
    return {
      backgroundImage: `linear-gradient(to right, ${ink} 1px, transparent 1px), linear-gradient(to bottom, ${ink} 1px, transparent 1px)`,
      backgroundSize: '54px 54px',
    };
  }
  if (pattern === 'dots') {
    return {
      backgroundImage: `radial-gradient(${ink} 2px, transparent 2px)`,
      backgroundSize: '36px 36px',
    };
  }
  if (pattern === 'lines') {
    return {
      backgroundImage: `repeating-linear-gradient(-45deg, ${ink}, ${ink} 1px, transparent 1px, transparent 28px)`,
    };
  }
  return null;
}

/**
 * Lightweight native pointer-event wrapper enabling free-flow dragging & corner resizing
 * directly on the active 1080x1350 preview canvas with 1:1 export parity.
 */
const FreeFlowImageLayer: React.FC<{
  interactive: boolean;
  canvasScale: number;
  position: SlideImagePosition;
  layerZ: number;
  imageLayerStyle?: SlideImageLayerStyle;
  onChange?: (pos: SlideImagePosition, commit: boolean) => void;
  origin?: string;
  children: React.ReactNode;
}> = ({
  interactive,
  canvasScale,
  position,
  layerZ,
  imageLayerStyle,
  onChange,
  origin = 'center center',
  children,
}) => {
  const [hovered, setHovered] = useState(false);
  const [activeMode, setActiveMode] = useState<'drag' | 'resize' | null>(null);

  const latestOnChangeRef = useRef(onChange);
  latestOnChangeRef.current = onChange;

  const latestPosRef = useRef(position);
  latestPosRef.current = position;

  const startInteraction = (
    mode: 'drag' | 'resize',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!interactive || !latestOnChangeRef.current) return;
    e.stopPropagation();
    e.preventDefault();

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origX = latestPosRef.current.x;
    const origY = latestPosRef.current.y;
    const origScale = latestPosRef.current.scale;
    const origLayer = latestPosRef.current.layer ?? 'front';
    const safeScale = Math.max(0.1, canvasScale);

    setActiveMode(mode);

    const computeNext = (clientX: number, clientY: number): SlideImagePosition => {
      if (mode === 'drag') {
        const dx = Math.round((clientX - startClientX) / safeScale);
        const dy = Math.round((clientY - startClientY) / safeScale);
        return {
          mode: 'free',
          x: Math.max(-700, Math.min(700, origX + dx)),
          y: Math.max(-850, Math.min(850, origY + dy)),
          scale: origScale,
          frameHeight: latestPosRef.current.frameHeight,
          layer: origLayer,
        };
      }
      const delta = (clientX - startClientX + (clientY - startClientY)) / safeScale;
      const nextScale = Number(
        Math.max(0.35, Math.min(2.5, origScale + delta / 420)).toFixed(2)
      );
      return {
        mode: 'free',
        x: origX,
        y: origY,
        scale: nextScale,
        frameHeight: latestPosRef.current.frameHeight,
        layer: origLayer,
      };
    };

    const handleMove = (ev: PointerEvent) => {
      ev.preventDefault();
      latestOnChangeRef.current?.(computeNext(ev.clientX, ev.clientY), false);
    };

    const handleUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      setActiveMode(null);
      latestOnChangeRef.current?.(computeNext(ev.clientX, ev.clientY), true);
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const zIndex = layerZ;
  const showOutline = interactive && (hovered || activeMode !== null);
  const layerOpacity = imageLayerStyle?.opacity ?? 1;

  return (
    <div
      onMouseEnter={() => interactive && setHovered(true)}
      onMouseLeave={() => interactive && setHovered(false)}
      onPointerDown={(e) => startInteraction('drag', e)}
      style={{
        position: 'relative',
        zIndex,
        width: '100%',
        opacity: layerOpacity,
        transform: `translate(${position.x}px, ${position.y}px) scale(${position.scale})`,
        transformOrigin: origin,
        cursor: interactive ? (activeMode === 'drag' ? 'grabbing' : 'grab') : 'default',
        outline: showOutline ? '3px dashed #DF0B2B' : 'none',
        outlineOffset: 6,
        touchAction: interactive ? 'none' : 'auto',
      }}
    >
      {children}

      {/* Visual Drag Badge & Corner Resize Handle (only in interactive preview, never exported) */}
      {showOutline ? (
        <>
          <div
            style={{
              position: 'absolute',
              top: -40,
              left: 0,
              backgroundColor: '#0B023E',
              color: '#FFFFFF',
              padding: '6px 14px',
              borderRadius: 4,
              fontSize: 18,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              boxShadow: '0 4px 12px rgba(0,0,0,0.28)',
            }}
          >
            {activeMode === 'drag'
              ? `Posisi: ${position.x}, ${position.y}`
              : activeMode === 'resize'
                ? `Ukuran: ${Math.round(position.scale * 100)}%`
                : 'Tarik untuk pindah gambar'}
          </div>

          <div
            onPointerDown={(e) => startInteraction('resize', e)}
            title="Tarik untuk ubah ukuran"
            style={{
              position: 'absolute',
              right: -14,
              bottom: -14,
              width: 34,
              height: 34,
              borderRadius: 6,
              backgroundColor: '#DF0B2B',
              border: '3px solid #FFFFFF',
              cursor: 'nwse-resize',
              boxShadow: '0 4px 10px rgba(0,0,0,0.35)',
              zIndex: 10,
            }}
          />
        </>
      ) : null}
    </div>
  );
};

/**
 * Interactive Crop Box: lets users pan (drag) and zoom (resize) the uploaded photo
 * smoothly INSIDE its crop frame, plus drag the bottom bar to resize crop frame height.
 * Works identically with mouse & touch and exports 1:1 in 1080x1350 PNG/JPG.
 */
const InteractiveCropImageBox: React.FC<{
  resolvedUrl: string;
  defaultHeight: number;
  borderRadius: number;
  boxShadow: string;
  opacity: number;
  layerZ: number;
  interactive: boolean;
  canvasScale: number;
  position: SlideImagePosition;
  onChange?: (pos: SlideImagePosition, commit: boolean) => void;
}> = ({
  resolvedUrl,
  defaultHeight,
  borderRadius,
  boxShadow,
  opacity,
  layerZ,
  interactive,
  canvasScale,
  position,
  onChange,
}) => {
  const [hovered, setHovered] = useState(false);
  const [activeMode, setActiveMode] = useState<'pan' | 'zoom' | 'height' | null>(null);
  const [natSize, setNatSize] = useState<{ w: number; h: number } | null>(null);

  const boxRef = useRef<HTMLDivElement>(null);
  const latestOnChangeRef = useRef(onChange);
  latestOnChangeRef.current = onChange;

  const latestPosRef = useRef(position);
  latestPosRef.current = position;

  const effectiveHeight = position.frameHeight ?? defaultHeight;

  const startInteraction = (
    mode: 'pan' | 'zoom' | 'height',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!interactive || !latestOnChangeRef.current) return;
    e.stopPropagation();
    e.preventDefault();

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const origX = latestPosRef.current.x;
    const origY = latestPosRef.current.y;
    const origScale = latestPosRef.current.scale;
    const origHeight = latestPosRef.current.frameHeight ?? defaultHeight;
    const origLayer = latestPosRef.current.layer ?? 'front';
    const safeScale = Math.max(0.1, canvasScale);

    setActiveMode(mode);

    const computeNext = (clientX: number, clientY: number): SlideImagePosition => {
      if (mode === 'pan') {
        const dx = Math.round((clientX - startClientX) / safeScale);
        const dy = Math.round((clientY - startClientY) / safeScale);
        return {
          mode: 'crop',
          x: Math.max(-700, Math.min(700, origX + dx)),
          y: Math.max(-700, Math.min(700, origY + dy)),
          scale: origScale,
          frameHeight: origHeight,
          layer: origLayer,
        };
      }
      if (mode === 'height') {
        const dy = Math.round((clientY - startClientY) / safeScale);
        return {
          mode: 'crop',
          x: origX,
          y: origY,
          scale: origScale,
          frameHeight: Math.max(160, Math.min(650, origHeight + dy)),
          layer: origLayer,
        };
      }
      const delta = (clientX - startClientX + (clientY - startClientY)) / safeScale;
      const nextScale = Number(
        Math.max(0.5, Math.min(3.0, origScale + delta / 340)).toFixed(2)
      );
      return {
        mode: 'crop',
        x: origX,
        y: origY,
        scale: nextScale,
        frameHeight: origHeight,
        layer: origLayer,
      };
    };

    const handleMove = (ev: PointerEvent) => {
      ev.preventDefault();
      latestOnChangeRef.current?.(computeNext(ev.clientX, ev.clientY), false);
    };

    const handleUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      setActiveMode(null);
      latestOnChangeRef.current?.(computeNext(ev.clientX, ev.clientY), true);
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  };

  const isEditingCrop = interactive && (activeMode === 'pan' || activeMode === 'zoom');
  const showControls = interactive && (hovered || activeMode !== null);

  // Compute true uncropped cover-fitted image dimensions so dragging/zooming reveals
  // the full photo outside the crop box (Canva / Photoshop style) without clipping by object-fit.
  const boxW = boxRef.current?.clientWidth || 900;
  const boxRatio = boxW / Math.max(1, effectiveHeight);
  const natRatio = natSize ? natSize.w / Math.max(1, natSize.h) : null;

  const imgPositionStyle: React.CSSProperties =
    natRatio !== null
      ? {
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: natRatio > boxRatio ? 'auto' : '100%',
          height: natRatio > boxRatio ? '100%' : 'auto',
          maxWidth: 'none',
          maxHeight: 'none',
          transform: `translate(-50%, -50%) translate(${position.x}px, ${position.y}px) scale(${position.scale})`,
          transformOrigin: 'center center',
          display: 'block',
          pointerEvents: 'none',
          userSelect: 'none',
        }
      : {
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center center',
          transform: `translate(${position.x}px, ${position.y}px) scale(${position.scale})`,
          transformOrigin: 'center center',
          display: 'block',
          pointerEvents: 'none',
          userSelect: 'none',
        };

  return (
    <div
      ref={boxRef}
      onMouseEnter={() => interactive && setHovered(true)}
      onMouseLeave={() => interactive && setHovered(false)}
      style={{
        position: 'relative',
        zIndex: isEditingCrop ? 90 : layerZ,
        width: '100%',
        height: effectiveHeight,
        flexShrink: 0,
      }}
    >
      {/* CANVA / PHOTOSHOP GHOST OVERFLOW LAYER: reveals full uncropped image while dragging or zooming */}
      {isEditingCrop ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            overflow: 'visible',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        >
          <img
            src={resolvedUrl}
            alt=""
            draggable={false}
            style={{
              ...imgPositionStyle,
              opacity: 0.36,
            }}
          />
        </div>
      ) : null}

      {/* Sharp Clipped Crop Viewport (always clean 100% opacity inside crop boundary) */}
      <div
        onPointerDown={(e) => startInteraction('pan', e)}
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          borderRadius,
          boxShadow,
          opacity,
          overflow: 'hidden',
          backgroundColor: '#E4E4E7',
          cursor: interactive ? (activeMode === 'pan' ? 'grabbing' : 'grab') : 'default',
          outline: isEditingCrop
            ? '3px solid #DF0B2B'
            : showControls
              ? '3px dashed #DF0B2B'
              : 'none',
          outlineOffset: isEditingCrop ? 0 : 4,
          touchAction: interactive ? 'none' : 'auto',
        }}
      >
        <img
          src={resolvedUrl}
          alt=""
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth && img.naturalHeight) {
              setNatSize({ w: img.naturalWidth, h: img.naturalHeight });
            }
          }}
          style={imgPositionStyle}
        />

        {/* Canva / Photoshop Rule-of-Thirds Grid Guide (visible only while actively dragging/zooming) */}
        {isEditingCrop ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gridTemplateRows: '1fr 1fr 1fr',
            }}
          >
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                style={{
                  borderRight: idx % 3 < 2 ? '1px solid rgba(255,255,255,0.55)' : 'none',
                  borderBottom: idx < 6 ? '1px solid rgba(255,255,255,0.55)' : 'none',
                }}
              />
            ))}
          </div>
        ) : null}
      </div>

      {/* Interactive Crop Controls (Preview only — never rendered during Export) */}
      {showControls ? (
        <>
          <div
            style={{
              position: 'absolute',
              top: 12,
              left: 12,
              backgroundColor: 'rgba(11, 2, 62, 0.9)',
              color: '#FFFFFF',
              padding: '6px 14px',
              borderRadius: 4,
              fontSize: 17,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              boxShadow: '0 4px 12px rgba(0,0,0,0.28)',
              zIndex: 12,
            }}
          >
            {activeMode === 'pan'
              ? `Crop Geser: ${position.x}, ${position.y}`
              : activeMode === 'zoom'
                ? `Zoom Foto: ${Math.round(position.scale * 100)}%`
                : activeMode === 'height'
                  ? `Tinggi Crop: ${effectiveHeight}px`
                  : `Geser foto dalam crop · ${Math.round(position.scale * 100)}%`}
          </div>

          {/* Bottom-Center Handle: Resize Crop Frame Height */}
          <div
            onPointerDown={(e) => startInteraction('height', e)}
            title="Tarik atas/bawah untuk ubah tinggi kotak crop"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: -10,
              transform: 'translateX(-50%)',
              width: 84,
              height: 20,
              borderRadius: 999,
              backgroundColor: '#0B023E',
              border: '3px solid #FFFFFF',
              cursor: 'ns-resize',
              boxShadow: '0 4px 10px rgba(0,0,0,0.35)',
              zIndex: 14,
              touchAction: 'none',
            }}
          />

          {/* Bottom-Right Handle: Zoom / Resize Photo Inside Crop */}
          <div
            onPointerDown={(e) => startInteraction('zoom', e)}
            title="Tarik untuk zoom/resize foto di dalam crop"
            style={{
              position: 'absolute',
              right: -12,
              bottom: -12,
              width: 34,
              height: 34,
              borderRadius: 6,
              backgroundColor: '#DF0B2B',
              border: '3px solid #FFFFFF',
              cursor: 'nwse-resize',
              boxShadow: '0 4px 10px rgba(0,0,0,0.35)',
              zIndex: 15,
              touchAction: 'none',
            }}
          />
        </>
      ) : null}
    </div>
  );
};

const ImageFrame: React.FC<{
  assetRef?: string;
  height: number;
  borderRadius?: number;
  placeholderBg?: string;
  placeholderText?: string;
  placeholderColor?: string;
  imageQuality: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
  interactive?: boolean;
  canvasScale?: number;
  imagePosition?: SlideImagePosition;
  layerZ?: number;
  imageLayerStyle?: SlideImageLayerStyle;
  onImagePositionChange?: (pos: SlideImagePosition, commit: boolean) => void;
}> = ({
  assetRef,
  height,
  borderRadius = 4,
  placeholderBg = '#F2F2F2',
  placeholderText = 'Unggah foto melalui panel editor',
  placeholderColor = '#52525B',
  imageQuality,
  assetOverrides,
  interactive = false,
  canvasScale = 1,
  imagePosition,
  layerZ = 30,
  imageLayerStyle,
  onImagePositionChange,
}) => {
  const resolvedUrl = useAssetUrl(assetRef, imageQuality, assetOverrides);

  if (resolvedUrl) {
    const mode = imagePosition?.mode ?? 'crop';
    const pos: SlideImagePosition = {
      mode,
      x: imagePosition?.x ?? 0,
      y: imagePosition?.y ?? 0,
      scale: imagePosition?.scale ?? 1,
      frameHeight: imagePosition?.frameHeight,
      layer: imagePosition?.layer ?? 'front',
    };
    const effectiveRadius =
      imageLayerStyle?.borderRadius !== undefined ? imageLayerStyle.borderRadius : borderRadius;
    const effectiveShadow =
      imageLayerStyle?.shadow === 'strong'
        ? '0 22px 44px rgba(0, 0, 0, 0.42)'
        : imageLayerStyle?.shadow === 'soft'
          ? '0 12px 26px rgba(0, 0, 0, 0.22)'
          : 'none';

    if (mode === 'crop') {
      return (
        <InteractiveCropImageBox
          resolvedUrl={resolvedUrl}
          defaultHeight={height}
          borderRadius={effectiveRadius}
          boxShadow={effectiveShadow}
          opacity={imageLayerStyle?.opacity ?? 1}
          layerZ={layerZ}
          interactive={interactive}
          canvasScale={canvasScale}
          position={pos}
          onChange={onImagePositionChange}
        />
      );
    }

    return (
      <FreeFlowImageLayer
        interactive={interactive}
        canvasScale={canvasScale}
        position={pos}
        layerZ={layerZ}
        imageLayerStyle={imageLayerStyle}
        onChange={onImagePositionChange}
        origin="center center"
      >
        <div
          style={{
            width: '100%',
            height: pos.frameHeight ?? height,
            borderRadius: effectiveRadius,
            boxShadow: effectiveShadow,
            overflow: 'hidden',
            backgroundColor: 'transparent',
            flexShrink: 0,
          }}
        >
          <img
            src={resolvedUrl}
            alt=""
            draggable={false}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </div>
      </FreeFlowImageLayer>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height,
        borderRadius,
        backgroundColor: placeholderBg,
        border: '1.5px dashed rgba(11,2,62,0.2)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        color: placeholderColor,
        flexShrink: 0,
      }}
    >
      <ImageIcon size={36} strokeWidth={1.6} />
      <span style={{ fontSize: 18, fontWeight: 500 }}>{placeholderText}</span>
    </div>
  );
};

const CutoutPngPortrait: React.FC<{
  assetRef?: string;
  height: number;
  scale?: number;
  isDark: boolean;
  align?: 'center' | 'right';
  imageQuality: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
  interactive?: boolean;
  canvasScale?: number;
  imagePosition?: SlideImagePosition;
  layerZ?: number;
  imageLayerStyle?: SlideImageLayerStyle;
  onImagePositionChange?: (pos: SlideImagePosition, commit: boolean) => void;
}> = ({
  assetRef,
  height,
  scale = 1,
  isDark,
  align = 'center',
  imageQuality,
  assetOverrides,
  interactive = false,
  canvasScale = 1,
  imagePosition,
  layerZ = 30,
  imageLayerStyle,
  onImagePositionChange,
}) => {
  const resolvedUrl = useAssetUrl(assetRef, imageQuality, assetOverrides);

  if (resolvedUrl) {
    const mode = imagePosition?.mode ?? 'free';
    const pos: SlideImagePosition = {
      mode,
      x: imagePosition?.x ?? 0,
      y: imagePosition?.y ?? 0,
      scale: imagePosition?.scale ?? scale,
      frameHeight: imagePosition?.frameHeight,
      layer: imagePosition?.layer ?? 'front',
    };
    const dropShadow =
      imageLayerStyle?.shadow === 'none'
        ? 'none'
        : imageLayerStyle?.shadow === 'strong'
          ? 'drop-shadow(0 24px 36px rgba(0, 0, 0, 0.55))'
          : 'drop-shadow(0 18px 28px rgba(0, 0, 0, 0.34))';
    const radius = imageLayerStyle?.borderRadius ?? 0;

    if (mode === 'crop') {
      return (
        <InteractiveCropImageBox
          resolvedUrl={resolvedUrl}
          defaultHeight={height}
          borderRadius={radius || 6}
          boxShadow={
            imageLayerStyle?.shadow === 'strong'
              ? '0 22px 44px rgba(0, 0, 0, 0.42)'
              : imageLayerStyle?.shadow === 'soft'
                ? '0 12px 26px rgba(0, 0, 0, 0.22)'
                : 'none'
          }
          opacity={imageLayerStyle?.opacity ?? 1}
          layerZ={layerZ}
          interactive={interactive}
          canvasScale={canvasScale}
          position={pos}
          onChange={onImagePositionChange}
        />
      );
    }

    return (
      <FreeFlowImageLayer
        interactive={interactive}
        canvasScale={canvasScale}
        position={pos}
        layerZ={layerZ}
        imageLayerStyle={imageLayerStyle}
        onChange={onImagePositionChange}
        origin={align === 'right' ? 'bottom right' : 'bottom center'}
      >
        <div
          style={{
            width: '100%',
            height,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: align === 'right' ? 'flex-end' : 'center',
          }}
        >
          <img
            src={resolvedUrl}
            alt=""
            draggable={false}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              borderRadius: radius,
              objectFit: 'contain',
              objectPosition: align === 'right' ? 'bottom right' : 'bottom center',
              filter: dropShadow,
              display: 'block',
            }}
          />
        </div>
      </FreeFlowImageLayer>
    );
  }

  // Clean PNG silhouette guide showing exact overlapping cutout area before upload
  return (
    <div
      style={{
        width: align === 'right' ? '88%' : '76%',
        height,
        marginLeft: align === 'right' ? 'auto' : 'auto',
        marginRight: align === 'right' ? 0 : 'auto',
        borderRadius: 8,
        border: `2px dashed ${isDark ? 'rgba(255,255,255,0.42)' : 'rgba(11,2,62,0.3)'}`,
        backgroundColor: isDark ? 'rgba(11,2,62,0.52)' : 'rgba(255,255,255,0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        color: isDark ? 'rgba(255,255,255,0.82)' : '#0B023E',
        textAlign: 'center',
        padding: '0 32px',
      }}
    >
      <svg width="84" height="84" viewBox="0 0 84 84" fill="none" opacity="0.72">
        <circle cx="42" cy="28" r="15" stroke="currentColor" strokeWidth="3" />
        <path
          d="M16 74C18 56 28 48 42 48C56 48 66 56 68 74"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <div style={{ fontSize: 21, fontWeight: 700 }}>Area Foto PNG Cutout (Overlap Teks)</div>
      <div style={{ fontSize: 16, opacity: 0.78, maxWidth: 420 }}>
        Unggah foto PNG tanpa background di panel kanan agar subjek tampil menimpa teks di belakangnya
      </div>
    </div>
  );
};

const UbsiBrandBar: React.FC<{ navy: string; red: string; charcoal: string }> = ({
  navy,
  red,
  charcoal,
}) => (
  <div style={{ display: 'flex', width: '100%', height: 8, overflow: 'hidden', flexShrink: 0 }}>
    <div style={{ flex: 5, backgroundColor: navy }} />
    <div style={{ flex: 3, backgroundColor: red }} />
    <div style={{ flex: 2, backgroundColor: charcoal }} />
    <div style={{ flex: 1, backgroundColor: '#D4D4D8' }} />
  </div>
);

function parseLines(body: string): { lines: string[]; isList: boolean } {
  const lines = body
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const isList = lines.some((l) => /^([-•*]|\d+\.)\s+/.test(l));
  return {
    lines: lines.map((l) => l.replace(/^([-•*]|\d+\.)\s+/, '')),
    isList,
  };
}

export const SlideCanvas: React.FC<SlideCanvasProps> = React.memo(
  ({
    template,
    slide,
    slideIndex,
    totalSlides,
    brand,
    imageQuality = 'thumbnail',
    assetOverrides,
    interactive = false,
    canvasScale = 1,
    onImagePositionChange,
  }) => {
    const layoutDef: SlideLayoutDefinition =
      template.slideLayouts.find((l) => l.id === slide.layoutId) ?? template.slideLayouts[0];

    const bgPreset: BackgroundPreset =
      template.backgroundPresets.find((b) => b.id === slide.backgroundId) ??
      template.backgroundPresets[0];

    const brandDefaultBg =
      !slide.backgroundOverride && brand.defaultBackgroundId
        ? findBrandBackground(brand, brand.defaultBackgroundId)
        : undefined;

    const bgOverride =
      slide.backgroundOverride ??
      (brandDefaultBg ? brandBackgroundToOverride(brandDefaultBg) : undefined);

    const palette = resolvePalette(bgPreset, brand, bgOverride);
    const visualStyle: VisualStyleVariant = slide.visualStyle ?? 'ubsi-card';
    const bgImageUrl = useAssetUrl(
      bgOverride?.mode === 'image' ? bgOverride.imageAssetRef : null,
      imageQuality,
      assetOverrides
    );

    const patternStyle = getPatternStyle(bgOverride?.pattern, palette.isDark);
    const v = slide.values;
    const { width, height } = template.dimensions;
    const headingScale = template.typography.headingScale || 1;
    const bodyScale = template.typography.bodyScale || 1;
    const lineHeight = template.typography.lineHeight || 1.45;

    const showHeader = template.lockedComponents.includes('brand-header');
    const showFooter = template.lockedComponents.includes('brand-footer');

    // Compute dynamic z-index per layer from slide.layerOrder
    const effectiveLayerOrder: SlideLayerId[] =
      slide.layerOrder && slide.layerOrder.length > 0
        ? slide.layerOrder
        : slide.imagePosition?.layer === 'back'
          ? ['pattern', 'image', 'text', 'header', 'footer']
          : DEFAULT_LAYER_ORDER;

    const getLayerZ = (id: SlideLayerId): number => {
      const idx = effectiveLayerOrder.indexOf(id);
      return idx === -1 ? 20 : (idx + 1) * 10;
    };

    const zPattern = getLayerZ('pattern');
    const zText = getLayerZ('text');
    const zImage = getLayerZ('image');
    const zHeader = getLayerZ('header');
    const zFooter = getLayerZ('footer');

    const imgFreeFlowProps = {
      interactive,
      canvasScale,
      imagePosition: slide.imagePosition,
      layerZ: zImage,
      imageLayerStyle: slide.imageLayerStyle,
      onImagePositionChange,
    };

    // =========================================================================
    // BESPOKE CONTENT-SPECIFIC LAYOUTS (distinct compositions per content type!)
    // =========================================================================
    const renderBespokeLayout = (): React.ReactNode | null => {
      const overlapPx = slide.cutoutOverlapPx ?? 96;
      const cutoutScale = slide.cutoutScale ?? 1;

      if (layoutDef.layout === 'profile-cutout') {
        return (
          <div
            style={{
              flex: 1,
              padding: '28px 64px 20px 64px',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
            }}
          >
            {/* LAYER: Editorial Typography */}
            <div
              style={{
                position: 'relative',
                zIndex: zText,
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                paddingTop: 10,
              }}
            >
              {v.badge ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <span
                    style={{
                      padding: '8px 20px',
                      backgroundColor: palette.red,
                      color: '#FFFFFF',
                      fontFamily: brand.fontHeading,
                      fontSize: 18,
                      fontWeight: 800,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      borderRadius: 3,
                    }}
                  >
                    {v.badge}
                  </span>
                  <div style={{ flex: 1, height: 2, backgroundColor: palette.ruleColor }} />
                </div>
              ) : null}

              <h1
                style={{
                  margin: 0,
                  fontFamily: brand.fontHeading,
                  fontSize: Math.round(78 * headingScale),
                  fontWeight: 800,
                  lineHeight: 1.03,
                  letterSpacing: '-0.035em',
                  color: palette.textColor,
                  maxWidth: 940,
                }}
              >
                {v.headline || 'Nama Profil / Prestasi'}
              </h1>
            </div>

            {/* Graphic Geometric Stage (pattern layer) */}
            <div
              style={{
                position: 'absolute',
                right: 64,
                bottom: 52,
                width: 480,
                height: 410,
                backgroundColor: palette.red,
                opacity: palette.isDark ? 0.92 : 0.14,
                zIndex: zPattern,
                pointerEvents: 'none',
              }}
            />
            <div
              style={{
                position: 'absolute',
                right: 92,
                bottom: 24,
                width: 480,
                height: 360,
                border: `3px solid ${palette.isDark ? 'rgba(255,255,255,0.24)' : 'rgba(11,2,62,0.18)'}`,
                zIndex: zPattern,
                pointerEvents: 'none',
              }}
            />

            {/* LAYER: Transparent PNG Subject */}
            <div
              style={{
                position: 'relative',
                zIndex: zImage,
                marginTop: -overlapPx,
                flex: 1,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                minHeight: 460,
              }}
            >
              <CutoutPngPortrait
                assetRef={v.image}
                height={590}
                scale={cutoutScale}
                isDark={palette.isDark}
                align="right"
                imageQuality={imageQuality}
                assetOverrides={assetOverrides}
                {...imgFreeFlowProps}
              />
            </div>

            {/* LAYER: Foreground Nameplate / Role Card */}
            <div
              style={{
                position: 'absolute',
                left: 64,
                bottom: 26,
                zIndex: zText + 1,
                maxWidth: 540,
                backgroundColor: '#FFFFFF',
                boxShadow: '0 18px 36px rgba(0, 0, 0, 0.28)',
                borderLeft: `10px solid ${palette.red}`,
                padding: '24px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              {v.subtitle ? (
                <p
                  style={{
                    margin: 0,
                    fontFamily: brand.fontBody,
                    fontSize: Math.round(23 * bodyScale),
                    fontWeight: 600,
                    lineHeight: 1.38,
                    color: palette.navy,
                  }}
                >
                  {v.subtitle}
                </p>
              ) : null}

              {v.cta ? (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                    paddingTop: 8,
                    borderTop: '1px solid #E4E4E7',
                    fontFamily: brand.fontHeading,
                    fontSize: 18,
                    fontWeight: 800,
                    color: palette.red,
                    letterSpacing: '0.02em',
                  }}
                >
                  {v.cta}
                </div>
              ) : null}
            </div>
          </div>
        );
      }

      if (layoutDef.layout === 'promo-hero') {
        return (
          <div
            style={{
              flex: 1,
              padding: '30px 64px 24px 64px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Diagonal / Stepped Red & Charcoal Backdrop */}
            <div
              style={{
                position: 'absolute',
                right: -40,
                bottom: 24,
                width: 470,
                height: 540,
                backgroundColor: palette.red,
                zIndex: 1,
                pointerEvents: 'none',
              }}
            />
            <div
              style={{
                position: 'absolute',
                right: 30,
                bottom: 72,
                width: 440,
                height: 480,
                backgroundColor: palette.charcoal,
                opacity: 0.45,
                zIndex: 1,
                pointerEvents: 'none',
              }}
            />

            {/* Left & Top Bold Copy */}
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
                maxWidth: 740,
              }}
            >
              {v.badge ? (
                <span
                  style={{
                    alignSelf: 'flex-start',
                    padding: '9px 22px',
                    backgroundColor: palette.red,
                    color: '#FFFFFF',
                    fontFamily: brand.fontHeading,
                    fontSize: 20,
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                  }}
                >
                  {v.badge}
                </span>
              ) : null}

              <h1
                style={{
                  margin: 0,
                  fontFamily: brand.fontHeading,
                  fontSize: Math.round(72 * headingScale),
                  fontWeight: 800,
                  lineHeight: 1.05,
                  letterSpacing: '-0.03em',
                  color: palette.textColor,
                }}
              >
                {v.headline || 'Promo Resmi Universitas BSI'}
              </h1>
            </div>

            {/* Bottom Asymmetric Split: Info Box Left + Overlapping PNG Right */}
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                display: 'flex',
                alignItems: 'flex-end',
                gap: 24,
                marginTop: -Math.round(overlapPx * 0.45),
                flex: 1,
              }}
            >
              <div
                style={{
                  width: 490,
                  flexShrink: 0,
                  backgroundColor: '#FFFFFF',
                  padding: '28px 30px',
                  boxShadow: '0 18px 36px rgba(0,0,0,0.28)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 18,
                  zIndex: 3,
                }}
              >
                {v.subtitle ? (
                  <p
                    style={{
                      margin: 0,
                      fontFamily: brand.fontBody,
                      fontSize: Math.round(24 * bodyScale),
                      fontWeight: 500,
                      lineHeight: 1.44,
                      color: palette.charcoal,
                    }}
                  >
                    {v.subtitle}
                  </p>
                ) : null}

                {v.cta ? (
                  <div
                    style={{
                      alignSelf: 'flex-start',
                      padding: '14px 26px',
                      backgroundColor: palette.navy,
                      color: '#FFFFFF',
                      fontFamily: brand.fontHeading,
                      fontSize: 20,
                      fontWeight: 800,
                    }}
                  >
                    {v.cta}
                  </div>
                ) : null}
              </div>

              <div
                style={{
                  flex: 1,
                  marginLeft: -48,
                  zIndex: slide.imagePosition?.layer === 'back' ? 1 : 4,
                  display: 'flex',
                  alignItems: 'flex-end',
                }}
              >
                <CutoutPngPortrait
                  assetRef={v.image}
                  height={480}
                  scale={cutoutScale}
                  isDark={true}
                  align="right"
                  imageQuality={imageQuality}
                  assetOverrides={assetOverrides}
                  {...imgFreeFlowProps}
                />
              </div>
            </div>
          </div>
        );
      }

      if (layoutDef.layout === 'announcement-poster') {
        return (
          <div
            style={{
              flex: 1,
              padding: '34px 64px 28px 64px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 26,
            }}
          >
            {/* Full-Width Official Broadcast Top Strip */}
            <div style={{ display: 'flex', alignItems: 'stretch' }}>
              <div
                style={{
                  flex: 1,
                  backgroundColor: palette.red,
                  color: '#FFFFFF',
                  padding: '18px 28px',
                  fontFamily: brand.fontHeading,
                  fontSize: 23,
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {v.badge || 'PENGUMUMAN RESMI'}
              </div>
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  color: palette.navy,
                  padding: '18px 26px',
                  fontFamily: brand.fontHeading,
                  fontSize: 20,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {brand.shortName} • 2026
              </div>
            </div>

            {/* Huge Clear Broadcast Headline */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: brand.fontHeading,
                  fontSize: Math.round(70 * headingScale),
                  fontWeight: 800,
                  lineHeight: 1.08,
                  letterSpacing: '-0.03em',
                  color: palette.textColor,
                }}
              >
                {v.headline || 'Judul Pengumuman / Event Resmi'}
              </h1>

              {v.image ? (
                <ImageFrame
                  assetRef={v.image}
                  height={270}
                  borderRadius={3}
                  imageQuality={imageQuality}
                  assetOverrides={assetOverrides}
                  {...imgFreeFlowProps}
                />
              ) : null}
            </div>

            {/* Crisp White Official Summary & Callout Band */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                boxShadow: palette.isDark ? '0 18px 40px rgba(0,0,0,0.32)' : '0 8px 24px rgba(11,2,62,0.08)',
                border: palette.isDark ? 'none' : '1px solid rgba(11,2,62,0.12)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'stretch' }}>
                <div style={{ width: 14, backgroundColor: palette.red, flexShrink: 0 }} />
                <div style={{ flex: 1, padding: '28px 32px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {v.subtitle ? (
                    <p
                      style={{
                        margin: 0,
                        fontFamily: brand.fontBody,
                        fontSize: Math.round(27 * bodyScale),
                        fontWeight: 500,
                        lineHeight: 1.46,
                        color: palette.charcoal,
                      }}
                    >
                      {v.subtitle}
                    </p>
                  ) : null}

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 14,
                      borderTop: '1px solid #E4E4E7',
                    }}
                  >
                    <span style={{ fontFamily: brand.fontHeading, fontSize: 18, fontWeight: 700, color: palette.navy }}>
                      {brand.institutionName}
                    </span>
                    {v.cta ? (
                      <span
                        style={{
                          padding: '8px 18px',
                          backgroundColor: palette.navy,
                          color: '#FFFFFF',
                          fontFamily: brand.fontHeading,
                          fontSize: 18,
                          fontWeight: 700,
                        }}
                      >
                        {v.cta}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              <UbsiBrandBar navy={palette.navy} red={palette.red} charcoal={palette.charcoal} />
            </div>
          </div>
        );
      }

      if (layoutDef.layout === 'tech-editorial') {
        return (
          <div
            style={{
              flex: 1,
              padding: '34px 64px 28px 64px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 24,
              position: 'relative',
            }}
          >
            {/* Subtle Tech Coordinate Grid Backdrop */}
            <div
              style={{
                position: 'absolute',
                inset: 28,
                backgroundImage: `linear-gradient(to right, ${palette.isDark ? 'rgba(255,255,255,0.05)' : 'rgba(11,2,62,0.05)'} 1px, transparent 1px), linear-gradient(to bottom, ${palette.isDark ? 'rgba(255,255,255,0.05)' : 'rgba(11,2,62,0.05)'} 1px, transparent 1px)`,
                backgroundSize: '48px 48px',
                pointerEvents: 'none',
              }}
            />

            {/* Top Monospace Tech Index Bar */}
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: `1px solid ${palette.ruleColor}`,
                paddingBottom: 16,
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
                <span style={{ width: 12, height: 12, backgroundColor: palette.red, display: 'inline-block' }} />
                <span
                  style={{
                    fontFamily: 'Consolas, "Courier New", monospace',
                    fontSize: 20,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: palette.textColor,
                  }}
                >
                  {v.badge || 'TECH & DIGITAL SERIES'}
                </span>
              </div>
              <span
                style={{
                  fontFamily: 'Consolas, "Courier New", monospace',
                  fontSize: 18,
                  color: palette.mutedColor,
                }}
              >
                [ 01 / {String(totalSlides).padStart(2, '0')} ]
              </span>
            </div>

            {/* Asymmetric Display Headline */}
            <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 22 }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: brand.fontHeading,
                  fontSize: Math.round(68 * headingScale),
                  fontWeight: 800,
                  lineHeight: 1.08,
                  letterSpacing: '-0.03em',
                  color: palette.textColor,
                }}
              >
                {v.headline || 'Inovasi Teknologi & Program Studi'}
              </h1>

              {layoutDef.slots.some((s) => s.key === 'image') ? (
                <ImageFrame
                  assetRef={v.image}
                  height={310}
                  borderRadius={3}
                  placeholderBg={palette.isDark ? 'rgba(255,255,255,0.07)' : '#F2F2F2'}
                  placeholderColor={palette.isDark ? 'rgba(255,255,255,0.65)' : '#52525B'}
                  imageQuality={imageQuality}
                  assetOverrides={assetOverrides}
                  {...imgFreeFlowProps}
                />
              ) : null}
            </div>

            {/* Dark Charcoal / White Tech Footer Panel */}
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                backgroundColor: palette.isDark ? palette.charcoal : '#FFFFFF',
                border: `1px solid ${palette.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(11,2,62,0.14)'}`,
                padding: '26px 30px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {v.subtitle ? (
                <p
                  style={{
                    margin: 0,
                    fontFamily: brand.fontBody,
                    fontSize: Math.round(25 * bodyScale),
                    lineHeight: 1.46,
                    color: palette.isDark ? 'rgba(255,255,255,0.86)' : palette.charcoal,
                  }}
                >
                  {v.subtitle}
                </p>
              ) : null}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <span style={{ width: 28, height: 6, backgroundColor: palette.red }} />
                  <span style={{ width: 14, height: 6, backgroundColor: palette.isDark ? '#FFFFFF' : palette.navy }} />
                  <span style={{ width: 8, height: 6, backgroundColor: '#A1A1AA' }} />
                </div>
                {v.cta ? (
                  <span
                    style={{
                      fontFamily: 'Consolas, "Courier New", monospace',
                      fontSize: 20,
                      fontWeight: 700,
                      color: palette.isDark ? '#FFFFFF' : palette.red,
                    }}
                  >
                    {v.cta}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        );
      }

      return null;
    };

    // =========================================================================
    // STYLE 1 (DEFAULT): UBSI CARD 2026 — Inspired directly by UBSI Guideline 2026
    // Crisp White presentation sheet + Visionary Navy / Progressive Red / Dark Charcoal blocks
    // =========================================================================
    const renderUbsiCardBody = () => {
      const cardShadow = palette.isDark
        ? '0 22px 48px rgba(0, 0, 0, 0.34)'
        : '0 8px 24px rgba(11, 2, 62, 0.08)';
      const cardBorder = palette.isDark ? 'none' : '1px solid rgba(11,2,62,0.12)';

      switch (layoutDef.layout) {
        case 'cover': {
          const hasImageSlot = layoutDef.slots.some((s) => s.key === 'image');
          return (
            <div
              style={{
                flex: 1,
                padding: '34px 58px 28px 58px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 28,
              }}
            >
              {/* Top centered title & Progressive Red kicker just like UBSI 2026 guideline */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 18,
                }}
              >
                {v.badge ? (
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '8px 22px',
                      backgroundColor: palette.red,
                      color: '#FFFFFF',
                      fontFamily: brand.fontHeading,
                      fontSize: 19,
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      borderRadius: 3,
                    }}
                  >
                    {v.badge}
                  </span>
                ) : null}

                <h1
                  style={{
                    margin: 0,
                    fontFamily: brand.fontHeading,
                    fontSize: Math.round(62 * headingScale),
                    fontWeight: 800,
                    lineHeight: 1.12,
                    letterSpacing: '-0.025em',
                    color: palette.textColor,
                    maxWidth: 920,
                  }}
                >
                  {v.headline || 'Judul Utama Universitas BSI'}
                </h1>
              </div>

              {/* Signature White Presentation Sheet */}
              <div
                style={{
                  backgroundColor: palette.cardBg,
                  borderRadius: 4,
                  boxShadow: cardShadow,
                  border: cardBorder,
                  overflow: v.image ? 'visible' : 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ padding: '26px 28px 22px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>
                  {hasImageSlot ? (
                    <ImageFrame
                      assetRef={v.image}
                      height={360}
                      borderRadius={3}
                      placeholderBg="#F2F2F2"
                      imageQuality={imageQuality}
                      assetOverrides={assetOverrides}
                      {...imgFreeFlowProps}
                    />
                  ) : (
                    /* UBSI Signature 3-Color Graphic Block when cover has no image slot */
                    <div style={{ display: 'flex', height: 220, gap: 0 }}>
                      <div
                        style={{
                          flex: 5,
                          backgroundColor: palette.navy,
                          color: '#FFFFFF',
                          padding: '28px 30px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span style={{ fontSize: 15, fontWeight: 600, opacity: 0.72, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                          {brand.shortName} • OFFICIAL
                        </span>
                        <span style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.28 }}>
                          {v.subtitle || 'Informasi resmi civitas akademika Universitas BSI.'}
                        </span>
                      </div>
                      <div style={{ flex: 3, display: 'flex', flexDirection: 'column' }}>
                        <div
                          style={{
                            flex: 1,
                            backgroundColor: palette.red,
                            color: '#FFFFFF',
                            padding: '20px 22px',
                            display: 'flex',
                            alignItems: 'flex-end',
                            fontSize: 18,
                            fontWeight: 700,
                          }}
                        >
                          {v.cta || 'Slide 01'}
                        </div>
                        <div
                          style={{
                            height: 68,
                            backgroundColor: palette.charcoal,
                            color: '#FFFFFF',
                            padding: '0 22px',
                            display: 'flex',
                            alignItems: 'center',
                            fontSize: 15,
                            fontWeight: 600,
                            opacity: 0.95,
                          }}
                        >
                          {brand.tagline}
                        </div>
                      </div>
                    </div>
                  )}

                  {hasImageSlot && v.subtitle ? (
                    <p
                      style={{
                        margin: 0,
                        fontFamily: brand.fontBody,
                        fontSize: Math.round(25 * bodyScale),
                        fontWeight: 500,
                        lineHeight: 1.45,
                        color: palette.cardMuted,
                      }}
                    >
                      {v.subtitle}
                    </p>
                  ) : null}

                  {/* Clean sheet bottom metadata line like reference image */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 14,
                      borderTop: '1px solid #E4E4E7',
                      fontFamily: brand.fontBody,
                      fontSize: 17,
                    }}
                  >
                    <span style={{ fontWeight: 700, color: palette.navy }}>
                      {brand.institutionName}
                    </span>
                    <span style={{ fontWeight: 600, color: palette.red }}>
                      {v.cta || `Slide 01 / ${String(totalSlides).padStart(2, '0')}`}
                    </span>
                  </div>
                </div>
                <UbsiBrandBar navy={palette.navy} red={palette.red} charcoal={palette.charcoal} />
              </div>
            </div>
          );
        }

        case 'content-list': {
          const { lines, isList } = parseLines(
            v.body || 'Tuliskan poin pembahasan utama di sini.'
          );
          return (
            <div
              style={{
                flex: 1,
                padding: '30px 58px 26px 58px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 24,
              }}
            >
              {/* Slide Title Band */}
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {v.badge ? (
                    <span
                      style={{
                        alignSelf: 'flex-start',
                        padding: '6px 16px',
                        backgroundColor: palette.red,
                        color: '#FFFFFF',
                        fontFamily: brand.fontHeading,
                        fontSize: 17,
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        borderRadius: 3,
                      }}
                    >
                      {v.badge}
                    </span>
                  ) : null}
                  <h2
                    style={{
                      margin: 0,
                      fontFamily: brand.fontHeading,
                      fontSize: Math.round(52 * headingScale),
                      fontWeight: 800,
                      lineHeight: 1.14,
                      letterSpacing: '-0.025em',
                      color: palette.textColor,
                    }}
                  >
                    {v.headline || 'Judul Pembahasan'}
                  </h2>
                </div>

                {v.numbering ? (
                  <div
                    style={{
                      minWidth: 84,
                      height: 84,
                      backgroundColor: palette.red,
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: brand.fontHeading,
                      fontSize: 40,
                      fontWeight: 800,
                      borderRadius: 4,
                      flexShrink: 0,
                    }}
                  >
                    {v.numbering}
                  </div>
                ) : null}
              </div>

              {/* White Presentation Card with UBSI Structured Rows */}
              <div
                style={{
                  backgroundColor: palette.cardBg,
                  borderRadius: 4,
                  boxShadow: cardShadow,
                  border: cardBorder,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ padding: '32px 34px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {isList ? (
                    lines.map((line, i) => (
                      <div
                        key={i}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 20,
                          padding: '20px 22px',
                          backgroundColor: i % 2 === 0 ? '#F2F2F2' : '#FAFAFA',
                          borderLeft: `5px solid ${i === 0 ? palette.red : palette.navy}`,
                        }}
                      >
                        <span
                          style={{
                            minWidth: 38,
                            height: 38,
                            backgroundColor: i === 0 ? palette.red : palette.navy,
                            color: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontFamily: brand.fontHeading,
                            fontSize: 18,
                            fontWeight: 800,
                            borderRadius: 3,
                            flexShrink: 0,
                            marginTop: 2,
                          }}
                        >
                          {String(i + 1).padStart(2, '0')}
                        </span>
                        <span
                          style={{
                            fontFamily: brand.fontBody,
                            fontSize: Math.round(26 * bodyScale),
                            fontWeight: 500,
                            lineHeight: 1.42,
                            color: palette.charcoal,
                          }}
                        >
                          {line}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p
                      style={{
                        margin: 0,
                        fontFamily: brand.fontBody,
                        fontSize: Math.round(28 * bodyScale),
                        lineHeight,
                        color: palette.charcoal,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {v.body}
                    </p>
                  )}

                  {v.note ? (
                    <div
                      style={{
                        marginTop: 6,
                        padding: '18px 22px',
                        backgroundColor: palette.charcoal,
                        color: '#FFFFFF',
                        fontFamily: brand.fontBody,
                        fontSize: 21,
                        fontWeight: 500,
                        lineHeight: 1.4,
                        borderRadius: 3,
                      }}
                    >
                      {v.note}
                    </div>
                  ) : null}
                </div>
                <UbsiBrandBar navy={palette.navy} red={palette.red} charcoal={palette.charcoal} />
              </div>
            </div>
          );
        }

        case 'split-image':
          return (
            <div
              style={{
                flex: 1,
                padding: '28px 58px 24px 58px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  backgroundColor: palette.cardBg,
                  borderRadius: 4,
                  boxShadow: cardShadow,
                  border: cardBorder,
                  overflow: v.image ? 'visible' : 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ padding: '24px 24px 0 24px' }}>
                  <ImageFrame
                    assetRef={v.image}
                    height={460}
                    borderRadius={3}
                    placeholderBg="#F2F2F2"
                    imageQuality={imageQuality}
                    assetOverrides={assetOverrides}
                    {...imgFreeFlowProps}
                  />
                </div>

                <div style={{ padding: '26px 32px 30px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {v.numbering ? (
                      <span
                        style={{
                          padding: '5px 12px',
                          backgroundColor: palette.navy,
                          color: '#FFFFFF',
                          fontFamily: brand.fontHeading,
                          fontSize: 18,
                          fontWeight: 800,
                          borderRadius: 3,
                        }}
                      >
                        {v.numbering}
                      </span>
                    ) : null}
                    {v.badge ? (
                      <span
                        style={{
                          padding: '5px 14px',
                          backgroundColor: palette.red,
                          color: '#FFFFFF',
                          fontFamily: brand.fontHeading,
                          fontSize: 16,
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          borderRadius: 3,
                        }}
                      >
                        {v.badge}
                      </span>
                    ) : null}
                  </div>

                  <h2
                    style={{
                      margin: 0,
                      fontFamily: brand.fontHeading,
                      fontSize: Math.round(44 * headingScale),
                      fontWeight: 800,
                      lineHeight: 1.16,
                      letterSpacing: '-0.02em',
                      color: palette.navy,
                    }}
                  >
                    {v.headline || 'Judul Visual'}
                  </h2>

                  {v.body ? (
                    <p
                      style={{
                        margin: 0,
                        fontFamily: brand.fontBody,
                        fontSize: Math.round(25 * bodyScale),
                        lineHeight,
                        color: palette.charcoal,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {v.body}
                    </p>
                  ) : null}
                </div>
                <UbsiBrandBar navy={palette.navy} red={palette.red} charcoal={palette.charcoal} />
              </div>
            </div>
          );

        case 'info-card': {
          const { lines, isList } = parseLines(
            v.body || 'Rincian informasi atau ketentuan utama.'
          );
          return (
            <div
              style={{
                flex: 1,
                padding: '28px 58px 24px 58px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 20,
              }}
            >
              {/* Signature UBSI 2026 White Presentation Card with Navy / Red / Charcoal Color Blocks */}
              <div
                style={{
                  backgroundColor: palette.cardBg,
                  borderRadius: 4,
                  boxShadow: cardShadow,
                  border: cardBorder,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ padding: '32px 34px 24px 34px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {v.badge ? (
                    <span
                      style={{
                        alignSelf: 'flex-start',
                        padding: '6px 14px',
                        backgroundColor: palette.red,
                        color: '#FFFFFF',
                        fontFamily: brand.fontHeading,
                        fontSize: 16,
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        borderRadius: 3,
                      }}
                    >
                      {v.badge}
                    </span>
                  ) : null}

                  <h2
                    style={{
                      margin: 0,
                      fontFamily: brand.fontHeading,
                      fontSize: Math.round(48 * headingScale),
                      fontWeight: 800,
                      lineHeight: 1.15,
                      letterSpacing: '-0.025em',
                      color: palette.navy,
                    }}
                  >
                    {v.headline || 'Informasi Penting Kampus'}
                  </h2>
                </div>

                {/* Color Block Strip (Directly echoing the Palet Warna block architecture!) */}
                {v.meta1 || v.meta2 ? (
                  <div style={{ display: 'flex', padding: '0 34px' }}>
                    {v.meta1 ? (
                      <div
                        style={{
                          flex: 1,
                          backgroundColor: palette.red,
                          color: '#FFFFFF',
                          padding: '22px 24px',
                        }}
                      >
                        <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', opacity: 0.85, marginBottom: 6 }}>
                          Waktu / Periode
                        </div>
                        <div style={{ fontFamily: brand.fontHeading, fontSize: 24, fontWeight: 700 }}>
                          {v.meta1}
                        </div>
                      </div>
                    ) : null}
                    {v.meta2 ? (
                      <div
                        style={{
                          flex: 1,
                          backgroundColor: palette.charcoal,
                          color: '#FFFFFF',
                          padding: '22px 24px',
                        }}
                      >
                        <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', opacity: 0.78, marginBottom: 6 }}>
                          Lokasi / Kanal
                        </div>
                        <div style={{ fontFamily: brand.fontHeading, fontSize: 24, fontWeight: 700 }}>
                          {v.meta2}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div style={{ padding: '24px 34px 30px 34px' }}>
                  <div style={{ backgroundColor: '#F2F2F2', padding: '24px 26px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {isList ? (
                      lines.map((line, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                          <span
                            style={{
                              width: 10,
                              height: 10,
                              backgroundColor: palette.red,
                              marginTop: 12,
                              flexShrink: 0,
                            }}
                          />
                          <span
                            style={{
                              fontFamily: brand.fontBody,
                              fontSize: Math.round(25 * bodyScale),
                              lineHeight: 1.44,
                              color: palette.charcoal,
                              fontWeight: 500,
                            }}
                          >
                            {line}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p
                        style={{
                          margin: 0,
                          fontFamily: brand.fontBody,
                          fontSize: Math.round(26 * bodyScale),
                          lineHeight,
                          color: palette.charcoal,
                          whiteSpace: 'pre-line',
                        }}
                      >
                        {v.body}
                      </p>
                    )}
                  </div>
                </div>
                <UbsiBrandBar navy={palette.navy} red={palette.red} charcoal={palette.charcoal} />
              </div>
            </div>
          );
        }

        case 'quote-highlight':
          return (
            <div
              style={{
                flex: 1,
                padding: '32px 58px 26px 58px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  backgroundColor: palette.cardBg,
                  borderRadius: 4,
                  boxShadow: cardShadow,
                  border: cardBorder,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ display: 'flex', flex: 1 }}>
                  <div style={{ width: 14, backgroundColor: palette.red, flexShrink: 0 }} />
                  <div style={{ flex: 1, padding: '44px 44px 36px 44px', display: 'flex', flexDirection: 'column', gap: 24 }}>
                    {v.badge ? (
                      <span
                        style={{
                          alignSelf: 'flex-start',
                          padding: '6px 14px',
                          backgroundColor: palette.navy,
                          color: '#FFFFFF',
                          fontFamily: brand.fontHeading,
                          fontSize: 16,
                          fontWeight: 700,
                          letterSpacing: '0.09em',
                          textTransform: 'uppercase',
                          borderRadius: 3,
                        }}
                      >
                        {v.badge}
                      </span>
                    ) : null}

                    <h2
                      style={{
                        margin: 0,
                        fontFamily: brand.fontHeading,
                        fontSize: Math.round(46 * headingScale),
                        fontWeight: 800,
                        lineHeight: 1.24,
                        letterSpacing: '-0.02em',
                        color: palette.navy,
                      }}
                    >
                      “{v.headline || 'Kutipan inspiratif atau sorotan prestasi'}”
                    </h2>

                    {v.body ? (
                      <p
                        style={{
                          margin: 0,
                          fontFamily: brand.fontBody,
                          fontSize: Math.round(25 * bodyScale),
                          lineHeight,
                          color: palette.charcoal,
                          whiteSpace: 'pre-line',
                        }}
                      >
                        {v.body}
                      </p>
                    ) : null}
                  </div>
                </div>

                {v.author || v.role ? (
                  <div
                    style={{
                      backgroundColor: palette.charcoal,
                      color: '#FFFFFF',
                      padding: '24px 44px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 20,
                    }}
                  >
                    {layoutDef.slots.some((s) => s.key === 'image') ? (
                      <div style={{ width: 78, flexShrink: 0 }}>
                        <ImageFrame
                          assetRef={v.image}
                          height={78}
                          borderRadius={4}
                          placeholderBg="rgba(255,255,255,0.12)"
                          placeholderColor="rgba(255,255,255,0.65)"
                          placeholderText="Foto"
                          imageQuality={imageQuality}
                          assetOverrides={assetOverrides}
                          {...imgFreeFlowProps}
                        />
                      </div>
                    ) : null}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {v.author ? (
                        <span style={{ fontFamily: brand.fontHeading, fontSize: 25, fontWeight: 700 }}>
                          {v.author}
                        </span>
                      ) : null}
                      {v.role ? (
                        <span style={{ fontFamily: brand.fontBody, fontSize: 19, opacity: 0.78 }}>
                          {v.role}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          );

        case 'cta-closing':
          return (
            <div
              style={{
                flex: 1,
                padding: '34px 58px 28px 58px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  backgroundColor: palette.cardBg,
                  borderRadius: 4,
                  boxShadow: cardShadow,
                  border: cardBorder,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ height: 12, backgroundColor: palette.red }} />
                <div
                  style={{
                    padding: '58px 54px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    gap: 24,
                  }}
                >
                  {v.badge ? (
                    <span
                      style={{
                        padding: '8px 20px',
                        backgroundColor: '#F2F2F2',
                        color: palette.navy,
                        fontFamily: brand.fontHeading,
                        fontSize: 18,
                        fontWeight: 800,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        borderRadius: 3,
                      }}
                    >
                      {v.badge}
                    </span>
                  ) : null}

                  <h2
                    style={{
                      margin: 0,
                      fontFamily: brand.fontHeading,
                      fontSize: Math.round(58 * headingScale),
                      fontWeight: 800,
                      lineHeight: 1.14,
                      letterSpacing: '-0.025em',
                      color: palette.navy,
                      maxWidth: 820,
                    }}
                  >
                    {v.headline || 'Siap Melangkah Bersama Universitas BSI?'}
                  </h2>

                  {v.body ? (
                    <p
                      style={{
                        margin: 0,
                        fontFamily: brand.fontBody,
                        fontSize: Math.round(26 * bodyScale),
                        lineHeight: 1.5,
                        color: palette.charcoal,
                        maxWidth: 740,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {v.body}
                    </p>
                  ) : null}

                  {v.cta ? (
                    <div
                      style={{
                        marginTop: 10,
                        padding: '20px 44px',
                        backgroundColor: palette.red,
                        color: '#FFFFFF',
                        fontFamily: brand.fontHeading,
                        fontSize: 25,
                        fontWeight: 800,
                        letterSpacing: '0.01em',
                        borderRadius: 4,
                      }}
                    >
                      {v.cta}
                    </div>
                  ) : null}
                </div>
                <UbsiBrandBar navy={palette.navy} red={palette.red} charcoal={palette.charcoal} />
              </div>
            </div>
          );
      }
    };

    // =========================================================================
    // STYLE 2: BOLD POSTER — Direct high-impact Inter display directly on BG/Photo
    // =========================================================================
    const renderBoldPosterBody = () => {
      const { lines, isList } = parseLines(v.body || v.subtitle || '');
      const hasImage = layoutDef.slots.some((s) => s.key === 'image') && Boolean(v.image);
      return (
        <div
          style={{
            flex: 1,
            padding: '44px 72px 34px 72px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 28,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {v.numbering ? (
              <span
                style={{
                  padding: '8px 18px',
                  backgroundColor: palette.red,
                  color: '#FFFFFF',
                  fontFamily: brand.fontHeading,
                  fontSize: 26,
                  fontWeight: 800,
                }}
              >
                {v.numbering}
              </span>
            ) : null}
            {v.badge ? (
              <span
                style={{
                  padding: '8px 20px',
                  backgroundColor: palette.isDark ? '#FFFFFF' : palette.navy,
                  color: palette.isDark ? palette.navy : '#FFFFFF',
                  fontFamily: brand.fontHeading,
                  fontSize: 19,
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                }}
              >
                {v.badge}
              </span>
            ) : null}
          </div>

          <h1
            style={{
              margin: 0,
              fontFamily: brand.fontHeading,
              fontSize: Math.round(74 * headingScale),
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: '-0.03em',
              color: palette.textColor,
            }}
          >
            {v.headline || 'Judul Poster UBSI'}
          </h1>

          {hasImage ? (
            <ImageFrame
              assetRef={v.image}
              height={340}
              borderRadius={4}
              imageQuality={imageQuality}
              assetOverrides={assetOverrides}
              {...imgFreeFlowProps}
            />
          ) : null}

          {v.meta1 || v.meta2 ? (
            <div style={{ display: 'flex', gap: 16 }}>
              {v.meta1 ? (
                <div style={{ flex: 1, padding: '16px 20px', backgroundColor: palette.red, color: '#FFFFFF', fontSize: 22, fontWeight: 700 }}>
                  {v.meta1}
                </div>
              ) : null}
              {v.meta2 ? (
                <div style={{ flex: 1, padding: '16px 20px', backgroundColor: palette.charcoal, color: '#FFFFFF', fontSize: 22, fontWeight: 700 }}>
                  {v.meta2}
                </div>
              ) : null}
            </div>
          ) : null}

          {isList ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {lines.map((line, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 16, fontFamily: brand.fontBody, fontSize: 28, fontWeight: 500, color: palette.textColor }}>
                  <span style={{ color: palette.accentColor, fontWeight: 800 }}>—</span>
                  <span>{line}</span>
                </div>
              ))}
            </div>
          ) : v.body || v.subtitle ? (
            <p
              style={{
                margin: 0,
                fontFamily: brand.fontBody,
                fontSize: Math.round(30 * bodyScale),
                lineHeight: 1.45,
                color: palette.mutedColor,
                whiteSpace: 'pre-line',
              }}
            >
              {v.body || v.subtitle}
            </p>
          ) : null}

          {v.cta ? (
            <div style={{ paddingTop: 6 }}>
              <span
                style={{
                  display: 'inline-block',
                  padding: '18px 34px',
                  backgroundColor: palette.red,
                  color: '#FFFFFF',
                  fontFamily: brand.fontHeading,
                  fontSize: 24,
                  fontWeight: 800,
                }}
              >
                {v.cta}
              </span>
            </div>
          ) : null}
        </div>
      );
    };

    // =========================================================================
    // STYLE 3: CLEAN EDITORIAL — Minimalist open typography with crisp hairlines
    // =========================================================================
    const renderEditorialBody = () => {
      const { lines, isList } = parseLines(v.body || v.subtitle || '');
      const hasImageSlot = layoutDef.slots.some((s) => s.key === 'image');
      return (
        <div
          style={{
            flex: 1,
            padding: '42px 72px 32px 72px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 26,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            {v.badge ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
                <span style={{ width: 26, height: 3, backgroundColor: palette.accentColor }} />
                <span
                  style={{
                    fontFamily: brand.fontHeading,
                    fontSize: 19,
                    fontWeight: 700,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: palette.textColor,
                  }}
                >
                  {v.badge}
                </span>
              </div>
            ) : <span />}
            {v.numbering ? (
              <span style={{ fontFamily: 'Consolas, monospace', fontSize: 36, fontWeight: 800, color: palette.accentColor }}>
                {v.numbering}
              </span>
            ) : null}
          </div>

          <h2
            style={{
              margin: 0,
              fontFamily: brand.fontHeading,
              fontSize: Math.round(60 * headingScale),
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '-0.025em',
              color: palette.textColor,
            }}
          >
            {v.headline || 'Judul Editorial'}
          </h2>

          {hasImageSlot && v.image ? (
            <ImageFrame
              assetRef={v.image}
              height={360}
              borderRadius={4}
              imageQuality={imageQuality}
              assetOverrides={assetOverrides}
              {...imgFreeFlowProps}
            />
          ) : null}

          {isList ? (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {lines.map((line, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 20,
                    padding: '18px 0',
                    borderTop: i === 0 ? `1px solid ${palette.ruleColor}` : 'none',
                    borderBottom: `1px solid ${palette.ruleColor}`,
                    fontFamily: brand.fontBody,
                    fontSize: 28,
                    lineHeight: 1.45,
                    color: palette.textColor,
                  }}
                >
                  <span style={{ fontFamily: 'Consolas, monospace', fontSize: 20, fontWeight: 700, color: palette.accentColor, marginTop: 6 }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span>{line}</span>
                </div>
              ))}
            </div>
          ) : v.body || v.subtitle ? (
            <p
              style={{
                margin: 0,
                fontFamily: brand.fontBody,
                fontSize: Math.round(28 * bodyScale),
                lineHeight,
                color: palette.mutedColor,
                whiteSpace: 'pre-line',
              }}
            >
              {v.body || v.subtitle}
            </p>
          ) : null}

          {v.note ? (
            <div style={{ paddingLeft: 20, borderLeft: `4px solid ${palette.accentColor}`, fontSize: 23, color: palette.mutedColor }}>
              {v.note}
            </div>
          ) : null}

          {v.cta ? (
            <div style={{ paddingTop: 6 }}>
              <span style={{ fontFamily: brand.fontHeading, fontSize: 23, fontWeight: 700, color: palette.textColor, borderBottom: `3px solid ${palette.accentColor}`, paddingBottom: 6 }}>
                {v.cta}
              </span>
            </div>
          ) : null}
        </div>
      );
    };

    return (
      <div
        style={{
          width,
          height,
          backgroundColor: palette.backgroundColor,
          backgroundImage: palette.backgroundGradient,
          color: palette.textColor,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          isolation: 'isolate',
          overflow: 'hidden',
          boxSizing: 'border-box',
          userSelect: 'none',
        }}
      >
        {/* Background Photo Layer (Base zIndex 0) */}
        {bgOverride?.mode === 'image' && bgImageUrl ? (
          <>
            <img
              src={bgImageUrl}
              alt=""
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                pointerEvents: 'none',
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 0,
                backgroundColor: bgOverride.overlayColor ?? '#0B023E',
                opacity: bgOverride.overlayOpacity ?? 0.62,
                pointerEvents: 'none',
              }}
            />
          </>
        ) : null}

        {/* Subtle Pattern Layer */}
        {patternStyle ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: zPattern,
              pointerEvents: 'none',
              ...patternStyle,
            }}
          />
        ) : null}

        {bgOverride?.pattern === 'corner-frame' ? (
          <div
            style={{
              position: 'absolute',
              inset: 22,
              zIndex: zPattern,
              border: `1px solid ${palette.ruleColor}`,
              pointerEvents: 'none',
            }}
          />
        ) : null}

        {/* Foreground Content (No zIndex trap so Header, Text, Image, Pattern & Footer stack freely!) */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            height: '100%',
          }}
        >
          {showHeader ? (
            <div style={{ position: 'relative', zIndex: zHeader, flexShrink: 0 }}>
              <LockedBrandHeader
                brand={brand}
                isDarkBackground={palette.isDark}
                slideIndex={slideIndex}
                totalSlides={totalSlides}
                imageQuality={imageQuality}
                assetOverrides={assetOverrides}
              />
            </div>
          ) : null}

          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              minHeight: 0,
            }}
          >
            {renderBespokeLayout() ??
              (visualStyle === 'bold-poster'
                ? renderBoldPosterBody()
                : visualStyle === 'editorial'
                  ? renderEditorialBody()
                  : renderUbsiCardBody())}
          </div>

          {showFooter ? (
            <div style={{ position: 'relative', zIndex: zFooter, flexShrink: 0 }}>
              <LockedBrandFooter
                brand={brand}
                isDarkBackground={palette.isDark}
                slideIndex={slideIndex}
                totalSlides={totalSlides}
                imageQuality={imageQuality}
                assetOverrides={assetOverrides}
                footerOverride={slide.footerOverride}
              />
            </div>
          ) : null}
        </div>
      </div>
    );
  }
);

SlideCanvas.displayName = 'SlideCanvas';
