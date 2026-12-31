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
  /\b(png|cutout|cut-out|transparan|transparent|foto|photo|ilustrasi|illustration|karakter|character|maskot|mascot|mockup|potret|portrait|gambar|image|3d render|3d object|upload foto|upload gambar)\b/i;

const PNG_CUTOUT_KEYWORDS =
  /\b(png|cutout|cut-out|transparan|transparent|tanpa background|no background|isolated|objek lepas|produk lepas|karakter lepas)\b/i;

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function safeHexColor(val: string | undefined | null, fallback: string): string {
  const cleaned = (val ?? '').trim();
  if (
    cleaned === 'transparent' ||
    HEX_COLOR_RE.test(cleaned) ||
    /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)$/.test(cleaned)
  ) {
    return cleaned;
  }
  return fallback;
}

const CODE_KEYWORDS =
  /\b(code|kode|coding|python|javascript|typescript|terminal|cli|bash|json|api|script|sql|html|css|syntax|import |def |const |function |pip |npm )\b/i;

const CHART_KEYWORDS =
  /\b(chart|grafik|statistik|stat|persen|%|perbandingan|metrik|metric|angka|pertumbuhan|growth|score|skor|akurasi|benchmark|ranking|bar chart|pie|counter|vs\.?)\b/i;

const DIAGRAM_KEYWORDS =
  /\b(diagram|alur|flow|flowchart|arsitektur|architecture|pipeline|tahap|langkah|step|proses|process|mekanisme|workflow|skema|hubungan|koneksi|cara kerja|->|→)\b/i;

/**
 * Removes unnatural script-structure prefixes/tags that LLMs often leak into titles or subtitles
 * (e.g. "Hook: Kenapa AI Penting?", "Kesimpulan - Mulai Sekarang", "[CTA] Daftar yuk!", "Scene 01: ...").
 */
export function sanitizeNaturalCopy(raw: string): string {
  if (!raw) return '';
  let text = raw.trim();

  // Strip bracketed structure tags at start or end: [Hook], (Kesimpulan), 【CTA】
  text = text
    .replace(
      /^(?:\[|\(|【)\s*(?:hook|opening|intro|pembukaan|pendahuluan|isi|masalah|problem|solusi|solution|penjelasan|pembahasan|contoh|demo|kesimpulan|penutup|closing|outro|cta|call\s*to\s*action|scene\s*\d*|slide\s*\d*|bagian\s*\d*)\s*(?:\]|\)|】)\s*[:\-–—|]*\s*/gi,
      ''
    )
    .replace(
      /\s*(?:\[|\(|【)\s*(?:hook|opening|intro|pembukaan|pendahuluan|kesimpulan|penutup|closing|outro|cta|call\s*to\s*action)\s*(?:\]|\)|】)\s*$/gi,
      ''
    );

  // Strip leading structure labels followed by ":", "-", "–", "—", or "|"
  // Loop up to 2 times to handle nested prefixes like "Scene 1 - Hook: ..."
  for (let i = 0; i < 2; i++) {
    const next = text.replace(
      /^(?:scene\s*\d+|slide\s*\d+|bagian\s*\d+|tahap\s*\d+|hook|opening|intro|pembukaan|pendahuluan|latar\s*belakang|isi\s*materi|isi|masalah|problem|solusi|solution|penjelasan|pembahasan|contoh\s*kasus|contoh|demo|kesimpulan\s*(?:&|dan)?\s*cta|kesimpulan|rangkuman|penutup\s*(?:&|dan)?\s*cta|penutup|closing|outro|call\s*to\s*action|cta)\s*(?:[:\-–—|]|(?=\s+[A-Z]))\s*/i,
      ''
    );
    if (next === text) break;
    text = next.trim();
  }

  return text.trim();
}

/**
 * Strips leading production-directive verbs (e.g. "Tampilkan diagram...", "Jelaskan 3 langkah...")
 * so director instructions NEVER leak onto the actual video canvas!
 */
