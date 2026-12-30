import type { CertificateParticipant, FilenamePattern } from '../types';

/**
 * Sanitizes a single filename base (without .pdf extension) so it is 100% safe
 * on Windows, macOS, Linux, and inside ZIP archives while keeping readable spaces & letters.
 */
export function sanitizeFilenameBase(raw: string, fallback = 'Sertifikat'): string {
  const cleaned = raw
    // Replace illegal Windows/POSIX characters with space or hyphen
    .replace(/[\\/:*?"<>|\u0000-\u001F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    // Strip trailing dots/spaces (disallowed on Windows NTFS/FAT32)
    .replace(/[. ]+$/g, '')
    .replace(/^[. ]+/g, '');

  const truncated = cleaned.slice(0, 115).replace(/[. ]+$/g, '');
  return truncated || fallback;
}

function buildRawBaseName(
  participant: CertificateParticipant,
  listIndexZeroBased: number,
  pattern: FilenamePattern
): string {
  const name = participant.name.trim() || `Peserta ${listIndexZeroBased + 1}`;
  const affiliation = participant.affiliation.trim();
  const paddedNum = String(listIndexZeroBased + 1).padStart(3, '0');

  switch (pattern) {
    case 'name':
      return name;
    case 'name-affiliation':
      return affiliation ? `${name} - ${affiliation}` : name;
    case 'index-name':
      return `${paddedNum} - ${name}`;
    case 'prefix-name':
      return `Sertifikat - ${name}`;
  }
}

/**
 * Deterministically builds unique, OS-safe `.pdf` filenames for an entire participant batch.
 * Performs case-insensitive deduplication so duplicate names (e.g. two "Ahmad Fauzi" rows)
 * automatically become:
 *   - "Ahmad Fauzi - SMAN 1.pdf" / "Ahmad Fauzi - SMAN 2.pdf" (if affiliations differ on 'name' pattern? Or suffix "(2)")
 *   -> Always appends " (2)", " (3)" (or includes affiliation first if available and still deduplicates)
 *      guaranteeing zero overwritten files inside ZIP or Windows/macOS folders.
 */
export function buildBatchPdfFilenames(
  participants: CertificateParticipant[],
  pattern: FilenamePattern
): string[] {
  // First check which raw bases collide case-insensitively
  const baseCounts = new Map<string, number>();
  const initialBases = participants.map((p, idx) => {
    const base = sanitizeFilenameBase(
      buildRawBaseName(p, idx, pattern),
      `Peserta ${idx + 1}`
    );
    const lower = base.toLowerCase();
    baseCounts.set(lower, (baseCounts.get(lower) ?? 0) + 1);
    return base;
  });

  const usedLower = new Set<string>();
  const nextCounter = new Map<string, number>();

  return participants.map((p, idx) => {
    let candidate = initialBases[idx];

    // If pattern is 'name' and two people share the exact same name,
    // try disambiguating with their affiliation first if present (super helpful for admins!),
    // then fall back to " (2)", " (3)" deterministic numbering.
    if (
      pattern === 'name' &&
      (baseCounts.get(candidate.toLowerCase()) ?? 0) > 1 &&
      p.affiliation.trim()
    ) {
      candidate = sanitizeFilenameBase(`${p.name.trim()} - ${p.affiliation.trim()}`, candidate);
    }

    const baseKey = candidate.toLowerCase();
    if (!usedLower.has(baseKey)) {
      usedLower.add(baseKey);
      nextCounter.set(baseKey, 2);
      return `${candidate}.pdf`;
    }

    let n = nextCounter.get(baseKey) ?? 2;
    let deduped = `${candidate} (${n})`;
    while (usedLower.has(deduped.toLowerCase())) {
      n++;
      deduped = `${candidate} (${n})`;
    }
    nextCounter.set(baseKey, n + 1);
    usedLower.add(deduped.toLowerCase());
    return `${deduped}.pdf`;
  });
}

/**
 * Resolves the certificate number for participant at 0-based `index`.
 * - If participant has explicit `certificateNumber`, uses it.
 * - Else if `prefix` starts with digits (e.g. "001/SEMNAS-UBSI/XI/2026" or "No. 015/WS/2026"),
 *   auto-increments that leading number while preserving zero-padding!
 * - Else returns `prefix` trimmed.
 */
export function resolveCertificateNumber(
  prefix: string,
  participant: CertificateParticipant,
  listIndexZeroBased: number
): string {
  if (participant.certificateNumber?.trim()) {
    return participant.certificateNumber.trim();
  }
  const trimmed = prefix.trim();
  if (!trimmed) return '';

  // Match first numeric group near start (e.g. "001/..." or "No. 001/...")
  const match = trimmed.match(/^(.*?)(\d+)(.*)$/);
  if (!match) return trimmed;

  const [, before, digits, after] = match;
  const startNum = parseInt(digits, 10);
  if (Number.isNaN(startNum)) return trimmed;

  const currentNum = startNum + listIndexZeroBased;
  const padded = String(currentNum).padStart(digits.length, '0');
  return `${before}${padded}${after}`;
}
