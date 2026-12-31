import {
  ANIMATION_PRESETS,
  CHART_VARIANTS,
  DIAGRAM_VARIANTS,
  ICON_NAMES,
  SHAPE_KINDS,
  TRANSITION_PRESETS,
  motionVideoSchema,
  videoSceneSchema,
  type AnimationStyleId,
  type MotionVideoDocument,
  type VideoScene,
} from '../schemas/video.schema';
import {
  inferVisualTypeFromText,
  sanitizeNaturalCopy,
  type RemotionVisualKind,
  type SceneImageFormat,
  type SceneVisualType,
} from './autoSceneBuilder';
import type { VideoValidationIssue } from './validator';

export interface SingleSceneParseResult {
  valid: boolean;
  scene?: VideoScene;
  subtitleText?: string;
  fullDocument?: MotionVideoDocument;
  errors: VideoValidationIssue[];
}

export const ANIMATION_STYLE_DESCRIPTIONS: Record<
  AnimationStyleId,
  { label: string; tagline: string; recommendedAnims: string; recommendedTransition: string }
> = {
  'tech-dynamic': {
    label: 'Tech Dynamic',
    tagline: 'Grid dot parallax, glow aksen bergerak, data pulse diagram & spring halus',
    recommendedAnims: 'kinetic-typography, mask-rise, spring-up, animated-border, blur-reveal',
    recommendedTransition: 'slide-push / zoom-blur',
  },
  'kinetic-energetic': {
    label: 'Kinetic Energetic',
    tagline: 'Enerjik ala Reels/TikTok dengan pop-bounce, floating orbs & highlight cepat',
    recommendedAnims: 'pop-bounce, kinetic-typography, word-highlight, scale-in',
    recommendedTransition: 'zoom-blur / slide-push',
  },
  neubrutalism: {
    label: 'Neubrutalism Bold',
    tagline: 'Playful ala Gumroad/Figma: outline hitam tebal, shadow keras, warna flat cerah',
    recommendedAnims: 'pop-bounce, scale-in, word-highlight, animated-border',
    recommendedTransition: 'slide-push / wipe',
  },
  'minimalist-editorial': {
    label: 'Minimalist Editorial',
    tagline: 'Elegan ala Apple Keynote: spotlight lembut, mask-rise & blur-reveal bersih',
    recommendedAnims: 'mask-rise, blur-reveal, fade-in, slide-up',
    recommendedTransition: 'fade / zoom',
  },
  'dark-glitch': {
    label: 'Dark Glitch AI',
    tagline: 'Cyber & AI deep-dive dengan grid scanline, glitch-in & terminal typing',
    recommendedAnims: 'glitch-in, typewriter, animated-border, shape-reveal',
    recommendedTransition: 'wipe / zoom-blur',
  },
};

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const exact = trimmed.match(/^```(?:json|JSON)?\s*\r?\n([\s\S]*?)\r?\n?```\s*$/);
  if (exact) return exact[1].trim();
  const embedded = trimmed.match(/```(?:json|JSON)?\s*\r?\n([\s\S]*?)\r?\n?```/);
  if (embedded) return embedded[1].trim();
  return trimmed;
}

export interface BrandStrategyPromptContext {
  institutionName: string;
  shortName: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  secondaryColor: string;
  website?: string;
  instagram?: string;
}

export interface VideoOutlineScenePlan {
  title: string;
  discussion: string;
  subtitle: string;
  duration: number;
  visualType: SceneVisualType;
  remotionKind?: RemotionVisualKind;
  imageFormat?: SceneImageFormat;
  imagePrompt?: string;
}

export interface VideoOutlineParseResult {
  valid: boolean;
  videoTitle?: string;
  scenes?: VideoOutlineScenePlan[];
  errors: VideoValidationIssue[];
}

/**
 * Generates an AI Prompt that produces a complete video storyboard outline JSON:
 * videoTitle + N scenes (each with title, discussion, synced subtitle, and duration).
 */
