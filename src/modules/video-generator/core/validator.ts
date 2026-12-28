import {
  extractLocalAssetPaths,
  motionVideoSchema,
  type MotionVideoDocument,
} from '../schemas/video.schema';

export interface VideoValidationIssue {
  path: string;
  message: string;
}

export interface VideoValidationResult {
  valid: boolean;
  data?: MotionVideoDocument;
  errors: VideoValidationIssue[];
  warnings: string[];
  referencedAssets: string[];
}

function formatPath(path: PropertyKey[]): string {
  if (!path.length) return 'root';
  return path
    .map((segment, idx) =>
      typeof segment === 'number'
        ? `[${segment}]`
        : idx === 0
          ? String(segment)
          : `.${String(segment)}`
    )
    .join('');
}

/**
 * Validates raw parsed JSON against Motion Video Schema v1.0.
 * Returns structured Indonesian diagnostics and soft performance warnings.
 */
export function validateVideoDocument(raw: unknown): VideoValidationResult {
  const result = motionVideoSchema.safeParse(raw);

  if (!result.success) {
    const errors: VideoValidationIssue[] = result.error.issues.map((issue) => ({
      path: formatPath(issue.path),
      message: issue.message,
    }));
    return {
      valid: false,
      errors,
      warnings: [],
      referencedAssets: [],
    };
  }

  const data = result.data;
  const warnings: string[] = [];

  const totalSec = data.scenes.reduce((sum, s) => sum + s.duration, 0);
  if (totalSec > 120) {
    warnings.push(
      `Total durasi video ${totalSec.toFixed(1)} detik (>2 menit). Pada laptop RAM 8 GB, rendering MP4 bisa membutuhkan waktu lebih lama.`
    );
  }
  if (data.config.width > 1080 && data.config.height > 1920) {
    warnings.push(
      `Resolusi ${data.config.width}×${data.config.height} lebih besar dari Full HD — pertimbangkan mode draft 540p/720p saat uji coba.`
    );
  }

  const referencedAssets = extractLocalAssetPaths(data);

  return {
    valid: true,
    data,
    errors: [],
    warnings,
    referencedAssets,
  };
}
