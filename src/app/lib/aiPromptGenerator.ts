import type {
  BrandConfig,
  ProjectRecord,
  SlideData,
  SlideLayoutDefinition,
  SlotDefinition,
  TemplateConfig,
} from '@/types/studio';

export type AiPromptScope = 'all-slides' | 'active-slide';

export interface JsonValidationError {
  path: string;
  message: string;
}

export interface JsonImportResult {
  ok: boolean;
  errors: JsonValidationError[];
  warnings: string[];
  updatedTitle?: string;
  updatedSlides?: SlideData[];
  appliedSlideCount: number;
  appliedFieldCount: number;
}

/**
 * Extracts only text-based editable slots from a slide layout (excludes image upload slots).
 */
export function getTextSlots(layout: SlideLayoutDefinition): SlotDefinition[] {
  return layout.slots.filter((s) => s.type !== 'image');
}

function describeSlotHint(slot: SlotDefinition): string {
  const parts: string[] = [slot.label];
  if (slot.maxLength) parts.push(`maks ${slot.maxLength} karakter`);
  if (slot.required) parts.push('wajib diisi');
  if (slot.type === 'textarea' && slot.key === 'body') {
    parts.push('boleh pakai baris baru diawali "- " untuk daftar poin');
  }
  return parts.join(', ');
}

/**
 * Dynamically generates an AI Prompt from the active TemplateConfig and current Project slides.
 * Never hardcoded — always mirrors exact slots and character limits of the active template.
 */
export function generateTemplateAiPrompt(params: {
  template: TemplateConfig;
  project: ProjectRecord;
  brand: BrandConfig;
  activeSlideIndex: number;
  scope: AiPromptScope;
  topicContext?: string;
}): string {
  const { template, project, brand, activeSlideIndex, scope, topicContext } = params;
  const topicText = topicContext?.trim()
    ? topicContext.trim()
    : '[TULIS TOPIK / DETAIL INFORMASI KONTEN ANDA DI SINI]';

  if (scope === 'active-slide') {
    const activeSlide = project.slides[activeSlideIndex] ?? project.slides[0];
    const layout =
      template.slideLayouts.find((l) => l.id === activeSlide.layoutId) ??
      template.slideLayouts[0];
    const textSlots = getTextSlots(layout);

    const schemaObj: Record<string, string> = {};
    for (const slot of textSlots) {
      schemaObj[slot.key] = `<${describeSlotHint(slot)}>`;
    }

    return [
      `Kamu adalah copywriter media sosial resmi untuk ${brand.institutionName} (${brand.shortName}).`,
      `Buatkan teks untuk 1 slide Instagram Carousel (Slide ${activeSlideIndex + 1}) pada template "${template.name}" (Kategori: ${template.category}, Layout: "${layout.name}").`,
      ``,
      `TOPIK / INFORMASI UTAMA:`,
      topicText,
      ``,
      `ATURAN WAJIB:`,
      `1. Gunakan bahasa Indonesia yang jelas, ringkas, profesional, dan enak dibaca di Instagram.`,
      `2. Patuhi batas karakter maksimal pada setiap field agar teks tidak overflow di desain.`,
      `3. Output WAJIB berupa JSON valid saja (tanpa teks pembuka, tanpa penjelasan tambahan).`,
      `4. Gunakan persis nama key JSON di bawah ini:`,
      ``,
      '```json',
      JSON.stringify(schemaObj, null, 2),
      '```',
    ].join('\n');
  }

  // Default: Full Carousel Prompt covering ALL slides currently in the project
  const slidesSchema = project.slides.map((slide, idx) => {
    const layout =
      template.slideLayouts.find((l) => l.id === slide.layoutId) ??
      template.slideLayouts[0];
    const textSlots = getTextSlots(layout);

    const fields: Record<string, string | number> = {
      slideNumber: idx + 1,
      layout: layout.name,
    };

    for (const slot of textSlots) {
      fields[slot.key] = `<${describeSlotHint(slot)}>`;
    }

    return fields;
  });

  const fullSchema = {
    projectTitle: `<Judul singkat proyek carousel, maks 50 karakter>`,
    slides: slidesSchema,
  };

  return [
    `Kamu adalah copywriter media sosial resmi untuk ${brand.institutionName} (${brand.shortName} — ${brand.tagline}).`,
    `Buatkan konten lengkap Instagram Carousel (${project.slides.length} slide) untuk template "${template.name}" (Kategori: ${template.category}).`,
    `Deskripsi template: ${template.description}`,
    ``,
    `TOPIK / INFORMASI UTAMA:`,
    topicText,
    ``,
    `ATURAN WAJIB:`,
    `1. Gunakan bahasa Indonesia yang ringkas, jelas, profesional, dan sesuai audiens mahasiswa/kampus.`,
    `2. Setiap slide harus saling berkesinambungan dari pembuka (Slide 1) hingga penutup/CTA (Slide ${project.slides.length}).`,
    `3. Patuhi batas karakter maksimal pada setiap field agar desain tetap rapi tanpa overflow.`,
    `4. Untuk field "body" berbentuk daftar poin, pisahkan setiap poin dengan "\\n- " (maksimal 3-4 poin singkat).`,
    `5. Output WAJIB HANYA JSON valid sesuai struktur berikut (tanpa teks tambahan di luar JSON):`,
    ``,
    '```json',
    JSON.stringify(fullSchema, null, 2),
    '```',
  ].join('\n');
}

