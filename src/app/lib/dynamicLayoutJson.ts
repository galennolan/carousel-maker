import { generateId } from '@/lib/utils';
import type { JsonValidationError } from '@/lib/aiPromptGenerator';
import type {
  BackgroundPattern,
  BadgeBlock,
  BlockAlign,
  BrandConfig,
  CodeBlock,
  ColumnsBlock,
  CtaBlock,
  HeadingBlock,
  ImageBlock,
  InfoGridBlock,
  LeafSlideBlock,
  ListBlock,
  PngCutoutBlock,
  ProjectRecord,
  QuoteBlock,
  SlideBackgroundOverride,
  SlideBlock,
  SlideBlockLayout,
  SlideData,
  StatsBlock,
  TemplateConfig,
  TextBlock,
} from '@/types/studio';

export type DynamicPromptScope = 'all-slides' | 'active-slide';

export interface DynamicJsonImportResult {
  ok: boolean;
  errors: JsonValidationError[];
  warnings: string[];
  updatedTitle?: string;
  updatedSlides?: SlideData[];
  appliedSlideCount: number;
  appliedBlockCount: number;
  imagePlaceholderCount: number;
}

const VALID_PATTERNS: BackgroundPattern[] = [
  'none',
  'grid',
  'dots',
  'lines',
  'corner-frame',
];

const VALID_ALIGNS: BlockAlign[] = ['left', 'center', 'right'];

