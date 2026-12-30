import React from 'react';
import { CutoutPngPortrait, ImageFrame } from '@/components/canvas/CanvasImageLayers';
import {
  DARK_TECH_TOKENS,
  UbsiBrandBar,
  getPatternStyle,
  parseLines,
  resolvePalette,
} from '@/components/canvas/canvasPalette';
import { DynamicBlocksRenderer } from '@/components/canvas/DynamicBlocksRenderer';
import {
  LockedBrandFooter,
  LockedBrandHeader,
} from '@/components/canvas/LockedBrandElements';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import {
  DEFAULT_LAYER_ORDER,
  brandBackgroundToOverride,
  findBrandBackground,
  isDynamicSlide,
  type BackgroundPreset,
  type BrandConfig,
  type SlideData,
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
  onBlockImagePositionChange?: (
    blockId: string,
    pos: SlideImagePosition,
    commit: boolean
  ) => void;
  onBlockPlaceholderClick?: (blockId: string) => void;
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
    onBlockImagePositionChange,
    onBlockPlaceholderClick,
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
    const visualStyle: VisualStyleVariant =
      slide.visualStyle ?? template.defaultVisualStyle ?? 'ubsi-card';
    const isDarkTech =
      visualStyle === 'dark-technical' ||
      (isDynamicSlide(slide) && slide.blockLayout?.containerStyle === 'dark-technical');
    const useDarkTechCanvasBg =
      isDarkTech && (!slide.backgroundOverride || slide.backgroundOverride.mode === 'preset');
    const effectiveIsDark = useDarkTechCanvasBg ? true : palette.isDark;
    const bgImageAssetUrl = useAssetUrl(
      bgOverride?.mode === 'image' ? bgOverride.imageAssetRef : null,
      imageQuality,
      assetOverrides
    );
    const bgImageUrl =
      bgImageAssetUrl ??
      (bgOverride?.mode === 'image' ? bgOverride.imageSrc ?? null : null);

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
                      color: palette.onRed,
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
                    color: palette.onRed,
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
                      color: palette.onNavy,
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
                  color: palette.onRed,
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
                          color: palette.onNavy,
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
                      color: palette.onRed,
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
                          color: palette.onNavy,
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
                            color: palette.onRed,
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
                        color: palette.onRed,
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
                      color: palette.onRed,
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
                          color: palette.onNavy,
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
                          color: palette.onRed,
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
                        color: palette.onRed,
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
                          color: palette.onRed,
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
                          color: palette.onNavy,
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
                        color: palette.onRed,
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
                  color: palette.onRed,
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
                <div style={{ flex: 1, padding: '16px 20px', backgroundColor: palette.red, color: palette.onRed, fontSize: 22, fontWeight: 700 }}>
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
                  color: palette.onRed,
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

    // =========================================================================
    // STYLE 4: DARK TECHNICAL CAROUSEL (Minimalist Dark Mode / Technical AI)
    // =========================================================================
    const renderDarkTechnicalBody = () => {
      const dt = DARK_TECH_TOKENS;
      const isCover = layoutDef.layout === 'cover' || slideIndex === 0;
      const parsed = parseLines(v.body || '');
      const hasImage = Boolean(v.image);
      const metas = [v.meta1, v.meta2, v.meta3].filter(Boolean);
      const stepAccents = [dt.cyan, dt.coral, dt.softBlue];

      return (
        <div
          style={{
            flex: 1,
            padding: '22px 62px 20px 62px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 24,
            position: 'relative',
          }}
        >
          {/* Inner Technical Framed Surface */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 22,
              padding: isCover ? '44px 48px' : '36px 42px',
              backgroundColor: 'rgba(18, 20, 23, 0.72)',
              border: `1.5px solid ${dt.frameBorder}`,
              borderRadius: 16,
              position: 'relative',
              zIndex: zText,
              boxShadow: '0 0 42px rgba(220, 232, 247, 0.045)',
            }}
          >
            {/* Top Technical Header Strip */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                paddingBottom: 14,
                borderBottom: `1px solid ${dt.frameBorder}`,
              }}
            >
              {v.badge ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '7px 18px',
                    borderRadius: 999,
                    backgroundColor: dt.headerBar,
                    border: `1.5px solid ${dt.badgeBorder}`,
                    fontFamily: brand.fontHeading,
                    fontSize: 16,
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
                      backgroundColor: dt.cyan,
                      boxShadow: `0 0 10px ${dt.cyan}`,
                      flexShrink: 0,
                    }}
                  />
                  {v.badge}
                </span>
              ) : (
                <span
                  style={{
                    fontFamily: 'Consolas, "Courier New", monospace',
                    fontSize: 15,
                    fontWeight: 600,
                    letterSpacing: '0.12em',
                    color: dt.textMuted,
                    textTransform: 'uppercase',
                  }}
                >
                  {brand.shortName} // TECHNICAL SERIES
                </span>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    fontFamily: 'Consolas, "Courier New", monospace',
                    fontSize: 16,
                    fontWeight: 700,
                    color: dt.softBlue,
                  }}
                >
                  {String(slideIndex + 1).padStart(2, '0')} /{' '}
                  {String(totalSlides).padStart(2, '0')}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: dt.cyan }} />
                  <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: dt.coral }} />
                  <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: dt.softBlue }} />
                </div>
              </div>
            </div>

            {/* Cover Iridescent Gradient Title OR Solid Light Section Heading */}
            {v.headline ? (
              <h1
                style={{
                  margin: 0,
                  fontFamily: brand.fontHeading,
                  fontSize: Math.round((isCover ? 66 : 48) * headingScale),
                  fontWeight: isCover ? 800 : 700,
                  lineHeight: 1.12,
                  letterSpacing: '-0.025em',
                  textAlign: 'left',
                  ...(isCover
                    ? {
                        color: '#E6E9F5',
                        backgroundImage: dt.highlightGradient,
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                      }
                    : { color: dt.textPrimary }),
                }}
              >
                {v.headline}
              </h1>
            ) : null}

            {v.subtitle ? (
              <p
                style={{
                  margin: 0,
                  fontFamily: brand.fontBody,
                  fontSize: Math.round(25 * bodyScale),
                  lineHeight: 1.5,
                  color: dt.textSecondary,
                }}
              >
                {v.subtitle}
              </p>
            ) : null}

            {/* Optional Technical Framed Image */}
            {hasImage ? (
              <div
                style={{
                  borderRadius: 12,
                  border: `1px solid ${dt.frameBorder}`,
                  backgroundColor: dt.headerBar,
                  overflow: 'hidden',
                  position: 'relative',
                  zIndex: zImage,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 16px',
                    backgroundColor: dt.headerBar,
                    borderBottom: `1px solid ${dt.frameBorder}`,
                  }}
                >
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: dt.coral }} />
                    <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: dt.creamBorder }} />
                    <span style={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: dt.cyan }} />
                  </div>
                  <span
                    style={{
                      fontFamily: 'Consolas, "Courier New", monospace',
                      fontSize: 13,
                      color: dt.textMuted,
                    }}
                  >
                    diagram_preview.png
                  </span>
                </div>
                <ImageFrame
                  assetRef={v.image}
                  height={parsed.lines.length > 0 ? 270 : 380}
                  imageQuality={imageQuality}
                  assetOverrides={assetOverrides}
                  placeholderBg={dt.cardSurface}
                  placeholderColor={dt.textMuted}
                  borderRadius={0}
                  {...imgFreeFlowProps}
                />
              </div>
            ) : null}

            {/* Stacked Step Cards OR High-Contrast Body */}
            {parsed.lines.length > 1 || parsed.isList ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {parsed.lines.slice(0, 5).map((line, i) => {
                  const barColor = stepAccents[i % stepAccents.length];
                  const isFirst = i === 0;
                  return (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 18,
                        padding: '18px 22px',
                        backgroundColor: dt.cardSurface,
                        border: `1px solid ${dt.frameBorder}`,
                        borderLeft: `4px solid ${barColor}`,
                        borderRadius: 12,
                        boxShadow: isFirst ? '0 0 24px rgba(220, 232, 247, 0.06)' : 'none',
                      }}
                    >
                      <span
                        style={{
                          fontFamily: 'Consolas, "Courier New", monospace',
                          fontSize: 18,
                          fontWeight: 800,
                          color: barColor,
                          paddingTop: 2,
                          flexShrink: 0,
                        }}
                      >
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span
                        style={{
                          fontFamily: brand.fontBody,
                          fontSize: Math.round(23 * bodyScale),
                          lineHeight: 1.45,
                          color: dt.textPrimary,
                        }}
                      >
                        {line}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : v.body ? (
              <div
                style={{
                  padding: '22px 26px',
                  backgroundColor: dt.cardSurface,
                  border: `1px solid ${dt.frameBorder}`,
                  borderLeft: `4px solid ${dt.cyan}`,
                  borderRadius: 12,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    fontFamily: brand.fontBody,
                    fontSize: Math.round(25 * bodyScale),
                    lineHeight: 1.56,
                    color: dt.textSecondary,
                    whiteSpace: 'pre-line',
                  }}
                >
                  {v.body}
                </p>
              </div>
            ) : null}

            {/* Soft-Blue Technical Matrix Grid for Metadata */}
            {metas.length > 0 ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${metas.length}, minmax(0, 1fr))`,
                  gap: 12,
                }}
              >
                {metas.map((m, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '14px 18px',
                      backgroundColor: dt.cardSurface,
                      border: `1px solid rgba(140, 180, 245, 0.28)`,
                      borderTop: `3px solid ${dt.softBlue}`,
                      borderRadius: 10,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'Consolas, "Courier New", monospace',
                        fontSize: 13,
                        fontWeight: 700,
                        color: dt.softBlue,
                        letterSpacing: '0.08em',
                        marginBottom: 4,
                      }}
                    >
                      NODE_0{idx + 1}
                    </div>
                    <div
                      style={{
                        fontFamily: brand.fontBody,
                        fontSize: 20,
                        fontWeight: 600,
                        color: dt.textPrimary,
                      }}
                    >
                      {m}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Burgundy Focus Node (Note) */}
            {v.note ? (
              <div
                style={{
                  padding: '16px 22px',
                  backgroundColor: 'rgba(122, 28, 50, 0.42)',
                  border: `1.5px solid ${dt.creamBorder}`,
                  borderRadius: 12,
                  fontFamily: brand.fontBody,
                  fontSize: 21,
                  lineHeight: 1.45,
                  color: dt.textPrimary,
                  boxShadow: '0 0 22px rgba(253, 230, 196, 0.1)',
                }}
              >
                {v.note}
              </div>
            ) : null}

            {/* CTA Pill with Soft White Outer Glow */}
            {v.cta ? (
              <div style={{ paddingTop: 4 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '15px 30px',
                    borderRadius: 999,
                    backgroundColor: dt.burgundyNode,
                    border: `1.5px solid ${dt.creamBorder}`,
                    color: dt.textPrimary,
                    fontFamily: brand.fontHeading,
                    fontSize: 22,
                    fontWeight: 700,
                    boxShadow: '0 0 26px rgba(253, 230, 196, 0.18)',
                  }}
                >
                  {v.cta}
                  <span style={{ color: dt.cyan }}>→</span>
                </span>
              </div>
            ) : null}
          </div>
        </div>
      );
    };

    const watermarkHandle = (brand.instagram || brand.shortName || 'STUDIO').replace(/^@/, '@');

    return (
      <div
        style={{
          width,
          height,
          backgroundColor: useDarkTechCanvasBg
            ? DARK_TECH_TOKENS.bgPrimary
            : palette.backgroundColor,
          backgroundImage: useDarkTechCanvasBg ? undefined : palette.backgroundGradient,
          color: useDarkTechCanvasBg ? DARK_TECH_TOKENS.textPrimary : palette.textColor,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          isolation: 'isolate',
          overflow: 'hidden',
          boxSizing: 'border-box',
          userSelect: 'none',
        }}
      >
        {/* Dark Technical Diagonal Tiled Watermark & Outer Frame */}
        {isDarkTech ? (
          <>
            <div
              style={{
                position: 'absolute',
                inset: -160,
                zIndex: zPattern,
                pointerEvents: 'none',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '120px 60px',
                transform: 'rotate(-24deg)',
                alignContent: 'center',
                justifyItems: 'center',
              }}
            >
              {Array.from({ length: 15 }).map((_, idx) => (
                <span
                  key={idx}
                  style={{
                    fontFamily: 'Consolas, "Courier New", monospace',
                    fontSize: 26,
                    fontWeight: 700,
                    letterSpacing: '0.14em',
                    color: DARK_TECH_TOKENS.watermark,
                    opacity: 0.72,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {watermarkHandle}
                </span>
              ))}
            </div>
            <div
              style={{
                position: 'absolute',
                inset: 18,
                zIndex: zPattern,
                borderRadius: 16,
                border: `1.5px solid ${DARK_TECH_TOKENS.frameBorder}`,
                pointerEvents: 'none',
              }}
            />
          </>
        ) : null}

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
                isDarkBackground={effectiveIsDark}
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
            {isDynamicSlide(slide) ? (
              <DynamicBlocksRenderer
                blocks={slide.blocks!}
                blockLayout={slide.blockLayout}
                palette={palette}
                brand={brand}
                typography={{ headingScale, bodyScale, lineHeight }}
                imageQuality={imageQuality}
                assetOverrides={assetOverrides}
                interactive={interactive}
                canvasScale={canvasScale}
                layerZText={zText}
                layerZImage={zImage}
                onBlockImagePositionChange={onBlockImagePositionChange}
                onBlockPlaceholderClick={onBlockPlaceholderClick}
              />
            ) : visualStyle === 'dark-technical' ? (
              renderDarkTechnicalBody()
            ) : (
              renderBespokeLayout() ??
              (visualStyle === 'bold-poster'
                ? renderBoldPosterBody()
                : visualStyle === 'editorial'
                  ? renderEditorialBody()
                  : renderUbsiCardBody())
            )}
          </div>

          {showFooter ? (
            <div style={{ position: 'relative', zIndex: zFooter, flexShrink: 0 }}>
              <LockedBrandFooter
                brand={brand}
                isDarkBackground={effectiveIsDark}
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