/**
 * Strips ```json ... ``` markdown fences if user copies raw AI response blocks.
 */
function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) return fenceMatch[1].trim();
  // Also handle AI response that includes brief intro text before a ```json block
  const embeddedFence = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (embeddedFence) return embeddedFence[1].trim();
  return trimmed;
}

/**
 * Common semantic key aliases so even slightly different AI JSON keys still map cleanly.
 */
const FIELD_ALIASES: Record<string, string[]> = {
  headline: ['title', 'judul', 'heading', 'name', 'nama'],
  subtitle: ['subjudul', 'sub_title', 'tagline', 'summary', 'ringkasan'],
  body: ['description', 'deskripsi', 'content', 'isi', 'text', 'points', 'poin'],
  badge: ['category', 'kategori', 'tag', 'label', 'kicker'],
  cta: ['call_to_action', 'action', 'tombol', 'ajakan'],
  numbering: ['number', 'nomor', 'no', 'step'],
  note: ['catatan', 'tip', 'tips', 'highlight'],
  meta1: ['date', 'tanggal', 'waktu', 'periode', 'time', 'schedule', 'jadwal'],
  meta2: ['location', 'lokasi', 'tempat', 'venue', 'portal', 'kanal', 'platform'],
  author: ['name', 'nama', 'speaker', 'narasumber', 'alumni'],
  role: ['position', 'jabatan', 'prodi', 'company', 'instansi', 'fakultas'],
};

function resolveIncomingFieldValue(
  source: Record<string, unknown>,
  slotKey: string
): { found: boolean; value: string } {
  // 1. Direct exact key match
  if (slotKey in source && source[slotKey] !== undefined && source[slotKey] !== null) {
    return { found: true, value: stringifyFieldValue(source[slotKey]) };
  }

  // 2. Case-insensitive direct match
  const lowerKey = slotKey.toLowerCase();
  for (const [k, v] of Object.entries(source)) {
    if (k.toLowerCase() === lowerKey && v !== undefined && v !== null) {
      return { found: true, value: stringifyFieldValue(v) };
    }
  }

  // 3. Semantic alias match (e.g. title -> headline, description -> body)
  const aliases = FIELD_ALIASES[slotKey] ?? [];
  for (const alias of aliases) {
    if (alias in source && source[alias] !== undefined && source[alias] !== null) {
      return { found: true, value: stringifyFieldValue(source[alias]) };
    }
  }

  return { found: false, value: '' };
}

function stringifyFieldValue(val: unknown): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    return val
      .map((item) => `- ${String(item).replace(/^[-•*]\s*/, '').trim()}`)
      .join('\n');
  }
  return '';
}

function mapObjectToSlide(
  slide: SlideData,
  layout: SlideLayoutDefinition,
  incoming: Record<string, unknown>,
  slideLabel: string,
  warnings: string[]
): { nextSlide: SlideData; mappedFields: number } {
  const textSlots = getTextSlots(layout);
  const nextValues: Record<string, string> = { ...slide.values };
  let mappedFields = 0;

  for (const slot of textSlots) {
    const resolved = resolveIncomingFieldValue(incoming, slot.key);
    if (resolved.found) {
      nextValues[slot.key] = resolved.value;
      mappedFields += 1;

      if (slot.maxLength && resolved.value.length > slot.maxLength) {
        warnings.push(
          `${slideLabel} → "${slot.label}" (${resolved.value.length}/${slot.maxLength} karakter) melebihi batas rekomendasi.`
        );
      }
    }
  }

  // Special helpful merge: if AI returns `position` and `company` for a `role` slot
  if (
    textSlots.some((s) => s.key === 'role') &&
    !('role' in incoming) &&
    typeof incoming.position === 'string' &&
    typeof incoming.company === 'string'
  ) {
    nextValues.role = `${incoming.position.trim()} • ${incoming.company.trim()}`;
  }

  return {
    nextSlide: {
      ...slide,
      values: nextValues,
    },
    mappedFields,
  };
}

/**
 * Validates and imports AI-generated JSON into the active Project slides.
 * Supports BOTH:
 *  - Full carousel JSON: { projectTitle?, slides: [ { ... }, ... ] }
 *  - Flat single-slide JSON: { headline, subtitle, body, ... } (applies to active slide)
 */