const HEX_RE = /^#([0-9a-fA-F]{6})$/;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function cleanString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function sanitizeHex(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (HEX_RE.test(trimmed)) return trimmed.toUpperCase();
  // Support 3-digit shorthand hex like #fff
  const short = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (short) {
    const [r, g, b] = short[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return undefined;
}

function parseAlign(value: unknown): BlockAlign | undefined {
  if (typeof value === 'string' && VALID_ALIGNS.includes(value as BlockAlign)) {
    return value as BlockAlign;
  }
  return undefined;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json|JSON)?\s*\r?\n([\s\S]*?)\r?\n?```\s*$/);
  if (fenced) return fenced[1].trim();

  // Also check if fenced block appears anywhere inside prose
  const inlineFence = trimmed.match(/```(?:json|JSON)?\s*\r?\n([\s\S]*?)\r?\n?```/);
  if (inlineFence) return inlineFence[1].trim();

  return trimmed;
}

/**
 * Generates an AI prompt instructing ChatGPT / Gemini / Claude to produce
 * declarative JSON defining BOTH content and component layout per slide.
 */
export function generateDynamicLayoutPrompt(params: {
  brand: BrandConfig;
  activeSlideIndex: number;
  scope: DynamicPromptScope;
  slideCount?: number;
  topicContext?: string;
}): string {
  const { brand, activeSlideIndex, scope, slideCount = 5, topicContext } = params;
  const safeSlideCount = clamp(Math.round(slideCount), 1, 15);
  const topicText = topicContext?.trim()
    ? topicContext.trim()
    : '[TULIS TOPIK, MATERI, ATAU IDE KONTEN CAROUSEL ANDA DI SINI]';

  const primary = brand.primaryColor || '#0B023E';
  const accent = brand.accentColor || '#DF0B2B';
  const secondary = brand.secondaryColor || '#1A1A1A';

  const blockReference = [
    `DAFTAR KOMPONEN BLOK YANG TERSEDIA (pilih & susun bebas sesuai kebutuhan tiap slide):`,
    `- { "type": "badge", "text": "LABEL", "tone": "accent"|"navy"|"outline"|"light", "align": "left"|"center"|"right" }`,
    `- { "type": "heading", "text": "Judul Utama", "size": "sm"|"md"|"lg"|"xl", "align": "left"|"center"|"right", "accentBar": true|false }`,
    `- { "type": "text", "text": "Paragraf penjelasan...", "size": "sm"|"md"|"lg", "tone": "default"|"muted", "align": "left"|"center"|"right" }`,
    `- { "type": "list", "style": "bullet"|"numbered"|"check", "items": ["Poin 1", "Poin 2", "Poin 3"] }`,
    `- { "type": "code", "language": "python"|"typescript"|"bash"|"html"|"sql", "filename": "app.py", "theme": "dark"|"light", "code": "baris 1\\nbaris 2" }`,
    `- { "type": "image", "placeholder": "Deskripsi foto/screenshot yang perlu diupload user", "height": 320, "caption": "Keterangan opsional", "borderRadius": 12 }`,
    `- { "type": "png-cutout", "placeholder": "Deskripsi subjek PNG transparan (mis: foto narasumber/mahasiswa tanpa background)", "height": 420, "overlapPx": 72, "align": "center"|"right"|"left" }`,
    `- { "type": "info-grid", "columns": 2|3, "items": [{ "label": "TANGGAL", "value": "25 Mei 2026" }] }`,
    `- { "type": "quote", "text": "Kutipan inspiratif...", "author": "Nama Tokoh", "role": "Jabatan / Prodi" }`,
    `- { "type": "stats", "items": [{ "value": "98%", "label": "Lulusan Terserap" }] }`,
    `- { "type": "cta", "text": "Daftar Sekarang", "subtext": "Info opsional di bawah tombol", "style": "solid"|"outline", "align": "left"|"center"|"right" }`,
    `- { "type": "columns", "ratio": "50-50"|"60-40"|"40-60", "gap": 24, "verticalAlign": "top"|"center"|"bottom", "left": [/* blok leaf */], "right": [/* blok leaf */] }`,
  ].join('\n');

  const slideOptionsRef = [
    `PENGATURAN SLIDE (opsional per slide):`,
    `- background:`,
    `  * Solid:    { "mode": "solid", "color": "${primary}", "pattern": "none"|"grid"|"dots"|"lines"|"corner-frame" }`,
    `  * Gradasi:  { "mode": "gradient", "from": "${primary}", "to": "${accent}", "angle": 135, "pattern": "dots" }`,
    `- layout:`,
    `  { "containerStyle": "direct"|"ubsi-card"|"dark-technical", "verticalAlign": "top"|"center"|"bottom"|"space-between", "padding": "sm"|"md"|"lg", "gap": 22 }`,
    `  (Gunakan "ubsi-card" untuk kotak putih rapi, "dark-technical" untuk gaya Dark Technical Carousel #090A0B + step cards cyan + judul pastel gradient, atau "direct" langsung di atas background.)`,
  ].join('\n');

  const rules = [
    `ATURAN DESAIN & FORMAT WAJIB:`,
    `1. Header & Footer brand sudah dirender otomatis oleh aplikasi — JANGAN membuat blok header/footer atau watermark sosmed.`,
    `2. Gunakan bahasa Indonesia yang tajam, ringkas, dan enak dibaca di kanvas Instagram Portrait 1080×1350.`,
    `3. Variasikan tata letak antar slide! Jangan mengulang susunan blok yang sama persis di setiap slide.`,
    `   - Contoh variasi: Slide cover dengan badge + heading xl + image/png-cutout; slide tutorial dengan heading + code + list; slide perbandingan/profil dengan columns (teks kiri, png-cutout/image kanan); slide data dengan stats + info-grid; slide penutup dengan quote/heading + cta.`,
    `4. Maksimal 5-7 blok per slide agar tidak overflow. Jika menggunakan blok "code", maksimal 12 baris dan tiap baris <= 48 karakter.`,
    `5. JANGAN PERNAH mengisi URL gambar eksternal (http/https). Untuk blok "image" dan "png-cutout", cukup isi field "placeholder" (user akan mengunggah foto lokal langsung di aplikasi).`,
    `6. Blok "columns" TIDAK BOLEH berisi "columns" lagi di dalam left/right.`,
    `7. Gunakan palet warna brand aktif: Primary ${primary}, Accent ${accent}, Secondary ${secondary}, Light #F2F2F2, White #FFFFFF.`,
    `8. Output WAJIB HANYA berupa JSON valid tanpa teks pengantar atau penjelasan di luar JSON.`,
  ].join('\n');

  if (scope === 'active-slide') {
    const exampleSingle = {
      background: {
        mode: 'gradient',
        from: primary,
        to: '#1E1B5E',
        angle: 135,
        pattern: 'grid',
      },
      layout: {
        containerStyle: 'direct',
        verticalAlign: 'center',
        padding: 'md',
        gap: 22,
      },
      blocks: [
        { type: 'badge', text: 'TUTORIAL SINGKAT', tone: 'accent', align: 'left' },
        { type: 'heading', text: 'Contoh Judul Slide yang Kuat', size: 'lg', accentBar: true },
        {
          type: 'code',
          language: 'python',
          filename: 'main.py',
          theme: 'dark',
          code: 'def sapa(nama):\n    return f"Halo, {nama}!"',
        },
        {
          type: 'list',
          style: 'check',
          items: ['Ringkas dan langsung bisa dipraktikkan', 'Tata letak otomatis menyesuaikan kanvas'],
        },
      ],
    };

    return [
      `Kamu adalah Art Director & Copywriter Instagram Carousel (1080×1350) untuk ${brand.institutionName} (${brand.shortName} — ${brand.tagline}).`,
      `Rancang tata letak komponen sekaligus isi konten untuk 1 slide (Slide ${activeSlideIndex + 1}) dalam format JSON deklaratif.`,
      ``,
      `TOPIK / DETAIL SLIDE:`,
      topicText,
      ``,
      blockReference,
      ``,
      slideOptionsRef,
      ``,
      rules,
      ``,
      `CONTOH STRUKTUR OUTPUT JSON (1 SLIDE):`,
      '```json',
      JSON.stringify(exampleSingle, null, 2),
      '```',
    ].join('\n');
  }

  const exampleMulti = {
    projectTitle: 'Judul Singkat Proyek Carousel',
    slides: [
      {
        background: { mode: 'gradient', from: primary, to: '#1D1259', angle: 135, pattern: 'dots' },
        layout: { containerStyle: 'direct', verticalAlign: 'center', padding: 'md', gap: 20 },
        blocks: [
          { type: 'badge', text: 'SERI EDUKASI', tone: 'accent', align: 'left' },
          { type: 'heading', text: 'Judul Cover yang Menarik Perhatian', size: 'xl', accentBar: true },
          { type: 'text', text: 'Subjudul singkat yang menjelaskan manfaat membaca carousel ini.', size: 'md', tone: 'muted' },
          { type: 'png-cutout', placeholder: 'Foto subjek PNG tanpa background (mis: mahasiswa/narasumber)', height: 420, overlapPx: 64, align: 'center' },
        ],
      },
      {
        background: { mode: 'solid', color: '#F2F2F2', pattern: 'grid' },
        layout: { containerStyle: 'ubsi-card', verticalAlign: 'center', padding: 'md', gap: 20 },
        blocks: [
          { type: 'badge', text: 'CONTOH KODE', tone: 'navy' },
          { type: 'heading', text: 'Implementasi Praktis dalam 5 Baris', size: 'md' },
          {
            type: 'code',
            language: 'python',
            filename: 'demo.py',
            theme: 'dark',
            code: 'scores = [88, 92, 95]\navg = sum(scores) / len(scores)\nprint(f"Rata-rata: {avg:.1f}")',
          },
          { type: 'list', style: 'check', items: ['Mudah dibaca dan terstruktur', 'Bisa langsung dijalankan di laptop mahasiswa'] },
        ],
      },
      {
        background: { mode: 'solid', color: primary, pattern: 'corner-frame' },
        layout: { containerStyle: 'direct', verticalAlign: 'center', padding: 'md', gap: 22 },
        blocks: [
          {
            type: 'columns',
            ratio: '50-50',
            gap: 24,
            verticalAlign: 'center',
            left: [
              { type: 'badge', text: 'HIGHLIGHT', tone: 'accent' },
              { type: 'heading', text: 'Poin Utama di Sisi Kiri', size: 'md' },
              { type: 'text', text: 'Penjelasan ringkas yang berpasangan dengan visual di kanan.', size: 'sm', tone: 'muted' },
            ],
            right: [
              { type: 'image', placeholder: 'Screenshot hasil karya atau foto kegiatan', height: 460, borderRadius: 14 },
            ],
          },
          { type: 'cta', text: 'Simpan & Bagikan ke Teman Kelas!', style: 'solid', align: 'center' },
        ],
      },
    ],
  };

  return [
    `Kamu adalah Art Director & Copywriter Instagram Carousel (1080×1350) untuk ${brand.institutionName} (${brand.shortName} — ${brand.tagline}).`,
    `Rancang ${safeSlideCount} slide Instagram Carousel lengkap di mana kamu MENENTUKAN SENDIRI tata letak komponen (teks, list, kode, gambar, PNG cutout, kolom, statistik, kutipan, CTA) sekaligus kontennya dalam format JSON.`,
    ``,
    `TOPIK / MATERI CAROUSEL:`,
    topicText,
    ``,
    `JUMLAH SLIDE DIMINTA: ${safeSlideCount} slide`,
    ``,
    blockReference,
    ``,
    slideOptionsRef,
    ``,
    rules,
    ``,
    `CONTOH STRUKTUR OUTPUT JSON (MULTI-SLIDE):`,
    '```json',
    JSON.stringify(exampleMulti, null, 2),
    '```',
  ].join('\n');
}

