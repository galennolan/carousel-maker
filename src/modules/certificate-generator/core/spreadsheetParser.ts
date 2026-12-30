import { generateId } from '@/lib/utils';
import type { CertificateParticipant } from '../types';

export interface SpreadsheetParseResult {
  participants: CertificateParticipant[];
  detectedDelimiter: 'tab' | 'semicolon' | 'pipe' | 'comma' | 'single-column';
  headerSkipped: boolean;
  leadingNumberColumnStripped: boolean;
  skippedEmptyRows: number;
  duplicateNameCount: number;
}

/**
 * Common Indonesian & international post-nominal academic degrees / titles.
 * Used when parsing unquoted comma-separated lines so "Ahmad Fauzi, M. Kom"
 * is NOT mistakenly split into Name="Ahmad Fauzi" and Affiliation="M. Kom".
 */
const ACADEMIC_DEGREE_PATTERN =
  /^(?:S\.\s?[A-Za-z.]+|M\.\s?[A-Za-z.]+|B\.\s?[A-Za-z.]+|Ph\.?\s?D\.?|Dr\.?|Dra\.?|Drs\.?|Ir\.?|Prof\.?|Ak\.?|CA\.?|CPA\.?|Ns\.?|Apt\.?|Gr\.?|Sp\.[A-Za-z.]+|A\.?\s?Md\.?[A-Za-z.]*|S\.?\s?Tr\.?[A-Za-z.]*|M\.?\s?Tr\.?[A-Za-z.]*|SH|MH|SE|MM|ST|MT|SKom|MKom|SPd|MPd|SSi|MSc|MBA)(?:\s*,.*)?$/i;

const HEADER_NAME_KEYWORDS = new Set([
  'nama',
  'nama lengkap',
  'nama peserta',
  'nama siswa',
  'nama mahasiswa',
  'nama dosen',
  'nama guru',
  'nama lengkap & gelar',
  'peserta',
  'recipient',
  'full name',
  'name',
]);

const HEADER_SECOND_KEYWORDS = new Set([
  'asal sekolah',
  'sekolah',
  'instansi',
  'institusi',
  'afiliasi',
  'kampus',
  'universitas',
  'prodi',
  'program studi',
  'program studi / kampus',
  'instansi / sekolah',
  'instansi / komunitas',
  'organisasi',
  'perusahaan',
  'unit kerja',
  'kelas',
  'jurusan',
  'school',
  'institution',
  'organization',
]);

const HEADER_NUMBER_COL_KEYWORDS = new Set(['no', 'no.', 'nomor', '#', 'urut', 'id']);

function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function mergeCommaAcademicDegrees(rawCells: string[]): string[] {
  if (rawCells.length <= 1) return rawCells;
  const merged: string[] = [rawCells[0]];

  for (let i = 1; i < rawCells.length; i++) {
    const cell = rawCells[i].trim();
    // Only merge into the first (Name) cell when the segment clearly looks like a degree suffix
    if (merged.length === 1 && ACADEMIC_DEGREE_PATTERN.test(cell)) {
      merged[0] = `${merged[0]}, ${cell}`.trim();
    } else {
      merged.push(cell);
    }
  }
  return merged;
}

function detectDelimiter(nonEmptyLines: string[]): SpreadsheetParseResult['detectedDelimiter'] {
  if (nonEmptyLines.some((l) => l.includes('\t'))) return 'tab';
  if (nonEmptyLines.some((l) => l.includes(';'))) return 'semicolon';
  if (nonEmptyLines.some((l) => l.includes('|'))) return 'pipe';
  if (nonEmptyLines.some((l) => l.includes(','))) return 'comma';
  return 'single-column';
}

function splitRow(
  line: string,
  delimiter: SpreadsheetParseResult['detectedDelimiter']
): string[] {
  switch (delimiter) {
    case 'tab':
      return line.split('\t').map((c) => c.replace(/^"|"$/g, '').trim());
    case 'semicolon':
      return parseCsvLine(line, ';');
    case 'pipe':
      return line.split('|').map((c) => c.trim());
    case 'comma':
      return mergeCommaAcademicDegrees(parseCsvLine(line, ','));
    case 'single-column':
      return [line.trim()];
  }
}

