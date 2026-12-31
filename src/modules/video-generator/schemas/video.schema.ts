import { z } from 'zod';

export const VIDEO_SCHEMA_VERSION = '1.0' as const;

export const ANIMATION_PRESETS = [
  'none',
  'fade-in',
  'fade-out',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'spring-up',
  'scale-in',
  'blur-reveal',
  'pop-bounce',
  'glitch-in',
  'mask-rise',
  'typewriter',
  'kinetic-typography',
  'word-highlight',
  'shape-reveal',
  'animated-border',
  'image-reveal',
  'image-zoom',
] as const;

export type AnimationPreset = (typeof ANIMATION_PRESETS)[number];

export const ANIMATION_STYLES = [
  'tech-dynamic',
  'kinetic-energetic',
  'neubrutalism',
  'minimalist-editorial',
  'dark-glitch',
] as const;

export type AnimationStyleId = (typeof ANIMATION_STYLES)[number];

export const SUBTITLE_STYLES = ['karaoke', 'classic', 'off'] as const;
export type SubtitleStyleId = (typeof SUBTITLE_STYLES)[number];

export const TRANSITION_PRESETS = [
  'none',
  'fade',
  'slide',
  'zoom',
  'wipe',
  'zoom-blur',
  'slide-push',
] as const;

export type TransitionPreset = (typeof TRANSITION_PRESETS)[number];

export const SHAPE_KINDS = [
  'circle',
  'rectangle',
  'line',
  'arrow',
  'polygon',
] as const;

export const DIAGRAM_VARIANTS = [
  'flowchart',
  'process',
  'node',
  'tree',
  'architecture',
  'sequence',
] as const;

export const CHART_VARIANTS = [
  'bar',
  'pie',
  'line',
  'counter',
  'progress',
] as const;

export const ICON_NAMES = [
  'cpu',
  'brain',
  'sparkles',
  'code',
  'database',
  'network',
  'check',
  'zap',
  'layers',
  'arrow-right',
] as const;

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

const colorSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === 'transparent' ||
      HEX_COLOR_RE.test(val) ||
      /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)$/.test(val),
    { message: 'Warna harus berupa kode HEX (#RRGGBB), rgba(...), atau "transparent".' }
  );

/**
 * Validates that an asset path is either:
 *  - a local browser IndexedDB asset reference (`asset:<id>`), OR
 *  - a safe relative path under public/ (compatible with Remotion staticFile()).
 */
export const localAssetPathSchema = z
  .string()
  .trim()
  .min(1, 'Path aset lokal tidak boleh kosong.')
  .refine(
    (val) => {
      if (/^asset:[a-zA-Z0-9_-]+$/.test(val)) return true;
      if (/^https?:\/\//i.test(val) || /^data:/i.test(val) || /^javascript:/i.test(val)) {
        return false;
      }
      if (val.includes('..') || val.startsWith('/') || val.startsWith('./') || /^[a-zA-Z]:/.test(val)) {
        return false;
      }
      if (val.startsWith('public/')) return false;
      return true;
    },
    {
      message:
        'Aset harus berupa upload gambar lokal browser ("asset:...") atau path lokal relatif di folder public/ (contoh: "video-assets/gambar.png").',
    }
  );

const positionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

const sizeSchema = z.object({
  width: z.number().finite().positive('Lebar elemen harus lebih dari 0.'),
  height: z.number().finite().positive('Tinggi elemen harus lebih dari 0.'),
});

export const animationConfigSchema = z.object({
  in: z.enum(ANIMATION_PRESETS).default('fade-in'),
  out: z.enum(ANIMATION_PRESETS).optional(),
  duration: z.number().finite().min(1, 'Durasi animasi minimal 1 frame.').max(300).default(20),
  delay: z.number().finite().min(0).max(600).default(0),
  easing: z.enum(['linear', 'ease-out', 'ease-in-out', 'spring']).optional(),
});

