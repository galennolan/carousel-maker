import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  FileArchive,
  Grid,
  Image as ImageIcon,
  Info,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Redo2,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { ScaledSlidePreview } from '@/components/canvas/ScaledSlidePreview';
import { AiContentAssistantPanel } from '@/components/editor/AiContentAssistantPanel';
import {
  DynamicBlocksEditor,
  DynamicImageQuickUploadList,
  flattenImageBlocks,
} from '@/components/editor/DynamicBlocksEditor';
import { LayerStylePanel } from '@/components/editor/LayerStylePanel';
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Modal,
  Select,
  Separator,
  Textarea,
} from '@/components/ui/primitives';
import {
  exportAllSlidesSequential,
  exportAllSlidesZip,
  exportSingleSlide,
  type ExportImageFormat,
  type ExportProgress,
} from '@/export/exportEngine';
import { exportProjectZip } from '@/export/projectZip';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { cn, generateId, padSlideNumber } from '@/lib/utils';
import { importImageAsset, toAssetRef } from '@/storage/assetManager';
import { createSlideFromLayout } from '@/templates/registry';
import {
  BRAND_PRESETS,
  DEFAULT_LAYER_ORDER,
  MAX_SLIDES,
  MIN_SLIDES,
  applyBrandPreset,
  brandBackgroundToOverride,
  getAllBrandBackgrounds,
  isDynamicSlide,
  resolveBrandDefaultLogo,
  type BackgroundPattern,
  type BrandBackgroundItem,
  type BrandConfig,
  type ProjectRecord,
  type SlideBackgroundOverride,
  type SlideBlock,
  type SlideBlockLayout,
  type SlideData,
  type SlideFooterOverride,
  type SlideImageLayerStyle,
  type SlideImagePosition,
  type SlideLayerId,
  type SlotDefinition,
  type TemplateConfig,
  type VisualStyleVariant,
} from '@/types/studio';

interface CarouselEditorPageProps {
  project: ProjectRecord;
  template: TemplateConfig;
  brand: BrandConfig;
  onSaveProject: (project: ProjectRecord) => Promise<void>;
  onSaveBrand: (brand: BrandConfig) => Promise<void>;
  onBackDashboard: () => void;
  onOpenBrandSettings: () => void;
}

const MAX_HISTORY = 35;

function getSlidePreviewTitle(slide: SlideData): string {
  if (isDynamicSlide(slide)) {
    const walk = (blocks: SlideBlock[]): string | null => {
      for (const b of blocks) {
        if (b.type === 'heading' && b.text.trim()) return b.text.trim();
        if (b.type === 'columns') {
          const found = walk([...b.left, ...b.right]);
          if (found) return found;
        }
      }
      for (const b of blocks) {
        if ((b.type === 'badge' || b.type === 'quote' || b.type === 'text') && b.text.trim()) {
          return b.text.trim();
        }
      }
      return null;
    };
    return walk(slide.blocks!) ?? '(Slide AI Dinamis)';
  }
  return slide.values.headline || '(Tanpa judul)';
}

function slideHasImage(slide: SlideData): boolean {
  if (isDynamicSlide(slide)) {
    return flattenImageBlocks(slide.blocks!).some((b) => Boolean(b.assetRef));
  }
  return Boolean(slide.values.image);
}

function updateBlockInList(
  blocks: SlideBlock[],
  blockId: string,
  updater: (b: SlideBlock) => SlideBlock
): SlideBlock[] {
  return blocks.map((b) => {
    if (b.id === blockId) return updater(b);
    if (b.type === 'columns') {
      return {
        ...b,
        left: b.left.map((child) =>
          child.id === blockId ? (updater(child) as typeof child) : child
        ),
        right: b.right.map((child) =>
          child.id === blockId ? (updater(child) as typeof child) : child
        ),
      };
    }
    return b;
  });
}

function cloneBlocksWithFreshIds(blocks: SlideBlock[]): SlideBlock[] {
  return blocks.map((b) => {
    if (b.type === 'columns') {
      return {
        ...b,
        id: generateId('blk'),
        left: cloneBlocksWithFreshIds(b.left) as typeof b.left,
        right: cloneBlocksWithFreshIds(b.right) as typeof b.right,
      };
    }
    if (b.type === 'image' || b.type === 'png-cutout') {
      return {
        ...b,
        id: generateId('blk'),
        imagePosition: b.imagePosition ? { ...b.imagePosition } : undefined,
        imageLayerStyle: b.imageLayerStyle ? { ...b.imageLayerStyle } : undefined,
      };
    }
    if (b.type === 'list') {
      return { ...b, id: generateId('blk'), items: [...b.items] };
    }
    if (b.type === 'info-grid') {
      return { ...b, id: generateId('blk'), items: b.items.map((it) => ({ ...it })) };
    }
    if (b.type === 'stats') {
      return { ...b, id: generateId('blk'), items: b.items.map((it) => ({ ...it })) };
    }
    return { ...b, id: generateId('blk') };
  });
}

const EDITORIAL_BG_SWATCHES = [
  { name: 'Visionary Navy (UBSI)', hex: '#0B023E' },
  { name: 'Progressive Red (UBSI)', hex: '#DF0B2B' },
  { name: 'Dark Charcoal (UBSI)', hex: '#1A1A1A' },
  { name: 'Light Grey (UBSI)', hex: '#F2F2F2' },
  { name: 'Putih Bersih', hex: '#FFFFFF' },
  { name: 'Navy Lembut', hex: '#160B5C' },
  { name: 'Krem Kertas', hex: '#F7F5F0' },
  { name: 'Slate Gelap', hex: '#0F172A' },
];

const QUICK_GRADIENT_PRESETS = [
  { name: 'Navy → Merah', from: '#0B023E', to: '#DF0B2B', angle: 135 },
  { name: 'Navy → Royal', from: '#050120', to: '#1E1B6E', angle: 145 },
  { name: 'Navy → Arang', from: '#0B023E', to: '#1A1A1A', angle: 180 },
  { name: 'Merah → Gelap', from: '#DF0B2B', to: '#1A1A1A', angle: 135 },
  { name: 'Putih → Abu', from: '#FFFFFF', to: '#E4E4E7', angle: 180 },
  { name: 'Biru → Ungu', from: '#0B023E', to: '#4C1D95', angle: 135 },
];

const GRADIENT_ANGLES = [
  { label: '↘ 135°', angle: 135 },
  { label: '↓ 180°', angle: 180 },
  { label: '→ 90°', angle: 90 },
  { label: '↗ 45°', angle: 45 },
  { label: '↑ 0°', angle: 0 },
];

const PATTERN_OPTIONS: Array<{ id: BackgroundPattern; label: string }> = [
  { id: 'none', label: 'Polos' },
  { id: 'grid', label: 'Grid' },
  { id: 'dots', label: 'Titik' },
  { id: 'lines', label: 'Garis' },
  { id: 'corner-frame', label: 'Bingkai' },
];

