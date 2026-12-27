import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Code2,
  Columns2,
  Heading,
  Image as ImageIcon,
  LayoutGrid,
  List,
  MousePointerClick,
  Plus,
  Quote,
  Tag,
  Trash2,
  Type,
  Upload,
  UserCircle2,
} from 'lucide-react';
import { Button, Input, Label, Select, Textarea } from '@/components/ui/primitives';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { cn, generateId } from '@/lib/utils';
import { importImageAsset, toAssetRef } from '@/storage/assetManager';
import type {
  BadgeBlock,
  BlockAlign,
  CodeBlock,
  ColumnsBlock,
  CtaBlock,
  HeadingBlock,
  ImageBlock,
  InfoGridBlock,
  LeafSlideBlock,
  ListBlock,
  PngCutoutBlock,
  QuoteBlock,
  SlideBlock,
  SlideBlockLayout,
  SlideImagePosition,
  StatsBlock,
  TextBlock,
} from '@/types/studio';

export function flattenImageBlocks(
  blocks: SlideBlock[]
): Array<ImageBlock | PngCutoutBlock> {
  const result: Array<ImageBlock | PngCutoutBlock> = [];
  for (const b of blocks) {
    if (b.type === 'image' || b.type === 'png-cutout') {
      result.push(b);
    } else if (b.type === 'columns') {
      for (const child of [...b.left, ...b.right]) {
        if (child.type === 'image' || child.type === 'png-cutout') {
          result.push(child);
        }
      }
    }
  }
  return result;
}

export function createDefaultLeafBlock(type: LeafSlideBlock['type']): LeafSlideBlock {
  const id = generateId('blk');
  switch (type) {
    case 'badge':
      return { id, type: 'badge', text: 'LABEL BARU', tone: 'accent', align: 'left' };
    case 'heading':
      return { id, type: 'heading', text: 'Judul Blok Baru', size: 'lg', align: 'left', accentBar: true };
    case 'text':
      return { id, type: 'text', text: 'Tulis paragraf penjelasan singkat di sini.', size: 'md', tone: 'muted', align: 'left' };
    case 'list':
      return { id, type: 'list', style: 'check', items: ['Poin pertama', 'Poin kedua', 'Poin ketiga'] };
    case 'code':
      return {
        id,
        type: 'code',
        language: 'python',
        filename: 'script.py',
        theme: 'dark',
        code: 'def halo():\n    print("Halo UBSI!")',
      };
    case 'image':
      return {
        id,
        type: 'image',
        placeholder: 'Klik untuk unggah foto atau screenshot',
        height: 320,
        borderRadius: 12,
      };
    case 'png-cutout':
      return {
        id,
        type: 'png-cutout',
        placeholder: 'Unggah foto PNG tanpa background (overlap teks)',
        height: 400,
        overlapPx: 64,
        align: 'center',
      };
    case 'info-grid':
      return {
        id,
        type: 'info-grid',
        columns: 2,
        items: [
          { label: 'TANGGAL', value: '25 Mei 2026' },
          { label: 'LOKASI', value: 'Kampus UBSI' },
        ],
      };
    case 'quote':
      return {
        id,
        type: 'quote',
        text: 'Belajar hari ini adalah investasi terbaik untuk masa depan karier.',
        author: 'Nama Narasumber',
        role: 'Dosen / Alumni',
      };
    case 'stats':
      return {
        id,
        type: 'stats',
        items: [
          { value: '95%', label: 'Kepuasan Peserta' },
          { value: '120+', label: 'Karya Mahasiswa' },
        ],
      };
    case 'cta':
      return {
        id,
        type: 'cta',
        text: 'Daftar Sekarang',
        subtext: 'Informasi lebih lanjut di bio',
        style: 'solid',
        align: 'left',
      };
  }
}

export function createDefaultBlock(type: SlideBlock['type']): SlideBlock {
  if (type === 'columns') {
    return {
      id: generateId('blk'),
      type: 'columns',
      ratio: '50-50',
      gap: 24,
      verticalAlign: 'center',
      left: [createDefaultLeafBlock('heading'), createDefaultLeafBlock('text')],
      right: [createDefaultLeafBlock('image')],
    };
  }
  return createDefaultLeafBlock(type);
}

const BLOCK_META: Record<
  SlideBlock['type'],
  { label: string; icon: React.ReactNode }