const baseLayerFields = {
  id: z.string().trim().min(1, 'Layer ID wajib diisi.'),
  position: positionSchema,
  animation: animationConfigSchema.optional(),
  zIndex: z.number().int().min(0).max(100).optional(),
  opacity: z.number().min(0).max(1).optional(),
};

export const textLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('text'),
  text: z.string().min(1, 'Isi teks pada TextLayer tidak boleh kosong.'),
  size: sizeSchema.optional(),
  style: z
    .object({
      fontSize: z.number().min(12).max(220).optional(),
      fontWeight: z.union([z.number().min(100).max(900), z.string()]).optional(),
      color: colorSchema.optional(),
      align: z.enum(['left', 'center', 'right']).optional(),
      lineHeight: z.number().min(0.8).max(3).optional(),
      letterSpacing: z.number().min(-6).max(24).optional(),
      fontFamily: z.string().trim().min(1).max(120).optional(),
      maxWidth: z.number().min(80).max(2000).optional(),
      highlightWords: z.array(z.string().min(1)).optional(),
      highlightColor: colorSchema.optional(),
      backgroundColor: colorSchema.optional(),
      padding: z.number().min(0).max(120).optional(),
      borderRadius: z.number().min(0).max(120).optional(),
    })
    .optional(),
});

export const shapeLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('shape'),
  shape: z.enum(SHAPE_KINDS),
  size: sizeSchema,
  style: z
    .object({
      fill: colorSchema.optional(),
      stroke: colorSchema.optional(),
      strokeWidth: z.number().min(0).max(40).optional(),
      borderRadius: z.number().min(0).max(500).optional(),
      rotation: z.number().min(-360).max(360).optional(),
      glowColor: colorSchema.optional(),
      sides: z.number().int().min(3).max(12).optional(),
      arrowEnd: z.boolean().optional(),
    })
    .optional(),
});

export const imageLayerSchema = z
  .object({
    ...baseLayerFields,
    type: z.literal('image'),
    mediaType: z.enum(['image', 'icon', 'video-background']).default('image'),
    src: localAssetPathSchema.optional(),
    iconName: z.enum(ICON_NAMES).optional(),
    size: sizeSchema,
    style: z
      .object({
        borderRadius: z.number().min(0).max(500).optional(),
        objectFit: z.enum(['cover', 'contain']).optional(),
        color: colorSchema.optional(),
        borderColor: colorSchema.optional(),
        shadow: z.boolean().optional(),
        overlayColor: colorSchema.optional(),
        overlayOpacity: z.number().min(0).max(0.95).optional(),
      })
      .optional(),
  })
  .superRefine((val, ctx) => {
    if (val.mediaType === 'icon') {
      if (!val.iconName) {
        ctx.addIssue({
          code: 'custom',
          path: ['iconName'],
          message: 'Layer mediaType "icon" wajib menentukan "iconName".',
        });
      }
    } else if (!val.src) {
      ctx.addIssue({
        code: 'custom',
        path: ['src'],
        message: 'Layer gambar/video wajib memiliki path lokal "src" (misal: "video-assets/foto.png").',
      });
    }
  });

export const diagramNodeSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  sublabel: z.string().trim().optional(),
  color: colorSchema.optional(),
  highlight: z.boolean().optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
  group: z.string().trim().optional(),
});

export const diagramEdgeSchema = z.object({
  from: z.string().trim().min(1),
  to: z.string().trim().min(1),
  label: z.string().trim().optional(),
  dashed: z.boolean().optional(),
});

export const diagramLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('diagram'),
  variant: z.enum(DIAGRAM_VARIANTS),
  size: sizeSchema,
  nodes: z.array(diagramNodeSchema).min(1, 'Diagram minimal memiliki 1 node.').max(20),
  edges: z.array(diagramEdgeSchema).optional(),
  style: z
    .object({
      nodeColor: colorSchema.optional(),
      accentColor: colorSchema.optional(),
      textColor: colorSchema.optional(),
      lineColor: colorSchema.optional(),
      fontSize: z.number().min(12).max(48).optional(),
    })
    .optional(),
});