function parseBackgroundSpec(
  raw: unknown,
  path: string,
  warnings: string[]
): SlideBackgroundOverride | undefined {
  if (raw === undefined || raw === null) return undefined;
  const obj = asRecord(raw);
  if (!obj) {
    warnings.push(`${path} harus berupa objek — diabaikan dan memakai background default.`);
    return undefined;
  }

  const modeRaw = cleanString(obj.mode).toLowerCase();
  const patternStr = cleanString(obj.pattern).toLowerCase();
  const normalizedPattern = (patternStr === 'diagonal' ? 'lines' : patternStr) as BackgroundPattern;
  const pattern: BackgroundPattern | undefined = VALID_PATTERNS.includes(normalizedPattern)
    ? normalizedPattern
    : undefined;

  const textToneRaw = cleanString(obj.textTone);
  const textTone =
    textToneRaw === 'light' || textToneRaw === 'dark' || textToneRaw === 'auto'
      ? textToneRaw
      : undefined;

  if (modeRaw === 'gradient') {
    const from = sanitizeHex(obj.from ?? obj.gradientFrom) ?? '#0B023E';
    const to = sanitizeHex(obj.to ?? obj.gradientTo) ?? '#DF0B2B';
    const angleNum = Number(obj.angle ?? obj.gradientAngle);
    const gradientAngle = Number.isFinite(angleNum) ? clamp(Math.round(angleNum), 0, 360) : 135;
    return {
      mode: 'gradient',
      gradientFrom: from,
      gradientTo: to,
      gradientAngle,
      pattern,
      textTone,
    };
  }

  if (modeRaw === 'solid' || modeRaw === 'custom-color' || obj.color || obj.customColor) {
    const color = sanitizeHex(obj.color ?? obj.customColor);
    if (!color) {
      warnings.push(`${path}.color bukan kode hex valid (#RRGGBB) — memakai background preset.`);
      return pattern || textTone ? { mode: 'preset', pattern, textTone } : undefined;
    }
    return {
      mode: 'custom-color',
      customColor: color,
      pattern,
      textTone,
    };
  }

  if (pattern || textTone) {
    return { mode: 'preset', pattern, textTone };
  }

  return undefined;
}

