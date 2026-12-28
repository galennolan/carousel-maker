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

/**
 * Generates a laser-focused AI Prompt for a SINGLE scene based on the user's
 * initial project settings (gaya animasi, warna, gambar opsional) + Scene Title & Discussion.
 */
export function generateSceneAiPrompt(params: {
  document: MotionVideoDocument;
  sceneIndex: number;
  sceneTitle: string;
  sceneDiscussion: string;
  sceneImageSrc?: string;
  prevSceneTitle?: string;
  nextSceneTitle?: string;
  durationSec?: number;
}): string {
  const {
    document: doc,
    sceneIndex,
    sceneTitle,
    sceneDiscussion,
    sceneImageSrc,
    prevSceneTitle,
    nextSceneTitle,
    durationSec,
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
  if (prevSceneTitle) continuityLines.push(`- Scene sebelumnya: "${prevSceneTitle}"`);
  if (nextSceneTitle) continuityLines.push(`- Scene berikutnya: "${nextSceneTitle}"`);
  if (sceneImageSrc?.trim()) {
    continuityLines.push(
      `- GAMBAR LOKAL UNTUK SCENE INI (WAJIB dipakai pada 1 layer type "image"): "${sceneImageSrc.trim()}"`
    );
  }

  const exampleOutput = {
    id: sceneId,
    name: titleText,
    duration: dur,
    background: bg,
    subtitle: 'Narasi ringkas 8-14 kata untuk karaoke subtitle scene ini.',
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
    `2. Jaga posisi aman Y antara 200 s/d ${doc.config.height - 300} agar tidak bertabrakan dengan karaoke subtitle di bawah!`,
    `3. Beri variasi delay bertahap (stagger: 0, 6, 14, 24 frame) agar animasi mengalir dinamis.`,
    `4. WAJIB sertakan field "subtitle" (1 kalimat jelas 8-15 kata) yang otomatis akan tampil sebagai karaoke subtitle tersinkron pada scene ini.`,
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

  if (!candidate.id || typeof candidate.id !== 'string') {
    candidate.id = fallbackSceneId;
  }

  const check = videoSceneSchema.safeParse(candidate);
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

  return {
    valid: true,
    scene: check.data,
    subtitleText: check.data.subtitle,
    errors: [],
  };
}