function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function isLikelyHeaderRow(cells: string[]): boolean {
  if (cells.length === 0) return false;
  const normalized = cells.map((c) => cleanSpaces(c).toLowerCase().replace(/[:*]/g, ''));
  const first = normalized[0] ?? '';
  const second = normalized[1] ?? '';

  if (HEADER_NAME_KEYWORDS.has(first)) return true;
  if (HEADER_NUMBER_COL_KEYWORDS.has(first) && HEADER_NAME_KEYWORDS.has(second)) {
    return true;
  }
  if (first.startsWith('nama ') && (cells.length === 1 || HEADER_SECOND_KEYWORDS.has(second))) {
    return true;
  }
  if (HEADER_SECOND_KEYWORDS.has(second)) return true;
  return false;
}

function isNumericIndexToken(value: string): boolean {
  return /^\d{1,4}[.)]?$/.test(value.trim());
}

/**
 * Parses pasted spreadsheet rows (Excel, Google Sheets, Calc, CSV, or 1-column list)
 * into clean participant records supporting 1 to 4 columns:
 *   Col 1: Nama Lengkap
 *   Col 2: Instansi / Asal Sekolah / Prodi (optional)
 *   Col 3: Peran / Predikat (optional, e.g. PESERTA, PEMATERI, PANITIA, JUARA 1)
 *   Col 4: Nomor Sertifikat (optional custom number override)
 */
export function parseSpreadsheetParticipants(
  rawText: string,
  skipHeaderMode: 'auto' | 'yes' | 'no' = 'auto'
): SpreadsheetParseResult {
  const allLines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const nonEmptyLines: string[] = [];
  let skippedEmptyRows = 0;

  for (const line of allLines) {
    if (!line.trim()) {
      if (rawText.trim()) skippedEmptyRows++;
      continue;
    }
    nonEmptyLines.push(line);
  }

  if (nonEmptyLines.length === 0) {
    return {
      participants: [],
      detectedDelimiter: 'single-column',
      headerSkipped: false,
      leadingNumberColumnStripped: false,
      skippedEmptyRows: 0,
      duplicateNameCount: 0,
    };
  }

  const detectedDelimiter = detectDelimiter(nonEmptyLines);
  const rows = nonEmptyLines.map((line) => splitRow(line, detectedDelimiter));

  // Header detection
  let headerSkipped = false;
  let dataRows = rows;
  if (skipHeaderMode === 'yes') {
    headerSkipped = rows.length > 0;
    dataRows = rows.slice(1);
  } else if (skipHeaderMode === 'auto' && isLikelyHeaderRow(rows[0])) {
    headerSkipped = true;
    dataRows = rows.slice(1);
  }

  // Detect if column 0 is purely a row-number column ("1", "2", "3"...) copied from spreadsheet
  let leadingNumberColumnStripped = false;
  if (headerSkipped && rows[0]?.length >= 2) {
    const firstHeader = cleanSpaces(rows[0][0]).toLowerCase();
    if (HEADER_NUMBER_COL_KEYWORDS.has(firstHeader)) {
      leadingNumberColumnStripped = true;
    }
  }
  if (!leadingNumberColumnStripped && dataRows.length >= 2) {
    const multiColRows = dataRows.filter((r) => r.length >= 2 && cleanSpaces(r[1]).length > 0);
    if (
      multiColRows.length === dataRows.length &&
      dataRows.every((r) => isNumericIndexToken(r[0]))
    ) {
      leadingNumberColumnStripped = true;
    }
  }

  const participants: CertificateParticipant[] = [];
  const seenNames = new Map<string, number>();

  for (const rawRow of dataRows) {
    const cols = leadingNumberColumnStripped ? rawRow.slice(1) : rawRow;
    const name = cleanSpaces(cols[0] ?? '');
    if (!name) {
      skippedEmptyRows++;
      continue;
    }

    const affiliation = cleanSpaces(cols[1] ?? '');
    const role = cleanSpaces(cols[2] ?? '');
    const certificateNumber = cleanSpaces(cols[3] ?? '');

    const key = name.toLowerCase();
    seenNames.set(key, (seenNames.get(key) ?? 0) + 1);

    participants.push({
      id: generateId('cert_p'),
      index: participants.length + 1,
      name,
      affiliation,
      ...(role ? { role } : {}),
      ...(certificateNumber ? { certificateNumber } : {}),
    });
  }

  let duplicateNameCount = 0;
  for (const count of seenNames.values()) {
    if (count > 1) duplicateNameCount += count - 1;
  }

  return {
    participants,
    detectedDelimiter,
    headerSkipped,
    leadingNumberColumnStripped,
    skippedEmptyRows,
    duplicateNameCount,
  };
}