export function generateOutlineAiPrompt(params: {
  topic: string;
  sceneCount: number;
  animationStyle: AnimationStyleId;
  aspectRatioLabel: string;
  brand?: BrandStrategyPromptContext;
}): string {
  const { topic, sceneCount, animationStyle, aspectRatioLabel, brand } = params;
  const safeCount = Math.max(2, Math.min(12, Math.round(sceneCount)));
  const topicText = topic.trim()
    ? topic.trim()
    : '[TULIS TOPIK / IDE VIDEO ANDA DI SINI]';
  const styleInfo = ANIMATION_STYLE_DESCRIPTIONS[animationStyle];

  const brandBlock = brand
    ? [
        `BRAND STRATEGY & KORIDOR VISUAL (WAJIB SEIRAMA):`,
        `- Brand: ${brand.institutionName} (${brand.shortName}) — "${brand.tagline}"`,
        `- Palet Resmi: Primary ${brand.primaryColor}, Accent ${brand.accentColor}, Secondary ${brand.secondaryColor}`,
        `- Pastikan gaya bahasa, pilihan ilustrasi/diagram, dan nuansa visual konsisten & stylish dalam koridor identitas ${brand.shortName}.`,
        ``,
      ]
    : [];

  const example = {
    videoTitle: 'Judul Video yang Menarik & Jelas',
    scenes: [
      {
        title: 'Kenapa AI Bisa Paham Bahasa Kita?',
        discussion: 'Pertanyaan pemantik dengan ikon utama dan animasi dinamis.',
        subtitle: 'Pernah kepikiran gimana AI bisa ngerti setiap kalimat yang kita ketik?',
        duration: 5,
        visualType: 'remotion',
        remotionKind: 'typography',
      },
      {
        title: 'Pilih Perangkat yang Tepat',
        discussion: 'PNG cutout produk bergaya modern selaras warna brand.',
        subtitle: 'Dengan alat yang pas, kerjaan sehari-hari jadi jauh lebih cepat dan akurat.',
        duration: 5,
        visualType: 'image',
        imageFormat: 'png-cutout',
        imagePrompt:
          'Modern sleek digital blood pressure monitor hero object, isolated PNG cutout on pure solid white background, crisp studio rim light, zero text, zero watermark',
      },
      {
        title: 'Tiga Langkah Kerja di Balik Layar',
        discussion: 'Input Data -> Proses AI -> Hasil Akurat',
        subtitle: 'Semua berawal dari memecah kalimat panjang jadi potongan kecil bernama token.',
        duration: 6,
        visualType: 'remotion',
        remotionKind: 'diagram',
      },
    ],
  };

  return [
    `Kamu adalah Creative Director & Scriptwriter video edukasi pendek (${aspectRatioLabel}).`,
    `Buatkan rancangan outline lengkap sebanyak ${safeCount} scene dalam format JSON valid untuk video berikut:`,
    ``,
    `TOPIK / IDE VIDEO:`,
    topicText,
    ``,
    ...brandBlock,
    `GAYA VISUAL YANG DIPILIH: ${styleInfo.label} (${styleInfo.tagline})`,
    ``,
    `DUA TIPE ARAHAN VISUAL (WAJIB DIPILIH PER SCENE):`,
    `A. "visualType": "remotion" → Visual yang langsung dikerjakan otomatis oleh Remotion di dalam aplikasi:`,
    `   - Gunakan untuk: diagram alur/flowchart ("remotionKind": "diagram"), grafik/statistik ("chart"), cuplikan kode/terminal ("code"), atau kinetic typography & ikon ("typography").`,
    `   - Untuk "diagram", tulis langkah dipisah panah "->" di field "discussion" (misal: "Input -> Proses -> Output").`,
    `   - Untuk "chart", sertakan angka metrik di "discussion" (misal: "Manual 40%, Otomatis 92%").`,
    `B. "visualType": "image" → Visual berupa Gambar/Foto/Ilustrasi atau PNG Cutout transparan yang perlu digenerate lalu di-upload user:`,
    `   - Gunakan untuk: foto produk, ilustrasi karakter/maskot, objek 3D, suasana nyata, atau PNG transparan.`,
    `   - WAJIB sertakan "imageFormat": "png-cutout" (jika objek/karakter PNG transparan) ATAU "illustration" (jika foto/ilustrasi penuh).`,
    `   - WAJIB sertakan "imagePrompt" (bahasa Inggris, siap paste ke Gemini/Midjourney/ChatGPT Image, selaras palet Brand Strategy aktif, TANPA teks di dalam gambar).`,
    ``,
    `ATURAN WAJIB:`,
    `1. Buat tepat ${safeCount} scene dengan alur cerita mengalir alami: pembuka yang menarik perhatian → penjelasan & contoh visual → penutup & ajakan natural.`,
    `2. DILARANG KERAS menulis label struktur naskah seperti "Hook:", "Opening:", "Intro:", "Penjelasan:", "Kesimpulan:", "Penutup:", "CTA:", atau "Scene 1:" di dalam "title" maupun "subtitle"! Tulis judul dan narasi secara NATURAL layaknya video kreator asli.`,
    `3. Setiap scene WAJIB memiliki: "title" (maks 45 kar, natural), "discussion", "subtitle" (1 kalimat narasi spoken-style 8–15 kata yang natural), "duration" (4–8 detik), dan "visualType" ("remotion" atau "image").`,
    `4. Gunakan bahasa Indonesia yang luwes & natural untuk title, discussion, dan subtitle (khusus "imagePrompt" gunakan bahasa Inggris).`,
    `5. Output WAJIB HANYA JSON valid tanpa teks pengantar atau penjelasan di luar JSON.`,
    ``,
    `CONTOH FORMAT OUTPUT JSON:`,
    '```json',
    JSON.stringify(example, null, 2),
    '```',
  ].join('\n');
}