function parseBlockLayoutSpec(raw: unknown): SlideBlockLayout | undefined {
  const obj = asRecord(raw);
  if (!obj) return undefined;

  const verticalAlignRaw = cleanString(obj.verticalAlign);
  const verticalAlign =
    verticalAlignRaw === 'top' ||
    verticalAlignRaw === 'center' ||
    verticalAlignRaw === 'bottom' ||
    verticalAlignRaw === 'space-between'
      ? verticalAlignRaw
      : undefined;

  const paddingRaw = cleanString(obj.padding);
  const padding =
    paddingRaw === 'sm' || paddingRaw === 'md' || paddingRaw === 'lg'
      ? paddingRaw
      : undefined;

  const containerRaw = cleanString(obj.containerStyle);
  const containerStyle =
    containerRaw === 'direct' ||
    containerRaw === 'ubsi-card' ||
    containerRaw === 'dark-technical'
      ? containerRaw
      : undefined;

  const gapNum = Number(obj.gap);
  const gap = Number.isFinite(gapNum) ? clamp(Math.round(gapNum), 8, 56) : undefined;

  return {
    verticalAlign,
    padding,
    containerStyle,
    gap,
  };
}

function checkStrippedExternalUrl(
  obj: Record<string, unknown>,
  path: string,
  warnings: string[]
): string | undefined {
  const rawRef = cleanString(obj.assetRef ?? obj.src ?? obj.url);
  if (!rawRef) return undefined;
  if (rawRef.startsWith('asset:')) {
    return rawRef;
  }
  warnings.push(
    `${path}: URL/data gambar eksternal diabaikan demi keamanan offline. Unggah gambar lokal langsung di panel editor.`
  );
  return undefined;
}

