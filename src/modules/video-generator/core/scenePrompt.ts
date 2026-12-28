import {
  ANIMATION_PRESETS,
  CHART_VARIANTS,
  DIAGRAM_VARIANTS,
  ICON_NAMES,
  SHAPE_KINDS,
  TRANSITION_PRESETS,
  motionVideoSchema,
  videoSceneSchema,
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
 * Scene Title (judul) and Scene Discussion / Talking Points (pembahasan).
 */
export function generateSceneAiPrompt(params: {
  document: MotionVideoDocument;
  sceneIndex: number;
  sceneTitle: string;
  sceneDiscussion: string;
  durationSec?: number;
}): string {
  const { document: doc, sceneIndex, sceneTitle, sceneDiscussion, durationSec } = params;
  const activeScene = doc.scenes[sceneIndex];
  const sceneId = activeScene?.id ?? `scene-${String(sceneIndex + 1).padStart(2, '0')}`;
  const dur = durationSec ?? activeScene?.duration ?? 6;
  const bg = activeScene?.background ?? doc.config.background;
  const cx = Math.round(doc.config.width / 2);

  const titleText = sceneTitle.trim() || activeScene?.name || `Scene ${sceneIndex + 1}`;
  const discussionText =
    sceneDiscussion.trim() ||
    '[TULIS POIN PEMBAHASAN, CONTOH KODE, DATA, ATAU ALUR DIAGRAM UNTUK SCENE INI]';

  const exampleOutput = {
    id: sceneId,
    name: titleText,
    duration: dur,
    background: bg,
    subtitle: 'Ringkasan narasi 1 kalimat untuk subtitle scene ini (opsional).',
    layers: [
      {
        id: `${sceneId}-tag`,
        type: 'text',
        text: `SCENE ${String(sceneIndex + 1).padStart(2, '0')}`,
        position: { x: cx, y: 240 },
        style: {
          fontSize: 26,
          fontWeight: 800,
          color: doc.theme.accent,
          align: 'center',
          letterSpacing: 3,
        },
        animation: { in: 'fade-in', duration: 16, delay: 0 },
      },
      {
        id: `${sceneId}-title`,
        type: 'text',
        text: titleText,
        position: { x: cx, y: 400 },
        style: {
          fontSize: 60,
          fontWeight: 800,
          color: doc.theme.text,
          align: 'center',
          maxWidth: Math.round(doc.config.width * 0.84),
        },
        animation: { in: 'kinetic-typography', duration: 24, delay: 6 },
      },
      {
        id: `${sceneId}-visual`,
        type: 'diagram',
        variant: 'process',
        position: { x: cx, y: 980 },
        size: { width: Math.round(doc.config.width * 0.86), height: 280 },
        nodes: [
          { id: 'n1', label: 'Langkah 1', sublabel: 'Input' },
          { id: 'n2', label: 'Langkah 2', sublabel: 'Proses', highlight: true },
          { id: 'n3', label: 'Langkah 3', sublabel: 'Hasil' },
        ],
        animation: { in: 'spring-up', duration: 24, delay: 16 },
      },
    ],
    transition: { type: 'fade', duration: 15 },
  };

  return [
    `Kamu adalah Motion Graphics Director untuk Campus Content Studio (Remotion Video Schema v1.0).`,
    `Buatkan JSON HANYA UNTUK 1 SCENE: Scene ${sceneIndex + 1} dari ${doc.scenes.length} pada video "${doc.meta.title}".`,
    ``,
    `JUDUL SCENE: ${titleText}`,
    `PEMBAHASAN / MATERI SCENE:`,
    discussionText,
    ``,
    `SPESIFIKASI KANVAS & TEMA AKTIF:`,
    `- Resolusi: ${doc.config.width}×${doc.config.height} px (pusat horizontal x=${cx}), ${doc.config.fps} FPS`,
    `- Durasi target scene ini: ${dur} detik`,
    `- Warna tema: background ${bg}, primary ${doc.theme.primary}, accent ${doc.theme.accent}, text ${doc.theme.text}`,
    ``,
    `LAYER YANG BOLEH DIPAKAI (pilih 3-6 layer yang paling cocok untuk memvisualkan pembahasan):`,
    `- "text": { id, type:"text", text, position:{x,y}, style:{fontSize,fontWeight,color,align,maxWidth,highlightWords?,highlightColor?,backgroundColor?,padding?,borderRadius?}, animation:{in,duration,delay} }`,
    `- "shape": shape (${SHAPE_KINDS.join('|')}), position, size:{width,height}, style:{fill,stroke,strokeWidth,borderRadius}`,
    `- "image": mediaType:"icon" + iconName (${ICON_NAMES.join('|')}), position, size, style:{color,borderColor,borderRadius}`,
    `- "diagram": variant (${DIAGRAM_VARIANTS.join('|')}), position, size, nodes:[{id,label,sublabel?,highlight?}], edges?:[{from,to,label?}]`,
    `- "chart": variant (${CHART_VARIANTS.join('|')}), title?, position, size, data:[{label,value,suffix?,color?}]`,
    `- "code": variant ("editor"|"terminal"), code, language?, filename?, typing?:true, highlightLines?:[2], position, size`,
    ``,
    `ANIMASI "in" VALID: ${ANIMATION_PRESETS.join(', ')}`,
    `TRANSISI VALID: ${TRANSITION_PRESETS.join(', ')}`,
    ``,
    `ATURAN WAJIB:`,
    `1. Output WAJIB HANYA 1 objek JSON scene valid (tanpa teks penjelasan di luar JSON).`,
    `2. Pastikan posisi Y antar layer rapi dan tidak bertumpukan (rentang aman Y: 220 s/d ${doc.config.height - 260}).`,
    `3. Jangan gunakan URL eksternal (http/https). Semua ID layer harus unik.`,
    `4. Sertakan field opsional "subtitle" (1 kalimat ringkas) jika relevan.`,
    ``,
    `CONTOH FORMAT OUTPUT JSON SCENE:`,
    '```json',
    JSON.stringify(exampleOutput, null, 2),
    '```',
  ].join('\n');
}

/**
 * Parses AI JSON output for a single scene.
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

  // Graceful fallback: if user pasted a full multi-scene video document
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

  // Allow wrapped { scene: { ... } }
  const candidate =
    obj.scene && typeof obj.scene === 'object' && !Array.isArray(obj.scene)
      ? ({ ...(obj.scene as Record<string, unknown>) } as Record<string, unknown>)
      : ({ ...obj } as Record<string, unknown>);

  const subtitleText =
    typeof candidate.subtitle === 'string' && candidate.subtitle.trim()
      ? candidate.subtitle.trim()
      : undefined;
  delete candidate.subtitle;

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

  // Enforce unique layer IDs within the single scene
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
    subtitleText,
    errors: [],
  };
}
