import { generateId } from '@/lib/utils';
import { assertValidTemplate } from '@/templates/schema';
import type { ProjectRecord, SlideData, TemplateConfig } from '@/types/studio';

import ubsiOfficialRaw from '@/templates/configs/ubsi-official.json';
import darkTechnicalCarouselRaw from '@/templates/configs/dark-technical-carousel.json';
import studentFinalProjectRaw from '@/templates/configs/student-final-project.json';
import tipsEducationRaw from '@/templates/configs/tips-education.json';
import technologyAiRaw from '@/templates/configs/technology-ai.json';
import campusAnnouncementRaw from '@/templates/configs/campus-announcement.json';
import pmbPromotionRaw from '@/templates/configs/pmb-promotion.json';
import prodiIntroRaw from '@/templates/configs/prodi-intro.json';
import alumniStoryRaw from '@/templates/configs/alumni-story.json';
import studentAchievementRaw from '@/templates/configs/student-achievement.json';
import eventWorkshopRaw from '@/templates/configs/event-workshop.json';
import lecturerProfileRaw from '@/templates/configs/lecturer-profile.json';
import careerOpportunityRaw from '@/templates/configs/career-opportunity.json';

const RAW_TEMPLATES: unknown[] = [
  ubsiOfficialRaw,
  darkTechnicalCarouselRaw,
  studentFinalProjectRaw,
  tipsEducationRaw,
  technologyAiRaw,
  campusAnnouncementRaw,
  pmbPromotionRaw,
  prodiIntroRaw,
  alumniStoryRaw,
  studentAchievementRaw,
  eventWorkshopRaw,
  lecturerProfileRaw,
  careerOpportunityRaw,
];

export const TEMPLATES: TemplateConfig[] = RAW_TEMPLATES.map((raw) =>
  assertValidTemplate(raw)
);

export const TEMPLATE_MAP: Record<string, TemplateConfig> = Object.fromEntries(
  TEMPLATES.map((t) => [t.id, t])
);

export function getTemplateById(id: string): TemplateConfig | undefined {
  return TEMPLATE_MAP[id];
}

export function getTemplateCategories(): string[] {
  return Array.from(new Set(TEMPLATES.map((t) => t.category)));
}

export function createSlideFromLayout(
  template: TemplateConfig,
  layoutId: string,
  backgroundId?: string,
  initialValues?: Record<string, string>,
  visualStyle?: SlideData['visualStyle']
): SlideData {
  const layout =
    template.slideLayouts.find((l) => l.id === layoutId) ?? template.slideLayouts[0];
  const values: Record<string, string> = {};

  for (const slot of layout.slots) {
    if (initialValues && initialValues[slot.key] !== undefined) {
      values[slot.key] = initialValues[slot.key];
    } else if (slot.defaultValue !== undefined) {
      values[slot.key] = slot.defaultValue;
    } else {
      values[slot.key] = '';
    }
  }

  return {
    id: generateId('slide'),
    layoutId: layout.id,
    backgroundId:
      backgroundId ?? layout.defaultBackgroundId ?? template.backgroundPresets[0].id,
    visualStyle: visualStyle ?? template.defaultVisualStyle,
    values,
  };
}

export function createProjectFromTemplate(
  template: TemplateConfig,
  customTitle?: string
): ProjectRecord {
  const now = Date.now();
  const slides: SlideData[] = template.initialSlides.map((s) =>
    createSlideFromLayout(
      template,
      s.layoutId,
      s.backgroundId,
      s.values,
      s.visualStyle ?? template.defaultVisualStyle
    )
  );

  return {
    id: generateId('proj'),
    title: customTitle?.trim() || `${template.name} — Draft`,
    templateId: template.id,
    templateVersion: template.version,
    dimensions: { ...template.dimensions },
    slides,
    createdAt: now,
    updatedAt: now,
    autosaveState: 'saved',
  };
}
