export type SlotType = 'text' | 'textarea' | 'image' | 'badge' | 'cta' | 'number';

export interface SlotDefinition {
  key: string;
  label: string;
  type: SlotType;
  maxLength?: number;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
  helperText?: string;
}

export interface BackgroundPreset {
  id: string;
  name: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  mutedColor: string;
  borderColor?: string;
  useBrandPrimary?: boolean;
  useBrandSecondary?: boolean;
  useBrandAccent?: boolean;
}

export type SlideLayoutType =
  | 'cover'
  | 'profile-cutout'
  | 'promo-hero'
  | 'announcement-poster'
  | 'tech-editorial'
  | 'content-list'
  | 'split-image'
  | 'quote-highlight'
  | 'info-card'
  | 'cta-closing';

export interface SlideLayoutDefinition {
  id: string;
  name: string;
  layout: SlideLayoutType;
  description: string;
  defaultBackgroundId: string;
  slots: SlotDefinition[];
}

export type LockedComponentType = 'brand-header' | 'brand-footer' | 'campus-badge';

export interface TemplateInitialSlide {
  layoutId: string;
  backgroundId?: string;
  visualStyle?: VisualStyleVariant;
  values: Record<string, string>;
}

export interface TemplateConfig {
  id: string;
  name: string;
  category: string;
  version: string;
  description: string;
  aspectRatioLabel: string;
  defaultVisualStyle?: VisualStyleVariant;
  dimensions: {
    width: number;
    height: number;
  };
  typography: {
    headingScale: number;
    bodyScale: number;
    lineHeight: number;
  };
  backgroundPresets: BackgroundPreset[];
  lockedComponents: LockedComponentType[];
  slideLayouts: SlideLayoutDefinition[];
  initialSlides: TemplateInitialSlide[];
}

export type BackgroundPattern = 'none' | 'grid' | 'dots' | 'lines' | 'corner-frame';

export type VisualStyleVariant =
  | 'ubsi-card'
  | 'bold-poster'
  | 'editorial'
  | 'dark-technical';

export interface SlideBackgroundOverride {
  mode?: 'preset' | 'custom-color' | 'gradient' | 'image';
  customColor?: string;
  gradientFrom?: string;
  gradientTo?: string;
  gradientAngle?: number;
  textTone?: 'auto' | 'light' | 'dark';
  pattern?: BackgroundPattern;
  imageAssetRef?: string;
  /** Static public image path (e.g. /BG.png) */
  imageSrc?: string;
  overlayColor?: string;
  overlayOpacity?: number;
}

export interface SlideFooterOverride {
  visible?: boolean;
  websiteText?: string;
  socialHandle?: string;
  whatsappText?: string;
  facebookText?: string;
  leftText?: string;
  rightText?: string;
  showSocials?: boolean;
}

export interface SlideImagePosition {
  /** 'crop' = pan & zoom image inside crop frame; 'free' = move whole image freely on canvas */
  mode?: 'crop' | 'free';
  x: number;
  y: number;
  scale: number;
  /** Optional custom crop frame height in native canvas px (160 - 650) */
  frameHeight?: number;
  layer?: 'front' | 'back';
}

export type SlideLayerId = 'pattern' | 'text' | 'image' | 'header' | 'footer';

export const DEFAULT_LAYER_ORDER: SlideLayerId[] = [
  'pattern',
  'text',
  'image',
  'header',
  'footer',
];

export const LAYER_LABELS: Record<SlideLayerId, string> = {
  header: 'Header & Logo Kampus',
  image: 'Gambar / Foto PNG',
  text: 'Teks & Kartu Konten',
  pattern: 'Pola & Dekorasi Latar',
  footer: 'Bagian Bawah (Footer)',
};

export interface SlideImageLayerStyle {
  shadow?: 'none' | 'soft' | 'strong';
  borderRadius?: number;
  opacity?: number;
}

export type BlockAlign = 'left' | 'center' | 'right';

interface SlideBlockBase {
  id: string;
}

export interface BadgeBlock extends SlideBlockBase {
  type: 'badge';
  text: string;
  tone?: 'accent' | 'navy' | 'outline' | 'light';
  align?: BlockAlign;
}

export interface HeadingBlock extends SlideBlockBase {
  type: 'heading';
  text: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  align?: BlockAlign;
  accentBar?: boolean;
}

export interface TextBlock extends SlideBlockBase {
  type: 'text';
  text: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'default' | 'muted';
  align?: BlockAlign;
}

