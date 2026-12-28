import type {
  AnimationPreset,
  AnimationStyleId,
  ICON_NAMES,
  MotionVideoDocument,
  TransitionPreset,
  VideoLayer,
  VideoScene,
} from '../schemas/video.schema';

type IconName = (typeof ICON_NAMES)[number];

export type SceneVisualType = 'remotion' | 'image';
export type SceneImageFormat = 'illustration' | 'png-cutout';
export type RemotionVisualKind = 'auto' | 'diagram' | 'chart' | 'code' | 'typography';

export interface BrandVisualCorridor {
  institutionName: string;
  shortName: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  secondaryColor: string;
}

const IMAGE_KEYWORDS =
  /\b(png|cutout|cut-out|transparan|transparent|foto|photo|ilustrasi|illustration|karakter|character|maskot|mascot|produk|product|mockup|potret|portrait|gambar|image|orang|manusia|mahasiswa|dokter|perawat|alat kesehatan|tensi|stetoskop|kampus|gedung|3d render|3d object)\b/i;

const PNG_CUTOUT_KEYWORDS =
  /\b(png|cutout|cut-out|transparan|transparent|tanpa background|no background|isolated|objek lepas|produk lepas|karakter lepas|orang berdiri)\b/i;

const CODE_KEYWORDS =
  /\b(code|kode|coding|python|javascript|typescript|terminal|cli|bash|prompt|json|api|script|sql|html|css|syntax|import |def |const |function |pip |npm )\b/i;

const CHART_KEYWORDS =
  /\b(chart|grafik|statistik|stat|persen|%|perbandingan|metrik|metric|angka|pertumbuhan|growth|score|skor|data|akurasi|benchmark|ranking|bar chart|ring)\b/i;

const DIAGRAM_KEYWORDS =
  /\b(diagram|alur|flow|flowchart|arsitektur|architecture|pipeline|tahap|langkah|step|proses|process|mekanisme|workflow|skema|hubungan|koneksi|cara kerja)\b/i;

/**
 * Infers whether a scene's visual direction is best handled directly by Remotion
 * motion graphics ('remotion') or needs an external image/PNG upload ('image').
 */
export function inferVisualTypeFromText(
  title: string,
  discussion: string
): {
  visualType: SceneVisualType;
  imageFormat: SceneImageFormat;
  remotionKind: Exclude<RemotionVisualKind, 'auto'>;
} {
  const combined = `${title} ${discussion}`.trim();

  const wantsPng = PNG_CUTOUT_KEYWORDS.test(combined);
  const wantsImage = wantsPng || IMAGE_KEYWORDS.test(combined);
  const wantsCode = CODE_KEYWORDS.test(combined);
  const wantsChart = CHART_KEYWORDS.test(combined);
  const wantsDiagram = DIAGRAM_KEYWORDS.test(combined);

  const remotionKind: Exclude<RemotionVisualKind, 'auto'> = wantsCode
    ? 'code'
    : wantsChart
      ? 'chart'
      : wantsDiagram
        ? 'diagram'
        : 'typography';

  // If user explicitly mentions PNG / photo / illustration / product / character -> image
  // unless they clearly asked for a Remotion-native technical visual without PNG/photo mention.
  const visualType: SceneVisualType = wantsImage ? 'image' : 'remotion';
  const imageFormat: SceneImageFormat = wantsPng ? 'png-cutout' : 'illustration';

  return { visualType, imageFormat, remotionKind };
}

/**
 * Picks a contextual built-in SVG icon matching the scene's topic.
 */
