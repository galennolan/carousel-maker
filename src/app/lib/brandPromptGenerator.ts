import {
  BUILTIN_BRAND_BACKGROUNDS,
  FONT_OPTIONS,
  type BrandConfig,
} from '@/types/studio';

export interface BrandJsonImportResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  updatedBrand?: BrandConfig;
  appliedFields: string[];
}

export function generateBrandAiPrompt(brandContext?: string): string {
  const contextText = brandContext?.trim()
    ? brandContext.trim()
    : '[TULIS NAMA BRAND / FAKULTAS / UKM / ORGANISASI, WARNA, DAN KONTAK YANG DIINGINKAN DI SINI]';

  const schemaExample = {
    institutionName: '<Nama lengkap institusi / organisasi / brand, maks 50 karakter>',
    shortName: '<Singkatan 2-6 huruf, misal: UBSI / HIMA / UKM>',
    tagline: '<Tagline singkat 2 bagian, misal: Kuliah...? BSI Aja !!>',
    primaryColor: '<Kode warna HEX utama, misal: #0B023E>',
    accentColor: '<Kode warna HEX aksen kontras, misal: #DF0B2B>',
    secondaryColor: '<Kode warna HEX sekunder gelap, misal: #1A1A1A>',
    fontHeading: '<Pilih salah satu: Inter | Segoe UI | Georgia | Consolas>',
    fontBody: '<Pilih salah satu: Inter | Segoe UI | Georgia | Consolas>',
    website: '<Domain website tanpa https://, misal: www.bsi.ac.id>',
    instagram: '<Akun IG/Threads/TikTok pakai @, misal: @bsi_surakarta>',
    whatsapp: '<Nomor WhatsApp resmi, misal: 085799203851>',
    hideRightHeaderLogo: true,
    defaultBackgroundId:
      '<Opsional, pilih: null | brand-bg-navy-solid | brand-bg-navy-grid | brand-bg-navy-frame | brand-bg-light-grey | brand-bg-light-dots | brand-bg-charcoal | brand-bg-red | brand-bg-white>',
  };

  return [
    'Kamu adalah Brand Strategist & Visual Identity Designer profesional.',
    'Buatkan konfigurasi Brand Management dalam format JSON valid untuk aplikasi Campus Content Studio (Instagram Carousel Maker).',
    '',
    'BRIEF / DESKRIPSI BRAND:',
    contextText,
    '',
    'ATURAN WAJIB:',
    '1. Gunakan kombinasi warna HEX (#RRGGBB) yang profesional, kontras, dan mudah dibaca untuk media sosial.',
    '2. Untuk fontHeading dan fontBody, pilih salah satu dari: "Inter", "Segoe UI", "Georgia", atau "Consolas".',
    '3. Output WAJIB HANYA JSON valid sesuai struktur di bawah ini (tanpa teks tambahan di luar JSON):',
    '',
    '```json',
    JSON.stringify(schemaExample, null, 2),
    '```',
  ].join('\n');
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const exact = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (exact) return exact[1].trim();
  const embedded = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (embedded) return embedded[1].trim();
  return trimmed;
}

function normalizeHexColor(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const clean = val.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) return `#${clean.toUpperCase()}`;
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

function resolveFontStack(val: unknown): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const lower = val.trim().toLowerCase();
  const matched = FONT_OPTIONS.find(
    (opt) =>
      opt.value.toLowerCase() === lower ||
      opt.label.toLowerCase().includes(lower) ||
      (lower.includes('inter') && opt.value.includes('Inter')) ||
      (lower.includes('segoe') && opt.value.includes('Segoe UI')) ||
      (lower.includes('georgia') && opt.value.includes('Georgia')) ||
      (lower.includes('serif') && opt.value.includes('Georgia')) ||
      ((lower.includes('consolas') || lower.includes('mono')) && opt.value.includes('Consolas'))
  );
  return matched ? matched.value : FONT_OPTIONS[0].value;
}

function pickAlias(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (key in obj && obj[key] !== undefined && obj[key] !== null) {
      return obj[key];
    }
    const found = Object.keys(obj).find((k) => k.toLowerCase() === key.toLowerCase());
    if (found && obj[found] !== undefined && obj[found] !== null) {
      return obj[found];
    }
  }
  return undefined;
}