function parseLeafBlock(
  raw: unknown,
  path: string,
  errors: JsonValidationError[],
  warnings: string[],
  counters: { images: number }
): LeafSlideBlock | null {
  const obj = asRecord(raw);
  if (!obj) {
    errors.push({ path, message: 'Setiap blok harus berupa objek JSON.' });
    return null;
  }

  const type = cleanString(obj.type);
  const id = generateId('blk');

  switch (type) {
    case 'badge': {
      const text = cleanString(obj.text);
      if (!text) {
        errors.push({ path: `${path}.text`, message: 'Blok "badge" wajib memiliki "text".' });
        return null;
      }
      const toneRaw = cleanString(obj.tone);
      const tone: BadgeBlock['tone'] =
        toneRaw === 'accent' || toneRaw === 'navy' || toneRaw === 'outline' || toneRaw === 'light'
          ? toneRaw
          : 'accent';
      return { id, type: 'badge', text, tone, align: parseAlign(obj.align) };
    }

    case 'heading': {
      const text = cleanString(obj.text);
      if (!text) {
        errors.push({ path: `${path}.text`, message: 'Blok "heading" wajib memiliki "text".' });
        return null;
      }
      if (text.length > 75) {
        warnings.push(`${path}.text (${text.length} kar) cukup panjang untuk heading — cek tampilan agar tidak penuh.`);
      }
      const sizeRaw = cleanString(obj.size);
      const size: HeadingBlock['size'] =
        sizeRaw === 'sm' || sizeRaw === 'md' || sizeRaw === 'lg' || sizeRaw === 'xl'
          ? sizeRaw
          : 'lg';
      return {
        id,
        type: 'heading',
        text,
        size,
        align: parseAlign(obj.align),
        accentBar: Boolean(obj.accentBar),
      };
    }

    case 'text': {
      const text = cleanString(obj.text);
      if (!text) {
        errors.push({ path: `${path}.text`, message: 'Blok "text" wajib memiliki "text".' });
        return null;
      }
      const sizeRaw = cleanString(obj.size);
      const size: TextBlock['size'] =
        sizeRaw === 'sm' || sizeRaw === 'md' || sizeRaw === 'lg' ? sizeRaw : 'md';
      const toneRaw = cleanString(obj.tone);
      const tone: TextBlock['tone'] =
        toneRaw === 'muted' || toneRaw === 'default' ? toneRaw : 'default';
      return { id, type: 'text', text, size, tone, align: parseAlign(obj.align) };
    }

    case 'list': {
      if (!Array.isArray(obj.items)) {
        errors.push({ path: `${path}.items`, message: 'Blok "list" wajib memiliki array "items".' });
        return null;
      }
      const items = obj.items
        .map((item) => (typeof item === 'string' ? item.trim() : String(item ?? '').trim()))
        .filter(Boolean);
      if (items.length === 0) {
        errors.push({ path: `${path}.items`, message: 'Blok "list" minimal memiliki 1 item teks.' });
        return null;
      }
      if (items.length > 7) {
        warnings.push(`${path}.items memiliki ${items.length} poin — idealnya <= 6 poin per slide.`);
      }
      const styleRaw = cleanString(obj.style);
      const style: ListBlock['style'] =
        styleRaw === 'bullet' || styleRaw === 'numbered' || styleRaw === 'check'
          ? styleRaw
          : 'bullet';
      return { id, type: 'list', items, style };
    }

    case 'code': {
      const code = typeof obj.code === 'string' ? obj.code.replace(/\r\n/g, '\n').trimEnd() : '';
      if (!code.trim()) {
        errors.push({ path: `${path}.code`, message: 'Blok "code" wajib memiliki isi "code".' });
        return null;
      }
      const lines = code.split('\n');
      if (lines.length > 14) {
        warnings.push(`${path}.code memiliki ${lines.length} baris (disarankan maks 14 baris).`);
      }
      const longestLine = Math.max(...lines.map((l) => l.length));
      if (longestLine > 52) {
        warnings.push(`${path}.code memiliki baris panjang (${longestLine} kar) — bisa wrap/padat di kanvas.`);
      }
      const themeRaw = cleanString(obj.theme);
      const theme: CodeBlock['theme'] =
        themeRaw === 'light' || themeRaw === 'dark' ? themeRaw : 'dark';
      return {
        id,
        type: 'code',
        code,
        language: cleanString(obj.language) || undefined,
        filename: cleanString(obj.filename) || undefined,
        theme,
      };
    }

    case 'image': {
      counters.images += 1;
      const assetRef = checkStrippedExternalUrl(obj, path, warnings);
      const placeholder =
        cleanString(obj.placeholder) || 'Klik di kanvas atau panel kanan untuk unggah foto';
      const heightNum = Number(obj.height);
      const height = Number.isFinite(heightNum) ? clamp(Math.round(heightNum), 160, 760) : 340;
      const radiusNum = Number(obj.borderRadius);
      const borderRadius = Number.isFinite(radiusNum)
        ? clamp(Math.round(radiusNum), 0, 48)
        : 12;
      const block: ImageBlock = {
        id,
        type: 'image',
        assetRef,
        placeholder,
        height,
        caption: cleanString(obj.caption) || undefined,
        borderRadius,
      };
      return block;
    }

    case 'png-cutout': {
      counters.images += 1;
      const assetRef = checkStrippedExternalUrl(obj, path, warnings);
      const placeholder =
        cleanString(obj.placeholder) || 'Unggah foto PNG transparan (tanpa background)';
      const heightNum = Number(obj.height);
      const height = Number.isFinite(heightNum) ? clamp(Math.round(heightNum), 200, 760) : 420;
      const overlapNum = Number(obj.overlapPx);
      const overlapPx = Number.isFinite(overlapNum) ? clamp(Math.round(overlapNum), 0, 180) : 64;
      const alignRaw = cleanString(obj.align);
      const align: PngCutoutBlock['align'] =
        alignRaw === 'left' || alignRaw === 'right' || alignRaw === 'center'
          ? alignRaw
          : 'center';
      const block: PngCutoutBlock = {
        id,
        type: 'png-cutout',
        assetRef,
        placeholder,
        height,
        overlapPx,
        align,
      };
      return block;
    }

    case 'info-grid': {
      if (!Array.isArray(obj.items)) {
        errors.push({ path: `${path}.items`, message: 'Blok "info-grid" wajib memiliki array "items".' });
        return null;
      }
      const items: InfoGridBlock['items'] = [];
      obj.items.forEach((rawItem, idx) => {
        const rec = asRecord(rawItem);
        if (!rec) {
          errors.push({
            path: `${path}.items[${idx}]`,
            message: 'Item info-grid harus berupa objek { "label", "value" }.',
          });
          return;
        }
        const label = cleanString(rec.label);
        const value = cleanString(rec.value);
        if (!label && !value) return;
        items.push({ label: label || 'INFO', value: value || '-' });
      });
      if (items.length === 0) {
        errors.push({ path: `${path}.items`, message: 'Blok "info-grid" minimal memiliki 1 pasangan label & value.' });
        return null;
      }
      const columns: 2 | 3 = Number(obj.columns) === 3 ? 3 : 2;
      return { id, type: 'info-grid', columns, items };
    }

    case 'quote': {
      const text = cleanString(obj.text);
      if (!text) {
        errors.push({ path: `${path}.text`, message: 'Blok "quote" wajib memiliki "text".' });
        return null;
      }
      const block: QuoteBlock = {
        id,
        type: 'quote',
        text,
        author: cleanString(obj.author) || undefined,
        role: cleanString(obj.role) || undefined,
      };
      return block;
    }

    case 'stats': {
      if (!Array.isArray(obj.items)) {
        errors.push({ path: `${path}.items`, message: 'Blok "stats" wajib memiliki array "items".' });
        return null;
      }
      const items: StatsBlock['items'] = [];
      obj.items.forEach((rawItem, idx) => {
        const rec = asRecord(rawItem);
        if (!rec) {
          errors.push({
            path: `${path}.items[${idx}]`,
            message: 'Item stats harus berupa objek { "value", "label" }.',
          });
          return;
        }
        const value = cleanString(rec.value);
        const label = cleanString(rec.label);
        if (!value && !label) return;
        items.push({ value: value || '-', label: label || '' });
      });
      if (items.length === 0) {
        errors.push({ path: `${path}.items`, message: 'Blok "stats" minimal memiliki 1 item { value, label }.' });
        return null;
      }
      if (items.length > 4) {
        warnings.push(`${path}.items memiliki ${items.length} metrik — disarankan 2-4 metrik agar angka tetap besar.`);
      }
      return { id, type: 'stats', items };
    }

    case 'cta': {
      const text = cleanString(obj.text);
      if (!text) {
        errors.push({ path: `${path}.text`, message: 'Blok "cta" wajib memiliki "text".' });
        return null;
      }
      const styleRaw = cleanString(obj.style);
      const style: CtaBlock['style'] =
        styleRaw === 'outline' || styleRaw === 'solid' ? styleRaw : 'solid';
      return {
        id,
        type: 'cta',
        text,
        subtext: cleanString(obj.subtext) || undefined,
        style,
        align: parseAlign(obj.align) ?? 'left',
      };
    }

    case 'columns': {
      errors.push({
        path: `${path}.type`,
        message: 'Blok "columns" tidak boleh bersarang di dalam "columns" lain.',
      });
      return null;
    }

    default: {
      errors.push({
        path: `${path}.type`,
        message: `Tipe blok "${type || '(kosong)'}" tidak dikenal. Gunakan salah satu: badge, heading, text, list, code, image, png-cutout, info-grid, quote, stats, cta, columns.`,
      });
      return null;
    }
  }
}