function pickIconForTopic(text: string): IconName {
  const lower = text.toLowerCase();
  if (/(ai|otak|brain|neural|llm|nlp|embedding|cerdas|pintar)/.test(lower)) return 'brain';
  if (/(kode|code|python|js|program|dev|terminal|script)/.test(lower)) return 'code';
  if (/(database|server|sql|penyimpanan|simpan|indexeddb)/.test(lower)) return 'database';
  if (/(cpu|chip|prosesor|hardware|mesin|komputer|laptop)/.test(lower)) return 'cpu';
  if (/(cepat|boost|mulai|energi|kilat|otomatis|auto|cta|daftar)/.test(lower)) return 'zap';
  if (/(jaringan|network|koneksi|global|web|internet|online)/.test(lower)) return 'network';
  if (/(layer|arsitektur|struktur|komponen|sistem|susunan)/.test(lower)) return 'layers';
  if (/(cek|check|benar|tips|selesai|hasil|solusi|keunggulan|akreditasi|unggul)/.test(lower))
    return 'check';
  if (/(panah|lanjut|next|alur|step|langkah)/.test(lower)) return 'arrow-right';
  return 'sparkles';
}

/**
 * Style-aware animation presets so auto-generated Remotion scenes feel lively & cohesive.
 */
function getStylePresetBundle(style: AnimationStyleId): {
  titleAnim: AnimationPreset;
  badgeAnim: AnimationPreset;
  visualAnim: AnimationPreset;
  bodyAnim: AnimationPreset;
  transition: TransitionPreset;
} {
  switch (style) {
    case 'kinetic-energetic':
      return {
        titleAnim: 'kinetic-typography',
        badgeAnim: 'pop-bounce',
        visualAnim: 'pop-bounce',
        bodyAnim: 'spring-up',
        transition: 'zoom-blur',
      };
    case 'minimalist-editorial':
      return {
        titleAnim: 'mask-rise',
        badgeAnim: 'blur-reveal',
        visualAnim: 'fade-in',
        bodyAnim: 'slide-up',
        transition: 'fade',
      };
    case 'dark-glitch':
      return {
        titleAnim: 'glitch-in',
        badgeAnim: 'blur-reveal',
        visualAnim: 'shape-reveal',
        bodyAnim: 'slide-up',
        transition: 'wipe',
      };
    case 'tech-dynamic':
    default:
      return {
        titleAnim: 'mask-rise',
        badgeAnim: 'blur-reveal',
        visualAnim: 'spring-up',
        bodyAnim: 'slide-up',
        transition: 'slide-push',
      };
  }
}

/**
 * Extracts 3-4 clean steps/nodes from discussion text for automatic DiagramLayer generation.
 */
function extractDiagramNodes(
  title: string,
  discussion: string
): Array<{ id: string; label: string; sublabel?: string; highlight?: boolean }> {
  // 1. Check arrow-separated flow (A -> B -> C or A → B → C)
  const arrowParts = discussion
    .split(/\s*(?:->|→|=>|>)\s*/)
    .map((s) => s.replace(/^[\d.\-*•\s]+/, '').trim())
    .filter((s) => s.length >= 2 && s.length <= 36);

  if (arrowParts.length >= 2) {
    const picked = arrowParts.slice(0, 4);
    return picked.map((label, idx) => ({
      id: `node-${idx + 1}`,
      label: label.slice(0, 22),
      sublabel: `Tahap ${idx + 1}`,
      highlight: idx === Math.floor(picked.length / 2),
    }));
  }

  // 2. Check comma/semicolon/newline bullet items
  const listParts = discussion
    .split(/[\n;•|]+|,\s+(?=[A-Z0-9])/)
    .map((s) => s.replace(/^[\d.\-*•\s]+/, '').trim())
    .filter((s) => s.length >= 3);

  if (listParts.length >= 3) {
    return listParts.slice(0, 4).map((part, idx) => {
      const words = part.split(/\s+/);
      const label = words.slice(0, 3).join(' ').slice(0, 22);
      const sublabel = words.length > 3 ? words.slice(3, 6).join(' ').slice(0, 22) : `Step ${idx + 1}`;
      return {
        id: `node-${idx + 1}`,
        label,
        sublabel,
        highlight: idx === 1,
      };
    });
  }

  // 3. Fallback structured 3-step educational flow based on title
  const shortTopic = title.replace(/^(scene\s*\d+[:.\-\s]*)/i, '').trim().slice(0, 18) || 'Konsep';
  return [
    { id: 'node-1', label: 'Input', sublabel: 'Konteks Awal' },
    { id: 'node-2', label: shortTopic, sublabel: 'Proses Inti', highlight: true },
    { id: 'node-3', label: 'Output', sublabel: 'Hasil Nyata' },
  ];
}