export function parseAndApplyBrandJson(
  rawJson: string,
  currentBrand: BrandConfig
): BrandJsonImportResult {
  const cleaned = stripCodeFences(rawJson);
  if (!cleaned) {
    return {
      ok: false,
      errors: ['Kotak JSON masih kosong. Tempelkan hasil JSON Brand dari AI terlebih dahulu.'],
      warnings: [],
      appliedFields: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Sintaks JSON salah';
    return {
      ok: false,
      errors: [
        `Format JSON tidak valid (${msg}). Pastikan tanda kutip ganda (") dan koma antar field sudah benar.`,
      ],
      warnings: [],
      appliedFields: [],
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errors: ['JSON Brand harus berupa objek { ... }, bukan array atau teks biasa.'],
      warnings: [],
      appliedFields: [],
    };
  }

  // Allow nested { "brand": { ... } } wrapper if AI wraps it
  const rootObj = parsed as Record<string, unknown>;
  const data: Record<string, unknown> =
    rootObj.brand && typeof rootObj.brand === 'object' && !Array.isArray(rootObj.brand)
      ? (rootObj.brand as Record<string, unknown>)
      : rootObj;

  const next: BrandConfig = { ...currentBrand };
  const appliedFields: string[] = [];
  const warnings: string[] = [];

  const instName = pickAlias(data, ['institutionName', 'brandName', 'name', 'namaInstitusi', 'organization']);
  if (typeof instName === 'string' && instName.trim()) {
    next.institutionName = instName.trim();
    appliedFields.push('Nama Institusi');
  }

  const shortName = pickAlias(data, ['shortName', 'singkatan', 'code', 'abbr']);
  if (typeof shortName === 'string' && shortName.trim()) {
    next.shortName = shortName.trim().slice(0, 8);
    appliedFields.push('Singkatan');
  }

  const tagline = pickAlias(data, ['tagline', 'slogan', 'motto']);
  if (typeof tagline === 'string') {
    next.tagline = tagline.trim();
    appliedFields.push('Tagline');
  }

  const colorSpecs: Array<{
    field: 'primaryColor' | 'accentColor' | 'secondaryColor';
    label: string;
    aliases: string[];
  }> = [
    { field: 'primaryColor', label: 'Primary Color', aliases: ['primaryColor', 'primary', 'warnaUtama'] },
    { field: 'accentColor', label: 'Accent Color', aliases: ['accentColor', 'accent', 'warnaAksen'] },
    { field: 'secondaryColor', label: 'Secondary Color', aliases: ['secondaryColor', 'secondary', 'warnaSekunder'] },
  ];

  for (const spec of colorSpecs) {
    const rawColor = pickAlias(data, spec.aliases);
    if (rawColor !== undefined) {
      const normalized = normalizeHexColor(rawColor);
      if (normalized) {
        next[spec.field] = normalized;
        appliedFields.push(spec.label);
      } else {
        warnings.push(`${spec.label} "${String(rawColor)}" bukan kode HEX valid (#RRGGBB), diabaikan.`);
      }
    }
  }

  const rawFontHeading = pickAlias(data, ['fontHeading', 'headingFont', 'fontJudul']);
  if (rawFontHeading !== undefined) {
    const stack = resolveFontStack(rawFontHeading);
    if (stack) {
      next.fontHeading = stack;
      appliedFields.push('Font Heading');
    }
  }

  const rawFontBody = pickAlias(data, ['fontBody', 'bodyFont', 'fontIsi']);
  if (rawFontBody !== undefined) {
    const stack = resolveFontStack(rawFontBody);
    if (stack) {
      next.fontBody = stack;
      appliedFields.push('Font Body');
    }
  }

  const website = pickAlias(data, ['website', 'web', 'url', 'site']);
  if (typeof website === 'string') {
    next.website = website.trim().replace(/^https?:\/\//i, '');
    appliedFields.push('Website');
  }

  const instagram = pickAlias(data, ['instagram', 'ig', 'social', 'socialHandle', 'handle', 'tiktok']);
  if (typeof instagram === 'string') {
    next.instagram = instagram.trim();
    next.tiktok = instagram.trim();
    appliedFields.push('Akun IG/Threads/TikTok');
  }

  const whatsapp = pickAlias(data, ['whatsapp', 'wa', 'phone', 'kontak']);
  if (typeof whatsapp === 'string') {
    next.whatsapp = whatsapp.trim();
    appliedFields.push('WhatsApp');
  }

  const rawBgId = pickAlias(data, ['defaultBackgroundId', 'backgroundId', 'defaultBackground']);
  if (rawBgId === null || rawBgId === 'null' || rawBgId === 'template' || rawBgId === '') {
    next.defaultBackgroundId = null;
    appliedFields.push('Default Background');
  } else if (typeof rawBgId === 'string') {
    const validIds = new Set([
      ...BUILTIN_BRAND_BACKGROUNDS.map((b) => b.id),
      ...(currentBrand.customBackgrounds ?? []).map((b) => b.id),
    ]);
    if (validIds.has(rawBgId.trim())) {
      next.defaultBackgroundId = rawBgId.trim();
      appliedFields.push('Default Background');
    }
  }

  const rawHideRight = pickAlias(data, ['hideRightHeaderLogo', 'hideTopRightLogo', 'offLogoKananAtas']);
  if (typeof rawHideRight === 'boolean') {
    next.hideRightHeaderLogo = rawHideRight;
    appliedFields.push('Logo Kanan Atas');
  } else if (next.shortName.toUpperCase() !== 'UBSI') {
    // Auto-disable default UBSI kanan_atas.png when switching to a non-UBSI brand via JSON
    next.hideRightHeaderLogo = true;
  }

  if (appliedFields.length === 0) {
    return {
      ok: false,
      errors: [
        'Tidak ada field Brand yang dikenali pada JSON. Pastikan menggunakan key seperti: institutionName, shortName, tagline, primaryColor, accentColor, secondaryColor, website, instagram, whatsapp.',
      ],
      warnings,
      appliedFields: [],
    };
  }

  next.updatedAt = Date.now();
  return {
    ok: true,
    errors: [],
    warnings,
    updatedBrand: next,
    appliedFields,
  };
}