const ImageSlotField: React.FC<{
  slot: SlotDefinition;
  value: string;
  onChange: (nextVal: string) => void;
}> = ({ slot, value, onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const previewUrl = useAssetUrl(value, 'thumbnail');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const asset = await importImageAsset(file);
      onChange(toAssetRef(asset.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between">
        <Label>{slot.label}</Label>
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-[11px] font-medium text-red-600 hover:underline"
          >
            Hapus Gambar
          </button>
        ) : null}
      </div>

      {previewUrl ? (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          <img src={previewUrl} alt="" className="h-32 w-full object-cover" />
        </div>
      ) : (
        <div className="flex h-20 items-center justify-center rounded-md border border-dashed border-slate-300 bg-white text-xs text-slate-400">
          <ImageIcon className="mr-1.5 h-4 w-4" /> Belum ada gambar
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />
      <Button
        variant="outline"
        size="sm"
        className="w-full"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="h-3.5 w-3.5" />
        {uploading ? 'Memproses gambar...' : value ? 'Ganti Gambar' : 'Pilih Gambar Lokal'}
      </Button>
    </div>
  );
};

const BrandBgQuickButton: React.FC<{
  item: BrandBackgroundItem;
  onSelect: () => void;
}> = ({ item, onSelect }) => {
  const thumbUrl = useAssetUrl(item.assetId, 'thumbnail');
  const previewSrc = thumbUrl ?? item.imageSrc ?? null;
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-left text-[11px] font-medium text-slate-700 transition-colors hover:border-ubsi-600 hover:bg-ubsi-50/40"
    >
      {previewSrc ? (
        <img
          src={previewSrc}
          alt={item.name}
          className="h-5 w-5 flex-shrink-0 rounded object-cover"
        />
      ) : (
        <span
          className="h-4 w-4 flex-shrink-0 rounded border border-slate-300"
          style={
            item.fillType === 'gradient'
              ? {
                  backgroundImage: `linear-gradient(${item.gradientAngle ?? 135}deg, ${item.gradientFrom ?? '#0B023E'}, ${item.gradientTo ?? '#DF0B2B'})`,
                }
              : { backgroundColor: item.color ?? '#0B023E' }
          }
        />
      )}
      <span className="truncate">{item.name}</span>
    </button>
  );
};

export const CarouselEditorPage: React.FC<CarouselEditorPageProps> = ({
  project: initialProject,
  template,
  brand,
  onSaveProject,
  onSaveBrand,
  onBackDashboard,
  onOpenBrandSettings,
}) => {
  const [project, setProject] = useState<ProjectRecord>(initialProject);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [past, setPast] = useState<ProjectRecord[]>([]);
  const [future, setFuture] = useState<ProjectRecord[]>([]);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'dirty'>('saved');

  const [rightTab, setRightTab] = useState<'content' | 'export' | 'info'>('content');
  const [contentMode, setContentMode] = useState<'ai' | 'manual'>('ai');
  const [mobilePane, setMobilePane] = useState<'preview' | 'edit' | 'slides'>('preview');
  const [previewWidth, setPreviewWidth] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640
      ? Math.max(260, Math.min(340, window.innerWidth - 36))
      : 420
  );

  // Keep preview canvas comfortably fitted on mobile screens
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 640) {
        setPreviewWidth(Math.max(250, Math.min(340, window.innerWidth - 36)));
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [showAllModal, setShowAllModal] = useState(false);
  const [showAddSlideModal, setShowAddSlideModal] = useState(false);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    const onResize = () =>
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isFullscreenPreview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreenPreview(false);
      if (e.key === 'ArrowRight') {
        setActiveSlideIndex((i) => Math.min(project.slides.length - 1, i + 1));
      }
      if (e.key === 'ArrowLeft') {
        setActiveSlideIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreenPreview, project.slides.length]);

  // Export state
  const [exportFormat, setExportFormat] = useState<ExportImageFormat>('png');
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const autosaveTimerRef = useRef<number | null>(null);
  const latestProjectRef = useRef<ProjectRecord>(project);
  latestProjectRef.current = project;

  const activeSlide: SlideData = project.slides[activeSlideIndex] ?? project.slides[0];
  const activeLayout = useMemo(
    () =>
      template.slideLayouts.find((l) => l.id === activeSlide?.layoutId) ??
      template.slideLayouts[0],
    [template, activeSlide?.layoutId]
  );

  // Debounced autosave (800ms) to IndexedDB
  const scheduleAutosave = useCallback(
    (nextProject: ProjectRecord) => {
      setSaveStatus('dirty');
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      autosaveTimerRef.current = window.setTimeout(async () => {
        setSaveStatus('saving');
        try {
          await onSaveProject(nextProject);
          setSaveStatus('saved');
        } catch {
          setSaveStatus('dirty');
        }
      }, 800);
    },
    [onSaveProject]
  );

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
        void onSaveProject(latestProjectRef.current);
      }
    };
  }, [onSaveProject]);

  const commitChange = useCallback(
    (updater: (prev: ProjectRecord) => ProjectRecord, recordHistory = true) => {
      setProject((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), prev]);
          setFuture([]);
        }
        scheduleAutosave(next);
        return next;
      });
    },
    [scheduleAutosave]
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((f) => [latestProjectRef.current, ...f.slice(0, MAX_HISTORY - 1)]);
      setProject(previous);
      setActiveSlideIndex((idx) => Math.min(idx, previous.slides.length - 1));
      scheduleAutosave(previous);
      return prevPast.slice(0, -1);
    });
  }, [scheduleAutosave]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), latestProjectRef.current]);
      setProject(next);
      setActiveSlideIndex((idx) => Math.min(idx, next.slides.length - 1));
      scheduleAutosave(next);
      return prevFuture.slice(1);
    });
  }, [scheduleAutosave]);

  // Keyboard shortcuts for Undo / Redo / Manual Save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
          return;
        }
        e.preventDefault();
        handleUndo();
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
          return;
        }
        e.preventDefault();
        handleRedo();
      } else if (key === 's') {
        e.preventDefault();
        setSaveStatus('saving');
        void onSaveProject(latestProjectRef.current).then(() => setSaveStatus('saved'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, onSaveProject]);

  // Slide Operations
  const blockUploadInputRef = useRef<HTMLInputElement>(null);
  const pendingUploadBlockIdRef = useRef<string | null>(null);

  const handleApplyAiData = useCallback(
    (updatedSlides: SlideData[], updatedTitle?: string) => {
      commitChange((prev) => ({
        ...prev,
        title: updatedTitle ?? prev.title,
        slides: updatedSlides,
      }));
      setActiveSlideIndex((idx) => Math.min(idx, Math.max(0, updatedSlides.length - 1)));
    },
    [commitChange]
  );

  const handleUpdateBlocks = useCallback(
    (nextBlocks: SlideBlock[]) => {
      commitChange((prev) => ({
        ...prev,
        slides: prev.slides.map((s, i) =>
          i === activeSlideIndex ? { ...s, blocks: nextBlocks } : s
        ),
      }));
    },
    [activeSlideIndex, commitChange]
  );

  const handleUpdateBlockLayout = useCallback(
    (nextLayout: SlideBlockLayout) => {
      commitChange((prev) => ({
        ...prev,
        slides: prev.slides.map((s, i) =>
          i === activeSlideIndex ? { ...s, blockLayout: nextLayout } : s
        ),
      }));
    },
    [activeSlideIndex, commitChange]
  );

  const handleUpdateBlockById = useCallback(
    (blockId: string, nextBlock: SlideBlock) => {
      commitChange((prev) => ({
        ...prev,
        slides: prev.slides.map((s, i) => {
          if (i !== activeSlideIndex || !s.blocks) return s;
          return {
            ...s,
            blocks: updateBlockInList(s.blocks, blockId, () => nextBlock),
          };
        }),
      }));
    },
    [activeSlideIndex, commitChange]
  );

  const handleBlockImagePositionChange = useCallback(
    (blockId: string, pos: SlideImagePosition, commit: boolean) => {
      commitChange(
        (prev) => ({
          ...prev,
          slides: prev.slides.map((s, i) => {
            if (i !== activeSlideIndex || !s.blocks) return s;
            return {
              ...s,
              blocks: updateBlockInList(s.blocks, blockId, (b) =>
                b.type === 'image' || b.type === 'png-cutout'
                  ? { ...b, imagePosition: pos }
                  : b
              ),
            };
          }),
        }),
        commit
      );
    },
    [activeSlideIndex, commitChange]
  );

  const handleBlockPlaceholderClick = useCallback((blockId: string) => {
    pendingUploadBlockIdRef.current = blockId;
    blockUploadInputRef.current?.click();
  }, []);

  const handleBlockFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetBlockId = pendingUploadBlockIdRef.current;
    if (!file || !targetBlockId) return;
    try {
      const asset = await importImageAsset(file);
      const ref = toAssetRef(asset.id);
      commitChange((prev) => ({
        ...prev,
        slides: prev.slides.map((s, i) => {
          if (i !== activeSlideIndex || !s.blocks) return s;
          return {
            ...s,
            blocks: updateBlockInList(s.blocks, targetBlockId, (b) =>
              b.type === 'image' || b.type === 'png-cutout'
                ? { ...b, assetRef: ref }
                : b
            ),
          };
        }),
      }));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      pendingUploadBlockIdRef.current = null;
      if (blockUploadInputRef.current) blockUploadInputRef.current.value = '';
    }
  };

  const handleSwitchToFixedTemplate = useCallback(() => {
    if (
      !window.confirm(
        'Kembalikan slide ini ke layout template tetap? Susunan blok AI pada slide ini akan diganti dengan slot template.'
      )
    ) {
      return;
    }
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex ? { ...s, blocks: undefined, blockLayout: undefined } : s
      ),
    }));
  }, [activeSlideIndex, commitChange]);

  const handleUpdateSlot = (key: string, value: string) => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex ? { ...s, values: { ...s.values, [key]: value } } : s
      ),
    }));
  };

  const handleChangeBackground = (backgroundId: string) => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex
          ? {
              ...s,
              backgroundId,
              backgroundOverride: {
                ...(s.backgroundOverride ?? {}),
                mode: 'preset',
              },
            }
          : s
      ),
    }));
  };

  const handleUpdateBgOverride = (patch: Partial<SlideBackgroundOverride>) => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex
          ? {
              ...s,
              backgroundOverride: {
                ...(s.backgroundOverride ?? {}),
                ...patch,
              },
            }
          : s
      ),
    }));
  };

  const handleApplyBackgroundAll = () => {
    const currentBgId = activeSlide.backgroundId;
    const currentBgOverride = activeSlide.backgroundOverride
      ? { ...activeSlide.backgroundOverride }
      : undefined;
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => ({
        ...s,
        backgroundId: currentBgId,
        backgroundOverride: currentBgOverride ? { ...currentBgOverride } : undefined,
      })),
    }));
  };

  const handleUpdateFooterOverride = (patch: Partial<SlideFooterOverride>) => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex
          ? {
              ...s,
              footerOverride: {
                ...(s.footerOverride ?? {}),
                ...patch,
              },
            }
          : s
      ),
    }));
  };

  const handleApplyFooterAll = () => {
    const currentFooter = activeSlide.footerOverride
      ? { ...activeSlide.footerOverride }
      : undefined;
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => ({
        ...s,
        footerOverride: currentFooter ? { ...currentFooter } : undefined,
      })),
    }));
  };

  const handleResetFooter = () => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex ? { ...s, footerOverride: undefined } : s
      ),
    }));
  };

  const bgImageInputRef = useRef<HTMLInputElement>(null);
  const mainLogoInputRef = useRef<HTMLInputElement>(null);
  const accLogoInputRef = useRef<HTMLInputElement>(null);
  const kdkLogoInputRef = useRef<HTMLInputElement>(null);

  const bgPreviewUrl = useAssetUrl(
    activeSlide.backgroundOverride?.imageAssetRef,
    'thumbnail'
  );
  const mainLogoPreviewUrl = useAssetUrl(brand.logoAssetId, 'thumbnail');
  const accLogoPreviewUrl = useAssetUrl(brand.accreditationLogoAssetId, 'thumbnail');
  const kdkLogoPreviewUrl = useAssetUrl(brand.taglineLogoAssetId, 'thumbnail');

  const handleQuickBrandLogoUpload =
    (
      field: 'logoAssetId' | 'accreditationLogoAssetId' | 'taglineLogoAssetId',
      ref: React.RefObject<HTMLInputElement>
    ) =>
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const asset = await importImageAsset(file);
        await onSaveBrand({
          ...brand,
          [field]: asset.id,
          ...(field === 'accreditationLogoAssetId' || field === 'taglineLogoAssetId'
            ? { hideRightHeaderLogo: false }
            : {}),
        });
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Gagal mengunggah logo.');
      } finally {
        if (ref.current) ref.current.value = '';
      }
    };

  const handleUploadBgImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const asset = await importImageAsset(file);
      handleUpdateBgOverride({
        mode: 'image',
        imageAssetRef: toAssetRef(asset.id),
        overlayColor: activeSlide.backgroundOverride?.overlayColor ?? '#0B023E',
        overlayOpacity: activeSlide.backgroundOverride?.overlayOpacity ?? 0.62,
      });
      // Also save into global Brand customBackgrounds so user can reuse it across slides & projects
      const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 26) || 'Background Custom';
      const newBrandBg: BrandBackgroundItem = {
        id: generateId('brand_bg'),
        name: cleanName,
        kind: 'uploaded',
        assetId: asset.id,
        overlayColor: activeSlide.backgroundOverride?.overlayColor ?? '#0B023E',
        overlayOpacity: activeSlide.backgroundOverride?.overlayOpacity ?? 0.5,
        textTone: 'auto',
      };
      await onSaveBrand({
        ...brand,
        customBackgrounds: [...(brand.customBackgrounds ?? []), newBrandBg],
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah gambar background.');
    } finally {
      if (bgImageInputRef.current) bgImageInputRef.current.value = '';
    }
  };

  const handleApplyBrandBackground = (item: BrandBackgroundItem) => {
    const override = brandBackgroundToOverride(item);
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex ? { ...s, backgroundOverride: override } : s
      ),
    }));
  };

  const handleChangeLayout = (layoutId: string) => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) => {
        if (i !== activeSlideIndex) return s;
        const fresh = createSlideFromLayout(template, layoutId, s.backgroundId, s.values);
        return {
          ...fresh,
          id: s.id,
          visualStyle: s.visualStyle,
          cutoutOverlapPx: s.cutoutOverlapPx,
          cutoutScale: s.cutoutScale,
          imagePosition: s.imagePosition,
          layerOrder: s.layerOrder,
          imageLayerStyle: s.imageLayerStyle,
          backgroundOverride: s.backgroundOverride,
          footerOverride: s.footerOverride,
        };
      }),
    }));
  };

  const handleChangeVisualStyle = (visualStyle: VisualStyleVariant) => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex ? { ...s, visualStyle } : s
      ),
    }));
  };

  const handleImagePositionChange = useCallback(
    (pos: SlideImagePosition, commit: boolean) => {
      commitChange(
        (prev) => ({
          ...prev,
          slides: prev.slides.map((s, i) =>
            i === activeSlideIndex ? { ...s, imagePosition: pos } : s
          ),
        }),
        commit
      );
    },
    [activeSlideIndex, commitChange]
  );

  const handleResetImagePosition = () => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex
          ? { ...s, imagePosition: undefined, cutoutOverlapPx: 96, cutoutScale: 1 }
          : s
      ),
    }));
  };

  const handleChangeLayerOrder = (nextOrder: SlideLayerId[]) => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex ? { ...s, layerOrder: nextOrder } : s
      ),
    }));
  };

  const handleApplyLayerOrderAll = () => {
    const currentOrder = activeSlide.layerOrder ?? DEFAULT_LAYER_ORDER;
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => ({ ...s, layerOrder: [...currentOrder] })),
    }));
  };

  const handleChangeImageLayerStyle = (patch: Partial<SlideImageLayerStyle>) => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex
          ? { ...s, imageLayerStyle: { ...(s.imageLayerStyle ?? {}), ...patch } }
          : s
      ),
    }));
  };

  const handleResetLayers = () => {
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) =>
        i === activeSlideIndex
          ? { ...s, layerOrder: undefined, imageLayerStyle: undefined }
          : s
      ),
    }));
  };

  const handleAddSlide = (layoutId: string) => {
    if (project.slides.length >= MAX_SLIDES) return;
    const newSlide = createSlideFromLayout(template, layoutId);
    const insertIdx = activeSlideIndex + 1;
    commitChange((prev) => {
      const nextSlides = [...prev.slides];
      nextSlides.splice(insertIdx, 0, newSlide);
      return { ...prev, slides: nextSlides };
    });
    setActiveSlideIndex(insertIdx);
    setShowAddSlideModal(false);
  };

  const handleApplyVisualStyleAll = () => {
    const currentStyle = activeSlide.visualStyle ?? 'ubsi-card';
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.map((s) => ({ ...s, visualStyle: currentStyle })),
    }));
  };

  const handleDuplicateSlide = (index: number) => {
    if (project.slides.length >= MAX_SLIDES) return;
    const target = project.slides[index];
    const clone: SlideData = {
      ...target,
      id: generateId('slide'),
      values: { ...target.values },
      cutoutOverlapPx: target.cutoutOverlapPx,
      cutoutScale: target.cutoutScale,
      imagePosition: target.imagePosition ? { ...target.imagePosition } : undefined,
      layerOrder: target.layerOrder ? [...target.layerOrder] : undefined,
      imageLayerStyle: target.imageLayerStyle ? { ...target.imageLayerStyle } : undefined,
      backgroundOverride: target.backgroundOverride
        ? { ...target.backgroundOverride }
        : undefined,
      footerOverride: target.footerOverride ? { ...target.footerOverride } : undefined,
      blocks: target.blocks ? cloneBlocksWithFreshIds(target.blocks) : undefined,
      blockLayout: target.blockLayout ? { ...target.blockLayout } : undefined,
    };
    commitChange((prev) => {
      const nextSlides = [...prev.slides];
      nextSlides.splice(index + 1, 0, clone);
      return { ...prev, slides: nextSlides };
    });
    setActiveSlideIndex(index + 1);
  };

  const handleDeleteSlide = (index: number) => {
    if (project.slides.length <= MIN_SLIDES) return;
    commitChange((prev) => ({
      ...prev,
      slides: prev.slides.filter((_, i) => i !== index),
    }));
    setActiveSlideIndex((curr) => Math.max(0, Math.min(curr, project.slides.length - 2)));
  };

  const handleMoveSlide = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= project.slides.length) return;
    commitChange((prev) => {
      const nextSlides = [...prev.slides];
      const [moved] = nextSlides.splice(index, 1);
      nextSlides.splice(targetIndex, 0, moved);
      return { ...prev, slides: nextSlides };
    });
    setActiveSlideIndex(targetIndex);
  };

  // Export Actions
  const runExport = async (mode: 'single' | 'all' | 'zip' | 'project-zip') => {
    setExportMessage(null);
    try {
      if (mode === 'single') {
        setExportProgress({
          current: 1,
          total: 1,
          label: `Merender slide ${activeSlideIndex + 1}...`,
        });
        const file = await exportSingleSlide(
          project,
          template,
          brand,
          activeSlideIndex,
          exportFormat
        );
        setExportMessage(`Berhasil mengunduh ${file}`);
      } else if (mode === 'all') {
        const count = await exportAllSlidesSequential(
          project,
          template,
          brand,
          exportFormat,
          setExportProgress
        );
        setExportMessage(`Berhasil mengunduh ${count} slide (${exportFormat.toUpperCase()}).`);
      } else if (mode === 'zip') {
        const zipFile = await exportAllSlidesZip(
          project,
          template,
          brand,
          exportFormat,
          setExportProgress
        );
        setExportMessage(`Berhasil mengunduh ${zipFile}`);
      } else if (mode === 'project-zip') {
        setExportProgress({ current: 1, total: 1, label: 'Mengemas proyek ZIP...' });
        const file = await exportProjectZip(project, brand);
        setExportMessage(`Backup proyek tersimpan: ${file}`);
      }
    } catch (err) {
      setExportMessage(
        `Gagal export: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`
      );
    } finally {
      setExportProgress(null);
    }
  };

  // Count overflow warnings on current slide (fixed template slides only; dynamic slides show live canvas warning)
  const overflowSlots = useMemo(() => {
    if (isDynamicSlide(activeSlide)) return [];
    return activeLayout.slots.filter((slot) => {
      if (!slot.maxLength) return false;
      const val = activeSlide?.values[slot.key] ?? '';
      return val.length > slot.maxLength;
    });
  }, [activeLayout.slots, activeSlide]);

  const activeIsDynamic = isDynamicSlide(activeSlide);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-100">
      {/* Top Editor Header (Responsive Mobile + Desktop) */}
      <header className="flex h-14 flex-shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-3">
          <Button variant="ghost" size="sm" className="px-2 sm:px-3" onClick={onBackDashboard}>
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </Button>
          <div className="hidden h-5 w-px bg-slate-200 sm:block" />
          <input
            value={project.title}
            onChange={(e) =>
              commitChange((prev) => ({ ...prev, title: e.target.value }), false)
            }
            className="min-w-0 flex-1 truncate rounded-md border border-transparent px-1.5 py-1 text-xs font-semibold text-slate-900 hover:border-slate-200 focus:border-ubsi-600 focus:outline-none sm:w-64 sm:flex-none sm:px-2 sm:text-sm"
            aria-label="Judul proyek"
          />
          <Badge
            variant={saveStatus === 'saved' ? 'success' : 'secondary'}
            className="hidden md:inline-flex"
          >
            {saveStatus === 'saved' ? (
              <>
                <Check className="h-3 w-3" /> Tersimpan otomatis
              </>
            ) : saveStatus === 'saving' ? (
              'Menyimpan...'
            ) : (
              'Belum disimpan'
            )}
          </Badge>
        </div>

        <div className="flex flex-shrink-0 items-center gap-1 sm:gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            title="Undo (Ctrl+Z)"
            disabled={past.length === 0}
            onClick={handleUndo}
          >
            <Undo2 className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Redo (Ctrl+Y)"
            disabled={future.length === 0}
            onClick={handleRedo}
          >
            <Redo2 className="h-4 w-4" />
          </Button>
          <div className="mx-1 hidden h-5 w-px bg-slate-200 sm:block" />
          <Button
            variant="outline"
            size="sm"
            className="hidden md:inline-flex"
            onClick={() => setShowAllModal(true)}
          >
            <Grid className="h-3.5 w-3.5" />
            Semua Slide
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="hidden sm:inline-flex"
            onClick={() => {
              setSaveStatus('saving');
              void onSaveProject(project).then(() => setSaveStatus('saved'));
            }}
          >
            <Save className="h-3.5 w-3.5" />
            Simpan
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setRightTab('export');
              setMobilePane('edit');
            }}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden xs:inline sm:inline">Export</span>
          </Button>
        </div>
      </header>

      {/* Main Workspace: 3-Column on Desktop (lg+), Single Focused Pane on Mobile */}
      <div className="flex min-h-0 flex-1 overflow-hidden pb-14 lg:pb-0">
        {/* LEFT: Slide Navigator */}
        <aside
          className={cn(
            'flex-shrink-0 flex-col border-r border-slate-200 bg-white lg:flex lg:w-60',
            mobilePane === 'slides' ? 'flex w-full' : 'hidden'
          )}
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-3">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Slides ({project.slides.length}/{MAX_SLIDES})
              </h2>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={project.slides.length >= MAX_SLIDES}
              onClick={() => setShowAddSlideModal(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </Button>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {project.slides.map((slide, idx) => {
              const isSelected = idx === activeSlideIndex;
              const layoutMeta = template.slideLayouts.find((l) => l.id === slide.layoutId);
              return (
                <div
                  key={slide.id}
                  onClick={() => setActiveSlideIndex(idx)}
                  className={cn(
                    'group cursor-pointer rounded-xl border p-2 transition-colors',
                    isSelected
                      ? 'border-ubsi-600 bg-ubsi-50/70 ring-1 ring-ubsi-600'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="overflow-hidden rounded border border-slate-200 bg-slate-100 shadow-sm">
                      <ScaledSlidePreview
                        template={template}
                        slide={slide}
                        slideIndex={idx}
                        totalSlides={project.slides.length}
                        brand={brand}
                        displayWidth={68}
                        imageQuality="thumbnail"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">
                          Slide {padSlideNumber(idx)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {isDynamicSlide(slide)
                          ? `AI Dinamis (${slide.blocks!.length} blok)`
                          : (layoutMeta?.name ?? slide.layoutId)}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[11px] font-medium text-slate-700">
                        {getSlidePreviewTitle(slide)}
                      </p>
                    </div>
                  </div>

                  {/* Quick Slide Controls */}
                  <div
                    className="mt-2 flex items-center justify-end gap-1 border-t border-slate-200/70 pt-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSlide(idx, -1)}
                      title="Pindah ke atas"
                      className="rounded p-1 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === project.slides.length - 1}
                      onClick={() => handleMoveSlide(idx, 1)}
                      title="Pindah ke bawah"
                      className="rounded p-1 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={project.slides.length >= MAX_SLIDES}
                      onClick={() => handleDuplicateSlide(idx)}
                      title="Duplikasi slide"
                      className="rounded p-1 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={project.slides.length <= MIN_SLIDES}
                      onClick={() => handleDeleteSlide(idx)}
                      title="Hapus slide"
                      className="rounded p-1 text-slate-500 hover:bg-red-100 hover:text-red-600 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* CENTER: Active Slide Preview Canvas */}
        <main
          className={cn(
            'min-w-0 flex-1 flex-col items-center justify-between overflow-y-auto bg-slate-100 p-3 sm:p-6 lg:flex',
            mobilePane === 'preview' ? 'flex' : 'hidden'
          )}
        >
          <div className="flex w-full max-w-xl flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <Badge variant="default">
                Slide {padSlideNumber(activeSlideIndex)} / {padSlideNumber(project.slides.length - 1)}
              </Badge>
              <span className="truncate max-w-[140px] sm:max-w-none">
                {activeIsDynamic
                  ? `Layout Dinamis AI (${activeSlide.blocks!.length} blok)`
                  : activeLayout.name}
              </span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline">
                {template.dimensions.width} × {template.dimensions.height} px
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 sm:flex">
                {[340, 420, 500].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPreviewWidth(w)}
                    className={cn(
                      'rounded px-2 py-0.5 text-[11px] font-semibold',
                      previewWidth === w
                        ? 'bg-ubsi-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    )}
                  >
                    {Math.round((w / template.dimensions.width) * 100)}%
                  </button>
                ))}
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-7 bg-white px-2 text-[11px]"
                title="Preview Fullscreen Desktop (ESC untuk tutup)"
                onClick={() => setIsFullscreenPreview(true)}
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Full Screen</span>
              </Button>
            </div>
          </div>

          {/* Hidden file input for clicking image/PNG placeholders directly on canvas */}
          <input
            ref={blockUploadInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleBlockFileInputChange}
          />

          {/* Active Slide Only — Full Precision Preview (Interactive Free-Flow Image Drag) */}
          <div className="my-3 flex flex-1 items-center justify-center sm:my-4">
            <div className="overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-900/10">
              <ScaledSlidePreview
                template={template}
                slide={activeSlide}
                slideIndex={activeSlideIndex}
                totalSlides={project.slides.length}
                brand={brand}
                displayWidth={previewWidth}
                imageQuality="thumbnail"
                interactive={true}
                onImagePositionChange={handleImagePositionChange}
                onBlockImagePositionChange={handleBlockImagePositionChange}
                onBlockPlaceholderClick={handleBlockPlaceholderClick}
              />
            </div>
          </div>

          {/* Mobile Quick Horizontal Slide Pill Switcher */}
          <div className="mb-2 flex w-full items-center gap-1.5 overflow-x-auto py-1 lg:hidden">
            {project.slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSlideIndex(idx)}
                className={cn(
                  'flex-shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                  idx === activeSlideIndex
                    ? 'border-ubsi-600 bg-ubsi-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600'
                )}
              >
                Slide {padSlideNumber(idx)}
              </button>
            ))}
            <button
              type="button"
              disabled={project.slides.length >= MAX_SLIDES}
              onClick={() => setShowAddSlideModal(true)}
              className="flex-shrink-0 rounded-full border border-dashed border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-ubsi-700 disabled:opacity-40"
            >
              + Slide
            </button>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[11px] text-slate-600 shadow-sm sm:flex">
            <Lock className="h-3.5 w-3.5 text-ubsi-600" />
            <span>
              {slideHasImage(activeSlide)
                ? 'Tips: Tarik langsung gambar di kanvas untuk geser/crop/free-flow, atau tarik sudut merah untuk resize.'
                : activeIsDynamic
                  ? 'Mode Layout Dinamis AI aktif — klik placeholder foto di kanvas untuk unggah, atau ubah blok di mode Manual.'
                  : `Logo & header mengikuti Brand Settings (${brand.shortName}). Background, layer & footer dapat diubah di panel kanan.`}
            </span>
          </div>
        </main>

        {/* RIGHT: Content Editor / Export / Info Tabs */}
        <aside
          className={cn(
            'flex-shrink-0 flex-col border-l border-slate-200 bg-white lg:flex lg:w-[370px]',
            mobilePane === 'edit' ? 'flex w-full' : 'hidden'
          )}
        >
          <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/70 p-1.5">
            {(
              [
                { id: 'content', label: 'Konten' },
                { id: 'export', label: 'Export' },
                { id: 'info', label: 'Info & Brand' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRightTab(tab.id)}
                className={cn(
                  'rounded-lg py-1.5 text-xs font-semibold transition-colors',
                  rightTab === tab.id
                    ? 'bg-white text-ubsi-700 shadow-sm ring-1 ring-slate-200'
                    : 'text-slate-500 hover:text-slate-800'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {/* TAB 1: CONTENT EDITOR (AI DEFAULT + MANUAL MODE) */}
            {rightTab === 'content' ? (
              <div className="space-y-5">
                {/* Mode Pengisian Toggle: AI (Default) vs Manual */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label>Mode Pengisian Konten</Label>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {contentMode === 'ai' ? 'AI Prompt → JSON' : 'Input Langsung'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setContentMode('ai')}
                      className={cn(
                        'inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all',
                        contentMode === 'ai'
                          ? 'bg-ubsi-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                      )}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      AI (Default)
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentMode('manual')}
                      className={cn(
                        'inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all',
                        contentMode === 'manual'
                          ? 'bg-ubsi-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                      )}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Manual
                    </button>
                  </div>
                </div>

                {overflowSlots.length > 0 ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-600" />
                    <div>
                      <strong>Teks melebihi batas:</strong>{' '}
                      {overflowSlots.map((s) => s.label).join(', ')}. Persingkat di mode Manual agar tata letak tetap rapi saat export.
                    </div>
                  </div>
                ) : null}

                {/* AI MODE: Dynamic Prompt Generator + JSON Import + Image Upload */}
                {contentMode === 'ai' ? (
                  <>
                    <AiContentAssistantPanel
                      template={template}
                      project={project}
                      brand={brand}
                      activeSlideIndex={activeSlideIndex}
                      onApplyAiData={handleApplyAiData}
                      onSwitchToManual={() => setContentMode('manual')}
                    />

                    {/* Keep Image Slot / Dynamic Image Blocks directly accessible even in AI Mode */}
                    {activeIsDynamic ? (
                      <DynamicImageQuickUploadList
                        blocks={activeSlide.blocks!}
                        onUpdateBlockById={handleUpdateBlockById}
                      />
                    ) : activeLayout.slots.some((s) => s.type === 'image') ? (
                      <div className="space-y-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Gambar Slide {padSlideNumber(activeSlideIndex)}
                        </h3>
                        {activeLayout.slots
                          .filter((s) => s.type === 'image')
                          .map((slot) => (
                            <ImageSlotField
                              key={slot.key}
                              slot={slot}
                              value={activeSlide.values[slot.key] ?? ''}
                              onChange={(next) => handleUpdateSlot(slot.key, next)}
                            />
                          ))}
                      </div>
                    ) : null}

                    <Separator />
                  </>
                ) : null}

                {/* Slide Layout & Visual Style Picker (Fixed Template Slides Only) */}
                {!activeIsDynamic ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Layout Slide</Label>
                    <Select
                      value={activeSlide.layoutId}
                      onChange={(e) => handleChangeLayout(e.target.value)}
                    >
                      {template.slideLayouts.map((layout) => (
                        <option key={layout.id} value={layout.id}>
                          {layout.name}
                        </option>
                      ))}
                    </Select>
                    <p className="text-[11px] text-slate-500">{activeLayout.description}</p>
                  </div>

                  {/* Image Crop (Pan & Zoom inside frame) & Free-Flow Controls */}
                  {activeSlide.values.image ? (
                    (() => {
                      const isCutoutDefault =
                        activeLayout.layout === 'profile-cutout' ||
                        activeLayout.layout === 'promo-hero';
                      const currentMode: 'crop' | 'free' =
                        activeSlide.imagePosition?.mode ?? (isCutoutDefault ? 'free' : 'crop');
                      const currX = activeSlide.imagePosition?.x ?? 0;
                      const currY = activeSlide.imagePosition?.y ?? 0;
                      const currScale =
                        activeSlide.imagePosition?.scale ?? activeSlide.cutoutScale ?? 1;
                      const currHeight = activeSlide.imagePosition?.frameHeight ?? 420;
                      const currLayer = activeSlide.imagePosition?.layer ?? 'front';

                      const updateImgPos = (
                        patch: Partial<SlideImagePosition>,
                        commit = false
                      ) => {
                        handleImagePositionChange(
                          {
                            mode: currentMode,
                            x: currX,
                            y: currY,
                            scale: currScale,
                            frameHeight: activeSlide.imagePosition?.frameHeight,
                            layer: currLayer,
                            ...patch,
                          },
                          commit
                        );
                      };

                      return (
                        <div className="space-y-2.5 rounded-xl border border-ubsi-200 bg-ubsi-50/60 p-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-ubsi-800">
                              Atur Gambar (Crop &amp; Resize)
                            </Label>
                            <button
                              type="button"
                              onClick={handleResetImagePosition}
                              className="text-[11px] font-semibold text-ubsi-700 hover:underline"
                            >
                              Reset
                            </button>
                          </div>

                          {/* Mode Switch: Inside Crop vs Free Flow */}
                          <div className="grid grid-cols-2 gap-1 rounded-lg bg-white p-1 border border-ubsi-200/70">
                            <button
                              type="button"
                              onClick={() => updateImgPos({ mode: 'crop', x: 0, y: 0 }, true)}
                              className={cn(
                                'rounded-md py-1 text-[11px] font-semibold transition-colors',
                                currentMode === 'crop'
                                  ? 'bg-ubsi-600 text-white shadow-sm'
                                  : 'text-slate-600 hover:text-slate-900'
                              )}
                            >
                              Dalam Crop (Pan &amp; Zoom)
                            </button>
                            <button
                              type="button"
                              onClick={() => updateImgPos({ mode: 'free', x: 0, y: 0 }, true)}
                              className={cn(
                                'rounded-md py-1 text-[11px] font-semibold transition-colors',
                                currentMode === 'free'
                                  ? 'bg-ubsi-600 text-white shadow-sm'
                                  : 'text-slate-600 hover:text-slate-900'
                              )}
                            >
                              Bebas (Free Flow)
                            </button>
                          </div>

                          {/* Zoom / Scale Slider */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-medium text-slate-700">
                              <span>
                                {currentMode === 'crop' ? 'Zoom Foto Dalam Crop' : 'Ukuran Gambar'}
                              </span>
                              <span className="font-semibold text-ubsi-700">
                                {Math.round(currScale * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={50}
                              max={300}
                              value={Math.round(currScale * 100)}
                              onChange={(e) =>
                                updateImgPos({ scale: Number(e.target.value) / 100 }, false)
                              }
                              onMouseUp={() => updateImgPos({}, true)}
                              onTouchEnd={() => updateImgPos({}, true)}
                              className="w-full accent-ubsi-600"
                            />
                          </div>

                          {/* Pan X & Pan Y Sliders (Great on Mobile & Fine Precision) */}
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] font-medium text-slate-600">
                                <span>Geser Kiri/Kanan</span>
                                <span className="font-mono">{currX}px</span>
                              </div>
                              <input
                                type="range"
                                min={-400}
                                max={400}
                                value={currX}
                                onChange={(e) =>
                                  updateImgPos({ x: Number(e.target.value) }, false)
                                }
                                onMouseUp={() => updateImgPos({}, true)}
                                onTouchEnd={() => updateImgPos({}, true)}
                                className="w-full accent-ubsi-600"
                              />
                            </div>
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[10px] font-medium text-slate-600">
                                <span>Geser Atas/Bawah</span>
                                <span className="font-mono">{currY}px</span>
                              </div>
                              <input
                                type="range"
                                min={-400}
                                max={400}
                                value={currY}
                                onChange={(e) =>
                                  updateImgPos({ y: Number(e.target.value) }, false)
                                }
                                onMouseUp={() => updateImgPos({}, true)}
                                onTouchEnd={() => updateImgPos({}, true)}
                                className="w-full accent-ubsi-600"
                              />
                            </div>
                          </div>

                          {/* Frame Height Slider (Crop Mode) */}
                          {currentMode === 'crop' ? (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-medium text-slate-700">
                                <span>Tinggi Kotak Crop</span>
                                <span className="font-mono text-ubsi-700">{currHeight}px</span>
                              </div>
                              <input
                                type="range"
                                min={160}
                                max={650}
                                value={currHeight}
                                onChange={(e) =>
                                  updateImgPos({ frameHeight: Number(e.target.value) }, false)
                                }
                                onMouseUp={() => updateImgPos({}, true)}
                                onTouchEnd={() => updateImgPos({}, true)}
                                className="w-full accent-ubsi-600"
                              />
                            </div>
                          ) : null}

                          <p className="text-[10px] leading-relaxed text-slate-500">
                            {currentMode === 'crop'
                              ? 'Tarik langsung di foto untuk geser dalam crop, tarik kotak merah sudut kanan bawah untuk zoom, atau tarik garis biru bawah untuk ubah tinggi crop.'
                              : 'Tarik gambar bebas ke mana saja di kanvas, atau tarik kotak merah sudut kanan bawah untuk ubah ukuran.'}
                          </p>
                        </div>
                      );
                    })()
                  ) : null}

                  {/* PNG Cutout Overlap & Scale Fine-Tune (for profile-cutout & promo-hero) */}
                  {activeLayout.layout === 'profile-cutout' ||
                  activeLayout.layout === 'promo-hero' ? (
                    <div className="space-y-2.5 rounded-xl border border-ubsi-200 bg-ubsi-50/60 p-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-ubsi-800">Posisi PNG Cutout (Overlap Teks)</Label>
                        <button
                          type="button"
                          onClick={() =>
                            commitChange((prev) => ({
                              ...prev,
                              slides: prev.slides.map((s, i) =>
                                i === activeSlideIndex
                                  ? { ...s, cutoutOverlapPx: 96, cutoutScale: 1 }
                                  : s
                              ),
                            }))
                          }
                          className="text-[11px] font-medium text-ubsi-700 hover:underline"
                        >
                          Reset
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-700">
                            Overlap ke Teks ({activeSlide.cutoutOverlapPx ?? 96}px)
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={180}
                            value={activeSlide.cutoutOverlapPx ?? 96}
                            onChange={(e) =>
                              commitChange(
                                (prev) => ({
                                  ...prev,
                                  slides: prev.slides.map((s, i) =>
                                    i === activeSlideIndex
                                      ? { ...s, cutoutOverlapPx: Number(e.target.value) }
                                      : s
                                  ),
                                }),
                                false
                              )
                            }
                            className="w-full accent-ubsi-600"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-700">
                            Ukuran PNG ({Math.round((activeSlide.cutoutScale ?? 1) * 100)}%)
                          </span>
                          <input
                            type="range"
                            min={75}
                            max={135}
                            value={Math.round((activeSlide.cutoutScale ?? 1) * 100)}
                            onChange={(e) =>
                              commitChange(
                                (prev) => ({
                                  ...prev,
                                  slides: prev.slides.map((s, i) =>
                                    i === activeSlideIndex
                                      ? { ...s, cutoutScale: Number(e.target.value) / 100 }
                                      : s
                                  ),
                                }),
                                false
                              )
                            }
                            className="w-full accent-ubsi-600"
                          />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label>Gaya Template</Label>
                      <button
                        type="button"
                        onClick={handleApplyVisualStyleAll}
                        className="text-[11px] font-semibold text-ubsi-700 hover:underline"
                      >
                        Terapkan ke Semua Slide
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'ubsi-card', label: 'UBSI Card' },
                          { id: 'bold-poster', label: 'Bold Poster' },
                          { id: 'editorial', label: 'Editorial' },
                          { id: 'dark-technical', label: 'Dark Technical' },
                        ] as const
                      ).map((st) => {
                        const active =
                          (activeSlide.visualStyle ??
                            template.defaultVisualStyle ??
                            'ubsi-card') === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleChangeVisualStyle(st.id)}
                            className={cn(
                              'rounded-lg border py-1.5 text-xs font-semibold transition-colors',
                              active
                                ? 'border-ubsi-600 bg-ubsi-600 text-white shadow-sm'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            )}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
                ) : null}

                {/* Layer Order & Image Style Manager */}
                <LayerStylePanel
                  layerOrder={activeSlide.layerOrder}
                  imageLayerStyle={activeSlide.imageLayerStyle}
                  hasImage={slideHasImage(activeSlide)}
                  onChangeLayerOrder={handleChangeLayerOrder}
                  onApplyLayerOrderAll={handleApplyLayerOrderAll}
                  onChangeImageStyle={handleChangeImageLayerStyle}
                  onResetLayers={handleResetLayers}
                />

                {/* Background Customization (Preset / Custom Color / Image + Pattern) */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <Label>Background Slide</Label>
                    <button
                      type="button"
                      onClick={handleApplyBackgroundAll}
                      className="text-[11px] font-semibold text-ubsi-700 hover:underline"
                    >
                      Terapkan ke Semua Slide
                    </button>
                  </div>

                  {/* Mode Switcher: Preset | Solid | Gradasi | Foto BG */}
                  <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-200/70 p-1">
                    {(
                      [
                        { id: 'preset', label: 'Preset' },
                        { id: 'custom-color', label: 'Solid' },
                        { id: 'gradient', label: 'Gradasi' },
                        { id: 'image', label: 'Foto BG' },
                      ] as const
                    ).map((m) => {
                      const activeMode = activeSlide.backgroundOverride?.mode ?? 'preset';
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            handleUpdateBgOverride({
                              mode: m.id,
                              customColor:
                                m.id === 'custom-color'
                                  ? activeSlide.backgroundOverride?.customColor ?? '#0B023E'
                                  : activeSlide.backgroundOverride?.customColor,
                              gradientFrom:
                                m.id === 'gradient'
                                  ? activeSlide.backgroundOverride?.gradientFrom ??
                                    brand.primaryColor ??
                                    '#0B023E'
                                  : activeSlide.backgroundOverride?.gradientFrom,
                              gradientTo:
                                m.id === 'gradient'
                                  ? activeSlide.backgroundOverride?.gradientTo ??
                                    brand.accentColor ??
                                    '#DF0B2B'
                                  : activeSlide.backgroundOverride?.gradientTo,
                              gradientAngle:
                                m.id === 'gradient'
                                  ? activeSlide.backgroundOverride?.gradientAngle ?? 135
                                  : activeSlide.backgroundOverride?.gradientAngle,
                            })
                          }
                          className={cn(
                            'rounded-md py-1 text-[11px] font-semibold transition-colors',
                            activeMode === m.id
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          )}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Mode: Preset (Template Presets + Brand Background Collection) */}
                  {(activeSlide.backgroundOverride?.mode ?? 'preset') === 'preset' ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {template.backgroundPresets.map((preset) => {
                          const selected =
                            !activeSlide.backgroundOverride && activeSlide.backgroundId === preset.id;
                          const swatchColor = preset.useBrandPrimary
                            ? brand.primaryColor
                            : preset.useBrandSecondary
                              ? brand.secondaryColor
                              : preset.backgroundColor;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => handleChangeBackground(preset.id)}
                              className={cn(
                                'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                                selected
                                  ? 'border-ubsi-600 bg-white text-ubsi-800 ring-1 ring-ubsi-600'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              )}
                            >
                              <span
                                className="h-3.5 w-3.5 flex-shrink-0 rounded-full border border-slate-300"
                                style={{ backgroundColor: swatchColor }}
                              />
                              <span className="truncate">{preset.name}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Brand Background Collection (Built-in + User Uploaded) */}
                      <div className="space-y-1.5 border-t border-slate-200 pt-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-slate-600">
                            Koleksi Background Brand ({getAllBrandBackgrounds(brand).length})
                          </span>
                          <button
                            type="button"
                            onClick={onOpenBrandSettings}
                            className="text-[10px] font-semibold text-ubsi-700 hover:underline"
                          >
                            Kelola →
                          </button>
                        </div>
                        <div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                          {getAllBrandBackgrounds(brand).map((bgItem) => (
                            <BrandBgQuickButton
                              key={bgItem.id}
                              item={bgItem}
                              onSelect={() => handleApplyBrandBackground(bgItem)}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Mode: Custom Solid Color */}
                  {activeSlide.backgroundOverride?.mode === 'custom-color' ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={activeSlide.backgroundOverride?.customColor ?? '#F7F5F0'}
                          onChange={(e) =>
                            handleUpdateBgOverride({
                              mode: 'custom-color',
                              customColor: e.target.value,
                            })
                          }
                          className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                        />
                        <Input
                          value={activeSlide.backgroundOverride?.customColor ?? '#F7F5F0'}
                          onChange={(e) =>
                            handleUpdateBgOverride({
                              mode: 'custom-color',
                              customColor: e.target.value,
                            })
                          }
                          className="h-8 font-mono text-xs uppercase"
                        />
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {EDITORIAL_BG_SWATCHES.map((sw) => (
                          <button
                            key={sw.hex}
                            type="button"
                            title={sw.name}
                            onClick={() =>
                              handleUpdateBgOverride({
                                mode: 'custom-color',
                                customColor: sw.hex,
                              })
                            }
                            className={cn(
                              'h-6 w-6 rounded-md border border-slate-300 transition-transform hover:scale-105',
                              activeSlide.backgroundOverride?.customColor?.toLowerCase() ===
                                sw.hex.toLowerCase() && 'ring-2 ring-ubsi-600 ring-offset-1'
                            )}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Mode: Gradient Background */}
                  {activeSlide.backgroundOverride?.mode === 'gradient' ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1.5">
                        <div className="space-y-1">
                          <span className="text-[10px] font-medium text-slate-600">Warna Awal</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={activeSlide.backgroundOverride?.gradientFrom ?? '#0B023E'}
                              onChange={(e) =>
                                handleUpdateBgOverride({
                                  mode: 'gradient',
                                  gradientFrom: e.target.value,
                                })
                              }
                              className="h-8 w-9 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                            />
                            <Input
                              value={activeSlide.backgroundOverride?.gradientFrom ?? '#0B023E'}
                              onChange={(e) =>
                                handleUpdateBgOverride({
                                  mode: 'gradient',
                                  gradientFrom: e.target.value,
                                })
                              }
                              className="h-8 px-1.5 font-mono text-[10px] uppercase"
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          title="Tukar warna awal & akhir"
                          onClick={() =>
                            handleUpdateBgOverride({
                              mode: 'gradient',
                              gradientFrom:
                                activeSlide.backgroundOverride?.gradientTo ?? '#DF0B2B',
                              gradientTo:
                                activeSlide.backgroundOverride?.gradientFrom ?? '#0B023E',
                            })
                          }
                          className="mb-0.5 h-8 rounded border border-slate-200 bg-white px-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
                        >
                          ⇄
                        </button>

                        <div className="space-y-1">
                          <span className="text-[10px] font-medium text-slate-600">Warna Akhir</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={activeSlide.backgroundOverride?.gradientTo ?? '#DF0B2B'}
                              onChange={(e) =>
                                handleUpdateBgOverride({
                                  mode: 'gradient',
                                  gradientTo: e.target.value,
                                })
                              }
                              className="h-8 w-9 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                            />
                            <Input
                              value={activeSlide.backgroundOverride?.gradientTo ?? '#DF0B2B'}
                              onChange={(e) =>
                                handleUpdateBgOverride({
                                  mode: 'gradient',
                                  gradientTo: e.target.value,
                                })
                              }
                              className="h-8 px-1.5 font-mono text-[10px] uppercase"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Gradient Angle Quick Pills + Slider */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-medium text-slate-600">
                          <span>Arah Gradasi</span>
                          <span className="font-mono font-semibold text-ubsi-700">
                            {activeSlide.backgroundOverride?.gradientAngle ?? 135}°
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {GRADIENT_ANGLES.map((a) => {
                            const active =
                              (activeSlide.backgroundOverride?.gradientAngle ?? 135) === a.angle;
                            return (
                              <button
                                key={a.angle}
                                type="button"
                                onClick={() =>
                                  handleUpdateBgOverride({
                                    mode: 'gradient',
                                    gradientAngle: a.angle,
                                  })
                                }
                                className={cn(
                                  'rounded border py-1 text-[10px] font-semibold',
                                  active
                                    ? 'border-ubsi-600 bg-ubsi-600 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                )}
                              >
                                {a.label}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={activeSlide.backgroundOverride?.gradientAngle ?? 135}
                          onChange={(e) =>
                            handleUpdateBgOverride({
                              mode: 'gradient',
                              gradientAngle: Number(e.target.value),
                            })
                          }
                          className="w-full accent-ubsi-600"
                        />
                      </div>

                      {/* Quick Gradient Presets */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {QUICK_GRADIENT_PRESETS.map((gp) => (
                          <button
                            key={gp.name}
                            type="button"
                            onClick={() =>
                              handleUpdateBgOverride({
                                mode: 'gradient',
                                gradientFrom: gp.from,
                                gradientTo: gp.to,
                                gradientAngle: gp.angle,
                              })
                            }
                            className="overflow-hidden rounded-md border border-slate-200 bg-white text-left transition-transform hover:scale-[1.02]"
                          >
                            <div
                              className="h-6 w-full"
                              style={{
                                backgroundImage: `linear-gradient(${gp.angle}deg, ${gp.from}, ${gp.to})`,
                              }}
                            />
                            <div className="truncate px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                              {gp.name}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {/* Mode: Background Image */}
                  {activeSlide.backgroundOverride?.mode === 'image' ? (
                    <div className="space-y-2.5">
                      <input
                        ref={bgImageInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={handleUploadBgImage}
                      />

                      {bgPreviewUrl ? (
                        <div className="relative overflow-hidden rounded-lg border border-slate-200">
                          <img src={bgPreviewUrl} alt="" className="h-24 w-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateBgOverride({
                                mode: 'preset',
                                imageAssetRef: undefined,
                              })
                            }
                            className="absolute right-1.5 top-1.5 rounded bg-slate-900/80 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-red-600"
                          >
                            Hapus
                          </button>
                        </div>
                      ) : null}

                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full bg-white"
                        onClick={() => bgImageInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {bgPreviewUrl ? 'Ganti Foto Background' : 'Pilih Foto Background'}
                      </Button>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-600">
                            Warna Overlay
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              value={activeSlide.backgroundOverride?.overlayColor ?? '#0F172A'}
                              onChange={(e) =>
                                handleUpdateBgOverride({ overlayColor: e.target.value })
                              }
                              className="h-7 w-9 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                            />
                            <span className="font-mono text-[11px] text-slate-500">
                              {activeSlide.backgroundOverride?.overlayColor ?? '#0F172A'}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[11px] font-medium text-slate-600">
                            Gelap Overlay (
                            {Math.round((activeSlide.backgroundOverride?.overlayOpacity ?? 0.58) * 100)}
                            %)
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={85}
                            value={Math.round(
                              (activeSlide.backgroundOverride?.overlayOpacity ?? 0.58) * 100
                            )}
                            onChange={(e) =>
                              handleUpdateBgOverride({
                                overlayOpacity: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-ubsi-600"
                          />
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Text Tone + Subtle Pattern */}
                  <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2.5">
                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-600">Warna Teks</span>
                      <Select
                        value={activeSlide.backgroundOverride?.textTone ?? 'auto'}
                        onChange={(e) =>
                          handleUpdateBgOverride({
                            textTone: e.target.value as 'auto' | 'light' | 'dark',
                          })
                        }
                        className="h-8 text-xs"
                      >
                        <option value="auto">Otomatis</option>
                        <option value="dark">Teks Gelap</option>
                        <option value="light">Teks Terang</option>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-600">Tekstur / Pola</span>
                      <Select
                        value={activeSlide.backgroundOverride?.pattern ?? 'none'}
                        onChange={(e) =>
                          handleUpdateBgOverride({
                            pattern: e.target.value as BackgroundPattern,
                          })
                        }
                        className="h-8 text-xs"
                      >
                        {PATTERN_OPTIONS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Dynamic Blocks Editor OR Fixed Template Slots (shown in Manual Mode) */}
                {contentMode === 'manual' ? (
                  activeIsDynamic ? (
                    <DynamicBlocksEditor
                      blocks={activeSlide.blocks!}
                      blockLayout={activeSlide.blockLayout}
                      onChangeBlocks={handleUpdateBlocks}
                      onChangeBlockLayout={handleUpdateBlockLayout}
                      onSwitchToFixedTemplate={handleSwitchToFixedTemplate}
                    />
                  ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Editable Slots (Manual)
                      </h3>
                      <span className="text-[11px] text-slate-400">
                        {activeLayout.slots.length} slot tersedia
                      </span>
                    </div>

                    {activeLayout.slots.map((slot) => {
                      const value = activeSlide.values[slot.key] ?? '';

                      if (slot.type === 'image') {
                        return (
                          <ImageSlotField
                            key={slot.key}
                            slot={slot}
                            value={value}
                            onChange={(next) => handleUpdateSlot(slot.key, next)}
                          />
                        );
                      }

                      const isOver = Boolean(slot.maxLength && value.length > slot.maxLength);

                      return (
                        <div key={slot.key} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Label>
                              {slot.label}
                              {slot.required ? <span className="ml-0.5 text-red-500">*</span> : null}
                            </Label>
                            {slot.maxLength ? (
                              <span
                                className={cn(
                                  'text-[11px] font-medium tabular-nums',
                                  isOver ? 'font-bold text-red-600' : 'text-slate-400'
                                )}
                              >
                                {value.length}/{slot.maxLength}
                              </span>
                            ) : null}
                          </div>

                          {slot.type === 'textarea' ? (
                            <Textarea
                              value={value}
                              placeholder={slot.placeholder}
                              rows={4}
                              onChange={(e) => handleUpdateSlot(slot.key, e.target.value)}
                              className={cn(isOver && 'border-red-400 focus:border-red-500')}
                            />
                          ) : (
                            <Input
                              value={value}
                              placeholder={slot.placeholder}
                              onChange={(e) => handleUpdateSlot(slot.key, e.target.value)}
                              className={cn(isOver && 'border-red-400 focus:border-red-500')}
                            />
                          )}

                          {isOver ? (
                            <p className="text-[11px] text-red-600">
                              Melebihi batas rekomendasi {slot.maxLength} karakter (potensi overflow).
                            </p>
                          ) : slot.helperText ? (
                            <p className="text-[11px] text-slate-400">{slot.helperText}</p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                  )
                ) : null}

                <Separator />

                {/* Editable Bottom Section (Footer) */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <Label>Bagian Bawah (Footer)</Label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={activeSlide.footerOverride?.visible !== false}
                        onChange={(e) =>
                          handleUpdateFooterOverride({ visible: e.target.checked })
                        }
                        className="rounded border-slate-300 text-ubsi-600 focus:ring-ubsi-600"
                      />
                      Tampilkan
                    </label>
                  </div>

                  {activeSlide.footerOverride?.visible !== false ? (
                    <div className="space-y-2.5">
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-slate-600">
                          Website (Kiri Bawah)
                        </span>
                        <Input
                          value={
                            activeSlide.footerOverride?.websiteText ?? brand.website
                          }
                          placeholder="www.bsi.ac.id"
                          onChange={(e) =>
                            handleUpdateFooterOverride({ websiteText: e.target.value })
                          }
                          className="h-8 bg-white text-xs"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-slate-600">
                          Akun Instagram / Threads / TikTok (Kanan)
                        </span>
                        <Input
                          value={
                            activeSlide.footerOverride?.socialHandle ??
                            brand.instagram
                          }
                          placeholder="@bsi_surakarta"
                          onChange={(e) =>
                            handleUpdateFooterOverride({ socialHandle: e.target.value })
                          }
                          className="h-8 bg-white text-xs"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-slate-600">
                          WhatsApp (Kanan)
                        </span>
                        <Input
                          value={
                            activeSlide.footerOverride?.whatsappText ?? brand.whatsapp
                          }
                          placeholder="085799203851"
                          onChange={(e) =>
                            handleUpdateFooterOverride({ whatsappText: e.target.value })
                          }
                          className="h-8 bg-white text-xs"
                        />
                      </div>

                      <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-slate-600">
                        <input
                          type="checkbox"
                          checked={activeSlide.footerOverride?.showSocials !== false}
                          onChange={(e) =>
                            handleUpdateFooterOverride({ showSocials: e.target.checked })
                          }
                          className="rounded border-slate-300 text-ubsi-600 focus:ring-ubsi-600"
                        />
                        Tampilkan ikon (Globe, IG, Threads, TikTok, WA)
                      </label>

                      <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                        <button
                          type="button"
                          onClick={handleResetFooter}
                          className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                        >
                          Reset Default
                        </button>
                        <button
                          type="button"
                          onClick={handleApplyFooterAll}
                          className="text-[11px] font-semibold text-ubsi-700 hover:underline"
                        >
                          Terapkan ke Semua Slide
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Quick Header Logo Inserter (Logo UBSI, Akreditasi, Kampus Digital Kreatif) */}
                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <Lock className="h-3.5 w-3.5 text-ubsi-600" />
                      Logo Header Resmi
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px] text-ubsi-700"
                      onClick={onOpenBrandSettings}
                    >
                      Brand Settings →
                    </Button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(() => {
                      const defaultMainLogo = resolveBrandDefaultLogo(brand);
                      return (
                      [
                        {
                          field: 'logoAssetId' as const,
                          label: `Logo ${brand.shortName}`,
                          url: mainLogoPreviewUrl,
                          staticDefaultUrl: defaultMainLogo.url,
                          isWideDefault: defaultMainLogo.layout === 'wide',
                          ref: mainLogoInputRef,
                        },
                        {
                          field: 'accreditationLogoAssetId' as const,
                          label: 'Kanan Atas',
                          url: accLogoPreviewUrl,
                          staticDefaultUrl: null,
                          isWideDefault: false,
                          ref: accLogoInputRef,
                        },
                        {
                          field: 'taglineLogoAssetId' as const,
                          label: 'Tambahan',
                          url: kdkLogoPreviewUrl,
                          staticDefaultUrl: null,
                          isWideDefault: false,
                          ref: kdkLogoInputRef,
                        },
                      ]
                    ).map((item) => {
                      const isRightPrimary = item.field === 'accreditationLogoAssetId';
                      const isHiddenDefault =
                        isRightPrimary && Boolean(brand.hideRightHeaderLogo) && !item.url;
                      const canDelete =
                        Boolean(brand[item.field]) ||
                        (isRightPrimary && !brand.hideRightHeaderLogo);

                      return (
                        <div key={item.field} className="space-y-1">
                          <div
                            className="flex h-11 w-full items-center justify-center overflow-hidden rounded-md border border-slate-200/70 p-1.5"
                            style={{
                              backgroundColor: item.isWideDefault && !item.url
                                ? '#FFFFFF'
                                : brand.primaryColor || '#0B023E',
                            }}
                          >
                            {item.url ? (
                              <img
                                src={item.url}
                                alt={item.label}
                                className="max-h-full max-w-full object-contain"
                              />
                            ) : item.staticDefaultUrl ? (
                              <img
                                src={item.staticDefaultUrl}
                                alt={item.label}
                                className="max-h-full max-w-full object-contain"
                              />
                            ) : isHiddenDefault ? (
                              <span className="text-[10px] font-medium text-white/45">
                                Kosong
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-white/70">
                                Default
                              </span>
                            )}
                          </div>
                          <input
                            ref={item.ref}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={handleQuickBrandLogoUpload(item.field, item.ref)}
                          />
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => item.ref.current?.click()}
                              className="flex-1 truncate rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              {item.label}
                            </button>
                            {isHiddenDefault ? (
                              <button
                                type="button"
                                title="Kembalikan default kanan_atas.png"
                                onClick={() =>
                                  onSaveBrand({ ...brand, hideRightHeaderLogo: false })
                                }
                                className="rounded border border-slate-200 px-1.5 py-1 text-[10px] font-bold text-ubsi-700 hover:bg-ubsi-50"
                              >
                                ↺
                              </button>
                            ) : canDelete ? (
                              <button
                                type="button"
                                title="Hapus logo"
                                onClick={() =>
                                  onSaveBrand(
                                    isRightPrimary
                                      ? {
                                          ...brand,
                                          accreditationLogoAssetId: null,
                                          hideRightHeaderLogo: true,
                                        }
                                      : { ...brand, [item.field]: null }
                                  )
                                }
                                className="rounded border border-slate-200 px-1 py-1 text-[10px] text-red-600 hover:bg-red-50"
                              >
                                ×
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    });
                    })()}
                  </div>
                </div>
              </div>
            ) : null}

            {/* TAB 2: EXPORT PANEL */}
            {rightTab === 'export' ? (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Export Gambar Carousel</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Output dirender pada ukuran asli{' '}
                    <strong>
                      {template.dimensions.width} × {template.dimensions.height} px
                    </strong>{' '}
                    satu slide per satu dengan gambar original.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Format File</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'png', title: 'PNG', desc: 'Tajam / lossless' },
                        { id: 'jpg', title: 'JPG', desc: 'Ukuran lebih kecil' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExportFormat(opt.id)}
                        className={cn(
                          'rounded-lg border p-3 text-left transition-colors',
                          exportFormat === opt.id
                            ? 'border-ubsi-600 bg-ubsi-50 ring-1 ring-ubsi-600'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        )}
                      >
                        <div className="text-xs font-bold text-slate-900">{opt.title}</div>
                        <div className="text-[11px] text-slate-500">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {exportProgress ? (
                  <div className="space-y-2 rounded-lg border border-ubsi-200 bg-ubsi-50 p-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-ubsi-800">
                      <span>{exportProgress.label}</span>
                      <span>
                        {exportProgress.current}/{exportProgress.total}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-ubsi-100">
                      <div
                        className="h-full bg-ubsi-600 transition-all"
                        style={{
                          width: `${Math.round(
                            (exportProgress.current / Math.max(1, exportProgress.total)) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : null}

                {exportMessage ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    {exportMessage}
                  </div>
                ) : null}

                <div className="space-y-2.5">
                  <Button
                    className="w-full justify-start"
                    disabled={Boolean(exportProgress)}
                    onClick={() => runExport('zip')}
                  >
                    <Archive className="h-4 w-4" />
                    Export ZIP Semua Slide ({project.slides.length} {exportFormat.toUpperCase()})
                  </Button>

                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    disabled={Boolean(exportProgress)}
                    onClick={() => runExport('single')}
                  >
                    <Download className="h-4 w-4" />
                    Export Slide Aktif (Slide {padSlideNumber(activeSlideIndex)})
                  </Button>

                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    disabled={Boolean(exportProgress)}
                    onClick={() => runExport('all')}
                  >
                    <Download className="h-4 w-4" />
                    Export Semua Slide Satu per Satu
                  </Button>
                </div>

                <Separator />

                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Arsip & Backup Proyek Lokal
                  </h4>
                  <p className="text-xs text-slate-500">
                    Simpan proyek lengkap beserta seluruh aset gambar original ke file ZIP agar bisa
                    diimpor kembali di perangkat lain.
                  </p>
                  <Button
                    variant="secondary"
                    className="w-full justify-start"
                    disabled={Boolean(exportProgress)}
                    onClick={() => runExport('project-zip')}
                  >
                    <FileArchive className="h-4 w-4" />
                    Export Project ZIP (Backup)
                  </Button>
                </div>
              </div>
            ) : null}

            {/* TAB 3: TEMPLATE INFO & BRAND */}
            {rightTab === 'info' ? (
              <div className="space-y-5">
                <Card className="space-y-2.5 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Info className="h-4 w-4 text-ubsi-600" />
                    Informasi Template
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Nama</span>
                      <span className="font-semibold text-slate-900">{template.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Kategori</span>
                      <span className="font-medium text-slate-800">{template.category}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Versi</span>
                      <span className="font-mono text-slate-700">v{template.version}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Ukuran Kanvas</span>
                      <span className="font-medium text-slate-800">
                        {template.dimensions.width} × {template.dimensions.height} px
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Variasi Layout</span>
                      <span className="font-medium text-slate-800">
                        {template.slideLayouts.length} layout
                      </span>
                    </div>
                  </div>
                </Card>

                <Card className="space-y-3 p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Lock className="h-3.5 w-3.5 text-ubsi-600" />
                      Konfigurasi Brand Aktif
                    </div>
                    <Button variant="ghost" size="sm" onClick={onOpenBrandSettings}>
                      Ubah
                    </Button>
                  </div>

                  {/* Quick Brand Preset Switcher inside Editor */}
                  <div className="space-y-1.5 border-b border-slate-100 pb-2.5">
                    <span className="text-[10.5px] font-semibold text-slate-500">
                      Ganti Brand Cepat
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {BRAND_PRESETS.map((preset) => {
                        const active =
                          brand.shortName.toUpperCase() ===
                          preset.config.shortName.toUpperCase();
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => onSaveBrand(applyBrandPreset(preset, brand))}
                            className={cn(
                              'flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors',
                              active
                                ? 'border-ubsi-600 bg-ubsi-600 text-white shadow-sm'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            )}
                          >
                            <span
                              className="h-2.5 w-2.5 flex-shrink-0 rounded-full border border-white/60"
                              style={{ backgroundColor: preset.config.primaryColor }}
                            />
                            <span className="truncate">{preset.config.shortName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Institusi</span>
                      <span className="truncate font-semibold text-slate-900">
                        {brand.institutionName}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Website</span>
                      <span className="font-medium text-slate-800">{brand.website}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Instagram</span>
                      <span className="font-medium text-slate-800">{brand.instagram}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">TikTok</span>
                      <span className="font-medium text-slate-800">{brand.tiktok}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">WhatsApp</span>
                      <span className="font-medium text-slate-800">{brand.whatsapp}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-slate-500">Palet Warna</span>
                      <div className="flex items-center gap-1.5">
                        {[brand.primaryColor, brand.secondaryColor, brand.accentColor].map(
                          (hex, i) => (
                            <span
                              key={i}
                              className="h-4 w-4 rounded-full border border-slate-300"
                              style={{ backgroundColor: hex }}
                              title={hex}
                            />
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Editor Mode Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-4 border-t border-slate-200 bg-white lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold',
            mobilePane === 'preview' ? 'text-ubsi-600' : 'text-slate-500'
          )}
        >
          <Eye className="h-4 w-4" />
          <span>Preview</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRightTab('content');
            setMobilePane('edit');
          }}
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold',
            mobilePane === 'edit' && rightTab !== 'export' ? 'text-ubsi-600' : 'text-slate-500'
          )}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('slides')}
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold',
            mobilePane === 'slides' ? 'text-ubsi-600' : 'text-slate-500'
          )}
        >
          <Layers className="h-4 w-4" />
          <span>Slides ({project.slides.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRightTab('export');
            setMobilePane('edit');
          }}
          className={cn(
            'flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold',
            mobilePane === 'edit' && rightTab === 'export' ? 'text-ubsi-600' : 'text-slate-500'
          )}
        >
          <Download className="h-4 w-4" />
          <span>Export</span>
        </button>
      </nav>

      {/* MODAL: Add Slide Layout Picker */}
      <Modal
        open={showAddSlideModal}
        onClose={() => setShowAddSlideModal(false)}
        title="Tambah Slide Baru"
        description={`Pilih salah satu layout resmi dari template "${template.name}".`}
        maxWidth="max-w-lg"
      >
        <div className="space-y-2.5">
          {template.slideLayouts.map((layout) => (
            <button
              key={layout.id}
              type="button"
              onClick={() => handleAddSlide(layout.id)}
              className="flex w-full items-start justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition-colors hover:border-ubsi-600 hover:bg-ubsi-50/50"
            >
              <div>
                <div className="text-sm font-semibold text-slate-900">{layout.name}</div>
                <p className="mt-0.5 text-xs text-slate-500">{layout.description}</p>
              </div>
              <Badge variant="outline">{layout.slots.length} slot</Badge>
            </button>
          ))}
        </div>
      </Modal>

      {/* MODAL: Preview All Slides */}
      <Modal
        open={showAllModal}
        onClose={() => setShowAllModal(false)}
        title={`Preview Semua Slide (${project.slides.length} slide)`}
        description="Klik salah satu slide untuk langsung mengeditnya."
        maxWidth="max-w-5xl"
      >
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {project.slides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => {
                setActiveSlideIndex(idx);
                setShowAllModal(false);
              }}
              className={cn(
                'flex flex-col items-center rounded-xl border p-2.5 transition-colors',
                idx === activeSlideIndex
                  ? 'border-ubsi-600 bg-ubsi-50'
                  : 'border-slate-200 bg-slate-50 hover:border-slate-300'
              )}
            >
              <div className="overflow-hidden rounded shadow-sm ring-1 ring-slate-900/10">
                <ScaledSlidePreview
                  template={template}
                  slide={slide}
                  slideIndex={idx}
                  totalSlides={project.slides.length}
                  brand={brand}
                  displayWidth={180}
                  imageQuality="thumbnail"
                />
              </div>
              <span className="mt-2 text-xs font-semibold text-slate-700">
                Slide {padSlideNumber(idx)}
              </span>
            </button>
          ))}
        </div>
      </Modal>

      {/* FULLSCREEN DESKTOP PREVIEW OVERLAY */}
      {isFullscreenPreview ? (
        (() => {
          const aspect = template.dimensions.width / template.dimensions.height;
          const maxH = Math.max(280, viewportSize.h - 116);
          const maxW = Math.max(240, viewportSize.w - 64);
          const fullDisplayWidth = Math.round(Math.min(maxW, maxH * aspect));
          return (
            <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-slate-950/95 p-4 text-white">
              <div className="flex w-full max-w-5xl items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <Badge variant="default">
                    Slide {padSlideNumber(activeSlideIndex)} /{' '}
                    {padSlideNumber(project.slides.length - 1)}
                  </Badge>
                  <span className="truncate font-semibold text-slate-200">
                    {project.title}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setIsFullscreenPreview(false)}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  Tutup Fullscreen (ESC)
                </Button>
              </div>

              <div className="my-2 flex flex-1 items-center justify-center">
                <div className="overflow-hidden rounded-xl shadow-2xl ring-1 ring-white/15">
                  <ScaledSlidePreview
                    template={template}
                    slide={activeSlide}
                    slideIndex={activeSlideIndex}
                    totalSlides={project.slides.length}
                    brand={brand}
                    displayWidth={fullDisplayWidth}
                    imageQuality="original"
                    interactive={false}
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={activeSlideIndex <= 0}
                  onClick={() => setActiveSlideIndex((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Slide Sebelumnya
                </Button>
                <span className="font-mono text-xs text-slate-300">
                  {activeSlideIndex + 1} / {project.slides.length}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={activeSlideIndex >= project.slides.length - 1}
                  onClick={() =>
                    setActiveSlideIndex((i) => Math.min(project.slides.length - 1, i + 1))
                  }
                >
                  Slide Berikutnya
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })()
      ) : null}
    </div>
  );
};