function parseSlideBlock(
  raw: unknown,
  path: string,
  errors: JsonValidationError[],
  warnings: string[],
  counters: { images: number }
): SlideBlock | null {
  const obj = asRecord(raw);
  if (!obj) {
    errors.push({ path, message: 'Setiap blok harus berupa objek JSON.' });
    return null;
  }

  if (cleanString(obj.type) === 'columns') {
    if (!Array.isArray(obj.left) || !Array.isArray(obj.right)) {
      errors.push({
        path,
        message: 'Blok "columns" wajib memiliki array "left" dan "right".',
      });
      return null;
    }
    const left: LeafSlideBlock[] = [];
    obj.left.forEach((child, idx) => {
      const parsed = parseLeafBlock(child, `${path}.left[${idx}]`, errors, warnings, counters);
      if (parsed) left.push(parsed);
    });
    const right: LeafSlideBlock[] = [];
    obj.right.forEach((child, idx) => {
      const parsed = parseLeafBlock(child, `${path}.right[${idx}]`, errors, warnings, counters);
      if (parsed) right.push(parsed);
    });

    if (left.length === 0 && right.length === 0) {
      errors.push({
        path,
        message: 'Blok "columns" minimal memiliki 1 blok valid di "left" atau "right".',
      });
      return null;
    }

    const ratioRaw = cleanString(obj.ratio);
    const ratio: ColumnsBlock['ratio'] =
      ratioRaw === '60-40' || ratioRaw === '40-60' || ratioRaw === '50-50'
        ? ratioRaw
        : '50-50';
    const vAlignRaw = cleanString(obj.verticalAlign);
    const verticalAlign: ColumnsBlock['verticalAlign'] =
      vAlignRaw === 'top' || vAlignRaw === 'bottom' || vAlignRaw === 'center'
        ? vAlignRaw
        : 'center';
    const gapNum = Number(obj.gap);
    const gap = Number.isFinite(gapNum) ? clamp(Math.round(gapNum), 10, 56) : 24;

    return {
      id: generateId('blk'),
      type: 'columns',
      ratio,
      gap,
      verticalAlign,
      left,
      right,
    };
  }

  return parseLeafBlock(raw, path, errors, warnings, counters);
}

