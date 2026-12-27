import React, { useEffect, useRef, useState } from 'react';
import { CutoutPngPortrait, ImageFrame } from '@/components/canvas/CanvasImageLayers';
import {
  DARK_TECH_TOKENS,
  UbsiBrandBar,
  isColorDark,
  type ResolvedPalette,
} from '@/components/canvas/canvasPalette';
import type {
  BrandConfig,
  LeafSlideBlock,
  SlideBlock,
  SlideBlockLayout,
  SlideImagePosition,
} from '@/types/studio';

export interface DynamicBlocksRendererProps {
  blocks: SlideBlock[];
  blockLayout?: SlideBlockLayout;
  palette: ResolvedPalette;
  brand: BrandConfig;
  typography: {
    headingScale: number;
    bodyScale: number;
    lineHeight: number;
  };
  imageQuality: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
  interactive: boolean;
  canvasScale: number;
  layerZText: number;
  layerZImage: number;
  onBlockImagePositionChange?: (
    blockId: string,
    pos: SlideImagePosition,
    commit: boolean
  ) => void;
  onBlockPlaceholderClick?: (blockId: string) => void;
}

const PADDING_MAP = {
  sm: { x: 44, y: 22 },
  md: { x: 60, y: 30 },
  lg: { x: 74, y: 38 },
};

const JUSTIFY_MAP = {
  top: 'flex-start',
  center: 'center',
  bottom: 'flex-end',
  'space-between': 'space-between',
} as const;

const ALIGN_TO_FLEX = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
} as const;