export function parseAndApplyAiJson(params: {
  rawJson: string;
  template: TemplateConfig;
  project: ProjectRecord;
  activeSlideIndex: number;
}): JsonImportResult {
  const { rawJson, template, project, activeSlideIndex } = params;
  const cleaned = stripCodeFences(rawJson);

  if (!cleaned) {
    return {
      ok: false,
      errors: [
        {
          path: 'input',
          message: 'Kotak JSON masih kosong. Tempelkan hasil JSON dari AI terlebih dahulu.',
        },
      ],
      warnings: [],
      appliedSlideCount: 0,
      appliedFieldCount: 0,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Sintaks JSON tidak valid';
    return {
      ok: false,
      errors: [
        {
          path: 'syntax',
          message: `Format JSON tidak valid (${rawMsg}). Periksa tanda kutip ganda ("), koma antar field, dan kurung kurawal { }.`,
        },
      ],
      warnings: [],
      appliedSlideCount: 0,
      appliedFieldCount: 0,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errors: [
        {
          path: 'root',
          message:
            'JSON harus berupa objek { ... }, bukan array kosong atau teks biasa. Pastikan struktur sesuai prompt.',
        },
      ],
      warnings: [],
      appliedSlideCount: 0,
      appliedFieldCount: 0,
    };
  }

  const root = parsed as Record<string, unknown>;
  const warnings: string[] = [];
  const errors: JsonValidationError[] = [];

  // CASE A: Full Carousel JSON with `slides: [...]`
  if ('slides' in root) {
    if (!Array.isArray(root.slides) || root.slides.length === 0) {
      return {
        ok: false,
        errors: [
          {
            path: 'slides',
            message: 'Field "slides" harus berupa array berisi minimal 1 objek slide.',
          },
        ],
        warnings: [],
        appliedSlideCount: 0,
        appliedFieldCount: 0,
      };
    }

    const updatedSlides: SlideData[] = [...project.slides];
    let appliedSlideCount = 0;
    let appliedFieldCount = 0;

    root.slides.forEach((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push({
          path: `slides[${idx}]`,
          message: `Item slides[${idx}] (Slide ${idx + 1}) harus berupa objek JSON { ... }.`,
        });
        return;
      }

      const incomingObj = item as Record<string, unknown>;
      // Respect explicit slideNumber if valid, else match by array index
      const explicitNum =
        typeof incomingObj.slideNumber === 'number' &&
        incomingObj.slideNumber >= 1 &&
        incomingObj.slideNumber <= updatedSlides.length
          ? incomingObj.slideNumber - 1
          : idx;

      if (explicitNum >= updatedSlides.length) {
        warnings.push(
          `Slide ${idx + 1} di JSON diabaikan karena jumlah slide di proyek saat ini ${updatedSlides.length}.`
        );
        return;
      }

      const targetSlide = updatedSlides[explicitNum];
      const layout =
        template.slideLayouts.find((l) => l.id === targetSlide.layoutId) ??
        template.slideLayouts[0];

      const { nextSlide, mappedFields } = mapObjectToSlide(
        targetSlide,
        layout,
        incomingObj,
        `Slide ${explicitNum + 1}`,
        warnings
      );

      if (mappedFields > 0) {
        updatedSlides[explicitNum] = nextSlide;
        appliedSlideCount += 1;
        appliedFieldCount += mappedFields;
      } else {
        warnings.push(
          `Slide ${explicitNum + 1} tidak memiliki field yang cocok dengan layout "${layout.name}".`
        );
      }
    });

    if (errors.length > 0) {
      return {
        ok: false,
        errors,
        warnings,
        appliedSlideCount: 0,
        appliedFieldCount: 0,
      };
    }

    if (appliedFieldCount === 0) {
      return {
        ok: false,
        errors: [
          {
            path: 'slides',
            message:
              'Tidak ada field teks yang cocok dengan template aktif. Pastikan key JSON sesuai prompt (contoh: headline, subtitle, body, badge, cta).',
          },
        ],
        warnings,
        appliedSlideCount: 0,
        appliedFieldCount: 0,
      };
    }

    const updatedTitle =
      typeof root.projectTitle === 'string' && root.projectTitle.trim()
        ? root.projectTitle.trim()
        : undefined;

    return {
      ok: true,
      errors: [],
      warnings,
      updatedTitle,
      updatedSlides,
      appliedSlideCount,
      appliedFieldCount,
    };
  }

  // CASE B: Flat Single-Slide JSON object -> apply directly to active slide
  const targetSlide = project.slides[activeSlideIndex] ?? project.slides[0];
  const layout =
    template.slideLayouts.find((l) => l.id === targetSlide.layoutId) ??
    template.slideLayouts[0];

  const { nextSlide, mappedFields } = mapObjectToSlide(
    targetSlide,
    layout,
    root,
    `Slide ${activeSlideIndex + 1}`,
    warnings
  );

  if (mappedFields === 0) {
    const expectedKeys = getTextSlots(layout)
      .map((s) => `"${s.key}"`)
      .join(', ');
    return {
      ok: false,
      errors: [
        {
          path: 'fields',
          message: `Tidak ada key JSON yang cocok dengan Slide ${activeSlideIndex + 1} (${layout.name}). Key yang didukung: ${expectedKeys}.`,
        },
      ],
      warnings: [],
      appliedSlideCount: 0,
      appliedFieldCount: 0,
    };
  }

  const updatedSlides = project.slides.map((s, idx) =>
    idx === activeSlideIndex ? nextSlide : s
  );

  return {
    ok: true,
    errors: [],
    warnings,
    updatedSlides,
    appliedSlideCount: 1,
    appliedFieldCount: mappedFields,
  };
}