export interface ListBlock extends SlideBlockBase {
  type: 'list';
  items: string[];
  style?: 'bullet' | 'numbered' | 'check';
}

export interface CodeBlock extends SlideBlockBase {
  type: 'code';
  code: string;
  language?: string;
  filename?: string;
  theme?: 'dark' | 'light';
}

export interface ImageBlock extends SlideBlockBase {
  type: 'image';
  assetRef?: string;
  placeholder: string;
  height?: number;
  caption?: string;
  borderRadius?: number;
  imagePosition?: SlideImagePosition;
  imageLayerStyle?: SlideImageLayerStyle;
}

export interface PngCutoutBlock extends SlideBlockBase {
  type: 'png-cutout';
  assetRef?: string;
  placeholder: string;
  height?: number;
  overlapPx?: number;
  align?: 'center' | 'right' | 'left';
  imagePosition?: SlideImagePosition;
  imageLayerStyle?: SlideImageLayerStyle;
}

export interface InfoGridBlock extends SlideBlockBase {
  type: 'info-grid';
  columns?: 2 | 3;
  items: Array<{ label: string; value: string }>;
}

export interface QuoteBlock extends SlideBlockBase {
  type: 'quote';
  text: string;
  author?: string;
  role?: string;
}

export interface StatsBlock extends SlideBlockBase {
  type: 'stats';
  items: Array<{ value: string; label: string }>;
}

export interface CtaBlock extends SlideBlockBase {
  type: 'cta';
  text: string;
  subtext?: string;
  style?: 'solid' | 'outline';
  align?: BlockAlign;
}

export type LeafSlideBlock =
  | BadgeBlock
  | HeadingBlock
  | TextBlock
  | ListBlock
  | CodeBlock
  | ImageBlock
  | PngCutoutBlock
  | InfoGridBlock
  | QuoteBlock
  | StatsBlock
  | CtaBlock;

export interface ColumnsBlock extends SlideBlockBase {
  type: 'columns';
  ratio?: '50-50' | '60-40' | '40-60';
  gap?: number;
  verticalAlign?: 'top' | 'center' | 'bottom';
  left: LeafSlideBlock[];
  right: LeafSlideBlock[];
}

export type SlideBlock = LeafSlideBlock | ColumnsBlock;

export interface SlideBlockLayout {
  verticalAlign?: 'top' | 'center' | 'bottom' | 'space-between';
  gap?: number;
  padding?: 'sm' | 'md' | 'lg';
  containerStyle?: 'direct' | 'ubsi-card' | 'dark-technical';
}

export interface SlideData {
  id: string;
  layoutId: string;
  backgroundId: string;
  visualStyle?: VisualStyleVariant;
  /** Fine-tune PNG cutout overlap (in px, 0-180) for profile-cutout / promo-hero */
  cutoutOverlapPx?: number;
  /** Fine-tune PNG cutout scale (0.75 - 1.35) */
  cutoutScale?: number;
  /** Free-flow image drag position, scale, and layer order */
  imagePosition?: SlideImagePosition;
  /** Custom z-index stacking order (bottom to top) */
  layerOrder?: SlideLayerId[];
  /** Visual styling for image layer (shadow, border radius, opacity) */
  imageLayerStyle?: SlideImageLayerStyle;
  /** Optional declarative AI-driven layout blocks (overrides fixed template layout when present) */
  blocks?: SlideBlock[];
  /** Slide-level layout settings for declarative AI blocks */
  blockLayout?: SlideBlockLayout;
  values: Record<string, string>;
  backgroundOverride?: SlideBackgroundOverride;
  footerOverride?: SlideFooterOverride;
}

export function isDynamicSlide(slide?: SlideData | null): boolean {
  return Boolean(slide?.blocks && slide.blocks.length > 0);
}

export interface ProjectRecord {
  id: string;
  title: string;
  templateId: string;
  templateVersion: string;
  dimensions: {
    width: number;
    height: number;
  };
  slides: SlideData[];
  createdAt: number;
  updatedAt: number;
  autosaveState?: 'saved' | 'dirty';
}

export interface BrandBackgroundItem {
  id: string;
  name: string;
  kind: 'builtin' | 'uploaded';
  fillType?: 'solid' | 'gradient' | 'image';
  color?: string;
  gradientFrom?: string;
  gradientTo?: string;
  gradientAngle?: number;
  pattern?: BackgroundPattern;
  textTone?: 'auto' | 'light' | 'dark';
  assetId?: string;
  /** Static public image path (e.g. /BG.png) for builtin image backgrounds */
  imageSrc?: string;
  overlayColor?: string;
  overlayOpacity?: number;
}