function countBlocks(blocks: SlideBlock[]): number {
  let count = 0;
  for (const b of blocks) {
    count += 1;
    if (b.type === 'columns') {
      count += b.left.length + b.right.length;
    }
  }
  return count;
}

function parseSingleDynamicSlide(
  rawSlide: unknown,
  path: string,
  template: TemplateConfig,
  existingSlide: SlideData | undefined,
  errors: JsonValidationError[],
  warnings: string[],
  counters: { images: number }
): SlideData | null {
  const obj = asRecord(rawSlide);
  if (!obj) {
    errors.push({ path, message: 'Setiap slide harus berupa objek JSON dengan array "blocks".' });
    return null;
  }

  if (!Array.isArray(obj.blocks)) {
    errors.push({
      path: `${path}.blocks`,
      message: 'Slide wajib memiliki array "blocks" berisi komponen layout.',
    });
    return null;
  }

  if (obj.blocks.length === 0) {
    errors.push({
      path: `${path}.blocks`,
      message: 'Array "blocks" tidak boleh kosong (minimal 1 blok).',
    });
    return null;
  }

  if (obj.blocks.length > 8) {
    warnings.push(
      `${path}.blocks memiliki ${obj.blocks.length} blok — terlalu padat bisa membuat teks terpotong di 1080×1350.`
    );
  }

  const parsedBlocks: SlideBlock[] = [];
  obj.blocks.forEach((rawBlock, idx) => {
    const parsed = parseSlideBlock(
      rawBlock,
      `${path}.blocks[${idx}]`,
      errors,
      warnings,
      counters
    );
    if (parsed) parsedBlocks.push(parsed);
  });

  if (parsedBlocks.length === 0) return null;

  const backgroundOverride = parseBackgroundSpec(obj.background, `${path}.background`, warnings);
  const blockLayout = parseBlockLayoutSpec(obj.layout ?? obj.blockLayout);

  const fallbackLayoutId = existingSlide?.layoutId ?? template.slideLayouts[0]?.id ?? 'cover';
  const fallbackBgId =
    existingSlide?.backgroundId ?? template.backgroundPresets[0]?.id ?? 'navy-visionary';

  return {
    id: existingSlide?.id ?? generateId('slide'),
    layoutId: fallbackLayoutId,
    backgroundId: fallbackBgId,
    visualStyle: existingSlide?.visualStyle ?? 'ubsi-card',
    values: existingSlide?.values ?? {},
    layerOrder: existingSlide?.layerOrder,
    footerOverride: existingSlide?.footerOverride,
    backgroundOverride: backgroundOverride ?? existingSlide?.backgroundOverride,
    blocks: parsedBlocks,
    blockLayout,
  };
}

/**
 * Validates and parses AI-generated dynamic layout JSON (either multi-slide or single-slide)
 * into SlideData[] with blocks & blockLayout.
 */