/**
 * Parses and validates AI-generated outline JSON into VideoOutlineScenePlan[].
 */
export function parseOutlineJson(rawJson: string): VideoOutlineParseResult {
  const cleaned = stripCodeFences(rawJson);
  if (!cleaned) {
    return {
      valid: false,
      errors: [{ path: 'root', message: 'Kotak JSON Outline masih kosong.' }],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return {
      valid: false,
      errors: [
        {
          path: 'syntax',
          message: `JSON Outline tidak valid (${err instanceof Error ? err.message : 'kesalahan sintaks'}).`,
        },
      ],
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      valid: false,
      errors: [{ path: 'root', message: 'Format JSON harus berupa objek { "videoTitle", "scenes": [...] }.' }],
    };
  }

  const root = parsed as Record<string, unknown>;
  const rawScenes = Array.isArray(parsed)
    ? parsed
    : Array.isArray(root.scenes)
      ? root.scenes
      : null;

  if (!rawScenes || rawScenes.length === 0) {
    return {
      valid: false,
      errors: [
        {
          path: 'scenes',
          message: 'JSON wajib memiliki array "scenes" minimal 1 scene.',
        },
      ],
    };
  }

  const errors: VideoValidationIssue[] = [];
  const scenes: VideoOutlineScenePlan[] = [];

  rawScenes.slice(0, 15).forEach((item, idx) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      errors.push({ path: `scenes[${idx}]`, message: 'Setiap scene harus berupa objek.' });
      return;
    }
    const rec = item as Record<string, unknown>;
    const rawTitle = String(rec.title ?? rec.judul ?? rec.name ?? '').trim();
    const rawSubtitle = String(rec.subtitle ?? rec.narasi ?? rec.caption ?? '').trim();
    const title = sanitizeNaturalCopy(rawTitle);
    const subtitle = sanitizeNaturalCopy(rawSubtitle);
    const discussion = String(
      rec.discussion ?? rec.pembahasan ?? rec.description ?? subtitle ?? ''
    ).trim();
    const durNum = Number(rec.duration ?? rec.durasi);
    const duration = Number.isFinite(durNum)
      ? Math.max(2, Math.min(30, Math.round(durNum * 2) / 2))
      : 5;

    if (!title) {
      errors.push({
        path: `scenes[${idx}].title`,
        message: 'Setiap scene wajib memiliki "title" (judul scene).',
      });
      return;
    }

    const inferred = inferVisualTypeFromText(title, discussion || title);
    const rawVisualType = String(rec.visualType ?? rec.visual_type ?? '').toLowerCase().trim();
    const visualType: SceneVisualType =
      rawVisualType === 'image' || rawVisualType === 'png' || rawVisualType === 'gambar'
        ? 'image'
        : rawVisualType === 'remotion' || rawVisualType === 'motion' || rawVisualType === 'app'
          ? 'remotion'
          : inferred.visualType;

    const rawKind = String(rec.remotionKind ?? rec.remotion_kind ?? '').toLowerCase().trim();
    const remotionKind: RemotionVisualKind =
      rawKind === 'diagram' || rawKind === 'chart' || rawKind === 'code' || rawKind === 'typography'
        ? rawKind
        : inferred.remotionKind;

    const rawFormat = String(rec.imageFormat ?? rec.image_format ?? '').toLowerCase().trim();
    const imageFormat: SceneImageFormat =
      rawFormat === 'png-cutout' || rawFormat === 'png' || rawFormat === 'cutout'
        ? 'png-cutout'
        : rawFormat === 'illustration' || rawFormat === 'photo' || rawFormat === 'image'
          ? 'illustration'
          : inferred.imageFormat;

    const rawImgPrompt = String(rec.imagePrompt ?? rec.image_prompt ?? '').trim();

    scenes.push({
      title,
      discussion: discussion || title,
      subtitle: subtitle || title,
      duration,
      visualType,
      remotionKind,
      imageFormat,
      imagePrompt: rawImgPrompt || undefined,
    });
  });

  if (errors.length > 0 || scenes.length === 0) {
    return { valid: false, errors };
  }

  const videoTitle =
    typeof root.videoTitle === 'string' && root.videoTitle.trim()
      ? root.videoTitle.trim()
      : typeof root.title === 'string' && root.title.trim()
        ? root.title.trim()
        : undefined;

  return {
    valid: true,
    videoTitle,
    scenes,
    errors: [],
  };
}