export const chartDatumSchema = z.object({
  label: z.string().trim().min(1),
  value: z.number().finite(),
  color: colorSchema.optional(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
});

export const chartLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('chart'),
  variant: z.enum(CHART_VARIANTS),
  title: z.string().trim().optional(),
  size: sizeSchema,
  data: z.array(chartDatumSchema).min(1, 'Chart minimal memiliki 1 data point.').max(12),
  maxValue: z.number().finite().positive().optional(),
  style: z
    .object({
      accentColor: colorSchema.optional(),
      textColor: colorSchema.optional(),
      gridColor: colorSchema.optional(),
      backgroundColor: colorSchema.optional(),
    })
    .optional(),
});

export const codeLayerSchema = z.object({
  ...baseLayerFields,
  type: z.literal('code'),
  variant: z.enum(['editor', 'terminal']).default('editor'),
  code: z.string().min(1, 'CodeLayer wajib memiliki isi "code".'),
  language: z.string().trim().max(24).optional(),
  filename: z.string().trim().max(80).optional(),
  highlightLines: z.array(z.number().int().positive()).optional(),
  typing: z.boolean().optional(),
  size: sizeSchema,
  style: z
    .object({
      theme: z.enum(['dark', 'light']).optional(),
      fontSize: z.number().min(12).max(42).optional(),
      accentColor: colorSchema.optional(),
    })
    .optional(),
});

export const videoLayerSchema = z.discriminatedUnion('type', [
  textLayerSchema,
  shapeLayerSchema,
  imageLayerSchema,
  diagramLayerSchema,
  chartLayerSchema,
  codeLayerSchema,
]);

export const sceneTransitionSchema = z.object({
  type: z.enum(TRANSITION_PRESETS).default('fade'),
  duration: z.number().finite().min(0).max(60).default(15),
  direction: z.enum(['left', 'right', 'up', 'down']).optional(),
});

export const videoSceneSchema = z.object({
  id: z.string().trim().min(1, 'Scene ID wajib diisi.'),
  name: z.string().trim().max(120).optional(),
  duration: z
    .number()
    .finite()
    .min(0.5, 'Durasi scene minimal 0.5 detik.')
    .max(120, 'Durasi scene maksimal 120 detik.'),
  background: colorSchema.optional(),
  /** Per-scene synced subtitle text (auto-follows scene timing & word-by-word highlight!) */
  subtitle: z.string().trim().max(500).optional(),
  layers: z.array(videoLayerSchema).min(1, 'Setiap scene minimal memiliki 1 layer.').max(30),
  transition: sceneTransitionSchema.optional(),
});

export const audioTrackSchema = z.object({
  src: localAssetPathSchema,
  volume: z.number().min(0).max(1).default(0.4),
  loop: z.boolean().optional(),
  startSec: z.number().min(0).optional(),
});

export const subtitleCueSchema = z
  .object({
    id: z.string().trim().min(1),
    startSec: z.number().min(0),
    endSec: z.number().positive(),
    text: z.string().trim().min(1),
  })
  .refine((cue) => cue.endSec > cue.startSec, {
    message: 'endSec subtitle harus lebih besar dari startSec.',
  });