export function parseAndApplyDynamicLayoutJson(params: {
  rawJson: string;
  template: TemplateConfig;
  project: ProjectRecord;
  activeSlideIndex: number;
}): DynamicJsonImportResult {
  const { rawJson, template, project, activeSlideIndex } = params;
  const errors: JsonValidationError[] = [];
  const warnings: string[] = [];
  const counters = { images: 0 };

  const cleaned = stripJsonFences(rawJson);
  if (!cleaned) {
    return {
      ok: false,
      errors: [{ path: 'root', message: 'Kotak JSON masih kosong. Tempel hasil JSON dari AI.' }],
      warnings: [],
      appliedSlideCount: 0,
      appliedBlockCount: 0,
      imagePlaceholderCount: 0,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Format JSON tidak valid';
    return {
      ok: false,
      errors: [
        {
          path: 'syntax',
          message: `Gagal membaca JSON (${msg}). Pastikan tidak ada teks tambahan di luar { ... }, koma berlebih di akhir, atau tanda kutip yang belum ditutup.`,
        },
      ],
      warnings: [],
      appliedSlideCount: 0,
      appliedBlockCount: 0,
      imagePlaceholderCount: 0,
    };
  }

  const rootObj = asRecord(parsed);
  if (!rootObj) {
    return {
      ok: false,
      errors: [
        {
          path: 'root',
          message: 'Format root JSON harus berupa objek { "slides": [...] } atau { "blocks": [...] }.',
        },
      ],
      warnings: [],
      appliedSlideCount: 0,
      appliedBlockCount: 0,
      imagePlaceholderCount: 0,
    };
  }

  // Case A: Single-slide JSON { blocks: [...], background?, layout? }
  if (Array.isArray(rootObj.blocks) && !Array.isArray(rootObj.slides)) {
    const targetIdx = clamp(activeSlideIndex, 0, Math.max(0, project.slides.length - 1));
    const existing = project.slides[targetIdx];
    const built = parseSingleDynamicSlide(
      rootObj,
      'slide',
      template,
      existing,
      errors,
      warnings,
      counters
    );

    if (errors.length > 0 || !built) {
      return {
        ok: false,
        errors,
        warnings,
        appliedSlideCount: 0,
        appliedBlockCount: 0,
        imagePlaceholderCount: counters.images,
      };
    }

    const updatedSlides = project.slides.map((s, idx) => (idx === targetIdx ? built : s));
    return {
      ok: true,
      errors: [],
      warnings,
      updatedSlides,
      appliedSlideCount: 1,
      appliedBlockCount: countBlocks(built.blocks ?? []),
      imagePlaceholderCount: counters.images,
    };
  }

  // Case B: Multi-slide JSON { projectTitle?, slides: [...] }
  if (Array.isArray(rootObj.slides)) {
    if (rootObj.slides.length === 0) {
      return {
        ok: false,
        errors: [{ path: 'slides', message: 'Array "slides" tidak boleh kosong.' }],
        warnings: [],
        appliedSlideCount: 0,
        appliedBlockCount: 0,
        imagePlaceholderCount: 0,
      };
    }

    if (rootObj.slides.length > 15) {
      warnings.push(
        `AI menghasilkan ${rootObj.slides.length} slide — dipotong menjadi maksimal 15 slide agar performa tetap ringan.`
      );
    }

    const slice = rootObj.slides.slice(0, 15);
    const builtSlides: SlideData[] = [];
    let totalBlocks = 0;

    slice.forEach((rawSlide, idx) => {
      const built = parseSingleDynamicSlide(
        rawSlide,
        `slides[${idx}]`,
        template,
        undefined,
        errors,
        warnings,
        counters
      );
      if (built) {
        builtSlides.push(built);
        totalBlocks += countBlocks(built.blocks ?? []);
      }
    });

    if (errors.length > 0 || builtSlides.length === 0) {
      return {
        ok: false,
        errors,
        warnings,
        appliedSlideCount: 0,
        appliedBlockCount: 0,
        imagePlaceholderCount: counters.images,
      };
    }

    const updatedTitle = cleanString(rootObj.projectTitle) || undefined;

    return {
      ok: true,
      errors: [],
      warnings,
      updatedTitle,
      updatedSlides: builtSlides,
      appliedSlideCount: builtSlides.length,
      appliedBlockCount: totalBlocks,
      imagePlaceholderCount: counters.images,
    };
  }

  return {
    ok: false,
    errors: [
      {
        path: 'root',
        message:
          'JSON tidak memiliki key "slides" (multi-slide) atau "blocks" (1 slide). Jika ini JSON untuk slot template tetap, pindah ke sub-mode "Isi Slot Template".',
      },
    ],
    warnings: [],
    appliedSlideCount: 0,
    appliedBlockCount: 0,
    imagePlaceholderCount: 0,
  };
}

/**
 * Creates a clean, ready-to-edit starter dynamic slide when user clicks
 * "Buat dengan AI Layout" from Dashboard or Gallery.
 */
export function createStarterDynamicSlide(
  template: TemplateConfig,
  brand: BrandConfig
): SlideData {
  const primary = brand.primaryColor || '#0B023E';
  const accent = brand.accentColor || '#DF0B2B';
  return {
    id: generateId('slide'),
    layoutId: template.slideLayouts[0]?.id ?? 'cover',
    backgroundId: template.backgroundPresets[0]?.id ?? 'navy-visionary',
    visualStyle: 'ubsi-card',
    values: {},
    backgroundOverride: {
      mode: 'gradient',
      gradientFrom: primary,
      gradientTo: '#1A1154',
      gradientAngle: 135,
      pattern: 'grid',
    },
    blockLayout: {
      containerStyle: 'direct',
      verticalAlign: 'center',
      padding: 'md',
      gap: 22,
    },
    blocks: [
      {
        id: generateId('blk'),
        type: 'badge',
        text: 'AI LAYOUT DINAMIS',
        tone: 'accent',
        align: 'left',
      },
      {
        id: generateId('blk'),
        type: 'heading',
        text: 'Tata Letak Slide Kini Ditentukan oleh JSON AI',
        size: 'xl',
        align: 'left',
        accentBar: true,
      },
      {
        id: generateId('blk'),
        type: 'text',
        text: 'Copy Prompt di panel kanan, jalankan di ChatGPT/Gemini/Claude, lalu Paste JSON untuk menyusun teks, kode, kolom, foto, hingga PNG cutout otomatis.',
        size: 'md',
        tone: 'muted',
      },
      {
        id: generateId('blk'),
        type: 'info-grid',
        columns: 2,
        items: [
          { label: 'KOMPONEN', value: '12 Tipe Blok Fleksibel' },
          { label: 'EKSPOR', value: 'PNG / JPG 1080×1350' },
        ],
      },
      {
        id: generateId('blk'),
        type: 'cta',
        text: 'Copy Prompt & Mulai Generate',
        subtext: `Brand aktif: ${brand.shortName} (${accent})`,
        style: 'solid',
        align: 'left',
      },
    ],
  };
}