> = {
  badge: { label: 'Badge', icon: <Tag className="h-3.5 w-3.5" /> },
  heading: { label: 'Heading', icon: <Heading className="h-3.5 w-3.5" /> },
  text: { label: 'Paragraf', icon: <Type className="h-3.5 w-3.5" /> },
  list: { label: 'Daftar Poin', icon: <List className="h-3.5 w-3.5" /> },
  code: { label: 'Blok Kode', icon: <Code2 className="h-3.5 w-3.5" /> },
  image: { label: 'Gambar', icon: <ImageIcon className="h-3.5 w-3.5" /> },
  'png-cutout': { label: 'PNG Cutout', icon: <UserCircle2 className="h-3.5 w-3.5" /> },
  'info-grid': { label: 'Info Grid', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
  quote: { label: 'Kutipan', icon: <Quote className="h-3.5 w-3.5" /> },
  stats: { label: 'Statistik', icon: <BarChart3 className="h-3.5 w-3.5" /> },
  cta: { label: 'Tombol CTA', icon: <MousePointerClick className="h-3.5 w-3.5" /> },
  columns: { label: '2 Kolom', icon: <Columns2 className="h-3.5 w-3.5" /> },
};

function getBlockSummary(block: SlideBlock): string {
  switch (block.type) {
    case 'badge':
    case 'heading':
    case 'text':
    case 'quote':
    case 'cta':
      return block.text.slice(0, 42);
    case 'list':
      return `${block.items.length} poin`;
    case 'code':
      return block.filename || block.language || 'Snippet kode';
    case 'image':
      return block.assetRef ? 'Foto terpasang' : block.placeholder.slice(0, 36);
    case 'png-cutout':
      return block.assetRef ? 'PNG terpasang' : block.placeholder.slice(0, 36);
    case 'info-grid':
      return `${block.items.length} info`;
    case 'stats':
      return `${block.items.length} metrik`;
    case 'columns':
      return `${block.ratio ?? '50-50'} (${block.left.length} + ${block.right.length} blok)`;
  }
}

const ImageBlockQuickCard: React.FC<{
  block: ImageBlock | PngCutoutBlock;
  index: number;
  onUpdate: (next: ImageBlock | PngCutoutBlock) => void;
}> = ({ block, index, onUpdate }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const previewUrl = useAssetUrl(block.assetRef, 'thumbnail');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const asset = await importImageAsset(file);
      onUpdate({ ...block, assetRef: toAssetRef(asset.id) });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-700">
          {block.type === 'png-cutout' ? `PNG Cutout #${index + 1}` : `Foto #${index + 1}`}
        </span>
        {block.assetRef ? (
          <button
            type="button"
            onClick={() => onUpdate({ ...block, assetRef: undefined })}
            className="text-[10px] font-semibold text-red-600 hover:underline"
          >
            Hapus
          </button>
        ) : null}
      </div>
      <p className="text-[10.5px] leading-snug text-slate-500">{block.placeholder}</p>
      {previewUrl ? (
        <div className="overflow-hidden rounded border border-slate-200 bg-white">
          <img
            src={previewUrl}
            alt=""
            className={cn(
              'h-24 w-full',
              block.type === 'png-cutout' ? 'object-contain bg-slate-100' : 'object-cover'
            )}
          />
        </div>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleUpload}
      />
      <Button
        variant="outline"
        size="sm"
        className="w-full bg-white text-xs"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="h-3.5 w-3.5" />
        {uploading
          ? 'Memproses...'
          : block.assetRef
            ? 'Ganti Gambar'
            : block.type === 'png-cutout'
              ? 'Unggah PNG Cutout'
              : 'Unggah Foto Lokal'}
      </Button>
    </div>
  );
};

export const DynamicImageQuickUploadList: React.FC<{
  blocks: SlideBlock[];
  onUpdateBlockById: (blockId: string, next: ImageBlock | PngCutoutBlock) => void;
}> = ({ blocks, onUpdateBlockById }) => {
  const imageBlocks = flattenImageBlocks(blocks);
  if (imageBlocks.length === 0) return null;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Slot Gambar &amp; PNG di Slide Ini ({imageBlocks.length})
        </h3>
      </div>
      <div className="space-y-2">
        {imageBlocks.map((b, idx) => (
          <ImageBlockQuickCard
            key={b.id}
            block={b}
            index={idx}
            onUpdate={(next) => onUpdateBlockById(b.id, next)}
          />
        ))}
      </div>
    </div>
  );
};