export const DynamicBlocksRenderer: React.FC<DynamicBlocksRendererProps> = React.memo(
  ({
    blocks,
    blockLayout,
    palette,
    brand,
    typography,
    imageQuality,
    assetOverrides,
    interactive,
    canvasScale,
    layerZText,
    layerZImage,
    onBlockImagePositionChange,
    onBlockPlaceholderClick,
  }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [isOverflowing, setIsOverflowing] = useState(false);

    useEffect(() => {
      if (!interactive) {
        setIsOverflowing(false);
        return;
      }
      const el = containerRef.current;
      if (!el) return;
      const check = () => {
        setIsOverflowing(el.scrollHeight > el.clientHeight + 10);
      };
      check();
      const id = window.requestAnimationFrame(check);
      return () => window.cancelAnimationFrame(id);
    }, [interactive, blocks, blockLayout]);

    const containerStyle = blockLayout?.containerStyle ?? 'direct';
    const insideCard = containerStyle === 'ubsi-card';
    const isDarkTech = containerStyle === 'dark-technical';
    const dt = DARK_TECH_TOKENS;
    const gap = Math.max(8, Math.min(56, blockLayout?.gap ?? 22));
    const pad = PADDING_MAP[blockLayout?.padding ?? 'md'];
    const justifyContent = JUSTIFY_MAP[blockLayout?.verticalAlign ?? 'center'];

    // Effective surface palette depending on direct-on-canvas vs white UBSI card vs Dark Technical
    const surfaceIsDark = isDarkTech ? true : insideCard ? false : palette.isDark;
    const inkPrimary = isDarkTech
      ? dt.textPrimary
      : insideCard
        ? palette.cardText
        : palette.textColor;
    const inkMuted = isDarkTech
      ? dt.textSecondary
      : insideCard
        ? palette.cardMuted
        : palette.mutedColor;
    const inkRule = isDarkTech
      ? dt.frameBorder
      : insideCard
        ? 'rgba(11,2,62,0.14)'
        : palette.ruleColor;
    const accent = isDarkTech ? dt.cyan : insideCard ? palette.red : palette.accentColor;
    const accentFg = isColorDark(accent) ? '#FFFFFF' : '#0F172A';
    const navyFg = isColorDark(palette.navy) ? '#FFFFFF' : '#0F172A';

    const headingScale = typography.headingScale || 1;
    const bodyScale = typography.bodyScale || 1;
    const lineHeight = typography.lineHeight || 1.46;

    const renderLeafBlock = (block: LeafSlideBlock, inNarrowColumn = false): React.ReactNode => {
      const colFactor = inNarrowColumn ? 0.84 : 1;

      switch (block.type) {
        case 'badge': {
          const align = block.align ?? 'left';
          const tone = block.tone ?? 'accent';
          if (isDarkTech) {
            const dotColor =
              tone === 'navy' ? dt.softBlue : tone === 'light' ? dt.coral : dt.cyan;
            return (
              <div
                key={block.id}
                style={{
                  position: 'relative',
                  zIndex: layerZText,
                  display: 'flex',
                  justifyContent: ALIGN_TO_FLEX[align],
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: inNarrowColumn ? '6px 14px' : '7px 18px',
                    borderRadius: 999,
                    backgroundColor: dt.headerBar,
                    border: `1.5px solid ${dt.badgeBorder}`,
                    fontFamily: brand.fontHeading,
                    fontSize: Math.round(16 * colFactor),
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: dt.textSecondary,
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      backgroundColor: dotColor,
                      boxShadow: `0 0 8px ${dotColor}`,
                      flexShrink: 0,
                    }}
                  />
                  {block.text}
                </span>
              </div>
            );
          }

          const toneStyle: React.CSSProperties =
            tone === 'navy'
              ? { backgroundColor: palette.navy, color: navyFg }
              : tone === 'light'
                ? {
                    backgroundColor: surfaceIsDark ? 'rgba(255,255,255,0.16)' : '#F2F2F2',
                    color: surfaceIsDark ? '#FFFFFF' : palette.cardText,
                  }
                : tone === 'outline'
                  ? {
                      backgroundColor: 'transparent',
                      color: inkPrimary,
                      border: `2px solid ${inkRule}`,
                    }
                  : { backgroundColor: accent, color: accentFg };

          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZText,
                display: 'flex',
                justifyContent: ALIGN_TO_FLEX[align],
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  padding: inNarrowColumn ? '6px 14px' : '8px 18px',
                  borderRadius: 3,
                  fontFamily: brand.fontHeading,
                  fontSize: Math.round(17 * colFactor),
                  fontWeight: 800,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  ...toneStyle,
                }}
              >
                {block.text}
              </span>
            </div>
          );
        }

        case 'heading': {
          const sizeMap = { sm: 34, md: 44, lg: 56, xl: 70 };
          const baseSize = sizeMap[block.size ?? 'lg'];
          const fontSize = Math.round(baseSize * headingScale * colFactor);
          const align = block.align ?? 'left';

          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZText,
                display: 'flex',
                flexDirection: 'column',
                alignItems: ALIGN_TO_FLEX[align],
                gap: 12,
                textAlign: align,
              }}
            >
              {block.accentBar ? (
                <div
                  style={{
                    width: 68,
                    height: isDarkTech ? 4 : 6,
                    backgroundColor: accent,
                    backgroundImage: isDarkTech
                      ? `linear-gradient(90deg, ${dt.cyan}, ${dt.coral})`
                      : undefined,
                    borderRadius: 2,
                  }}
                />
              ) : null}
              <h2
                style={{
                  margin: 0,
                  fontFamily: brand.fontHeading,
                  fontSize,
                  fontWeight: 800,
                  lineHeight: 1.1,
                  letterSpacing: '-0.028em',
                  wordBreak: 'break-word',
                  ...(isDarkTech && (block.size === 'xl' || block.size === 'lg')
                    ? {
                        color: '#E6E9F5',
                        backgroundImage: dt.highlightGradient,
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                      }
                    : { color: inkPrimary }),
                }}
              >
                {block.text}
              </h2>
            </div>
          );
        }

        case 'text': {
          const sizeMap = { sm: 21, md: 26, lg: 31 };
          const fontSize = Math.round(sizeMap[block.size ?? 'md'] * bodyScale * colFactor);
          const align = block.align ?? 'left';
          const color = block.tone === 'muted' ? inkMuted : inkPrimary;

          return (
            <p
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZText,
                margin: 0,
                fontFamily: brand.fontBody,
                fontSize,
                fontWeight: 500,
                lineHeight,
                color,
                textAlign: align,
                whiteSpace: 'pre-line',
                wordBreak: 'break-word',
              }}
            >
              {block.text}
            </p>
          );
        }

        case 'list': {
          const listStyle = block.style ?? 'numbered';
          const fontSize = Math.round(25 * bodyScale * colFactor);

          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZText,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              {block.items.map((item, idx) => {
                const dtBarColors = [dt.cyan, dt.coral, dt.softBlue];
                const dtBar = dtBarColors[idx % dtBarColors.length];
                return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 16,
                    padding: inNarrowColumn ? '12px 14px' : '15px 18px',
                    backgroundColor: isDarkTech
                      ? dt.cardSurface
                      : surfaceIsDark
                        ? 'rgba(255,255,255,0.08)'
                        : idx % 2 === 0
                          ? '#F2F2F2'
                          : '#FAFAFA',
                    border: isDarkTech ? `1px solid ${dt.frameBorder}` : 'none',
                    borderLeft: `4px solid ${
                      isDarkTech
                        ? dtBar
                        : idx === 0
                          ? accent
                          : surfaceIsDark
                            ? 'rgba(255,255,255,0.35)'
                            : palette.navy
                    }`,
                    borderRadius: isDarkTech ? 12 : 3,
                    boxShadow:
                      isDarkTech && idx === 0
                        ? '0 0 24px rgba(220, 232, 247, 0.06)'
                        : 'none',
                  }}
                >
                  {listStyle === 'numbered' ? (
                    <span
                      style={{
                        minWidth: 32,
                        height: 32,
                        borderRadius: isDarkTech ? 6 : 3,
                        backgroundColor: isDarkTech
                          ? dt.headerBar
                          : idx === 0
                            ? palette.red
                            : palette.navy,
                        border: isDarkTech ? `1px solid ${dt.badgeBorder}` : 'none',
                        color: isDarkTech
                          ? dtBar
                          : idx === 0
                            ? palette.onRed
                            : palette.onNavy,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: isDarkTech
                          ? 'Consolas, "Courier New", monospace'
                          : brand.fontHeading,
                        fontSize: 16,
                        fontWeight: 800,
                        flexShrink: 0,
                        marginTop: 2,
                      }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  ) : listStyle === 'check' ? (
                    <span
                      style={{
                        color: isDarkTech ? dtBar : accent,
                        fontWeight: 900,
                        fontSize: fontSize,
                        lineHeight: 1.25,
                        flexShrink: 0,
                      }}
                    >
                      ✓
                    </span>
                  ) : (
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2,
                        backgroundColor: isDarkTech ? dtBar : accent,
                        marginTop: Math.round(fontSize * 0.45),
                        flexShrink: 0,
                      }}
                    />
                  )}

                  <span
                    style={{
                      fontFamily: brand.fontBody,
                      fontSize,
                      fontWeight: 500,
                      lineHeight: 1.4,
                      color: inkPrimary,
                      wordBreak: 'break-word',
                    }}
                  >
                    {item}
                  </span>
                </div>
              );
              })}
            </div>
          );
        }

        case 'code': {
          const isDarkCode = isDarkTech ? true : (block.theme ?? 'dark') === 'dark';
          const headerBg = isDarkTech
            ? dt.headerBar
            : isDarkCode
              ? '#111827'
              : '#E4E4E7';
          const bodyBg = isDarkTech
            ? dt.cardSurface
            : isDarkCode
              ? '#1A1A1A'
              : '#F8FAFC';
          const codeColor = isDarkTech
            ? dt.textPrimary
            : isDarkCode
              ? '#F8FAFC'
              : '#0B023E';
          const borderCol = isDarkTech
            ? dt.frameBorder
            : isDarkCode
              ? 'rgba(255,255,255,0.16)'
              : 'rgba(11,2,62,0.16)';

          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZText,
                borderRadius: isDarkTech ? 12 : 6,
                overflow: 'hidden',
                border: `1.5px solid ${borderCol}`,
                boxShadow: isDarkTech
                  ? '0 0 28px rgba(220,232,247,0.05)'
                  : isDarkCode
                    ? '0 14px 30px rgba(0,0,0,0.28)'
                    : '0 6px 18px rgba(11,2,62,0.08)',
              }}
            >
              {/* Clean Terminal / Editor Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 18px',
                  backgroundColor: headerBg,
                  borderBottom: `1px solid ${borderCol}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: isDarkTech ? dt.coral : '#DF0B2B' }} />
                  <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: isDarkTech ? dt.creamBorder : '#F59E0B' }} />
                  <span style={{ width: 11, height: 11, borderRadius: 999, backgroundColor: isDarkTech ? dt.cyan : '#10B981' }} />
                  {block.filename ? (
                    <span
                      style={{
                        marginLeft: 8,
                        fontFamily: 'Consolas, "Courier New", monospace',
                        fontSize: 16,
                        fontWeight: 600,
                        color: isDarkCode ? 'rgba(255,255,255,0.85)' : '#1A1A1A',
                      }}
                    >
                      {block.filename}
                    </span>
                  ) : null}
                </div>
                {block.language ? (
                  <span
                    style={{
                      padding: '3px 10px',
                      borderRadius: isDarkTech ? 999 : 3,
                      backgroundColor: isDarkTech ? dt.cyan : palette.red,
                      color: isDarkTech ? '#090A0B' : palette.onRed,
                      fontFamily: 'Consolas, "Courier New", monospace',
                      fontSize: 13,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                    }}
                  >
                    {block.language}
                  </span>
                ) : null}
              </div>

              <pre
                style={{
                  margin: 0,
                  padding: inNarrowColumn ? '18px 18px' : '22px 24px',
                  backgroundColor: bodyBg,
                  color: codeColor,
                  fontFamily: 'Consolas, "Courier New", monospace',
                  fontSize: inNarrowColumn ? 17 : 21,
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'anywhere',
                  wordBreak: 'break-word',
                }}
              >
                {block.code}
              </pre>
            </div>
          );
        }

        case 'image': {
          const height = Math.max(160, Math.min(650, block.height ?? 360));
          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZImage,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <ImageFrame
                assetRef={block.assetRef}
                height={height}
                fallbackWidth={inNarrowColumn ? 440 : 920}
                borderRadius={block.borderRadius ?? 6}
                placeholderBg={surfaceIsDark ? 'rgba(255,255,255,0.09)' : '#F2F2F2'}
                placeholderColor={surfaceIsDark ? 'rgba(255,255,255,0.86)' : '#0B023E'}
                placeholderText={block.placeholder || 'Area Foto / Visual'}
                placeholderSubtext="Klik untuk unggah gambar lokal"
                imageQuality={imageQuality}
                assetOverrides={assetOverrides}
                interactive={interactive}
                canvasScale={canvasScale}
                imagePosition={block.imagePosition}
                layerZ={layerZImage}
                imageLayerStyle={block.imageLayerStyle}
                onImagePositionChange={
                  onBlockImagePositionChange
                    ? (pos, commit) => onBlockImagePositionChange(block.id, pos, commit)
                    : undefined
                }
                onPlaceholderClick={
                  onBlockPlaceholderClick
                    ? () => onBlockPlaceholderClick(block.id)
                    : undefined
                }
              />
              {block.caption ? (
                <div
                  style={{
                    fontFamily: brand.fontBody,
                    fontSize: 18,
                    fontWeight: 500,
                    color: inkMuted,
                    textAlign: 'center',
                  }}
                >
                  {block.caption}
                </div>
              ) : null}
            </div>
          );
        }

        case 'png-cutout': {
          const height = Math.max(220, Math.min(760, block.height ?? 440));
          const overlap = Math.max(0, Math.min(180, block.overlapPx ?? 0));
          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZImage,
                marginTop: overlap ? -overlap : 0,
              }}
            >
              <CutoutPngPortrait
                assetRef={block.assetRef}
                height={height}
                fallbackWidth={inNarrowColumn ? 440 : 920}
                isDark={surfaceIsDark}
                align={block.align ?? 'center'}
                placeholderTitle={block.placeholder || 'Area Foto PNG Transparan'}
                placeholderDesc="Klik untuk unggah PNG tanpa background (otomatis overlap ke teks)"
                imageQuality={imageQuality}
                assetOverrides={assetOverrides}
                interactive={interactive}
                canvasScale={canvasScale}
                imagePosition={block.imagePosition}
                layerZ={layerZImage}
                imageLayerStyle={block.imageLayerStyle}
                onImagePositionChange={
                  onBlockImagePositionChange
                    ? (pos, commit) => onBlockImagePositionChange(block.id, pos, commit)
                    : undefined
                }
                onPlaceholderClick={
                  onBlockPlaceholderClick
                    ? () => onBlockPlaceholderClick(block.id)
                    : undefined
                }
              />
            </div>
          );
        }

        case 'info-grid': {
          const cols = block.columns ?? 2;
          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZText,
                display: 'grid',
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gap: 12,
              }}
            >
              {block.items.map((item, idx) => {
                if (isDarkTech) {
                  return (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: dt.cardSurface,
                        border: `1px solid rgba(140, 180, 245, 0.28)`,
                        borderTop: `3px solid ${dt.softBlue}`,
                        color: dt.textPrimary,
                        padding: inNarrowColumn ? '16px 16px' : '20px 22px',
                        borderRadius: 12,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: 'Consolas, "Courier New", monospace',
                          fontSize: 13,
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color: dt.softBlue,
                        }}
                      >
                        {item.label}
                      </span>
                      <span
                        style={{
                          fontFamily: brand.fontHeading,
                          fontSize: inNarrowColumn ? 19 : 23,
                          fontWeight: 700,
                          lineHeight: 1.25,
                          wordBreak: 'break-word',
                        }}
                      >
                        {item.value}
                      </span>
                    </div>
                  );
                }

                const bg =
                  idx === 0
                    ? palette.red
                    : idx === 1
                      ? palette.charcoal
                      : palette.navy;
                const fg = isColorDark(bg) ? '#FFFFFF' : '#0F172A';
                return (
                  <div
                    key={idx}
                    style={{
                      backgroundColor: bg,
                      color: fg,
                      padding: inNarrowColumn ? '16px 16px' : '20px 22px',
                      borderRadius: 4,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <span
                      style={{
                        fontFamily: brand.fontHeading,
                        fontSize: 13,
                        fontWeight: 700,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        opacity: 0.82,
                      }}
                    >
                      {item.label}
                    </span>
                    <span
                      style={{
                        fontFamily: brand.fontHeading,
                        fontSize: inNarrowColumn ? 19 : 23,
                        fontWeight: 700,
                        lineHeight: 1.25,
                        wordBreak: 'break-word',
                      }}
                    >
                      {item.value}
                    </span>
                  </div>
                );
              })}
            </div>
          );
        }

        case 'quote': {
          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZText,
                backgroundColor: isDarkTech
                  ? 'rgba(122, 28, 50, 0.4)'
                  : surfaceIsDark
                    ? 'rgba(255,255,255,0.08)'
                    : '#F2F2F2',
                border: isDarkTech ? `1.5px solid ${dt.creamBorder}` : 'none',
                borderLeft: isDarkTech
                  ? `1.5px solid ${dt.creamBorder}`
                  : `8px solid ${palette.red}`,
                padding: inNarrowColumn ? '20px 22px' : '28px 32px',
                borderRadius: isDarkTech ? 14 : 4,
                boxShadow: isDarkTech ? '0 0 24px rgba(253, 230, 196, 0.1)' : 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontFamily: brand.fontHeading,
                  fontSize: Math.round(30 * headingScale * colFactor),
                  fontWeight: 700,
                  lineHeight: 1.32,
                  color: inkPrimary,
                }}
              >
                “{block.text}”
              </p>
              {block.author || block.role ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {block.author ? (
                    <span
                      style={{
                        fontFamily: brand.fontHeading,
                        fontSize: 21,
                        fontWeight: 800,
                        color: surfaceIsDark ? '#FFFFFF' : palette.cardText,
                      }}
                    >
                      {block.author}
                    </span>
                  ) : null}
                  {block.role ? (
                    <span
                      style={{
                        fontFamily: brand.fontBody,
                        fontSize: 17,
                        color: inkMuted,
                      }}
                    >
                      {block.role}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        }

        case 'stats': {
          const items = block.items.slice(0, 4);
          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZText,
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(items.length, inNarrowColumn ? 2 : 4)}, minmax(0, 1fr))`,
                gap: 14,
              }}
            >
              {items.map((stat, idx) => {
                const dtAccents = [dt.cyan, dt.coral, dt.softBlue, dt.creamBorder];
                return (
                <div
                  key={idx}
                  style={{
                    backgroundColor: isDarkTech
                      ? dt.cardSurface
                      : surfaceIsDark
                        ? 'rgba(255,255,255,0.1)'
                        : '#F2F2F2',
                    border: isDarkTech ? `1px solid ${dt.frameBorder}` : 'none',
                    borderTop: `${isDarkTech ? 3 : 5}px solid ${
                      isDarkTech
                        ? dtAccents[idx % dtAccents.length]
                        : idx % 2 === 0
                          ? palette.red
                          : palette.navy
                    }`,
                    padding: '20px 18px',
                    borderRadius: isDarkTech ? 12 : 4,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <span
                    style={{
                      fontFamily: brand.fontHeading,
                      fontSize: inNarrowColumn ? 32 : 42,
                      fontWeight: 800,
                      lineHeight: 1.05,
                      color: isDarkTech
                        ? '#DCE8F7'
                        : surfaceIsDark
                          ? '#FFFFFF'
                          : palette.cardText,
                    }}
                  >
                    {stat.value}
                  </span>
                  <span
                    style={{
                      fontFamily: brand.fontBody,
                      fontSize: 17,
                      fontWeight: 600,
                      lineHeight: 1.3,
                      color: inkMuted,
                    }}
                  >
                    {stat.label}
                  </span>
                </div>
              );
              })}
            </div>
          );
        }

        case 'cta': {
          const align = block.align ?? 'left';
          const isOutline = block.style === 'outline';
          return (
            <div
              key={block.id}
              style={{
                position: 'relative',
                zIndex: layerZText,
                display: 'flex',
                flexDirection: 'column',
                alignItems: ALIGN_TO_FLEX[align],
                gap: 10,
                textAlign: align,
              }}
            >
              <div
                style={{
                  display: 'inline-block',
                  padding: inNarrowColumn ? '14px 24px' : '18px 36px',
                  borderRadius: isDarkTech ? 999 : 4,
                  backgroundColor: isOutline
                    ? 'transparent'
                    : isDarkTech
                      ? dt.burgundyNode
                      : accent,
                  border: isOutline
                    ? `2px solid ${isDarkTech ? dt.cyan : inkPrimary}`
                    : isDarkTech
                      ? `1.5px solid ${dt.creamBorder}`
                      : 'none',
                  color: isOutline
                    ? isDarkTech
                      ? dt.cyan
                      : inkPrimary
                    : isDarkTech
                      ? dt.textPrimary
                      : accentFg,
                  boxShadow: isDarkTech
                    ? '0 0 24px rgba(253, 230, 196, 0.16)'
                    : 'none',
                  fontFamily: brand.fontHeading,
                  fontSize: Math.round(24 * colFactor),
                  fontWeight: 800,
                  letterSpacing: '0.01em',
                }}
              >
                {block.text}
              </div>
              {block.subtext ? (
                <span
                  style={{
                    fontFamily: brand.fontBody,
                    fontSize: 19,
                    fontWeight: 500,
                    color: inkMuted,
                  }}
                >
                  {block.subtext}
                </span>
              ) : null}
            </div>
          );
        }
      }
    };

    const renderBlock = (block: SlideBlock): React.ReactNode => {
      if (block.type === 'columns') {
        const ratioMap = {
          '50-50': [1, 1],
          '60-40': [6, 4],
          '40-60': [4, 6],
        } as const;
        const [leftFlex, rightFlex] = ratioMap[block.ratio ?? '50-50'];
        const alignItems =
          block.verticalAlign === 'bottom'
            ? 'flex-end'
            : block.verticalAlign === 'top'
              ? 'flex-start'
              : 'center';

        return (
          <div
            key={block.id}
            style={{
              display: 'flex',
              alignItems,
              gap: Math.max(12, Math.min(48, block.gap ?? 24)),
              width: '100%',
            }}
          >
            <div
              style={{
                flex: leftFlex,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {block.left.map((child) => renderLeafBlock(child, true))}
            </div>
            <div
              style={{
                flex: rightFlex,
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {block.right.map((child) => renderLeafBlock(child, true))}
            </div>
          </div>
        );
      }

      return renderLeafBlock(block, false);
    };

    const innerContent = (
      <div
        ref={containerRef}
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent,
          gap,
          padding: insideCard ? '34px 36px' : `${pad.y}px ${pad.x}px`,
          position: 'relative',
          boxSizing: 'border-box',
        }}
      >
        {blocks.map((block) => renderBlock(block))}

        {/* Editor-only Overflow Warning Pill (never rendered during Export) */}
        {interactive && isOverflowing ? (
          <div
            style={{
              position: 'absolute',
              top: 8,
              right: 16,
              zIndex: 95,
              backgroundColor: '#DF0B2B',
              color: '#FFFFFF',
              padding: '6px 14px',
              borderRadius: 4,
              fontSize: 16,
              fontWeight: 700,
              boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              pointerEvents: 'none',
            }}
          >
            Konten terlalu padat / overflow — kurangi teks atau jarak blok
          </div>
        ) : null}
      </div>
    );

    if (insideCard) {
      return (
        <div
          style={{
            flex: 1,
            minHeight: 0,
            padding: `${pad.y}px ${pad.x}px`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              backgroundColor: palette.cardBg,
              borderRadius: 4,
              boxShadow: palette.isDark
                ? '0 22px 48px rgba(0, 0, 0, 0.34)'
                : '0 8px 24px rgba(11, 2, 62, 0.08)',
              border: palette.isDark ? 'none' : '1px solid rgba(11,2,62,0.12)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'visible',
            }}
          >
            {innerContent}
            <UbsiBrandBar
              navy={palette.navy}
              red={palette.red}
              charcoal={palette.charcoal}
            />
          </div>
        </div>
      );
    }

    if (isDarkTech) {
      return (
        <div
          style={{
            flex: 1,
            minHeight: 0,
            padding: `${pad.y}px ${pad.x}px`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              flex: 1,
              minHeight: 0,
              backgroundColor: 'rgba(18, 20, 23, 0.72)',
              borderRadius: 16,
              border: `1.5px solid ${dt.frameBorder}`,
              boxShadow: '0 0 38px rgba(220, 232, 247, 0.045)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'visible',
            }}
          >
            {innerContent}
          </div>
        </div>
      );
    }

    return innerContent;
  }
);

DynamicBlocksRenderer.displayName = 'DynamicBlocksRenderer';