export const motionVideoSchema = z
  .object({
    version: z.literal(VIDEO_SCHEMA_VERSION),
    meta: z.object({
      title: z.string().trim().min(1, 'Judul video wajib diisi.').max(180),
      category: z.string().trim().min(1).max(60).default('education'),
      description: z.string().trim().max(400).optional(),
      author: z.string().trim().max(80).optional(),
    }),
    config: z.object({
      width: z.number().int().min(360).max(2160).default(1080),
      height: z.number().int().min(360).max(2160).default(1920),
      fps: z.number().int().min(15).max(60).default(30),
      background: colorSchema.default('#090A0B'),
      animationStyle: z.enum(ANIMATION_STYLES).default('tech-dynamic'),
      subtitleStyle: z.enum(SUBTITLE_STYLES).default('karaoke'),
      showBrandOverlay: z.boolean().default(true),
    }),
    theme: z.object({
      font: z.string().trim().min(1).default('Inter'),
      primary: colorSchema.default('#0B023E'),
      accent: colorSchema.default('#4CC9D8'),
      text: colorSchema.default('#F3F4F6'),
      muted: colorSchema.optional(),
      surface: colorSchema.optional(),
    }),
    audio: z
      .object({
        bgm: audioTrackSchema.optional(),
        voiceover: audioTrackSchema.optional(),
      })
      .optional(),
    subtitles: z.array(subtitleCueSchema).optional(),
    scenes: z
      .array(videoSceneSchema)
      .min(1, 'Video minimal memiliki 1 scene.')
      .max(30, 'Video maksimal 30 scene untuk menjaga performa perangkat.'),
    output: z
      .object({
        format: z.literal('mp4').default('mp4'),
        codec: z.literal('h264').default('h264'),
        filename: z.string().trim().max(120).optional(),
        crf: z.number().int().min(15).max(35).optional(),
        scale: z.number().min(0.25).max(1).optional(),
      })
      .default({ format: 'mp4', codec: 'h264' }),
  })
  .superRefine((doc, ctx) => {
    const seenScenes = new Set<string>();
    doc.scenes.forEach((scene, sIdx) => {
      if (seenScenes.has(scene.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['scenes', sIdx, 'id'],
          message: `Scene ID "${scene.id}" duplikat. Setiap scene wajib memiliki ID unik.`,
        });
      }
      seenScenes.add(scene.id);

      const seenLayers = new Set<string>();
      scene.layers.forEach((layer, lIdx) => {
        if (seenLayers.has(layer.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['scenes', sIdx, 'layers', lIdx, 'id'],
            message: `Layer ID "${layer.id}" duplikat dalam scene "${scene.id}".`,
          });
        }
        seenLayers.add(layer.id);
      });

      const sceneFrames = Math.round(scene.duration * doc.config.fps);
      if (scene.transition && scene.transition.duration * 2 >= sceneFrames) {
        ctx.addIssue({
          code: 'custom',
          path: ['scenes', sIdx, 'transition', 'duration'],
          message: `Durasi transisi (${scene.transition.duration} frame) terlalu panjang untuk scene "${scene.id}" (${sceneFrames} frame).`,
        });
      }
    });
  });

export type MotionVideoDocument = z.infer<typeof motionVideoSchema>;
export type VideoScene = z.infer<typeof videoSceneSchema>;
export type VideoLayer = z.infer<typeof videoLayerSchema>;
export type TextLayerConfig = z.infer<typeof textLayerSchema>;
export type ShapeLayerConfig = z.infer<typeof shapeLayerSchema>;
export type ImageLayerConfig = z.infer<typeof imageLayerSchema>;
export type DiagramLayerConfig = z.infer<typeof diagramLayerSchema>;
export type ChartLayerConfig = z.infer<typeof chartLayerSchema>;
export type CodeLayerConfig = z.infer<typeof codeLayerSchema>;
export type SubtitleCue = z.infer<typeof subtitleCueSchema>;

/**
 * Collects every local asset path referenced by image/video layers and audio tracks.
 */
export function extractLocalAssetPaths(doc: MotionVideoDocument): string[] {
  const paths = new Set<string>();
  if (doc.audio?.bgm?.src) paths.add(doc.audio.bgm.src);
  if (doc.audio?.voiceover?.src) paths.add(doc.audio.voiceover.src);

  for (const scene of doc.scenes) {
    for (const layer of scene.layers) {
      if (layer.type === 'image' && layer.mediaType !== 'icon' && layer.src) {
        paths.add(layer.src);
      }
    }
  }
  return Array.from(paths);
}
