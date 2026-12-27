import React from 'react';
import type {
  BackgroundPattern,
  BackgroundPreset,
  BrandConfig,
  SlideBackgroundOverride,
} from '@/types/studio';

export interface ResolvedPalette {
  backgroundColor: string;
  backgroundGradient?: string;
  navy: string;
  red: string;
  charcoal: string;
  lightGrey: string;
  cardBg: string;
  cardText: string;
  cardMuted: string;
  textColor: string;
  mutedColor: string;
  ruleColor: string;
  accentColor: string;
  /** High-contrast foreground text color for boxes filled with `red` (dark ink on bright yellow!) */
  onRed: string;
  /** High-contrast foreground text color for boxes filled with `accentColor` */
  onAccent: string;
  /** High-contrast foreground text color for boxes filled with `navy` */
  onNavy: string;
  /** Readable accent color when rendered as text on light/white surfaces */
  accentOnLight: string;
  isDark: boolean;
}

export const DARK_TECH_TOKENS = {
  bgPrimary: '#090A0B',
  cardSurface: '#121417',
  headerBar: '#111316',
  frameBorder: '#262B30',
  badgeBorder: '#374151',
  textPrimary: '#F3F4F6',
  textSecondary: '#CBD5E1',
  textMuted: '#6B7280',
  watermark: '#1C1F24',
  cyan: '#4CC9D8',
  coral: '#F497A6',
  softBlue: '#8CB4F5',
  burgundyNode: '#7A1C32',
  creamBorder: '#FDE6C4',
  highlightGradient: 'linear-gradient(110deg, #D9D6F5 0%, #DCE8F7 52%, #F6F9D4 100%)',
} as const;

export function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return 0.5;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function isColorDark(hex: string): boolean {
  return hexLuminance(hex) < 0.52;
}

export function resolvePalette(
  preset: BackgroundPreset,
  brand: BrandConfig,
  bgOverride?: SlideBackgroundOverride
): ResolvedPalette {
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

  // Guard contrast when a brand uses a bright primaryColor (e.g. #FFC800) or very dark accentColor (e.g. #000000)
  const inkOnLight = isColorDark(navy)
    ? navy
    : isColorDark(red)
      ? red
      : '#111827';
  const safeAccent = bgIsRed
    ? '#FFFFFF'
    : isDark && hexLuminance(red) < 0.14
      ? !isColorDark(navy)
        ? navy
        : '#FFFFFF'
      : red;

  const onRed = isColorDark(red) ? '#FFFFFF' : '#0F172A';
  const onAccent = isColorDark(safeAccent) ? '#FFFFFF' : '#0F172A';
  const onNavy = isColorDark(navy) ? '#FFFFFF' : '#0F172A';
  const accentOnLight = isColorDark(red) ? red : inkOnLight;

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
    cardText: inkOnLight,
    cardMuted: charcoal,
    textColor: isDark ? '#FFFFFF' : inkOnLight,
    mutedColor: isDark ? 'rgba(255,255,255,0.84)' : charcoal,
    ruleColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(11,2,62,0.14)',
    accentColor: safeAccent,
    onRed,
    onAccent,
    onNavy,
    accentOnLight,
    isDark,
  };
}

export function getPatternStyle(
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

export function parseLines(body: string): { lines: string[]; isList: boolean } {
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

export const UbsiBrandBar: React.FC<{
  navy: string;
  red: string;
  charcoal: string;
}> = ({ navy, red, charcoal }) =>
  React.createElement(
    'div',
    {
      style: {
        display: 'flex',
        width: '100%',
        height: 8,
        overflow: 'hidden',
        flexShrink: 0,
      },
    },
    React.createElement('div', { style: { flex: 5, backgroundColor: navy } }),
    React.createElement('div', { style: { flex: 3, backgroundColor: red } }),
    React.createElement('div', { style: { flex: 2, backgroundColor: charcoal } }),
    React.createElement('div', { style: { flex: 1, backgroundColor: '#D4D4D8' } })
  );
