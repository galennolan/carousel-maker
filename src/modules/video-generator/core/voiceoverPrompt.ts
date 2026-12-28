import { sanitizeNaturalCopy } from './autoSceneBuilder';
import { compileVideoTimeline } from './compiler';
import { formatTimecode } from './timeline';
import type { MotionVideoDocument } from '../schemas/video.schema';

export type VoiceoverTone = 'energetic' | 'warm-edu' | 'professional';

export interface VoiceoverBrandContext {
  institutionName: string;
  shortName: string;
  tagline: string;
}

const TONE_DESCRIPTIONS: Record<
  VoiceoverTone,
  { label: string; direction: string; pacingWpm: string }
> = {
  energetic: {
    label: 'Enerjik Reels / TikTok',
    direction: 'Cerah, antusias, artikulasi tajam, tempo cepat-natural ala kreator edukasi Reels/TikTok',
    pacingWpm: '150–165 kata/menit',
  },
  'warm-edu': {
    label: 'Informatif & Hangat',
    direction: 'Ramah, jelas, tempo sedang yang nyaman diikuti, penekanan hangat pada kata kunci penting',
    pacingWpm: '135–150 kata/menit',
  },
  professional: {
    label: 'Profesional & Meyakinkan',
    direction: 'Tenang, berwibawa, jernih, penuh percaya diri ala narator brand & presentasi modern',
    pacingWpm: '125–140 kata/menit',
  },
};

export const VOICEOVER_TONES: Array<{ id: VoiceoverTone; label: string }> = [
  { id: 'energetic', label: TONE_DESCRIPTIONS.energetic.label },
  { id: 'warm-edu', label: TONE_DESCRIPTIONS['warm-edu'].label },
  { id: 'professional', label: TONE_DESCRIPTIONS.professional.label },
];

/**
 * Extracts clean spoken TTS script across all scenes (ready to paste directly into
 * ElevenLabs, Gemini TTS, OpenAI TTS, CapCut TTS, or Murf to generate an MP3).
 */
export function buildCleanTtsScript(doc: MotionVideoDocument): string {
  const lines = doc.scenes
    .map((sc) => sanitizeNaturalCopy(sc.subtitle?.trim() || sc.name?.trim() || ''))
    .filter(Boolean);
  return lines.join('\n\n');
}

/**
 * Generates a complete, timecoded Voiceover Direction & TTS Prompt aligned with
 * the video's exact scene timings and active Brand Strategy.
 */
export function generateVoiceoverGuidePrompt(params: {
  document: MotionVideoDocument;
  brand?: VoiceoverBrandContext;
  tone?: VoiceoverTone;
}): {
  fullPrompt: string;
  cleanScript: string;
  totalDurationSec: number;
  wordCount: number;
} {
  const { document: doc, brand, tone = 'energetic' } = params;
  const timeline = compileVideoTimeline(doc);
  const toneInfo = TONE_DESCRIPTIONS[tone];
  const cleanScript = buildCleanTtsScript(doc);
  const wordCount = cleanScript
    .split(/\s+/)
    .filter(Boolean).length;

  const sceneLines = timeline.scenes.map((sc, idx) => {
    const startSec = sc.startFrame / Math.max(1, timeline.fps);
    const endSec = sc.endFrame / Math.max(1, timeline.fps);
    const startTc = formatTimecode(startSec);
    const endTc = formatTimecode(endSec);
    const line = sanitizeNaturalCopy(sc.subtitle?.trim() || sc.name || `Bagian ${idx + 1}`);
    const cleanName = sanitizeNaturalCopy(sc.name || `Bagian ${idx + 1}`);
    const dur = Number(Math.max(0.5, sc.durationInFrames / Math.max(1, timeline.fps)).toFixed(1));
    return `- [${startTc} – ${endTc}] (${dur} dtk) ${cleanName}: "${line}"`;
  });

  const brandLine = brand
    ? `Brand: ${brand.institutionName} (${brand.shortName} — "${brand.tagline}")`
    : 'Brand: Campus Content Studio';

  const fullPrompt = [
    `ACUAN PEMBUATAN VOICEOVER (MP3) — "${doc.meta.title}"`,
    brandLine,
    `Total Durasi Video: ${timeline.totalDurationSec.toFixed(1)} detik (${timeline.scenes.length} scene, ${wordCount} kata)`,
    `Gaya Suara: ${toneInfo.label} — ${toneInfo.direction}`,
    `Tempo Target: ${toneInfo.pacingWpm} (usahakan selesai pas di ~${timeline.totalDurationSec.toFixed(1)} detik)`,
    `Format Export Audio: MP3 (128–192 kbps, 44.1 kHz, bersih tanpa musik latar agar bisa dicampur BGM terpisah di aplikasi)`,
    ``,
    `TIMECODE & NASKAH PER SCENE (beri jeda ~0.3 detik antar scene):`,
    ...sceneLines,
    ``,
    `INSTRUKSI UNTUK AI VOICE / TTS (Gemini TTS / ElevenLabs / OpenAI TTS / CapCut):`,
    `1. Bacakan naskah bahasa Indonesia di bawah secara natural, jelas, dan selaras intonasi ${toneInfo.label}.`,
    `2. JANGAN membacakan label "[00:00]" atau "Scene 01" — bacakan HANYA isi kalimat narasinya.`,
    `3. Beri jeda halus sekitar 0.3–0.4 detik setiap pergantian paragraf agar sinkron dengan transisi scene & karaoke subtitle.`,
    `4. Setelah selesai generate, simpan hasilnya sebagai file .mp3 lalu upload langsung di tab "Audio & Sub" aplikasi ini.`,
    ``,
    `NASKAH BERSIH SIAP BACA / PASTE KE TTS:`,
    cleanScript,
  ].join('\n');

  return {
    fullPrompt,
    cleanScript,
    totalDurationSec: timeline.totalDurationSec,
    wordCount,
  };
}