export const BUILTIN_BRAND_BACKGROUNDS: BrandBackgroundItem[] = [
  {
    id: 'brand-bg-ubsi-campus',
    name: 'UBSI Background (Kampus)',
    kind: 'builtin',
    fillType: 'image',
    imageSrc: '/BG.png',
    overlayColor: '#0B023E',
    overlayOpacity: 0.35,
    pattern: 'none',
    textTone: 'light',
  },
  {
    id: 'brand-bg-navy-solid',
    name: 'Visionary Navy (Solid)',
    kind: 'builtin',
    fillType: 'solid',
    color: '#0B023E',
    pattern: 'none',
    textTone: 'light',
  },
  {
    id: 'brand-bg-navy-grid',
    name: 'Navy Grid (Solid)',
    kind: 'builtin',
    fillType: 'solid',
    color: '#0B023E',
    pattern: 'grid',
    textTone: 'light',
  },
  {
    id: 'brand-bg-light-grey',
    name: 'Light Grey (Solid)',
    kind: 'builtin',
    fillType: 'solid',
    color: '#F2F2F2',
    pattern: 'none',
    textTone: 'dark',
  },
  {
    id: 'brand-bg-white',
    name: 'Putih Bersih (Solid)',
    kind: 'builtin',
    fillType: 'solid',
    color: '#FFFFFF',
    pattern: 'none',
    textTone: 'dark',
  },
  {
    id: 'brand-bg-charcoal',
    name: 'Dark Charcoal (Solid)',
    kind: 'builtin',
    fillType: 'solid',
    color: '#1A1A1A',
    pattern: 'lines',
    textTone: 'light',
  },
  {
    id: 'brand-bg-red',
    name: 'Progressive Red (Solid)',
    kind: 'builtin',
    fillType: 'solid',
    color: '#DF0B2B',
    pattern: 'none',
    textTone: 'light',
  },
  {
    id: 'brand-bg-grad-navy-red',
    name: 'Gradasi Navy → Merah',
    kind: 'builtin',
    fillType: 'gradient',
    color: '#0B023E',
    gradientFrom: '#0B023E',
    gradientTo: '#DF0B2B',
    gradientAngle: 135,
    pattern: 'none',
    textTone: 'light',
  },
  {
    id: 'brand-bg-grad-navy-deep',
    name: 'Gradasi Navy → Royal',
    kind: 'builtin',
    fillType: 'gradient',
    color: '#0B023E',
    gradientFrom: '#050120',
    gradientTo: '#1E1B6E',
    gradientAngle: 145,
    pattern: 'none',
    textTone: 'light',
  },
  {
    id: 'brand-bg-grad-navy-charcoal',
    name: 'Gradasi Navy → Arang',
    kind: 'builtin',
    fillType: 'gradient',
    color: '#0B023E',
    gradientFrom: '#0B023E',
    gradientTo: '#1A1A1A',
    gradientAngle: 180,
    pattern: 'none',
    textTone: 'light',
  },
  {
    id: 'brand-bg-grad-light',
    name: 'Gradasi Putih → Abu',
    kind: 'builtin',
    fillType: 'gradient',
    color: '#F2F2F2',
    gradientFrom: '#FFFFFF',
    gradientTo: '#E4E4E7',
    gradientAngle: 180,
    pattern: 'none',
    textTone: 'dark',
  },
];

export interface BrandConfig {
  id: 'default';
  guidelineVersion?: number;
  institutionName: string;
  shortName: string;
  tagline: string;
  logoAssetId: string | null;
  /** Optional static default logo path in /public (used when logoAssetId is null) */
  defaultLogoUrl?: string | null;
  /** 'wide' for horizontal wordmark logos (e.g. Joyo Alkes), 'square' for emblem/circle logos */
  defaultLogoLayout?: 'square' | 'wide';
  accreditationLogoAssetId: string | null;
  taglineLogoAssetId: string | null;
  /** True when user explicitly deletes the default top-right logo (restored on Reset ke BSI) */
  hideRightHeaderLogo?: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontHeading: string;
  fontBody: string;
  website: string;
  instagram: string;
  tiktok: string;
  facebook: string;
  whatsapp: string;
  /** Optional default global background ID (builtin or uploaded customBackground) */
  defaultBackgroundId?: string | null;
  /** User-uploaded reusable brand backgrounds stored in IndexedDB */
  customBackgrounds?: BrandBackgroundItem[];
  updatedAt: number;
}