/**
 * Extracts numeric metrics from discussion text (e.g., "AI 92%, Manual 54%") or creates clean comparison data.
 */
function extractChartData(
  discussion: string,
  accent: string,
  primary: string
): Array<{ label: string; value: number; suffix?: string; color?: string }> {
  const matches = Array.from(
    discussion.matchAll(/([A-Za-z][A-Za-z0-9\s/-]{1,18})[:=\s]+(\d+(?:\.\d+)?)\s*(%|x|jt|rb|k)?/gi)
  );
  if (matches.length >= 2) {
    return matches.slice(0, 4).map((m, idx) => ({
      label: m[1].trim().slice(0, 16),
      value: Number(m[2]),
      suffix: m[3] || '%',
      color: idx === matches.length - 1 || idx === 0 ? accent : primary,
    }));
  }

  return [
    { label: 'Sebelum', value: 42, suffix: '%', color: primary },
    { label: 'Optimasi', value: 74, suffix: '%', color: primary },
    { label: 'Target', value: 94, suffix: '%', color: accent },
  ];
}

/**
 * Extracts or generates a crisp code snippet for CodeLayer when visual kind is 'code'.
 */
function extractCodeSnippet(title: string, discussion: string): {
  variant: 'editor' | 'terminal';
  language: string;
  filename: string;
  code: string;
} {
  const lower = `${title} ${discussion}`.toLowerCase();
  const isTerminal = /(terminal|cli|bash|npm |pip |git |curl |command)/.test(lower);

  if (isTerminal) {
    return {
      variant: 'terminal',
      language: 'bash',
      filename: 'terminal',
      code: [
        `$ # ${title.slice(0, 36)}`,
        `$ npm install && npm run build`,
        `✓ Proses selesai dengan cepat & ringan`,
      ].join('\n'),
    };
  }

  const isJs = /(javascript|typescript|react|node|const |async |json)/.test(lower);
  if (isJs) {
    return {
      variant: 'editor',
      language: 'typescript',
      filename: 'demo.ts',
      code: [
        `// ${title.slice(0, 38)}`,
        `const result = await processData({`,
        `  mode: "auto-motion",`,
        `  status: "ready"`,
        `});`,
        `console.log(result);`,
      ].join('\n'),
    };
  }

  return {
    variant: 'editor',
    language: 'python',
    filename: 'main.py',
    code: [
      `# ${title.slice(0, 38)}`,
      `data = ["input", "proses", "hasil"]`,
      `output = [item.upper() for item in data]`,
      `print("Selesai:", output)`,
    ].join('\n'),
  };
}

/**
 * Picks 1-2 punchy keywords from title to highlight in accent color.
 */
function extractHighlightWords(title: string): string[] {
  const stop = new Set([
    'yang',
    'dan',
    'di',
    'ke',
    'dari',
    'untuk',
    'dengan',
    'pada',
    'dalam',
    'ini',
    'itu',
    'atau',
    'apa',
    'cara',
    'scene',
  ]);
  const words = title
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stop.has(w.toLowerCase()));
  return words.slice(-2);
}

/**
 * Builds a ready-to-copy AI Image / PNG Generation Prompt aligned with the active Brand Strategy.
 * Works with Gemini Imagen, ChatGPT/DALL-E, Midjourney, Leonardo, Ideogram, etc.
 */
