import type {
  BackgroundPreset,
  LockedComponentType,
  SlideLayoutDefinition,
  SlideLayoutType,
  SlotDefinition,
  SlotType,
  TemplateConfig,
} from '@/types/studio';

const VALID_LAYOUTS = new Set<SlideLayoutType>([
  'cover',
  'profile-cutout',
  'promo-hero',
  'announcement-poster',
  'tech-editorial',
  'content-list',
  'split-image',
  'quote-highlight',
  'info-card',
  'cta-closing',
]);

const VALID_SLOT_TYPES = new Set<SlotType>([
  'text',
  'textarea',
  'image',
  'badge',
  'cta',
  'number',
]);

const VALID_LOCKED = new Set<LockedComponentType>([
  'brand-header',
  'brand-footer',
  'campus-badge',
]);

export interface TemplateValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateTemplateConfig(raw: unknown): TemplateValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Template harus berupa object JSON.'] };
  }

  const t = raw as Partial<TemplateConfig>;

  if (!t.id || typeof t.id !== 'string') errors.push('Template wajib memiliki "id" string.');
  if (!t.name || typeof t.name !== 'string') errors.push('Template wajib memiliki "name" string.');
  if (!t.category || typeof t.category !== 'string')
    errors.push('Template wajib memiliki "category" string.');
  if (!t.version || typeof t.version !== 'string')
    errors.push('Template wajib memiliki "version" string.');

  if (
    !t.dimensions ||
    typeof t.dimensions.width !== 'number' ||
    typeof t.dimensions.height !== 'number' ||
    t.dimensions.width < 300 ||
    t.dimensions.height < 300
  ) {
    errors.push('Template wajib memiliki "dimensions" (width & height >= 300).');
  }

  if (!Array.isArray(t.backgroundPresets) || t.backgroundPresets.length === 0) {
    errors.push('Template wajib memiliki minimal 1 "backgroundPresets".');
  } else {
    t.backgroundPresets.forEach((bg: BackgroundPreset, idx: number) => {
      if (!bg.id || !bg.name || !bg.backgroundColor || !bg.textColor) {
        errors.push(`backgroundPresets[${idx}] tidak lengkap.`);
      }
    });
  }

  if (!Array.isArray(t.lockedComponents)) {
    errors.push('Template wajib memiliki array "lockedComponents".');
  } else {
    t.lockedComponents.forEach((lc) => {
      if (!VALID_LOCKED.has(lc)) {
        errors.push(`lockedComponent "${lc}" tidak dikenali.`);
      }
    });
  }

  const layoutIds = new Set<string>();
  if (!Array.isArray(t.slideLayouts) || t.slideLayouts.length === 0) {
    errors.push('Template wajib memiliki minimal 1 "slideLayouts".');
  } else {
    t.slideLayouts.forEach((layout: SlideLayoutDefinition, idx: number) => {
      if (!layout.id || !layout.name) {
        errors.push(`slideLayouts[${idx}] wajib memiliki id dan name.`);
      } else {
        layoutIds.add(layout.id);
      }
      if (!VALID_LAYOUTS.has(layout.layout)) {
        errors.push(`slideLayouts[${idx}].layout "${layout.layout}" tidak valid.`);
      }
      if (!Array.isArray(layout.slots)) {
        errors.push(`slideLayouts[${idx}].slots harus berupa array.`);
      } else {
        layout.slots.forEach((slot: SlotDefinition, sIdx: number) => {
          if (!slot.key || !slot.label || !VALID_SLOT_TYPES.has(slot.type)) {
            errors.push(`slideLayouts[${idx}].slots[${sIdx}] tidak valid.`);
          }
        });
      }
    });
  }

  if (!Array.isArray(t.initialSlides) || t.initialSlides.length === 0) {
    errors.push('Template wajib memiliki minimal 1 "initialSlides".');
  } else {
    t.initialSlides.forEach((slide, idx) => {
      if (!layoutIds.has(slide.layoutId)) {
        errors.push(`initialSlides[${idx}].layoutId "${slide.layoutId}" tidak ditemukan di slideLayouts.`);
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

export function assertValidTemplate(raw: unknown): TemplateConfig {
  const result = validateTemplateConfig(raw);
  if (!result.valid) {
    throw new Error(`Invalid template config:\n- ${result.errors.join('\n- ')}`);
  }
  return raw as TemplateConfig;
}
