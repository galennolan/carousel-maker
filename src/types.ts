export type VideoFormat = 'landscape' | 'shorts' | 'square';

export type SceneType = 'intro' | 'content' | 'highlight' | 'outro';

export type TransitionType = 'fade' | 'slide' | 'zoom' | 'none';

export interface SceneItem {
  type?: SceneType;
  badge?: string;
  heading: string;
  body?: string;
  /** Durasi scene dalam detik */
  durationSec: number;
  /** Optional path file gambar di folder public/, contoh: "bg.jpg" */
  image?: string;
  /** Optional warna aksen khusus scene ini */
  accentColor?: string;
  transition?: TransitionType;
}

export interface VideoTheme {
  background: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
}

export interface AudioTrack {
  /** Path file audio di folder public/, contoh: "bgm.mp3" */
  src: string;
  /** Volume 0.0 - 1.0 */
  volume?: number;
}

export type VideoProjectConfig = {
  title: string;
  format?: VideoFormat;
  /** Default 30 fps agar hemat CPU & RAM */
  fps?: number;
  /** Default true = 720p (ringan), false = 1080p (Full HD) */
  lightweightResolution?: boolean;
  watermark?: string;
  showProgressBar?: boolean;
  theme?: Partial<VideoTheme>;
  audio?: AudioTrack;
  scenes: SceneItem[];
};

export const DEFAULT_THEME: VideoTheme = {
  background: '#0f172a',
  surface: '#1e293b',
  text: '#f8fafc',
  muted: '#94a3b8',
  accent: '#38bdf8',
};

export function getDimensions(
  format: VideoFormat = 'landscape',
  lightweightResolution = true
): { width: number; height: number } {
  if (format === 'shorts') {
    return lightweightResolution
      ? { width: 720, height: 1280 }
      : { width: 1080, height: 1920 };
  }
  if (format === 'square') {
    return lightweightResolution
      ? { width: 720, height: 720 }
      : { width: 1080, height: 1080 };
  }
  return lightweightResolution
    ? { width: 1280, height: 720 }
    : { width: 1920, height: 1080 };
}

export function calculateTotalFrames(config: VideoProjectConfig): number {
  const fps = config.fps ?? 30;
  const totalSec = config.scenes.reduce(
    (sum, s) => sum + Math.max(0.5, s.durationSec),
    0
  );
  return Math.max(fps, Math.round(totalSec * fps));
}