function stripDirectorPrefix(raw: string): string {
  return raw
    .replace(
      /^(?:tolong\s+)?(?:tampilkan|perlihatkan|buatkan|buat|jelaskan|gunakan|pakai|visualisasikan|ilustrasikan|gambarkan|tunjukkan|sajikan|berikan|munculkan|hadirkan)\s+(?:animasi\s+)?(?:visual\s+)?(?:diagram\s+|flowchart\s+|grafik\s+|chart\s+|kode\s+|snippet\s+|ikon\s+|kinetic\s+typography\s+)?(?:tentang\s+|mengenai\s+|berupa\s+|dengan\s+|untuk\s+|yang\s+)?/i,
      ''
    )
    .trim();
}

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

  // Prioritize Remotion when explicit technical motion visuals (code/chart/diagram) are requested
  // unless user explicitly requested a PNG cutout or photo/image upload.
  const hasStrongRemotionSignal = wantsCode || wantsChart || wantsDiagram;
  const visualType: SceneVisualType =
    wantsPng || (wantsImage && !hasStrongRemotionSignal) ? 'image' : 'remotion';
  const imageFormat: SceneImageFormat = wantsPng ? 'png-cutout' : 'illustration';

  return { visualType, imageFormat, remotionKind };
}

/**
 * Picks a contextual built-in SVG icon matching the scene's topic.
 */
function pickIconForTopic(text: string): IconName {
  const lower = text.toLowerCase();
  if (/(ai|otak|brain|neural|llm|nlp|embedding|cerdas|pintar|model)/.test(lower)) return 'brain';
  if (/(kode|code|python|js|program|dev|terminal|script)/.test(lower)) return 'code';
  if (/(database|server|sql|penyimpanan|simpan|indexeddb|data)/.test(lower)) return 'database';
  if (/(cpu|chip|prosesor|hardware|mesin|komputer|laptop|teknologi)/.test(lower)) return 'cpu';
  if (/(cepat|boost|mulai|energi|kilat|otomatis|auto|cta|daftar|promo)/.test(lower)) return 'zap';
  if (/(jaringan|network|koneksi|global|web|internet|online|digital)/.test(lower)) return 'network';
  if (/(layer|arsitektur|struktur|komponen|sistem|susunan|modul)/.test(lower)) return 'layers';
  if (/(cek|check|benar|tips|selesai|hasil|solusi|keunggulan|akreditasi|unggul|akurat)/.test(lower))
    return 'check';
  if (/(panah|lanjut|next|alur|step|langkah|proses)/.test(lower)) return 'arrow-right';
  return 'sparkles';
}

function getStylePresetBundle(style: AnimationStyleId): {
  titleAnim: AnimationPreset;
  badgeAnim: AnimationPreset;
  visualAnim: AnimationPreset;
  transition: TransitionPreset;
} {
  switch (style) {
    case 'kinetic-energetic':
      return {
        titleAnim: 'kinetic-typography',
        badgeAnim: 'pop-bounce',
        visualAnim: 'pop-bounce',
        transition: 'zoom-blur',
      };
    case 'minimalist-editorial':
      return {
        titleAnim: 'mask-rise',
        badgeAnim: 'blur-reveal',
        visualAnim: 'fade-in',
        transition: 'fade',
      };
    case 'neubrutalism':
      return {
        titleAnim: 'pop-bounce',
        badgeAnim: 'pop-bounce',
        visualAnim: 'scale-in',
        transition: 'slide-push',
      };
    case 'dark-glitch':
      return {
        titleAnim: 'glitch-in',
        badgeAnim: 'blur-reveal',
        visualAnim: 'shape-reveal',
        transition: 'wipe',
      };
    case 'tech-dynamic':
    default:
      return {
        titleAnim: 'mask-rise',
        badgeAnim: 'blur-reveal',
        visualAnim: 'spring-up',
        transition: 'slide-push',
      };
  }
}

/**
 * Extracts 2-4 crisp bullet/step labels from discussion text (supporting arrows, colons,
 * Indonesian flow words like "mulai dari ... lalu ... hingga ...", bullets, and commas).
 */