const LeafBlockFields: React.FC<{
  block: LeafSlideBlock;
  onChange: (next: LeafSlideBlock) => void;
}> = ({ block, onChange }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const previewUrl = useAssetUrl(
    block.type === 'image' || block.type === 'png-cutout' ? block.assetRef : undefined,
    'thumbnail'
  );

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (block.type !== 'image' && block.type !== 'png-cutout') return;
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const asset = await importImageAsset(file);
      onChange({ ...block, assetRef: toAssetRef(asset.id) });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  switch (block.type) {
    case 'badge': {
      const b = block as BadgeBlock;
      return (
        <div className="space-y-2">
          <Input
            value={b.text}
            onChange={(e) => onChange({ ...b, text: e.target.value })}
            placeholder="Teks badge..."
            className="h-8 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <Select
              value={b.tone ?? 'accent'}
              onChange={(e) =>
                onChange({ ...b, tone: e.target.value as BadgeBlock['tone'] })
              }
              className="h-8 text-xs"
            >
              <option value="accent">Warna Aksen</option>
              <option value="navy">Primary / Navy</option>
              <option value="outline">Outline</option>
              <option value="light">Terang</option>
            </Select>
            <Select
              value={b.align ?? 'left'}
              onChange={(e) => onChange({ ...b, align: e.target.value as BlockAlign })}
              className="h-8 text-xs"
            >
              <option value="left">Rata Kiri</option>
              <option value="center">Tengah</option>
              <option value="right">Rata Kanan</option>
            </Select>
          </div>
        </div>
      );
    }

    case 'heading': {
      const b = block as HeadingBlock;
      return (
        <div className="space-y-2">
          <Textarea
            rows={2}
            value={b.text}
            onChange={(e) => onChange({ ...b, text: e.target.value })}
            className="min-h-[56px] text-xs font-semibold"
          />
          <div className="grid grid-cols-2 gap-2">
            <Select
              value={b.size ?? 'lg'}
              onChange={(e) =>
                onChange({ ...b, size: e.target.value as HeadingBlock['size'] })
              }
              className="h-8 text-xs"
            >
              <option value="sm">Ukuran SM</option>
              <option value="md">Ukuran MD</option>
              <option value="lg">Ukuran LG</option>
              <option value="xl">Ukuran XL (Cover)</option>
            </Select>
            <Select
              value={b.align ?? 'left'}
              onChange={(e) => onChange({ ...b, align: e.target.value as BlockAlign })}
              className="h-8 text-xs"
            >
              <option value="left">Rata Kiri</option>
              <option value="center">Tengah</option>
              <option value="right">Rata Kanan</option>
            </Select>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] text-slate-600">
            <input
              type="checkbox"
              checked={Boolean(b.accentBar)}
              onChange={(e) => onChange({ ...b, accentBar: e.target.checked })}
              className="rounded border-slate-300 text-ubsi-600"
            />
            Tampilkan garis aksen di bawah judul
          </label>
        </div>
      );
    }

    case 'text': {
      const b = block as TextBlock;
      return (
        <div className="space-y-2">
          <Textarea
            rows={3}
            value={b.text}
            onChange={(e) => onChange({ ...b, text: e.target.value })}
            className="min-h-[68px] text-xs"
          />
          <div className="grid grid-cols-3 gap-1.5">
            <Select
              value={b.size ?? 'md'}
              onChange={(e) =>
                onChange({ ...b, size: e.target.value as TextBlock['size'] })
              }
              className="h-8 text-xs"
            >
              <option value="sm">SM</option>
              <option value="md">MD</option>
              <option value="lg">LG</option>
            </Select>
            <Select
              value={b.tone ?? 'default'}
              onChange={(e) =>
                onChange({ ...b, tone: e.target.value as TextBlock['tone'] })
              }
              className="h-8 text-xs"
            >
              <option value="default">Tegas</option>
              <option value="muted">Lembut</option>
            </Select>
            <Select
              value={b.align ?? 'left'}
              onChange={(e) => onChange({ ...b, align: e.target.value as BlockAlign })}
              className="h-8 text-xs"
            >
              <option value="left">Kiri</option>
              <option value="center">Tengah</option>
              <option value="right">Kanan</option>
            </Select>
          </div>
        </div>
      );
    }

    case 'list': {
      const b = block as ListBlock;
      return (
        <div className="space-y-2">
          <Select
            value={b.style ?? 'bullet'}
            onChange={(e) =>
              onChange({ ...b, style: e.target.value as ListBlock['style'] })
            }
            className="h-8 text-xs"
          >
            <option value="bullet">Bullet (Titik)</option>
            <option value="numbered">Bernomor (01, 02...)</option>
            <option value="check">Checklist (✓)</option>
          </Select>
          <div className="space-y-1">
            <span className="text-[10.5px] text-slate-500">1 baris = 1 poin</span>
            <Textarea
              rows={4}
              value={b.items.join('\n')}
              onChange={(e) =>
                onChange({
                  ...b,
                  items: e.target.value.split('\n').filter((line) => line.trim().length > 0),
                })
              }
              className="min-h-[84px] text-xs"
            />
          </div>
        </div>
      );
    }

    case 'code': {
      const b = block as CodeBlock;
      return (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-1.5">
            <Input
              value={b.language ?? ''}
              onChange={(e) => onChange({ ...b, language: e.target.value })}
              placeholder="Bahasa"
              className="h-8 text-xs"
            />
            <Input
              value={b.filename ?? ''}
              onChange={(e) => onChange({ ...b, filename: e.target.value })}
              placeholder="app.py"
              className="h-8 text-xs"
            />
            <Select
              value={b.theme ?? 'dark'}
              onChange={(e) =>
                onChange({ ...b, theme: e.target.value as CodeBlock['theme'] })
              }
              className="h-8 text-xs"
            >
              <option value="dark">Gelap</option>
              <option value="light">Terang</option>
            </Select>
          </div>
          <Textarea
            rows={5}
            value={b.code}
            onChange={(e) => onChange({ ...b, code: e.target.value })}
            className="min-h-[100px] font-mono text-[11px] leading-relaxed"
          />
        </div>
      );
    }

    case 'image':
    case 'png-cutout': {
      const isCutout = block.type === 'png-cutout';
      const currMode = block.imagePosition?.mode ?? (isCutout ? 'free' : 'crop');
      const currX = block.imagePosition?.x ?? 0;
      const currY = block.imagePosition?.y ?? 0;
      const currScale = block.imagePosition?.scale ?? 1;

      const patchImgPos = (patch: Partial<SlideImagePosition>) => {
        onChange({
          ...block,
          imagePosition: {
            mode: currMode,
            x: currX,
            y: currY,
            scale: currScale,
            frameHeight: block.imagePosition?.frameHeight,
            layer: block.imagePosition?.layer ?? 'front',
            ...patch,
          },
        });
      };

      return (
        <div className="space-y-2.5">
          {previewUrl ? (
            <div className="relative overflow-hidden rounded border border-slate-200 bg-slate-100">
              <img
                src={previewUrl}
                alt=""
                className={cn('h-24 w-full', isCutout ? 'object-contain' : 'object-cover')}
              />
              <button
                type="button"
                onClick={() => onChange({ ...block, assetRef: undefined })}
                className="absolute right-1.5 top-1.5 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-red-600"
              >
                Hapus
              </button>
            </div>
          ) : null}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleImageFile}
          />
          <Button
            variant="outline"
            size="sm"
            className="w-full bg-white text-xs"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading
              ? 'Memproses...'
              : block.assetRef
                ? 'Ganti Gambar'
                : isCutout
                  ? 'Unggah PNG Transparan'
                  : 'Unggah Foto Lokal'}
          </Button>

          <Input
            value={block.placeholder}
            onChange={(e) => onChange({ ...block, placeholder: e.target.value })}
            placeholder="Catatan placeholder gambar..."
            className="h-8 text-xs"
          />

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px] text-slate-600">
              <span>Tinggi Area</span>
              <span className="font-mono font-semibold">{block.height ?? (isCutout ? 420 : 340)}px</span>
            </div>
            <input
              type="range"
              min={160}
              max={720}
              value={block.height ?? (isCutout ? 420 : 340)}
              onChange={(e) => onChange({ ...block, height: Number(e.target.value) })}
              className="w-full accent-ubsi-600"
            />
          </div>

          {isCutout ? (
            <>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10.5px] text-slate-600">
                  <span>Overlap ke Teks di Atas</span>
                  <span className="font-mono font-semibold">{(block as PngCutoutBlock).overlapPx ?? 64}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={180}
                  value={(block as PngCutoutBlock).overlapPx ?? 64}
                  onChange={(e) =>
                    onChange({
                      ...(block as PngCutoutBlock),
                      overlapPx: Number(e.target.value),
                    })
                  }
                  className="w-full accent-ubsi-600"
                />
              </div>
              <Select
                value={(block as PngCutoutBlock).align ?? 'center'}
                onChange={(e) =>
                  onChange({
                    ...(block as PngCutoutBlock),
                    align: e.target.value as PngCutoutBlock['align'],
                  })
                }
                className="h-8 text-xs"
              >
                <option value="center">Posisi Tengah</option>
                <option value="left">Rata Kiri</option>
                <option value="right">Rata Kanan</option>
              </Select>
            </>
          ) : (
            <>
              <Input
                value={(block as ImageBlock).caption ?? ''}
                onChange={(e) =>
                  onChange({ ...(block as ImageBlock), caption: e.target.value })
                }
                placeholder="Caption foto (opsional)..."
                className="h-8 text-xs"
              />
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10.5px] text-slate-600">
                  <span>Sudut Membulat</span>
                  <span className="font-mono">{(block as ImageBlock).borderRadius ?? 12}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={(block as ImageBlock).borderRadius ?? 12}
                  onChange={(e) =>
                    onChange({
                      ...(block as ImageBlock),
                      borderRadius: Number(e.target.value),
                    })
                  }
                  className="w-full accent-ubsi-600"
                />
              </div>
            </>
          )}

          {block.assetRef ? (
            <div className="space-y-2 rounded-lg border border-ubsi-200/80 bg-ubsi-50/50 p-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold text-ubsi-800">
                  Mode Geser / Zoom
                </span>
                <button
                  type="button"
                  onClick={() => onChange({ ...block, imagePosition: undefined })}
                  className="text-[10px] font-semibold text-ubsi-700 hover:underline"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => patchImgPos({ mode: 'crop', x: 0, y: 0 })}
                  className={cn(
                    'rounded py-1 text-[10px] font-semibold',
                    currMode === 'crop'
                      ? 'bg-ubsi-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200'
                  )}
                >
                  Dalam Crop
                </button>
                <button
                  type="button"
                  onClick={() => patchImgPos({ mode: 'free', x: 0, y: 0 })}
                  className={cn(
                    'rounded py-1 text-[10px] font-semibold',
                    currMode === 'free'
                      ? 'bg-ubsi-600 text-white'
                      : 'bg-white text-slate-600 border border-slate-200'
                  )}
                >
                  Bebas (Free Flow)
                </button>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>Zoom / Skala</span>
                  <span className="font-mono">{Math.round(currScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={250}
                  value={Math.round(currScale * 100)}
                  onChange={(e) => patchImgPos({ scale: Number(e.target.value) / 100 })}
                  className="w-full accent-ubsi-600"
                />
              </div>
            </div>
          ) : null}
        </div>
      );
    }

    case 'info-grid': {
      const b = block as InfoGridBlock;
      return (
        <div className="space-y-2">
          <Select
            value={String(b.columns ?? 2)}
            onChange={(e) =>
              onChange({ ...b, columns: Number(e.target.value) === 3 ? 3 : 2 })
            }
            className="h-8 text-xs"
          >
            <option value="2">2 Kolom</option>
            <option value="3">3 Kolom</option>
          </Select>
          <div className="space-y-1.5">
            {b.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1.3fr_auto] gap-1">
                <Input
                  value={item.label}
                  onChange={(e) => {
                    const next = b.items.map((it, i) =>
                      i === idx ? { ...it, label: e.target.value } : it
                    );
                    onChange({ ...b, items: next });
                  }}
                  placeholder="Label"
                  className="h-7 px-2 text-[11px]"
                />
                <Input
                  value={item.value}
                  onChange={(e) => {
                    const next = b.items.map((it, i) =>
                      i === idx ? { ...it, value: e.target.value } : it
                    );
                    onChange({ ...b, items: next });
                  }}
                  placeholder="Nilai"
                  className="h-7 px-2 text-[11px]"
                />
                <button
                  type="button"
                  disabled={b.items.length <= 1}
                  onClick={() =>
                    onChange({ ...b, items: b.items.filter((_, i) => i !== idx) })
                  }
                  className="rounded px-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full text-[11px]"
            onClick={() =>
              onChange({ ...b, items: [...b.items, { label: 'LABEL', value: 'Isi baru' }] })
            }
          >
            <Plus className="h-3 w-3" /> Tambah Baris Info
          </Button>
        </div>
      );
    }

    case 'quote': {
      const b = block as QuoteBlock;
      return (
        <div className="space-y-2">
          <Textarea
            rows={3}
            value={b.text}
            onChange={(e) => onChange({ ...b, text: e.target.value })}
            placeholder="Isi kutipan..."
            className="min-h-[68px] text-xs"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <Input
              value={b.author ?? ''}
              onChange={(e) => onChange({ ...b, author: e.target.value })}
              placeholder="Nama tokoh"
              className="h-8 text-xs"
            />
            <Input
              value={b.role ?? ''}
              onChange={(e) => onChange({ ...b, role: e.target.value })}
              placeholder="Jabatan / Prodi"
              className="h-8 text-xs"
            />
          </div>
        </div>
      );
    }

    case 'stats': {
      const b = block as StatsBlock;
      return (
        <div className="space-y-2">
          <div className="space-y-1.5">
            {b.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-[0.8fr_1.4fr_auto] gap-1">
                <Input
                  value={item.value}
                  onChange={(e) => {
                    const next = b.items.map((it, i) =>
                      i === idx ? { ...it, value: e.target.value } : it
                    );
                    onChange({ ...b, items: next });
                  }}
                  placeholder="98%"
                  className="h-7 px-2 text-[11px] font-bold"
                />
                <Input
                  value={item.label}
                  onChange={(e) => {
                    const next = b.items.map((it, i) =>
                      i === idx ? { ...it, label: e.target.value } : it
                    );
                    onChange({ ...b, items: next });
                  }}
                  placeholder="Keterangan"
                  className="h-7 px-2 text-[11px]"
                />
                <button
                  type="button"
                  disabled={b.items.length <= 1}
                  onClick={() =>
                    onChange({ ...b, items: b.items.filter((_, i) => i !== idx) })
                  }
                  className="rounded px-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full text-[11px]"
            onClick={() =>
              onChange({ ...b, items: [...b.items, { value: '100+', label: 'Metrik baru' }] })
            }
          >
            <Plus className="h-3 w-3" /> Tambah Statistik
          </Button>
        </div>
      );
    }

    case 'cta': {
      const b = block as CtaBlock;
      return (
        <div className="space-y-2">
          <Input
            value={b.text}
            onChange={(e) => onChange({ ...b, text: e.target.value })}
            placeholder="Teks tombol CTA..."
            className="h-8 text-xs font-semibold"
          />
          <Input
            value={b.subtext ?? ''}
            onChange={(e) => onChange({ ...b, subtext: e.target.value })}
            placeholder="Subteks di bawah CTA (opsional)"
            className="h-8 text-xs"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <Select
              value={b.style ?? 'solid'}
              onChange={(e) =>
                onChange({ ...b, style: e.target.value as CtaBlock['style'] })
              }
              className="h-8 text-xs"
            >
              <option value="solid">Tombol Solid</option>
              <option value="outline">Tombol Outline</option>
            </Select>
            <Select
              value={b.align ?? 'left'}
              onChange={(e) => onChange({ ...b, align: e.target.value as BlockAlign })}
              className="h-8 text-xs"
            >
              <option value="left">Rata Kiri</option>
              <option value="center">Tengah</option>
              <option value="right">Rata Kanan</option>
            </Select>
          </div>
        </div>
      );
    }
  }
};

