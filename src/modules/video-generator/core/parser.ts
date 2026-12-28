import { validateVideoDocument, type VideoValidationResult } from './validator';

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const exact = trimmed.match(/^```(?:json|JSON)?\s*\r?\n([\s\S]*?)\r?\n?```\s*$/);
  if (exact) return exact[1].trim();
  const embedded = trimmed.match(/```(?:json|JSON)?\s*\r?\n([\s\S]*?)\r?\n?```/);
  if (embedded) return embedded[1].trim();
  return trimmed;
}

/**
 * Safely parses a JSON string (stripping optional markdown fences) and runs
 * full schema + semantic validation. Never evaluates JavaScript.
 */
export function parseVideoJson(rawJson: string): VideoValidationResult {
  const cleaned = stripCodeFences(rawJson);
  if (!cleaned) {
    return {
      valid: false,
      errors: [{ path: 'root', message: 'Input JSON masih kosong.' }],
      warnings: [],
      referencedAssets: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Sintaks JSON tidak valid';
    return {
      valid: false,
      errors: [
        {
          path: 'syntax',
          message: `JSON gagal dibaca (${detail}). Periksa tanda kutip ganda ("), koma berlebih, atau kurung kurawal.`,
        },
      ],
      warnings: [],
      referencedAssets: [],
    };
  }

  return validateVideoDocument(parsed);
}