function extractStructuredPoints(discussion: string): string[] {
  const cleaned = discussion.trim();
  if (!cleaned) return [];

  // 1. Arrow-separated flow (A -> B -> C or A → B → C)
  if (/(?:->|→|=>)/.test(cleaned)) {
    const colonTail = cleaned.includes(':') ? cleaned.split(':').slice(1).join(':') : cleaned;
    const parts = colonTail
      .split(/\s*(?:->|→|=>)\s*/)
      .map((s) => stripDirectorPrefix(s).replace(/^[\d.\-*•\s]+/, '').replace(/[.;]+$/, '').trim())
      .filter((s) => s.length >= 2);
    if (parts.length >= 2) return parts.slice(0, 4);
  }

  // 2. Colon followed by list ("3 keunggulan: A, B, dan C")
  const colonMatch = cleaned.match(/:\s*(.+)$/);
  const listSource = colonMatch ? colonMatch[1] : stripDirectorPrefix(cleaned);

  // Only treat as a multi-point list if explicit list delimiters exist (colon, newline, bullet, semicolon, comma, or sequential flow words)
  const hasExplicitListDelimiters =
    Boolean(colonMatch) ||
    /[\n;•|,]|\bmulai\s+dari\b|\blalu\b|\bkemudian\b|\bhingga\b|\bsampai\b/i.test(listSource);

  if (!hasExplicitListDelimiters) {
    return [];
  }

  // 3. Indonesian sequential phrasing ("mulai dari X, Y, hingga Z" / "dari X lalu Y sampai Z")
  const seqCleaned = listSource
    .replace(/^.*?\bmulai\s+dari\s+/i, '')
    .replace(/^(?:alur\s+|proses\s+|tahapan\s+|langkah\s+)?(?:dari\s+)/i, '')
    .replace(/\s+(?:lalu|kemudian|hingga|sampai|dan)\s+/gi, ', ');

  const META_VISUAL_PHRASE =
    /^(?:kinetic\s+typography|ikon\s+utama|animasi|visual|diagram|flowchart|grafik|chart|background|pertanyaan\s+pemantik)/i;

  const rawItems = seqCleaned
    .split(/[\n;•|]+|,\s+/)
    .map((s) =>
      s
        .replace(/^[\d.\-*•)\s]+/, '')
        .replace(/^(?:dan|atau|serta|lalu|kemudian|hingga|sampai)\s+/i, '')
        .replace(/[.;]+$/, '')
        .trim()
    )
    .filter((s) => s.length >= 3 && s.length <= 56 && !META_VISUAL_PHRASE.test(s));

  if (rawItems.length >= 2) {
    return rawItems.slice(0, 4);
  }

  return [];
}

/**
 * Builds 3-4 concise diagram nodes from title + discussion (never leaking raw instructions!).
 */
function extractDiagramNodes(
  title: string,
  discussion: string
): Array<{ id: string; label: string; sublabel?: string; highlight?: boolean }> {
  const points = extractStructuredPoints(discussion);
  if (points.length >= 2) {
    return points.slice(0, 4).map((item, idx) => {
      const words = item.split(/\s+/);
      const label = words.slice(0, 3).join(' ').slice(0, 24);
      const sublabel =
        words.length > 3 ? words.slice(3, 7).join(' ').slice(0, 28) : `Langkah 0${idx + 1}`;
      return {
        id: `node-${idx + 1}`,
        label,
        sublabel,
        highlight: idx === Math.floor(points.length / 2),
      };
    });
  }

  const cleanTopic = title
    .replace(/^(scene\s*\d+[:.\-\s]*)/i, '')
    .replace(/^(hook|intro|penutup|cta)[:.\-\s]*/i, '')
    .trim();
  const topicWords = cleanTopic.split(/\s+/).slice(0, 3).join(' ').slice(0, 22) || 'Konsep Inti';

  return [
    { id: 'node-1', label: '1. Input & Konteks', sublabel: 'Identifikasi masalah' },
    { id: 'node-2', label: `2. ${topicWords}`, sublabel: 'Proses utama', highlight: true },
    { id: 'node-3', label: '3. Hasil & Dampak', sublabel: 'Implementasi nyata' },
  ];
}

/**
 * Extracts numeric metrics (supports years like "2023 45%", "AI: 92%", "A vs B") or creates clean comparison data.
 */