export interface AssetRecord {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  blob: Blob;
  thumbnailBlob: Blob;
  createdAt: number;
}

export const CURRENT_BRAND_GUIDELINE_VERSION = 3;

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  id: 'default',
  guidelineVersion: CURRENT_BRAND_GUIDELINE_VERSION,
  institutionName: 'Universitas Bina Sarana Informatika',
  shortName: 'UBSI',
  tagline: 'Kuliah...? BSI Aja !!',
  logoAssetId: null,
  defaultLogoUrl: '/UBSI.png',
  defaultLogoLayout: 'square',
  accreditationLogoAssetId: null,
  taglineLogoAssetId: null,
  hideRightHeaderLogo: false,
  primaryColor: '#0B023E', // Visionary Navy
  secondaryColor: '#1A1A1A', // Dark Charcoal
  accentColor: '#DF0B2B', // Progressive Red
  fontHeading: '"Inter", system-ui, -apple-system, sans-serif',
  fontBody: '"Inter", system-ui, -apple-system, sans-serif',
  website: 'www.bsi.ac.id',
  instagram: '@bsi_surakarta',
  tiktok: '@bsi_surakarta',
  facebook: '',
  whatsapp: '085799203851',
  defaultBackgroundId: null,
  customBackgrounds: [],
  updatedAt: Date.now(),
};

export interface BrandPreset {
  id: string;
  label: string;
  description: string;
  config: Omit<BrandConfig, 'id' | 'guidelineVersion' | 'customBackgrounds' | 'updatedAt'>;
}

export const BRAND_PRESETS: BrandPreset[] = [
  {
    id: 'ubsi-surakarta',
    label: 'Universitas BSI',
    description: 'Default resmi UBSI Surakarta (logo kanan atas aktif)',
    config: {
      institutionName: 'Universitas Bina Sarana Informatika',
      shortName: 'UBSI',
      tagline: 'Kuliah...? BSI Aja !!',
      logoAssetId: null,
      defaultLogoUrl: '/UBSI.png',
      defaultLogoLayout: 'square',
      accreditationLogoAssetId: null,
      taglineLogoAssetId: null,
      hideRightHeaderLogo: false,
      primaryColor: '#0B023E',
      secondaryColor: '#1A1A1A',
      accentColor: '#DF0B2B',
      fontHeading: '"Inter", system-ui, -apple-system, sans-serif',
      fontBody: '"Inter", system-ui, -apple-system, sans-serif',
      website: 'www.bsi.ac.id',
      instagram: '@bsi_surakarta',
      tiktok: '@bsi_surakarta',
      facebook: '',
      whatsapp: '085799203851',
      defaultBackgroundId: null,
    },
  },
  {
    id: 'joyo-alkes',
    label: 'Joyo Alkes',
    description: 'Rajanya Alat Kesehatan (warna & logo Joyo Alkes, logo kanan OFF)',
    config: {
      institutionName: 'Joyo Alkes',
      shortName: 'JOYO',
      tagline: 'Rajanya Alat Kesehatan',
      logoAssetId: null,
      defaultLogoUrl: '/joyoalkes.png',
      defaultLogoLayout: 'wide',
      accreditationLogoAssetId: null,
      taglineLogoAssetId: null,
      hideRightHeaderLogo: true,
      primaryColor: '#0038A0', // Biru Royal logo Joyo Alkes
      secondaryColor: '#001E5A', // Biru Gelap Medis logo
      accentColor: '#C81924', // Merah Medis "alkes" pada logo
      fontHeading: '"Inter", system-ui, -apple-system, sans-serif',
      fontBody: '"Segoe UI", system-ui, -apple-system, sans-serif',
      website: 'joyoalkes',
      instagram: '@joyoalkes',
      tiktok: '@joyoalkes',
      facebook: '',
      whatsapp: '0856-2837-468',
      defaultBackgroundId: 'brand-bg-white',
    },
  },
  {
    id: 'cumangitucom',
    label: 'CumanGitu.com',
    description: 'Edukasi AI & karya digital (warna & logo CG, logo kanan OFF)',
    config: {
      institutionName: 'CumanGitu.com',
      shortName: 'CGCOM',
      tagline: 'Pahami AI. Bangun Karya. Ciptakan Peluang.',
      logoAssetId: null,
      defaultLogoUrl: '/cumangitucom.png',
      defaultLogoLayout: 'square',
      accreditationLogoAssetId: null,
      taglineLogoAssetId: null,
      hideRightHeaderLogo: true,
      primaryColor: '#001347', // Deep Navy lingkaran logo CG
      secondaryColor: '#0B215C', // Navy Sekunder logo CG
      accentColor: '#FAD900', // Kuning Cerah huruf CG pada logo
      fontHeading: '"Inter", system-ui, -apple-system, sans-serif',
      fontBody: '"Segoe UI", system-ui, -apple-system, sans-serif',
      website: 'cumangitu.com',
      instagram: 'cumangitucom',
      tiktok: 'cumangitucom',
      facebook: '',
      whatsapp: '085642440571',
      defaultBackgroundId: 'brand-bg-navy-grid',
    },
  },
];