export function buildImageGenerationPrompt(params: {
  sceneTitle: string;
  sceneDiscussion: string;
  imageFormat: SceneImageFormat;
  aspectRatioLabel: string;
  animationStyle: AnimationStyleId;
  customHint?: string;
  brand?: BrandVisualCorridor;
}): string {
  const {
    sceneTitle,
    sceneDiscussion,
    imageFormat,
    aspectRatioLabel,
    animationStyle,
    customHint,
    brand,
  } = params;

  const subject = (customHint?.trim() || sceneDiscussion.trim() || sceneTitle.trim() || 'Modern educational technology visual').trim();

  const styleMoodMap: Record<AnimationStyleId, string> = {
    'tech-dynamic': 'sleek modern tech editorial, soft studio rim light, subtle glassmorphism depth, ultra-clean commercial quality',
    'kinetic-energetic': 'vibrant modern social media editorial, bold dynamic angle, crisp high-contrast lighting, energetic contemporary look',
    'minimalist-editorial': 'Apple Keynote minimalist aesthetic, ultra-clean composition, soft diffused gallery lighting, refined premium materials',
    'dark-glitch': 'futuristic cyber-tech aesthetic, sleek obsidian tones, crisp neon rim highlights, high-precision digital art',
  };

  const brandLines = brand
    ? `Brand visual corridor: ${brand.institutionName} (${brand.shortName} — "${brand.tagline}"). Harmonize lighting, wardrobe/material accents, and color grading with Primary ${brand.primaryColor}, Accent ${brand.accentColor}, Secondary ${brand.secondaryColor}.`
    : 'Harmonize colors with a clean modern navy, cyan accent, and crisp neutral contrast.';

  if (imageFormat === 'png-cutout') {
    return [
      `Create a high-resolution isolated PNG cutout visual for: "${sceneTitle || 'Scene Visual'}".`,
      `Subject & Details: ${subject}.`,
      `Visual Style: ${styleMoodMap[animationStyle]}.`,
      brandLines,
      `PNG Cutout Requirements: Single clean hero subject centered with generous margin, isolated on a pure solid white or transparent background (ready for instant PNG background removal / sticker cutout), razor-sharp edges, soft grounded contact shadow only, NO background clutter, NO text, NO letters, NO watermark, NO logo.`,
      `Composition: Vertical/square friendly centered framing for ${aspectRatioLabel} motion video overlay.`,
    ].join('\n');
  }

  return [
    `Create a high-resolution modern editorial illustration / photo visual for: "${sceneTitle || 'Scene Visual'}".`,
    `Scene Concept & Details: ${subject}.`,
    `Visual Style: ${styleMoodMap[animationStyle]}.`,
    brandLines,
    `Composition & Framing: Clean focal point in the center with uncluttered negative space around edges so motion graphics & subtitles remain readable, aspect ratio tailored for ${aspectRatioLabel} video card (4:3 or 1:1 clean frame), crisp lighting, NO text, NO typography, NO watermark, NO distorted hands or artifacts.`,
  ].join('\n');
}

/**
 * Automatically builds a rich, stylish Remotion VideoScene directly inside the app!
 * - For visualType === 'remotion': builds real animated Diagrams, Charts, Code/Terminal, or Kinetic Typography + Icons.
 * - For visualType === 'image': builds an on-brand showcase frame ready for uploaded local PNG Cutout or Illustration.
 */