function extractChartData(
  title: string,
  discussion: string,
  accent: string,
  primary: string
): {
  variant: 'bar' | 'progress' | 'counter';
  data: Array<{ label: string; value: number; suffix?: string; color?: string }>;
} {
  // Match alphanumeric labels including years: "2023 45%", "AI: 92%", "Model A = 88%"
  const matches = Array.from(
    discussion.matchAll(
      /([A-Za-z0-9][A-Za-z0-9\s/-]{0,16}?)[:=\s]+(\d+(?:\.\d+)?)\s*(%|x|jt|rb|k|dtk|jam|menit)?(?=[,;\n.]|\s|$)/gi
    )
  ).filter((m) => {
    const lbl = m[1].trim();
    // Avoid matching standalone leading numbers like "3 langkah"
    return lbl.length >= 2 && !/^(dan|atau|dengan|untuk|pada|dari|ke|di)$/i.test(lbl);
  });

  if (matches.length >= 2) {
    const items = matches.slice(0, 4).map((m, idx) => ({
      label: m[1].trim().slice(0, 16),
      value: Number(m[2]),
      suffix: m[3] || '%',
      color: idx === matches.length - 1 ? accent : primary,
    }));
    const variant =
      /progress|progres|bar horizontal/i.test(discussion)
        ? 'progress'
        : /counter|angka besar|statistik/i.test(discussion)
          ? 'counter'
          : 'bar';
    return { variant, data: items };
  }

  // Check "X vs Y" comparison pattern
  const vsMatch = `${title} ${discussion}`.match(
    /([A-Za-z0-9][A-Za-z0-9\s]{1,14})\s+vs\.?\s+([A-Za-z0-9][A-Za-z0-9\s]{1,14})/i
  );
  if (vsMatch) {
    return {
      variant: 'bar',
      data: [
        { label: vsMatch[1].trim().slice(0, 15), value: 46, suffix: '%', color: primary },
        { label: vsMatch[2].trim().slice(0, 15), value: 92, suffix: '%', color: accent },
      ],
    };
  }

  return {
    variant: /counter|statistik/i.test(discussion) ? 'counter' : 'progress',
    data: [
      { label: 'Kecepatan', value: 88, suffix: '%', color: primary },
      { label: 'Efisiensi', value: 94, suffix: '%', color: accent },
      { label: 'Akurasi', value: 97, suffix: '%', color: accent },
    ],
  };
}

/**
 * Builds a clean, topic-relevant code snippet for CodeLayer (never echoing raw director instructions).
 */
function extractCodeSnippet(
  title: string,
  discussion: string
): {
  variant: 'editor' | 'terminal';
  language: string;
  filename: string;
  code: string;
} {
  // If discussion includes inline fenced/backtick code, use it directly
  const inlineCode = discussion.match(/`([^`]{8,180})`/);
  const lower = `${title} ${discussion}`.toLowerCase();
  const isTerminal = /(terminal|cli|bash|npm |pip |git |curl |command)/.test(lower);

  if (inlineCode) {
    return {
      variant: isTerminal ? 'terminal' : 'editor',
      language: isTerminal ? 'bash' : 'python',
      filename: isTerminal ? 'terminal' : 'snippet.py',
      code: inlineCode[1].trim(),
    };
  }

  const shortComment = title.replace(/^(scene\s*\d+[:.\-\s]*)/i, '').trim().slice(0, 34);

  if (isTerminal) {
    return {
      variant: 'terminal',
      language: 'bash',
      filename: 'terminal — bash',
      code: [
        `# ${shortComment || 'Jalankan perintah'}`,
        `npm install && npm run build`,
        `✓ Build berhasil & siap digunakan`,
      ].join('\n'),
    };
  }

  if (/(embedding|vector|token|nlp|llm|ai|openai|gemini)/.test(lower)) {
    return {
      variant: 'editor',
      language: 'python',
      filename: 'embedding.py',
      code: [
        `# ${shortComment || 'NLP Embedding Demo'}`,
        `tokens = ["kampus", "digital", "kreatif"]`,
        `vectors = model.encode(tokens)`,
        `print("Dimensi:", vectors.shape)`,
      ].join('\n'),
    };
  }

  if (/(javascript|typescript|react|node|json|api|web)/.test(lower)) {
    return {
      variant: 'editor',
      language: 'typescript',
      filename: 'app.ts',
      code: [
        `// ${shortComment || 'Demo Kode'}`,
        `const result = await fetchData({`,
        `  mode: "realtime",`,
        `  optimized: true,`,
        `});`,
        `console.log(result.status);`,
      ].join('\n'),
    };
  }

  return {
    variant: 'editor',
    language: 'python',
    filename: 'main.py',
    code: [
      `# ${shortComment || 'Implementasi Kode'}`,
      `items = ["input", "proses", "output"]`,
      `hasil = [x.upper() for x in items]`,
      `print("Selesai:", hasil)`,
    ].join('\n'),
  };
}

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