const ColumnsBlockFields: React.FC<{
  block: ColumnsBlock;
  onChange: (next: ColumnsBlock) => void;
}> = ({ block, onChange }) => {
  const [side, setSide] = useState<'left' | 'right'>('left');
  const activeList = side === 'left' ? block.left : block.right;

  const setActiveList = (nextList: LeafSlideBlock[]) => {
    onChange(side === 'left' ? { ...block, left: nextList } : { ...block, right: nextList });
  };

  const leafTypes: LeafSlideBlock['type'][] = [
    'badge',
    'heading',
    'text',
    'list',
    'code',
    'image',
    'png-cutout',
    'info-grid',
    'quote',
    'stats',
    'cta',
  ];

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-1.5">
        <Select
          value={block.ratio ?? '50-50'}
          onChange={(e) =>
            onChange({ ...block, ratio: e.target.value as ColumnsBlock['ratio'] })
          }
          className="h-8 text-xs"
        >
          <option value="50-50">Rasio 50 / 50</option>
          <option value="60-40">Rasio 60 / 40</option>
          <option value="40-60">Rasio 40 / 60</option>
        </Select>
        <Select
          value={block.verticalAlign ?? 'center'}
          onChange={(e) =>
            onChange({
              ...block,
              verticalAlign: e.target.value as ColumnsBlock['verticalAlign'],
            })
          }
          className="h-8 text-xs"
        >
          <option value="top">Rata Atas</option>
          <option value="center">Tengah Vertikal</option>
          <option value="bottom">Rata Bawah</option>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setSide('left')}
          className={cn(
            'rounded py-1 text-[11px] font-semibold',
            side === 'left' ? 'bg-white text-ubsi-700 shadow-sm' : 'text-slate-600'
          )}
        >
          Kolom Kiri ({block.left.length})
        </button>
        <button
          type="button"
          onClick={() => setSide('right')}
          className={cn(
            'rounded py-1 text-[11px] font-semibold',
            side === 'right' ? 'bg-white text-ubsi-700 shadow-sm' : 'text-slate-600'
          )}
        >
          Kolom Kanan ({block.right.length})
        </button>
      </div>

      <div className="space-y-2">
        {activeList.map((child, idx) => (
          <div
            key={child.id}
            className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700">
                {BLOCK_META[child.type].icon}
                {BLOCK_META[child.type].label}
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => {
                    const next = [...activeList];
                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                    setActiveList(next);
                  }}
                  className="rounded p-0.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === activeList.length - 1}
                  onClick={() => {
                    const next = [...activeList];
                    [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                    setActiveList(next);
                  }}
                  className="rounded p-0.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveList(activeList.filter((_, i) => i !== idx))}
                  className="rounded p-0.5 text-slate-500 hover:bg-red-100 hover:text-red-600"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
            <LeafBlockFields
              block={child}
              onChange={(updated) =>
                setActiveList(activeList.map((c, i) => (i === idx ? updated : c)))
              }
            />
          </div>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <Select
          value=""
          onChange={(e) => {
            const val = e.target.value as LeafSlideBlock['type'] | '';
            if (!val) return;
            setActiveList([...activeList, createDefaultLeafBlock(val)]);
          }}
          className="h-8 text-xs"
        >
          <option value="">+ Tambah blok ke kolom {side === 'left' ? 'kiri' : 'kanan'}...</option>
          {leafTypes.map((t) => (
            <option key={t} value={t}>
              {BLOCK_META[t].label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
};

interface DynamicBlocksEditorProps {
  blocks: SlideBlock[];
  blockLayout?: SlideBlockLayout;
  onChangeBlocks: (nextBlocks: SlideBlock[]) => void;
  onChangeBlockLayout: (nextLayout: SlideBlockLayout) => void;
  onSwitchToFixedTemplate: () => void;
}

const ALL_BLOCK_TYPES: SlideBlock['type'][] = [
  'badge',
  'heading',
  'text',
  'list',
  'code',
  'image',
  'png-cutout',
  'columns',
  'info-grid',
  'quote',
  'stats',
  'cta',
];

export const DynamicBlocksEditor: React.FC<DynamicBlocksEditorProps> = ({
  blocks,
  blockLayout,
  onChangeBlocks,
  onChangeBlockLayout,
  onSwitchToFixedTemplate,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(blocks[0]?.id ?? null);
  const [showAddMenu, setShowAddMenu] = useState(false);

  const layout = blockLayout ?? {};

  const updateBlock = (idx: number, next: SlideBlock) => {
    onChangeBlocks(blocks.map((b, i) => (i === idx ? next : b)));
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    onChangeBlocks(next);
  };

  const deleteBlock = (idx: number) => {
    if (blocks.length <= 1) return;
    onChangeBlocks(blocks.filter((_, i) => i !== idx));
  };

  const addBlock = (type: SlideBlock['type']) => {
    const created = createDefaultBlock(type);
    onChangeBlocks([...blocks, created]);
    setExpandedId(created.id);
    setShowAddMenu(false);
  };

  return (
    <div className="space-y-4">
      {/* Slide-Level Dynamic Layout Settings */}
      <div className="space-y-2.5 rounded-xl border border-ubsi-200 bg-ubsi-50/50 p-3">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-ubsi-800">Tata Letak Dinamis AI</Label>
          <button
            type="button"
            onClick={onSwitchToFixedTemplate}
            className="text-[10.5px] font-semibold text-slate-500 hover:text-red-600 hover:underline"
          >
            Pakai Template Tetap
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div className="space-y-1">
            <span className="text-[10.5px] font-medium text-slate-600">Wadah Slide</span>
            <Select
              value={layout.containerStyle ?? 'direct'}
              onChange={(e) =>
                onChangeBlockLayout({
                  ...layout,
                  containerStyle: e.target.value as SlideBlockLayout['containerStyle'],
                })
              }
              className="h-8 bg-white text-xs"
            >
              <option value="direct">Langsung di Kanvas</option>
              <option value="ubsi-card">Kartu Putih (UBSI Card)</option>
              <option value="dark-technical">Dark Technical Carousel</option>
            </Select>
          </div>
          <div className="space-y-1">
            <span className="text-[10.5px] font-medium text-slate-600">Perataan Vertikal</span>
            <Select
              value={layout.verticalAlign ?? 'center'}
              onChange={(e) =>
                onChangeBlockLayout({
                  ...layout,
                  verticalAlign: e.target.value as SlideBlockLayout['verticalAlign'],
                })
              }
              className="h-8 bg-white text-xs"
            >
              <option value="top">Atas</option>
              <option value="center">Tengah</option>
              <option value="bottom">Bawah</option>
              <option value="space-between">Sebar Merata</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <span className="text-[10.5px] font-medium text-slate-600">Padding</span>
            <Select
              value={layout.padding ?? 'md'}
              onChange={(e) =>
                onChangeBlockLayout({
                  ...layout,
                  padding: e.target.value as SlideBlockLayout['padding'],
                })
              }
              className="h-8 bg-white text-xs"
            >
              <option value="sm">Rapat (SM)</option>
              <option value="md">Standar (MD)</option>
              <option value="lg">Lega (LG)</option>
            </Select>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px] font-medium text-slate-600">
              <span>Jarak Blok</span>
              <span className="font-mono font-semibold text-ubsi-700">{layout.gap ?? 22}px</span>
            </div>
            <input
              type="range"
              min={8}
              max={52}
              value={layout.gap ?? 22}
              onChange={(e) =>
                onChangeBlockLayout({ ...layout, gap: Number(e.target.value) })
              }
              className="mt-1.5 w-full accent-ubsi-600"
            />
          </div>
        </div>
      </div>

      {/* Block Accordion List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Susunan Komponen ({blocks.length} blok)
          </h3>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAddMenu((v) => !v)}
            className="h-7 px-2 text-[11px]"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Blok
          </Button>
        </div>

        {/* Add Block Picker */}
        {showAddMenu ? (
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-ubsi-200 bg-ubsi-50/40 p-2">
            {ALL_BLOCK_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => addBlock(type)}
                className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-1.5 py-2 text-[10.5px] font-semibold text-slate-700 transition-colors hover:border-ubsi-600 hover:bg-ubsi-50 hover:text-ubsi-800"
              >
                {BLOCK_META[type].icon}
                <span className="truncate">{BLOCK_META[type].label}</span>
              </button>
            ))}
          </div>
        ) : null}

        <div className="space-y-2">
          {blocks.map((block, idx) => {
            const isOpen = expandedId === block.id;
            const meta = BLOCK_META[block.type];
            return (
              <div
                key={block.id}
                className={cn(
                  'overflow-hidden rounded-xl border bg-white transition-colors',
                  isOpen ? 'border-ubsi-500 ring-1 ring-ubsi-500/30' : 'border-slate-200'
                )}
              >
                <div
                  onClick={() => setExpandedId(isOpen ? null : block.id)}
                  className="flex cursor-pointer items-center justify-between gap-2 px-2.5 py-2 hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 flex-shrink-0 text-ubsi-600" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
                    )}
                    <span className="text-ubsi-700">{meta.icon}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">{meta.label}</div>
                      <div className="truncate text-[10.5px] text-slate-500">
                        {getBlockSummary(block)}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex flex-shrink-0 items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveBlock(idx, -1)}
                      title="Pindah ke atas"
                      className="rounded p-1 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === blocks.length - 1}
                      onClick={() => moveBlock(idx, 1)}
                      title="Pindah ke bawah"
                      className="rounded p-1 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={blocks.length <= 1}
                      onClick={() => deleteBlock(idx)}
                      title="Hapus blok"
                      className="rounded p-1 text-slate-500 hover:bg-red-100 hover:text-red-600 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isOpen ? (
                  <div className="border-t border-slate-100 p-2.5">
                    {block.type === 'columns' ? (
                      <ColumnsBlockFields
                        block={block}
                        onChange={(next) => updateBlock(idx, next)}
                      />
                    ) : (
                      <LeafBlockFields
                        block={block}
                        onChange={(next) => updateBlock(idx, next)}
                      />
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