export function buildAutoRemotionScene(params: {
  id: string;
  index: number;
  title: string;
  discussion: string;
  subtitle?: string;
  duration: number;
  visualType: SceneVisualType;
  remotionKind?: RemotionVisualKind;
  imageFormat?: SceneImageFormat;
  imageSrc?: string;
  width: number;
  height: number;
  background: string;
  primary: string;
  accent: string;
  text: string;
  animationStyle: AnimationStyleId;
}): VideoScene {
  const {
    id,
    index,
    title,
    discussion,
    subtitle,
    duration,
    visualType,
    remotionKind = 'auto',
    imageFormat = 'illustration',
    imageSrc,
    width,
    height,
    background,
    primary,
    accent,
    text,
    animationStyle,
  } = params;

  const cx = Math.round(width / 2);
  const isLandscape = width > height;
  const isSquare = width === height;
  const presets = getStylePresetBundle(animationStyle);
  const cleanTitle = title.trim() || `Scene ${index + 1}`;
  const cleanDiscussion = discussion.trim();
  const cleanSubtitle =
    subtitle?.trim() ||
    (cleanDiscussion
      ? cleanDiscussion.slice(0, 130)
      : `${cleanTitle} — visual motion otomatis.`);

  // Safe-zone Y coordinates respecting Brand Header (top) & Karaoke Subtitle (bottom)
  const tagY = isLandscape ? 175 : isSquare ? 180 : 240;
  const titleY = isLandscape ? 275 : isSquare ? 290 : 380;
  const visualCenterY = isLandscape ? 580 : isSquare ? 590 : 980;
  const bodyY = isLandscape ? 830 : isSquare ? 835 : 1420;
  const contentWidth = Math.round(width * (isLandscape ? 0.78 : 0.86));

  const layers: VideoLayer[] = [
    {
      id: `${id}-tag`,
      type: 'text',
      text: `SCENE ${String(index + 1).padStart(2, '0')}`,
      position: { x: cx, y: tagY },
      style: {
        fontSize: isLandscape ? 22 : 26,
        fontWeight: 800,
        color: accent,
        align: 'center',
        letterSpacing: 3.2,
      },
      animation: { in: presets.badgeAnim, duration: 15, delay: 0 },
    },
    {
      id: `${id}-title`,
      type: 'text',
      text: cleanTitle,
      position: { x: cx, y: titleY },
      style: {
        fontSize: isLandscape ? 52 : isSquare ? 48 : 60,
        fontWeight: 800,
        color: text,
        align: 'center',
        maxWidth: contentWidth,
        lineHeight: 1.15,
        highlightWords: extractHighlightWords(cleanTitle),
        highlightColor: accent,
      },
      animation: { in: presets.titleAnim, duration: 22, delay: 6 },
    },
  ];

  // CASE A: IMAGE / PNG SCENE (User generates via Image Prompt & uploads locally!)
  if (visualType === 'image') {
    const isPng = imageFormat === 'png-cutout';
    const imgW = Math.round(width * (isLandscape ? 0.44 : isPng ? 0.64 : 0.78));
    const imgH = Math.round(height * (isLandscape ? 0.44 : isPng ? 0.34 : 0.31));

    if (imageSrc?.trim()) {
      if (!isPng) {
        layers.push({
          id: `${id}-frame`,
          type: 'shape',
          shape: 'rectangle',
          position: { x: cx, y: visualCenterY },
          size: { width: imgW + 22, height: imgH + 22 },
          opacity: 0.72,
          style: {
            fill: 'transparent',
            stroke: accent,
            strokeWidth: 3,
            borderRadius: 26,
          },
          animation: { in: 'animated-border', duration: 24, delay: 10 },
        });
      } else {
        // Subtle spotlight halo behind PNG cutout so it feels floating & stylish
        layers.push({
          id: `${id}-halo`,
          type: 'shape',
          shape: 'circle',
          position: { x: cx, y: visualCenterY },
          size: { width: Math.round(imgW * 0.85), height: Math.round(imgW * 0.85) },
          opacity: 0.14,
          style: {
            fill: accent,
          },
          animation: { in: 'scale-in', duration: 24, delay: 8 },
        });
      }

      layers.push({
        id: `${id}-img`,
        type: 'image',
        mediaType: 'image',
        src: imageSrc.trim(),
        position: { x: cx, y: visualCenterY },
        size: { width: imgW, height: imgH },
        style: {
          borderRadius: isPng ? 0 : 20,
          objectFit: isPng ? 'contain' : 'cover',
          shadow: true,
        },
        animation: { in: isPng ? 'pop-bounce' : 'image-reveal', duration: 24, delay: 14 },
      });
    } else {
      // Clean on-brand placeholder until user uploads the generated image/PNG
      layers.push(
        {
          id: `${id}-placeholder-box`,
          type: 'shape',
          shape: 'rectangle',
          position: { x: cx, y: visualCenterY },
          size: { width: imgW, height: imgH },
          opacity: 0.35,
          style: {
            fill: primary,
            stroke: accent,
            strokeWidth: 3,
            borderRadius: 24,
          },
          animation: { in: 'animated-border', duration: 24, delay: 12 },
        },
        {
          id: `${id}-placeholder-icon`,
          type: 'image',
          mediaType: 'icon',
          iconName: 'sparkles',
          position: { x: cx, y: visualCenterY - 46 },
          size: { width: 92, height: 92 },
          style: { color: accent },
          animation: { in: 'pop-bounce', duration: 20, delay: 16 },
        },
        {
          id: `${id}-placeholder-label`,
          type: 'text',
          text: isPng
            ? 'Upload PNG Cutout dari Prompt Gambar di Panel Kiri'
            : 'Upload Gambar / Ilustrasi dari Prompt di Panel Kiri',
          position: { x: cx, y: visualCenterY + 52 },
          style: {
            fontSize: isLandscape ? 24 : 28,
            fontWeight: 700,
            color: text,
            align: 'center',
            maxWidth: imgW - 60,
          },
          animation: { in: 'fade-in', duration: 18, delay: 20 },
        }
      );
    }

    if (cleanDiscussion) {
      layers.push({
        id: `${id}-caption`,
        type: 'text',
        text: cleanDiscussion.slice(0, 120),
        position: { x: cx, y: bodyY },
        style: {
          fontSize: isLandscape ? 26 : 32,
          fontWeight: 500,
          color: text,
          align: 'center',
          maxWidth: contentWidth,
          lineHeight: 1.4,
        },
        animation: { in: presets.bodyAnim, duration: 20, delay: 22 },
      });
    }

    return {
      id,
      name: cleanTitle,
      duration,
      background,
      subtitle: cleanSubtitle,
      layers,
      transition: { type: presets.transition, duration: 15, direction: 'left' },
    };
  }

  // CASE B: REMOTION AUTO-GENERATED VISUAL (App directly builds rich motion graphics!)
  const inferred = inferVisualTypeFromText(cleanTitle, cleanDiscussion);
  const resolvedKind: Exclude<RemotionVisualKind, 'auto'> =
    remotionKind === 'auto' ? inferred.remotionKind : remotionKind;

  if (resolvedKind === 'code') {
    const snippet = extractCodeSnippet(cleanTitle, cleanDiscussion);
    layers.push({
      id: `${id}-code`,
      type: 'code',
      variant: snippet.variant,
      language: snippet.language,
      filename: snippet.filename,
      typing: true,
      highlightLines: [2],
      code: snippet.code,
      position: { x: cx, y: visualCenterY },
      size: {
        width: contentWidth,
        height: isLandscape ? 330 : isSquare ? 340 : 440,
      },
      style: { theme: 'dark', fontSize: isLandscape ? 24 : 26 },
      animation: { in: presets.visualAnim, duration: 24, delay: 14 },
    });
  } else if (resolvedKind === 'chart') {
    const data = extractChartData(cleanDiscussion, accent, primary);
    layers.push({
      id: `${id}-chart`,
      type: 'chart',
      variant: 'bar',
      title: cleanTitle.slice(0, 32),
      data,
      position: { x: cx, y: visualCenterY },
      size: {
        width: contentWidth,
        height: isLandscape ? 360 : isSquare ? 370 : 480,
      },
      animation: { in: presets.visualAnim, duration: 28, delay: 14 },
    });
  } else if (resolvedKind === 'diagram') {
    const nodes = extractDiagramNodes(cleanTitle, cleanDiscussion);
    layers.push({
      id: `${id}-diagram`,
      type: 'diagram',
      variant: 'process',
      nodes,
      position: { x: cx, y: visualCenterY },
      size: {
        width: contentWidth,
        height: isLandscape ? 250 : isSquare ? 260 : 300,
      },
      animation: { in: presets.visualAnim, duration: 24, delay: 14 },
    });
  } else {
    // Kinetic Typography + Hero Icon + Stylish Accent Card
    const iconName = pickIconForTopic(`${cleanTitle} ${cleanDiscussion}`);
    const cardW = contentWidth;
    const cardH = isLandscape ? 280 : isSquare ? 300 : 380;

    layers.push(
      {
        id: `${id}-hero-halo`,
        type: 'shape',
        shape: 'circle',
        position: { x: cx, y: visualCenterY - (isLandscape ? 80 : 120) },
        size: { width: 170, height: 170 },
        opacity: 0.16,
        style: { fill: accent },
        animation: { in: 'scale-in', duration: 20, delay: 10 },
      },
      {
        id: `${id}-hero-icon`,
        type: 'image',
        mediaType: 'icon',
        iconName,
        position: { x: cx, y: visualCenterY - (isLandscape ? 80 : 120) },
        size: { width: 104, height: 104 },
        style: { color: accent },
        animation: { in: 'pop-bounce', duration: 20, delay: 12 },
      },
      {
        id: `${id}-card-border`,
        type: 'shape',
        shape: 'rectangle',
        position: { x: cx, y: visualCenterY + (isLandscape ? 75 : 115) },
        size: { width: cardW, height: cardH },
        opacity: 0.35,
        style: {
          fill: primary,
          stroke: accent,
          strokeWidth: 3,
          borderRadius: 24,
        },
        animation: { in: 'animated-border', duration: 24, delay: 14 },
      },
      {
        id: `${id}-card-body`,
        type: 'text',
        text:
          cleanDiscussion ||
          `Poin utama: ${cleanTitle}. Visual motion ini dibuat otomatis oleh Remotion.`,
        position: { x: cx, y: visualCenterY + (isLandscape ? 75 : 115) },
        style: {
          fontSize: isLandscape ? 30 : 36,
          fontWeight: 600,
          color: text,
          align: 'center',
          maxWidth: cardW - 72,
          lineHeight: 1.45,
        },
        animation: { in: presets.bodyAnim, duration: 22, delay: 18 },
      }
    );
  }

  // Supporting takeaway below diagram/chart/code
  if (resolvedKind !== 'typography' && cleanDiscussion) {
    layers.push({
      id: `${id}-takeaway`,
      type: 'text',
      text: cleanDiscussion.slice(0, 125),
      position: { x: cx, y: bodyY },
      style: {
        fontSize: isLandscape ? 25 : 31,
        fontWeight: 500,
        color: text,
        align: 'center',
        maxWidth: contentWidth,
        lineHeight: 1.42,
      },
      animation: { in: presets.bodyAnim, duration: 20, delay: 24 },
    });
  }

  return {
    id,
    name: cleanTitle,
    duration,
    background,
    subtitle: cleanSubtitle,
    layers,
    transition: { type: presets.transition, duration: 15, direction: 'left' },
  };
}

/**
 * Convenience helper to rebuild a single scene using the active MotionVideoDocument settings.
 */
export function buildAutoSceneForDocument(params: {
  document: MotionVideoDocument;
  sceneIndex: number;
  title: string;
  discussion: string;
  subtitle?: string;
  visualType: SceneVisualType;
  remotionKind?: RemotionVisualKind;
  imageFormat?: SceneImageFormat;
  imageSrc?: string;
}): VideoScene {
  const { document: doc, sceneIndex, ...rest } = params;
  const target = doc.scenes[sceneIndex];
  return buildAutoRemotionScene({
    id: target?.id ?? `scene-${String(sceneIndex + 1).padStart(2, '0')}`,
    index: sceneIndex,
    duration: target?.duration ?? 5,
    width: doc.config.width,
    height: doc.config.height,
    background: target?.background ?? doc.config.background,
    primary: doc.theme.primary,
    accent: doc.theme.accent,
    text: doc.theme.text,
    animationStyle: doc.config.animationStyle ?? 'tech-dynamic',
    ...rest,
  });
}