export interface ImageSlotSpec {
  width: number;
  height: number;
  aspectLabel: string;
  pixelLabel: string;
}

/**
 * Computes the EXACT canvas slot size & strict aspect ratio for an uploaded image/PNG
 * so the AI image prompt and Remotion layout match 1:1 with zero cropping or overflow.
 */
export function getImageSlotSpec(
  canvasWidth: number,
  canvasHeight: number,
  imageFormat: SceneImageFormat
): ImageSlotSpec {
  const isLandscape = canvasWidth > canvasHeight;
  const isSquare = canvasWidth === canvasHeight;

  if (imageFormat === 'png-cutout') {
    const side = isLandscape
      ? Math.round(canvasHeight * 0.48)
      : isSquare
        ? Math.round(canvasWidth * 0.48)
        : Math.round(canvasWidth * 0.64);
    return {
      width: side,
      height: side,
      aspectLabel: '1:1 Square',
      pixelLabel: `${side}×${side} px`,
    };
  }

  if (isLandscape) {
    const w = Math.round(canvasWidth * 0.46);
    const h = Math.round((w * 9) / 16);
    return { width: w, height: h, aspectLabel: '16:9 Landscape', pixelLabel: `${w}×${h} px` };
  }

  if (isSquare) {
    const w = Math.round(canvasWidth * 0.72);
    const h = Math.round((w * 9) / 16);
    return { width: w, height: h, aspectLabel: '16:9 Card', pixelLabel: `${w}×${h} px` };
  }

  // 9:16 Reels / TikTok: strict 4:3 card fits cleanly between Title and Reels/TikTok Subtitle Safe Zone!
  const w = Math.round(canvasWidth * 0.8);
  const h = Math.round((w * 3) / 4);
  return { width: w, height: h, aspectLabel: '4:3 Landscape', pixelLabel: `${w}×${h} px` };
}

/**
 * Builds a concise, STRICT-SIZE AI Image / PNG Generation Prompt aligned with the active Brand Strategy
 * and the exact canvas slot dimensions so generated visuals fit cleanly without oversized cropping.
 */
export function buildImageGenerationPrompt(params: {
  sceneTitle: string;
  sceneDiscussion: string;
  imageFormat: SceneImageFormat;
  aspectRatioLabel: string;
  canvasWidth?: number;
  canvasHeight?: number;
  animationStyle: AnimationStyleId;
  customHint?: string;
  brand?: BrandVisualCorridor;
}): string {
  const {
    sceneTitle,
    sceneDiscussion,
    imageFormat,
    canvasWidth = 1080,
    canvasHeight = 1920,
    animationStyle,
    customHint,
    brand,
  } = params;

  const slot = getImageSlotSpec(canvasWidth, canvasHeight, imageFormat);
  const subject = (
    customHint?.trim() ||
    stripDirectorPrefix(sceneDiscussion.trim()) ||
    sceneTitle.trim() ||
    'Modern educational technology visual'
  )
    .replace(/\s+/g, ' ')
    .slice(0, 180);

  const styleShortMap: Record<AnimationStyleId, string> = {
    'tech-dynamic': 'clean modern tech editorial, soft studio rim light',
    'kinetic-energetic': 'vibrant crisp contemporary editorial, clean lighting',
    neubrutalism:
      'bold Neubrutalism editorial illustration, thick black outlines, flat bright primary colors (#FFEB3B, #FF5252, #2196F3), zero gradients, crisp graphic poster feel',
    'minimalist-editorial': 'minimalist Apple Keynote aesthetic, soft diffused light',
    'dark-glitch': 'sleek dark futuristic tech style, crisp neon rim accent',
  };

  const brandTone = brand
    ? `Brand palette (${brand.shortName}): Primary ${brand.primaryColor}, Accent ${brand.accentColor}, Secondary ${brand.secondaryColor}.`
    : 'Palette: clean deep navy, cyan accent, crisp neutral contrast.';

  if (imageFormat === 'png-cutout') {
    return [
      `STRICT SIZE & RATIO: ${slot.aspectLabel} (target slot ${slot.pixelLabel}).`,
      `SUBJECT (PNG Cutout): ${subject}.`,
      `STRICT FRAMING: Single hero subject centered, occupying ONLY 65% of canvas height with >=18% empty white margin on all 4 sides. Never zoom too close, never crop any part of the object.`,
      `STYLE: ${styleShortMap[animationStyle]}. ${brandTone}`,
      `RULES: Isolated on pure solid white/transparent background for clean PNG cutout, sharp edges, NO background scene, NO text, NO letters, NO logo, NO watermark.`,
    ].join('\n');
  }

  return [
    `STRICT SIZE & RATIO: ${slot.aspectLabel} (target slot ${slot.pixelLabel}).`,
    `SUBJECT: ${subject}.`,
    `STRICT FRAMING: Balanced medium shot centered in frame; main focal point fits comfortably inside the inner 70% area with clean uncluttered margins on all sides — never oversized close-up, never cut off at edges.`,
    `STYLE: ${styleShortMap[animationStyle]}. ${brandTone}`,
    `RULES: Clean modern composition ready for video card overlay, NO text, NO typography, NO watermark, NO extra borders.`,
  ].join('\n');
}