export function resolveBrandDefaultLogo(brand: BrandConfig): {
  url: string | null;
  layout: 'square' | 'wide';
} {
  if (brand.defaultLogoUrl !== undefined) {
    return {
      url: brand.defaultLogoUrl,
      layout: brand.defaultLogoLayout ?? 'square',
    };
  }
  const code = (brand.shortName || '').toUpperCase();
  if (code === 'UBSI') return { url: '/UBSI.png', layout: 'square' };
  if (code === 'JOYO') return { url: '/joyoalkes.png', layout: 'wide' };
  if (code === 'CGCOM') return { url: '/cumangitucom.png', layout: 'square' };
  return { url: null, layout: 'square' };
}

export function applyBrandPreset(
  preset: BrandPreset,
  currentBrand: BrandConfig
): BrandConfig {
  return {
    id: 'default',
    guidelineVersion: CURRENT_BRAND_GUIDELINE_VERSION,
    ...preset.config,
    customBackgrounds: currentBrand.customBackgrounds ?? [],
    updatedAt: Date.now(),
  };
}

export const FONT_OPTIONS = [
  {
    label: 'Inter (Resmi UBSI Guideline 2026 — Offline)',
    value: '"Inter", system-ui, -apple-system, sans-serif',
  },
  {
    label: 'Segoe UI (Windows Native Sans)',
    value: '"Segoe UI", system-ui, -apple-system, sans-serif',
  },
  {
    label: 'Georgia (Editorial Serif)',
    value: 'Georgia, Cambria, "Times New Roman", serif',
  },
  {
    label: 'Consolas / Monospace (Tech & AI)',
    value: 'Consolas, "Courier New", monospace',
  },
];

export function getAllBrandBackgrounds(brand: BrandConfig): BrandBackgroundItem[] {
  return [...BUILTIN_BRAND_BACKGROUNDS, ...(brand.customBackgrounds ?? [])];
}

export function findBrandBackground(
  brand: BrandConfig,
  id?: string | null
): BrandBackgroundItem | undefined {
  if (!id) return undefined;
  return getAllBrandBackgrounds(brand).find((bg) => bg.id === id);
}

export function brandBackgroundToOverride(
  item: BrandBackgroundItem
): SlideBackgroundOverride {
  if ((item.kind === 'uploaded' && item.assetId) || (item.fillType === 'image' && (item.imageSrc || item.assetId))) {
    return {
      mode: 'image',
      ...(item.assetId ? { imageAssetRef: `asset:${item.assetId}` } : {}),
      ...(item.imageSrc ? { imageSrc: item.imageSrc } : {}),
      overlayColor: item.overlayColor ?? '#0B023E',
      overlayOpacity: item.overlayOpacity ?? 0.45,
      textTone: item.textTone ?? 'auto',
      pattern: item.pattern ?? 'none',
    };
  }
  if (item.fillType === 'gradient') {
    return {
      mode: 'gradient',
      gradientFrom: item.gradientFrom ?? '#0B023E',
      gradientTo: item.gradientTo ?? '#DF0B2B',
      gradientAngle: item.gradientAngle ?? 135,
      pattern: item.pattern ?? 'none',
      textTone: item.textTone ?? 'auto',
    };
  }
  return {
    mode: 'custom-color',
    customColor: item.color ?? '#0B023E',
    pattern: item.pattern ?? 'none',
    textTone: item.textTone ?? 'auto',
  };
}

export const MIN_SLIDES = 1;
export const MAX_SLIDES = 15;
export const DEFAULT_CANVAS_WIDTH = 1080;
export const DEFAULT_CANVAS_HEIGHT = 1350;
