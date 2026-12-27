import React, { useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import type { SlideImageLayerStyle, SlideImagePosition } from '@/types/studio';

/**
 * Lightweight native pointer-event wrapper enabling free-flow dragging & corner resizing
 * directly on the active 1080x1350 preview canvas with 1:1 export parity.
 */
export const FreeFlowImageLayer: React.FC<{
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

  const zIndex = activeMode ? 90 : layerZ;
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
 * Canva/Photoshop-style Interactive Crop Box:
 * - Dragging pans photo inside crop with full uncropped ghost overflow at 36% opacity + 3x3 grid
 * - Bottom-right red handle zooms photo inside crop
 * - Bottom-center pill handle resizes crop frame height
 * - Exports cleanly at 1080x1350 with zero editor overlays
 */
export const InteractiveCropImageBox: React.FC<{
  resolvedUrl: string;
  defaultHeight: number;
  fallbackWidth?: number;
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
  fallbackWidth = 900,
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

  const boxW = boxRef.current?.clientWidth || fallbackWidth;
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

export const ImageFrame: React.FC<{
  assetRef?: string;
  height: number;
  fallbackWidth?: number;
  borderRadius?: number;
  placeholderBg?: string;
  placeholderText?: string;
  placeholderSubtext?: string;
  placeholderColor?: string;
  imageQuality: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
  interactive?: boolean;
  canvasScale?: number;
  imagePosition?: SlideImagePosition;
  layerZ?: number;
  imageLayerStyle?: SlideImageLayerStyle;
  onImagePositionChange?: (pos: SlideImagePosition, commit: boolean) => void;
  onPlaceholderClick?: () => void;
}> = ({
  assetRef,
  height,
  fallbackWidth = 900,
  borderRadius = 4,
  placeholderBg = '#F2F2F2',
  placeholderText = 'Unggah foto melalui panel editor',
  placeholderSubtext,
  placeholderColor = '#52525B',
  imageQuality,
  assetOverrides,
  interactive = false,
  canvasScale = 1,
  imagePosition,
  layerZ = 30,
  imageLayerStyle,
  onImagePositionChange,
  onPlaceholderClick,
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
          fallbackWidth={fallbackWidth}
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
      onClick={
        interactive && onPlaceholderClick
          ? (e) => {
              e.stopPropagation();
              onPlaceholderClick();
            }
          : undefined
      }
      style={{
        width: '100%',
        height,
        borderRadius,
        backgroundColor: placeholderBg,
        border: '2px dashed rgba(11,2,62,0.28)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: '0 28px',
        textAlign: 'center',
        color: placeholderColor,
        flexShrink: 0,
        cursor: interactive && onPlaceholderClick ? 'pointer' : 'default',
        boxSizing: 'border-box',
      }}
    >
      <ImageIcon size={38} strokeWidth={1.6} />
      <span style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.3 }}>{placeholderText}</span>
      {placeholderSubtext && interactive ? (
        <span style={{ fontSize: 16, opacity: 0.75 }}>{placeholderSubtext}</span>
      ) : null}
    </div>
  );
};

export const CutoutPngPortrait: React.FC<{
  assetRef?: string;
  height: number;
  fallbackWidth?: number;
  scale?: number;
  isDark: boolean;
  align?: 'center' | 'right' | 'left';
  placeholderTitle?: string;
  placeholderDesc?: string;
  imageQuality: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
  interactive?: boolean;
  canvasScale?: number;
  imagePosition?: SlideImagePosition;
  layerZ?: number;
  imageLayerStyle?: SlideImageLayerStyle;
  onImagePositionChange?: (pos: SlideImagePosition, commit: boolean) => void;
  onPlaceholderClick?: () => void;
}> = ({
  assetRef,
  height,
  fallbackWidth = 900,
  scale = 1,
  isDark,
  align = 'center',
  placeholderTitle = 'Area Foto PNG Cutout (Overlap Teks)',
  placeholderDesc = 'Klik di sini atau unggah foto PNG tanpa background di panel kanan',
  imageQuality,
  assetOverrides,
  interactive = false,
  canvasScale = 1,
  imagePosition,
  layerZ = 30,
  imageLayerStyle,
  onImagePositionChange,
  onPlaceholderClick,
}) => {
  const resolvedUrl = useAssetUrl(assetRef, imageQuality, assetOverrides);

  const justifyContent =
    align === 'right' ? 'flex-end' : align === 'left' ? 'flex-start' : 'center';
  const objPosition =
    align === 'right'
      ? 'bottom right'
      : align === 'left'
        ? 'bottom left'
        : 'bottom center';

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
          fallbackWidth={fallbackWidth}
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
        origin={objPosition}
      >
        <div
          style={{
            width: '100%',
            height,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent,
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
              objectPosition: objPosition,
              filter: dropShadow,
              display: 'block',
            }}
          />
        </div>
      </FreeFlowImageLayer>
    );
  }

  return (
    <div
      onClick={
        interactive && onPlaceholderClick
          ? (e) => {
              e.stopPropagation();
              onPlaceholderClick();
            }
          : undefined
      }
      style={{
        width: align === 'right' ? '88%' : align === 'left' ? '88%' : '76%',
        height,
        marginLeft: align === 'right' ? 'auto' : align === 'left' ? 0 : 'auto',
        marginRight: align === 'right' ? 0 : align === 'left' ? 'auto' : 'auto',
        borderRadius: 8,
        border: `2px dashed ${isDark ? 'rgba(255,255,255,0.42)' : 'rgba(11,2,62,0.3)'}`,
        backgroundColor: isDark ? 'rgba(11,2,62,0.52)' : 'rgba(255,255,255,0.78)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        color: isDark ? 'rgba(255,255,255,0.88)' : '#0B023E',
        textAlign: 'center',
        padding: '0 28px',
        cursor: interactive && onPlaceholderClick ? 'pointer' : 'default',
        boxSizing: 'border-box',
      }}
    >
      <svg width="74" height="74" viewBox="0 0 84 84" fill="none" opacity="0.72">
        <circle cx="42" cy="28" r="15" stroke="currentColor" strokeWidth="3" />
        <path
          d="M16 74C18 56 28 48 42 48C56 48 66 56 68 74"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.3 }}>{placeholderTitle}</div>
      {interactive ? (
        <div style={{ fontSize: 15, opacity: 0.78, maxWidth: 420 }}>{placeholderDesc}</div>
      ) : null}
    </div>
  );
};