/**
 * Automatically builds a rich, stylish Remotion VideoScene directly inside the app!
 * IMPORTANT: `discussion` (Arahan Pembahasan) is ONLY analyzed to construct visuals
 * (diagrams, charts, code, structured points) and is NEVER printed raw onto the video!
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
  fps?: number;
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
    fps = 30,
    background: rawBackground,
    primary: rawPrimary,
    accent: rawAccent,
    text: rawText,
    animationStyle,
  } = params;

  const background = safeHexColor(rawBackground, '#0B023E');
  const primary = safeHexColor(rawPrimary, '#1A1154');
  const accent = safeHexColor(rawAccent, '#4CC9D8');
  const text = safeHexColor(rawText, '#FFFFFF');
  const safeDuration = Math.max(0.5, Math.min(120, Number.isFinite(duration) ? duration : 5));
  const sceneFrames = Math.max(1, Math.round(safeDuration * Math.max(15, fps)));
  const safeTransitionFrames = Math.min(15, Math.max(0, Math.floor((sceneFrames - 1) / 3)));

  const cx = Math.round(width / 2);
  const isLandscape = width > height;
  const isSquare = width === height;
  const presets = getStylePresetBundle(animationStyle);
  const rawCleanTitle = sanitizeNaturalCopy(title) || `Topik ${index + 1}`;
  const cleanTitle = rawCleanTitle.slice(0, 118);
  const cleanDiscussion = discussion.trim();
  const cleanSubtitle = (sanitizeNaturalCopy(subtitle ?? '') || cleanTitle).slice(0, 480);

  // Safe-zone Y coordinates respecting Brand Header (top) & IG Reels/TikTok Subtitle Safe Zone (bottom)
  // No unnatural "SCENE 01" label above title — the top-right badge already shows 01/05 cleanly!
  const titleY = isLandscape ? 235 : isSquare ? 245 : 315;
  const visualCenterY = isLandscape ? 575 : isSquare ? 590 : 880;
  const contentWidth = Math.round(width * (isLandscape ? 0.78 : 0.84));
  const isBrutal = animationStyle === 'neubrutalism';

  const layers: VideoLayer[] = [
    {
      id: `${id}-title`,
      type: 'text',
      text: cleanTitle,
      position: { x: cx, y: titleY },
      style: {
        fontSize: isLandscape ? 54 : isSquare ? 50 : 64,
        fontWeight: 800,
        color: isBrutal ? '#000000' : text,
        align: 'center',
        maxWidth: contentWidth,
        lineHeight: 1.14,
        highlightWords: extractHighlightWords(cleanTitle),
        highlightColor: isBrutal ? '#FFEB3B' : accent,
      },
      animation: { in: presets.titleAnim, duration: 20, delay: 2 },
    },
  ];

  // CASE A: IMAGE / PNG SCENE — Exact Slot Dimensions matching getImageSlotSpec()!
  if (visualType === 'image') {
    const isPng = imageFormat === 'png-cutout';
    const slot = getImageSlotSpec(width, height, imageFormat);
    const imgW = slot.width;
    const imgH = slot.height;

    if (imageSrc?.trim()) {
      if (!isPng) {
        layers.push({
          id: `${id}-frame`,
          type: 'shape',
          shape: 'rectangle',
          position: { x: cx, y: visualCenterY },
          size: { width: imgW + 22, height: imgH + 22 },
          opacity: 0.75,
          style: {
            fill: 'transparent',
            stroke: accent,
            strokeWidth: 3.5,
            borderRadius: 26,
          },
          animation: { in: 'animated-border', duration: 22, delay: 8 },
        });
      } else {
        layers.push({
          id: `${id}-halo`,
          type: 'shape',
          shape: 'circle',
          position: { x: cx, y: visualCenterY },
          size: { width: Math.round(imgW * 0.88), height: Math.round(imgW * 0.88) },
          opacity: 0.16,
          style: { fill: accent },
          animation: { in: 'scale-in', duration: 22, delay: 6 },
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
        animation: { in: isPng ? 'pop-bounce' : 'image-reveal', duration: 22, delay: 10 },
      });
    } else {
      layers.push(
        {
          id: `${id}-placeholder-box`,
          type: 'shape',
          shape: 'rectangle',
          position: { x: cx, y: visualCenterY },
          size: { width: imgW, height: imgH },
          opacity: 0.32,
          style: {
            fill: primary,
            stroke: accent,
            strokeWidth: 3,
            borderRadius: 24,
          },
          animation: { in: 'animated-border', duration: 22, delay: 8 },
        },
        {
          id: `${id}-placeholder-icon`,
          type: 'image',
          mediaType: 'icon',
          iconName: 'sparkles',
          position: { x: cx, y: visualCenterY - 46 },
          size: { width: 96, height: 96 },
          style: { color: accent },
          animation: { in: 'pop-bounce', duration: 18, delay: 12 },
        },
        {
          id: `${id}-placeholder-label`,
          type: 'text',
          text: isPng
            ? 'Slot PNG Cutout — Upload dari Panel Kiri'
            : 'Slot Gambar / Ilustrasi — Upload dari Panel Kiri',
          position: { x: cx, y: visualCenterY + 58 },
          style: {
            fontSize: isLandscape ? 24 : 28,
            fontWeight: 700,
            color: text,
            align: 'center',
            maxWidth: imgW - 64,
          },
          animation: { in: 'fade-in', duration: 16, delay: 14 },
        }
      );
    }

    return {
      id,
      name: cleanTitle,
      duration: safeDuration,
      background,
      subtitle: cleanSubtitle,
      layers,
      transition: { type: presets.transition, duration: safeTransitionFrames, direction: 'left' },
    };
  }

  // CASE B: REMOTION AUTO-GENERATED MOTION GRAPHICS (App builds real visual layers!)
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
      highlightLines: [2, 3],
      code: snippet.code,
      position: { x: cx, y: visualCenterY },
      size: {
        width: contentWidth,
        height: isLandscape ? 430 : isSquare ? 430 : 560,
      },
      style: { theme: 'dark', fontSize: isLandscape ? 26 : 28, accentColor: accent },
      animation: { in: presets.visualAnim, duration: 22, delay: 10 },
    });
  } else if (resolvedKind === 'chart') {
    const chartSpec = extractChartData(cleanTitle, cleanDiscussion, accent, primary);
    layers.push({
      id: `${id}-chart`,
      type: 'chart',
      variant: chartSpec.variant,
      title: cleanTitle.slice(0, 34),
      data: chartSpec.data,
      position: { x: cx, y: visualCenterY },
      size: {
        width: contentWidth,
        height: isLandscape ? 460 : isSquare ? 460 : 620,
      },
      style: { accentColor: accent, textColor: text },
      animation: { in: presets.visualAnim, duration: 26, delay: 10 },
    });
  } else if (resolvedKind === 'diagram') {
    const nodes = extractDiagramNodes(cleanTitle, cleanDiscussion);
    // Vertical flowchart fits 9:16 portrait cleanly; horizontal process fits 16:9 landscape cleanly
    const diagVariant = isLandscape ? 'process' : 'flowchart';
    const diagHeight = isLandscape
      ? 310
      : isSquare
        ? 420
        : Math.min(640, Math.max(460, nodes.length * 165));
    layers.push({
      id: `${id}-diagram`,
      type: 'diagram',
      variant: diagVariant,
      nodes,
      position: { x: cx, y: visualCenterY },
      size: {
        width: contentWidth,
        height: diagHeight,
      },
      style: { accentColor: accent, textColor: text, lineColor: accent },
      animation: { in: presets.visualAnim, duration: 22, delay: 10 },
    });
  } else {
    // Typography / Feature Showcase:
    // If discussion contains 2-4 structured points, build clean animated Step/Feature Diagram Cards!
    const structuredPoints = extractStructuredPoints(cleanDiscussion);
    const iconName = pickIconForTopic(`${cleanTitle} ${cleanDiscussion}`);

    if (structuredPoints.length >= 2) {
      layers.push(
        {
          id: `${id}-hero-icon`,
          type: 'image',
          mediaType: 'icon',
          iconName,
          position: { x: cx, y: isLandscape ? 385 : isSquare ? 400 : 515 },
          size: { width: 88, height: 88 },
          style: { color: accent },
          animation: { in: 'pop-bounce', duration: 18, delay: 8 },
        },
        {
          id: `${id}-points-diagram`,
          type: 'diagram',
          variant: isLandscape ? 'process' : 'flowchart',
          nodes: structuredPoints.slice(0, 3).map((pt, idx) => {
            const words = pt.split(/\s+/);
            return {
              id: `pt-${idx + 1}`,
              label: words.slice(0, 4).join(' ').slice(0, 26),
              sublabel: words.length > 4 ? words.slice(4, 8).join(' ').slice(0, 30) : undefined,
              highlight: idx === 0,
            };
          }),
          position: { x: cx, y: isLandscape ? 660 : isSquare ? 670 : 940 },
          size: {
            width: contentWidth,
            height: isLandscape ? 270 : isSquare ? 340 : 520,
          },
          style: { accentColor: accent, textColor: text, lineColor: accent },
          animation: { in: presets.visualAnim, duration: 22, delay: 12 },
        }
      );
    } else {
      // Pure Kinetic Hero Visual: Concentric Animated Accent Rings + Floating Icon + Accent Line
      const ringSize = isLandscape ? 300 : isSquare ? 320 : 440;
      const innerRing = Math.round(ringSize * 0.68);
      layers.push(
        {
          id: `${id}-ring-outer`,
          type: 'shape',
          shape: 'circle',
          position: { x: cx, y: visualCenterY },
          size: { width: ringSize, height: ringSize },
          opacity: 0.25,
          style: { fill: 'transparent', stroke: accent, strokeWidth: 3 },
          animation: { in: 'animated-border', duration: 26, delay: 6 },
        },
        {
          id: `${id}-ring-inner`,
          type: 'shape',
          shape: 'circle',
          position: { x: cx, y: visualCenterY },
          size: { width: innerRing, height: innerRing },
          opacity: 0.16,
          style: { fill: accent, stroke: accent, strokeWidth: 2 },
          animation: { in: 'scale-in', duration: 20, delay: 8 },
        },
        {
          id: `${id}-hero-icon`,
          type: 'image',
          mediaType: 'icon',
          iconName,
          position: { x: cx, y: visualCenterY },
          size: { width: Math.round(innerRing * 0.56), height: Math.round(innerRing * 0.56) },
          style: { color: accent },
          animation: { in: 'pop-bounce', duration: 20, delay: 10 },
        },
        {
          id: `${id}-accent-divider`,
          type: 'shape',
          shape: 'line',
          position: { x: cx, y: visualCenterY + Math.round(ringSize * 0.68) },
          size: { width: Math.round(contentWidth * 0.45), height: 8 },
          style: { stroke: accent, strokeWidth: 5 },
          animation: { in: 'shape-reveal', duration: 20, delay: 14 },
        }
      );
    }
  }

  return {
    id,
    name: cleanTitle,
    duration: safeDuration,
    background,
    subtitle: cleanSubtitle,
    layers,
    transition: { type: presets.transition, duration: safeTransitionFrames, direction: 'left' },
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
    fps: doc.config.fps,
    background: target?.background ?? doc.config.background,
    primary: doc.theme.primary,
    accent: doc.theme.accent,
    text: doc.theme.text,
    animationStyle: doc.config.animationStyle ?? 'tech-dynamic',
    ...rest,
  });
}