/**
 * Generates a laser-focused AI Prompt for a SINGLE scene based on the user's
 * initial project settings (gaya animasi, warna, gambar opsional) + Scene Title & Discussion.
 */
export function generateSceneAiPrompt(params: {
  document: MotionVideoDocument;
  sceneIndex: number;
  sceneTitle: string;
  sceneDiscussion: string;
  sceneSubtitle?: string;
  sceneImageSrc?: string;
  prevSceneTitle?: string;
  nextSceneTitle?: string;
  durationSec?: number;
  brand?: BrandStrategyPromptContext;
}): string {
  const {
    document: doc,
    sceneIndex,
    sceneTitle,
    sceneDiscussion,
    sceneSubtitle,
    sceneImageSrc,
    prevSceneTitle,
    nextSceneTitle,
    durationSec,
    brand,
  } = params;

  const activeScene = doc.scenes[sceneIndex];
  const sceneId = activeScene?.id ?? `scene-${String(sceneIndex + 1).padStart(2, '0')}`;
  const dur = durationSec ?? activeScene?.duration ?? 6;
  const bg = activeScene?.background ?? doc.config.background;
  const cx = Math.round(doc.config.width / 2);
  const styleId: AnimationStyleId = doc.config.animationStyle ?? 'tech-dynamic';
  const styleInfo = ANIMATION_STYLE_DESCRIPTIONS[styleId];

  const titleText = sceneTitle.trim() || activeScene?.name || `Scene ${sceneIndex + 1}`;
  const discussionText =
    sceneDiscussion.trim() ||
    '[TULIS POIN PEMBAHASAN, CONTOH KODE, DATA, ATAU ALUR DIAGRAM UNTUK SCENE INI]';

  const continuityLines: string[] = [];
  if (sceneSubtitle?.trim()) {
    continuityLines.push(`- SUBTITLE TARGET SCENE INI (pakai langsung di field "subtitle"): "${sceneSubtitle.trim()}"`);
  }
  if (prevSceneTitle) continuityLines.push(`- Scene sebelumnya: "${prevSceneTitle}"`);
  if (nextSceneTitle) continuityLines.push(`- Scene berikutnya: "${nextSceneTitle}"`);
  if (sceneImageSrc?.trim()) {
    continuityLines.push(
      `- GAMBAR LOKAL UPLOAD USER (WAJIB dipakai pada 1 layer type "image" dengan "mediaType": "image" dan nilai "src" PERSIS "${sceneImageSrc.trim()}" — jangan diubah ke URL!): "${sceneImageSrc.trim()}"`
    );
  }
  if (brand) {
    continuityLines.push(
      `- BRAND STRATEGY: ${brand.institutionName} (${brand.shortName} — "${brand.tagline}"). Pertahankan koridor desain stylish & seirama (Primary ${brand.primaryColor}, Accent ${brand.accentColor}, Secondary ${brand.secondaryColor}). Header logo & footer brand sudah dirender otomatis — jangan bikin duplikat logo/footer dan jaga safe-zone Y antara 200 s/d ${doc.config.height - 300}.`
    );
  }

  const exampleOutput = {
    id: sceneId,
    name: titleText,
    duration: dur,
    background: bg,
    subtitle:
      sceneSubtitle?.trim() || 'Narasi ringkas 8-14 kata untuk karaoke subtitle scene ini.',
    layers: [
      {
        id: `${sceneId}-tag`,
        type: 'text',
        text: `SCENE ${String(sceneIndex + 1).padStart(2, '0')}`,
        position: { x: cx, y: 230 },
        style: {
          fontSize: 26,
          fontWeight: 800,
          color: doc.theme.accent,
          align: 'center',
          letterSpacing: 3,
        },
        animation: { in: 'blur-reveal', duration: 16, delay: 0 },
      },
      {
        id: `${sceneId}-title`,
        type: 'text',
        text: titleText,
        position: { x: cx, y: 390 },
        style: {
          fontSize: 60,
          fontWeight: 800,
          color: doc.theme.text,
          align: 'center',
          maxWidth: Math.round(doc.config.width * 0.84),
        },
        animation: { in: 'mask-rise', duration: 22, delay: 6 },
      },
      {
        id: `${sceneId}-visual`,
        type: 'diagram',
        variant: 'process',
        position: { x: cx, y: 940 },
        size: { width: Math.round(doc.config.width * 0.86), height: 280 },
        nodes: [
          { id: 'n1', label: 'Langkah 1', sublabel: 'Input' },
          { id: 'n2', label: 'Langkah 2', sublabel: 'Proses', highlight: true },
          { id: 'n3', label: 'Langkah 3', sublabel: 'Hasil' },
        ],
        animation: { in: 'pop-bounce', duration: 24, delay: 16 },
      },
    ],
    transition: { type: 'slide-push', duration: 15, direction: 'left' },
  };

  return [
    `Kamu adalah Motion Graphics Director untuk Campus Content Studio (Remotion Video Schema v1.0).`,
    `Buatkan JSON HANYA UNTUK 1 SCENE: Scene ${sceneIndex + 1} dari ${doc.scenes.length} pada video "${doc.meta.title}".`,
    ``,
    `JUDUL SCENE: ${titleText}`,
    `PEMBAHASAN / MATERI SCENE:`,
    discussionText,
    ...(continuityLines.length ? ['', 'KONTEKS & ASET SCENE:', ...continuityLines] : []),
    ``,
    `GAYA ANIMASI & TEMA AKTIF:`,
    `- Gaya Animasi: ${styleInfo.label} (${styleInfo.tagline})`,
    `- Prioritaskan preset animasi: ${styleInfo.recommendedAnims}`,
    `- Rekomendasi transisi keluar: ${styleInfo.recommendedTransition}`,
    `- Resolusi: ${doc.config.width}×${doc.config.height} px (pusat horizontal x=${cx}), ${doc.config.fps} FPS`,
    `- Durasi target scene ini: ${dur} detik`,
    `- Warna tema: background ${bg}, primary ${doc.theme.primary}, accent ${doc.theme.accent}, text ${doc.theme.text}`,
    ``,
    `LAYER YANG BOLEH DIPAKAI (pilih 3-6 layer yang paling visual & tidak monoton):`,
    `- "text": { id, type:"text", text, position:{x,y}, style:{fontSize,fontWeight,color,align,maxWidth,highlightWords?,highlightColor?,backgroundColor?,padding?,borderRadius?}, animation:{in,duration,delay} }`,
    `- "shape": shape (${SHAPE_KINDS.join('|')}), position, size:{width,height}, style:{fill,stroke,strokeWidth,borderRadius}`,
    `- "image": mediaType:"icon" + iconName (${ICON_NAMES.join('|')}) ATAU mediaType:"image" + src lokal ("video-assets/..."), position, size`,
    `- "diagram": variant (${DIAGRAM_VARIANTS.join('|')}), position, size, nodes:[{id,label,sublabel?,highlight?}], edges?:[{from,to,label?}]`,
    `- "chart": variant (${CHART_VARIANTS.join('|')}), title?, position, size, data:[{label,value,suffix?,color?}]`,
    `- "code": variant ("editor"|"terminal"), code, language?, filename?, typing?:true, highlightLines?:[2,3], position, size`,
    ``,
    `ANIMASI "in" VALID: ${ANIMATION_PRESETS.join(', ')}`,
    `TRANSISI VALID: ${TRANSITION_PRESETS.join(', ')}`,
    ``,
    `ATURAN WAJIB:`,
    `1. Output WAJIB HANYA 1 objek JSON scene valid (tanpa teks penjelasan di luar JSON).`,
    `2. Jaga posisi aman Y antara 200 s/d ${doc.config.height > doc.config.width ? doc.config.height - 470 : doc.config.height - 230} agar tidak bertabrakan dengan header brand di atas maupun karaoke subtitle (Reels/TikTok Safe Zone) di bawah!`,
    `3. Beri variasi delay bertahap (stagger: 0, 6, 14, 24 frame) agar animasi mengalir dinamis.`,
    `4. WAJIB sertakan field "subtitle" (1 kalimat natural 8-15 kata) dan JANGAN menulis label meta seperti "Hook:", "Kesimpulan:", "CTA:", atau "SCENE 01" pada teks mana pun di layar!`,
    `5. Jangan gunakan URL eksternal (http/https). Semua ID layer harus unik.`,
    ``,
    `CONTOH FORMAT OUTPUT JSON SCENE:`,
    '```json',
    JSON.stringify(exampleOutput, null, 2),
    '```',
  ].join('\n');
}

/**
 * Parses AI JSON output for a single scene (including native scene.subtitle).
 * Also gracefully accepts a full MotionVideoDocument if the user pastes one.
 */
export function parseSingleSceneJson(
  rawJson: string,
  fallbackSceneId: string
): SingleSceneParseResult {
  const cleaned = stripCodeFences(rawJson);
  if (!cleaned) {
    return {
      valid: false,
      errors: [{ path: 'root', message: 'Kotak JSON scene masih kosong.' }],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return {
      valid: false,
      errors: [
        {
          path: 'syntax',
          message: `JSON tidak valid (${err instanceof Error ? err.message : 'kesalahan sintaks'}).`,
        },
      ],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      valid: false,
      errors: [{ path: 'root', message: 'Format JSON harus berupa objek { ... }.' }],
    };
  }

  const obj = parsed as Record<string, unknown>;

  if (obj.version === '1.0' && Array.isArray(obj.scenes)) {
    const fullCheck = motionVideoSchema.safeParse(obj);
    if (fullCheck.success) {
      return { valid: true, fullDocument: fullCheck.data, errors: [] };
    }
    return {
      valid: false,
      errors: fullCheck.error.issues.map((i) => ({
        path: i.path.join('.') || 'root',
        message: i.message,
      })),
    };
  }

  const candidate =
    obj.scene && typeof obj.scene === 'object' && !Array.isArray(obj.scene)
      ? ({ ...(obj.scene as Record<string, unknown>) } as Record<string, unknown>)
      : ({ ...obj } as Record<string, unknown>);

  // Auto-normalize common LLM quirks (named colors, camelCase animations, icon type alias, string numbers, missing size)
  const normalized = normalizeIncomingScene(candidate, fallbackSceneId);

  const check = videoSceneSchema.safeParse(normalized);
  if (!check.success) {
    return {
      valid: false,
      errors: check.error.issues.map((i) => ({
        path: i.path.join('.') || 'scene',
        message: i.message,
      })),
    };
  }

  const seen = new Set<string>();
  for (let idx = 0; idx < check.data.layers.length; idx++) {
    const lid = check.data.layers[idx].id;
    if (seen.has(lid)) {
      return {
        valid: false,
        errors: [
          {
            path: `layers[${idx}].id`,
            message: `Layer ID "${lid}" duplikat di dalam scene ini.`,
          },
        ],
      };
    }
    seen.add(lid);
  }

  const sanitizedScene: VideoScene = {
    ...check.data,
    name: check.data.name ? sanitizeNaturalCopy(check.data.name) : check.data.name,
    subtitle: check.data.subtitle ? sanitizeNaturalCopy(check.data.subtitle) : check.data.subtitle,
    layers: check.data.layers.map((layer) =>
      layer.type === 'text' ? { ...layer, text: sanitizeNaturalCopy(layer.text) || layer.text } : layer
    ),
  };

  return {
    valid: true,
    scene: sanitizedScene,
    subtitleText: sanitizedScene.subtitle,
    errors: [],
  };
}

const NAMED_COLORS: Record<string, string> = {
  white: '#FFFFFF',
  black: '#000000',
  red: '#FF5252',
  blue: '#2196F3',
  yellow: '#FFEB3B',
  green: '#4CAF50',
  orange: '#FF9800',
  cyan: '#4CC9D8',
  pink: '#F497A6',
  navy: '#0B023E',
  gray: '#94A3B8',
  grey: '#94A3B8',
  slate: '#334155',
  none: 'transparent',
};

function normalizeColor(val: unknown): unknown {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  const mapped = NAMED_COLORS[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return trimmed;
}

function normalizeAnimPreset(val: unknown): string {
  if (typeof val !== 'string') return 'fade-in';
  const k = val.trim().toLowerCase().replace(/[_\s]+/g, '-');
  const aliases: Record<string, string> = {
    fadein: 'fade-in',
    fade: 'fade-in',
    fadeout: 'fade-out',
    slideup: 'slide-up',
    slidedown: 'slide-down',
    slideleft: 'slide-left',
    slideright: 'slide-right',
    springup: 'spring-up',
    spring: 'spring-up',
    scalein: 'scale-in',
    zoomin: 'scale-in',
    zoom: 'scale-in',
    pop: 'pop-bounce',
    bounce: 'pop-bounce',
    popbounce: 'pop-bounce',
    blur: 'blur-reveal',
    blurreveal: 'blur-reveal',
    glitch: 'glitch-in',
    glitchin: 'glitch-in',
    maskrise: 'mask-rise',
    type: 'typewriter',
    kinetic: 'kinetic-typography',
    highlight: 'word-highlight',
    border: 'animated-border',
    reveal: 'shape-reveal',
  };
  const candidate = aliases[k.replace(/-/g, '')] ?? aliases[k] ?? k;
  return (ANIMATION_PRESETS as readonly string[]).includes(candidate) ? candidate : 'fade-in';
}

function normalizeTransitionType(val: unknown): string {
  if (typeof val !== 'string') return 'fade';
  const k = val.trim().toLowerCase().replace(/[_\s]+/g, '-');
  const aliases: Record<string, string> = {
    crossfade: 'fade',
    dissolve: 'fade',
    push: 'slide-push',
    slidepush: 'slide-push',
    slideleft: 'slide-push',
    zoomblur: 'zoom-blur',
    zoomin: 'zoom',
  };
  const candidate = aliases[k.replace(/-/g, '')] ?? aliases[k] ?? k;
  return (TRANSITION_PRESETS as readonly string[]).includes(candidate) ? candidate : 'fade';
}

function normalizeIncomingScene(
  raw: Record<string, unknown>,
  fallbackSceneId: string
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...raw };
  if (!out.id || typeof out.id !== 'string' || !out.id.trim()) {
    out.id = fallbackSceneId;
  }
  if (typeof out.name === 'string') {
    out.name = sanitizeNaturalCopy(out.name).slice(0, 118);
  }
  if (typeof out.subtitle === 'string') {
    out.subtitle = sanitizeNaturalCopy(out.subtitle).slice(0, 480);
  }
  const durNum = Number(out.duration);
  out.duration = Number.isFinite(durNum) ? Math.max(0.5, Math.min(120, durNum)) : 5;
  if (out.background !== undefined) {
    out.background = normalizeColor(out.background);
  }

  if (out.transition && typeof out.transition === 'object' && !Array.isArray(out.transition)) {
    const tr = { ...(out.transition as Record<string, unknown>) };
    tr.type = normalizeTransitionType(tr.type);
    const maxFrames = Math.max(0, Math.floor((Number(out.duration) * 30 - 1) / 3));
    const td = Number(tr.duration);
    tr.duration = Number.isFinite(td) ? Math.max(0, Math.min(maxFrames, Math.round(td))) : Math.min(15, maxFrames);
    out.transition = tr;
  }

  if (Array.isArray(out.layers)) {
    out.layers = out.layers.map((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
      const layer = { ...(item as Record<string, unknown>) };
      if (!layer.id || typeof layer.id !== 'string') {
        layer.id = `${String(out.id)}-layer-${idx + 1}`;
      }
      if (layer.type === 'icon') {
        layer.type = 'image';
        layer.mediaType = 'icon';
        if (!layer.iconName) layer.iconName = 'sparkles';
      }
      if (layer.position && typeof layer.position === 'object') {
        const pos = layer.position as Record<string, unknown>;
        layer.position = {
          x: Number.isFinite(Number(pos.x)) ? Number(pos.x) : 540,
          y: Number.isFinite(Number(pos.y)) ? Number(pos.y) : 880,
        };
      } else {
        layer.position = { x: 540, y: 880 };
      }
      if (layer.size && typeof layer.size === 'object') {
        const sz = layer.size as Record<string, unknown>;
        layer.size = {
          width: Math.max(10, Number.isFinite(Number(sz.width)) ? Number(sz.width) : 600),
          height: Math.max(10, Number.isFinite(Number(sz.height)) ? Number(sz.height) : 320),
        };
      } else if (layer.type !== 'text') {
        layer.size = layer.type === 'image' && layer.mediaType === 'icon'
          ? { width: 120, height: 120 }
          : { width: 840, height: 380 };
      }
      if (layer.animation && typeof layer.animation === 'object') {
        const anim = { ...(layer.animation as Record<string, unknown>) };
        anim.in = normalizeAnimPreset(anim.in);
        if (anim.out !== undefined) anim.out = normalizeAnimPreset(anim.out);
        if (anim.duration !== undefined) anim.duration = Math.max(1, Math.min(300, Number(anim.duration) || 20));
        if (anim.delay !== undefined) anim.delay = Math.max(0, Math.min(600, Number(anim.delay) || 0));
        layer.animation = anim;
      }
      if (layer.style && typeof layer.style === 'object') {
        const st = { ...(layer.style as Record<string, unknown>) };
        for (const ck of ['color', 'fill', 'stroke', 'backgroundColor', 'highlightColor', 'borderColor', 'glowColor', 'nodeColor', 'accentColor', 'textColor', 'lineColor', 'gridColor', 'overlayColor']) {
          if (st[ck] !== undefined) st[ck] = normalizeColor(st[ck]);
        }
        if (Array.isArray(st.highlightWords)) {
          st.highlightWords = st.highlightWords
            .map((w) => String(w ?? '').trim())
            .filter(Boolean);
        }
        layer.style = st;
      }
      if (layer.type === 'diagram') {
        const dv = String(layer.variant ?? 'flowchart').toLowerCase();
        const dvMap: Record<string, string> = {
          flow: 'flowchart',
          steps: 'flowchart',
          timeline: 'process',
          pipeline: 'process',
          mindmap: 'tree',
          network: 'node',
        };
        const mapped = dvMap[dv] ?? dv;
        layer.variant = (DIAGRAM_VARIANTS as readonly string[]).includes(mapped) ? mapped : 'flowchart';
      }
      if (layer.type === 'chart') {
        const cv = String(layer.variant ?? 'bar').toLowerCase();
        const cvMap: Record<string, string> = {
          column: 'bar',
          bars: 'bar',
          'horizontal-bar': 'progress',
          donut: 'pie',
          stats: 'counter',
          stat: 'counter',
          number: 'counter',
        };
        const mapped = cvMap[cv] ?? cv;
        layer.variant = (CHART_VARIANTS as readonly string[]).includes(mapped) ? mapped : 'bar';
        if (Array.isArray(layer.data)) {
          layer.data = layer.data.map((d) => {
            if (!d || typeof d !== 'object') return d;
            const rec = { ...(d as Record<string, unknown>) };
            rec.value = Number.isFinite(Number(rec.value)) ? Number(rec.value) : 0;
            if (rec.color !== undefined) rec.color = normalizeColor(rec.color);
            return rec;
          });
        }
      }
      if (layer.type === 'image' && layer.mediaType === 'icon') {
        const ic = String(layer.iconName ?? 'sparkles').toLowerCase();
        layer.iconName = (ICON_NAMES as readonly string[]).includes(ic) ? ic : 'sparkles';
      }
      return layer;
    });
  }

  return out;
}
