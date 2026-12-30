import React from 'react';
import {
  CheckCircle2,
  ImagePlus,
  RectangleHorizontal,
  RectangleVertical,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Label,
  Separator,
  Textarea,
} from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { importImageAsset } from '@/storage/assetManager';
import { CERTIFICATE_TEMPLATES } from '../templates/registry';
import type {
  CertificateEventDetails,
  CertificateTemplateId,
  PaperOrientation,
} from '../types';

interface TemplateSelectorProps {
  templateId: CertificateTemplateId;
  eventDetails: CertificateEventDetails;
  onSelectTemplate: (id: CertificateTemplateId) => void;
  onChangeDetails: (patch: Partial<CertificateEventDetails>) => void;
}

export const TemplateSelector: React.FC<TemplateSelectorProps> = ({
  templateId,
  eventDetails,
  onSelectTemplate,
  onChangeDetails,
}) => {
  const handleUploadSingleImage = async (
    file: File | undefined,
    onDone: (assetId: string) => void
  ) => {
    if (!file) return;
    try {
      const record = await importImageAsset(file);
      onDone(record.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    }
  };

  const handleUploadPartnerLogos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const addedIds: string[] = [];
      for (const file of Array.from(files)) {
        const record = await importImageAsset(file);
        addedIds.push(record.id);
      }
      onChangeDetails({
        showPartnerLogos: true,
        useDefaultPartnerLogos: false,
        customPartnerLogoAssetIds: [
          ...eventDetails.customPartnerLogoAssetIds,
          ...addedIds,
        ],
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah logo partner.');
    }
  };

  const orientations: Array<{
    id: PaperOrientation;
    label: string;
    sub: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'landscape',
      label: 'A4 Landscape',
      sub: '297 × 210 mm (Horizontal)',
      icon: <RectangleHorizontal className="h-5 w-5" />,
    },
    {
      id: 'portrait',
      label: 'A4 Portrait',
      sub: '210 × 297 mm (Vertikal)',
      icon: <RectangleVertical className="h-5 w-5" />,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Paper Orientation Switcher */}
      <div className="space-y-2">
        <Label className="text-slate-800">Orientasi Kertas Cetak (A4)</Label>
        <div className="grid grid-cols-2 gap-2.5">
          {orientations.map((opt) => {
            const active = eventDetails.orientation === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeDetails({ orientation: opt.id })}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border p-3 text-left transition-colors',
                  active
                    ? 'border-ubsi-600 bg-ubsi-50/70 text-ubsi-800 ring-1 ring-ubsi-600/20'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                <div
                  className={cn(
                    'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg',
                    active
                      ? 'bg-ubsi-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {opt.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="truncate text-[10px] text-slate-500">
                    {opt.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      {/* Template Gallery */}
      <div className="space-y-2.5">
        <Label className="text-slate-800">Pilih Desain Template</Label>
        <div className="space-y-2">
          {CERTIFICATE_TEMPLATES.map((tpl) => {
            const active = templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onSelectTemplate(tpl.id)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors',
                  active
                    ? 'border-ubsi-600 bg-ubsi-50/60 ring-1 ring-ubsi-600/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                )}
              >
                {/* Mini Visual Swatch */}
                <div
                  className="relative mt-0.5 flex h-12 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 shadow-sm"
                  style={{ backgroundColor: tpl.accentPreview.bg }}
                >
                  <div
                    className="absolute left-0 top-0 h-2.5 w-full"
                    style={{ backgroundColor: tpl.accentPreview.primary }}
                  />
                  <div
                    className="absolute bottom-0 right-0 h-3 w-7 rounded-tl"
                    style={{ backgroundColor: tpl.accentPreview.secondary }}
                  />
                  <div className="mt-1.5 h-1.5 w-9 rounded-full bg-slate-800/70" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900">
                      {tpl.name}
                    </span>
                    <Badge variant={active ? 'default' : 'secondary'}>
                      {tpl.badge}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    {tpl.description}
                  </p>
                </div>

                {active ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-ubsi-600" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Background Upload Controls */}
      {templateId === 'custom-background' ? (
        <>
          <Separator />
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="text-xs font-bold text-slate-800">
              Pengaturan Background Desain Sendiri
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-ubsi-600 px-3 py-2 text-xs font-semibold text-white hover:bg-ubsi-700">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>
                  {eventDetails.customBackgroundAssetId
                    ? 'Ganti Background (PNG/JPG)'
                    : 'Unggah Background (PNG/JPG)'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadSingleImage(e.target.files?.[0], (assetId) =>
                      onChangeDetails({ customBackgroundAssetId: assetId })
                    );
                    e.currentTarget.value = '';
                  }}
                />
              </label>

              {eventDetails.customBackgroundAssetId ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    onChangeDetails({ customBackgroundAssetId: null })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  Hapus
                </Button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Warna Teks</Label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['dark', 'light'] as const).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => onChangeDetails({ customTextTone: tone })}
                      className={cn(
                        'rounded-md border px-2.5 py-1.5 text-xs font-semibold',
                        eventDetails.customTextTone === tone
                          ? 'border-ubsi-600 bg-white text-ubsi-700'
                          : 'border-slate-200 bg-slate-100 text-slate-600'
                      )}
                    >
                      {tone === 'dark' ? 'Teks Gelap' : 'Teks Putih'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <Label>
                  Geser Posisi Teks ({eventDetails.customVerticalOffsetPx}px)
                </Label>
                <input
                  type="range"
                  min={-120}
                  max={120}
                  step={4}
                  value={eventDetails.customVerticalOffsetPx}
                  onChange={(e) =>
                    onChangeDetails({
                      customVerticalOffsetPx: Number(e.target.value),
                    })
                  }
                  className="mt-2 w-full accent-ubsi-600"
                />
              </div>
            </div>
          </div>
        </>
      ) : null}

      <Separator />

      {/* Header Logo & Tagline Controls */}
      <div className="space-y-3">
        <Label className="text-slate-800">Logo Utama & Tagline Sudut</Label>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={eventDetails.showHeaderLogo}
              onChange={(e) =>
                onChangeDetails({ showHeaderLogo: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-ubsi-600"
            />
            <span>Tampilkan Logo Institusi</span>
          </label>

          {eventDetails.showHeaderLogo ? (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5 text-ubsi-600" />
              <span>
                {eventDetails.customHeaderLogoAssetId
                  ? 'Ganti Logo Kustom'
                  : 'Unggah Logo Lain'}
              </span>
              <input
                type="file"
                accept="image/png,image/webp,image/jpeg,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  handleUploadSingleImage(e.target.files?.[0], (assetId) =>
                    onChangeDetails({ customHeaderLogoAssetId: assetId })
                  );
                  e.currentTarget.value = '';
                }}
              />
            </label>
          ) : null}

          {eventDetails.customHeaderLogoAssetId ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-slate-600"
              onClick={() =>
                onChangeDetails({ customHeaderLogoAssetId: null })
              }
            >
              <RotateCcw className="h-3 w-3" />
              Pakai Logo Default
            </Button>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={eventDetails.showTopRightTagline}
              onChange={(e) =>
                onChangeDetails({ showTopRightTagline: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-ubsi-600"
            />
            <span>Tampilkan Tagline Sudut (Contoh: Kampus Digital Kreatif)</span>
          </label>

          {eventDetails.showTopRightTagline ? (
            <Textarea
              rows={2}
              className="min-h-[58px] text-xs"
              value={eventDetails.topRightTagline}
              onChange={(e) =>
                onChangeDetails({ topRightTagline: e.target.value })
              }
              placeholder={'KAMPUS\nDIGITAL\nKREATIF'}
            />
          ) : null}
        </div>
      </div>

      <Separator />

      {/* Partner / Media Sponsor Logos Footer */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <Label className="text-slate-800">
            Baris Logo Partner / Sponsor Bawah
          </Label>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={eventDetails.showPartnerLogos}
              onChange={(e) =>
                onChangeDetails({ showPartnerLogos: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-ubsi-600"
            />
            <span>Aktif</span>
          </label>
        </div>

        {eventDetails.showPartnerLogos ? (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
            <div className="text-slate-600">
              {eventDetails.customPartnerLogoAssetIds.length > 0
                ? `Menggunakan ${eventDetails.customPartnerLogoAssetIds.length} logo partner unggahan Anda.`
                : eventDetails.useDefaultPartnerLogos
                  ? 'Menggunakan 9 logo partner bawaan dari template referensi.'
                  : 'Belum ada logo partner yang dipilih.'}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <ImagePlus className="h-3.5 w-3.5 text-ubsi-600" />
                <span>Unggah Logo Partner (Bisa Banyak)</span>
                <input
                  type="file"
                  multiple
                  accept="image/png,image/webp,image/jpeg,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadPartnerLogos(e.target.files);
                    e.currentTarget.value = '';
                  }}
                />
              </label>

              {eventDetails.customPartnerLogoAssetIds.length > 0 ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() =>
                    onChangeDetails({
                      customPartnerLogoAssetIds: [],
                      useDefaultPartnerLogos: true,
                    })
                  }
                >
                  <RotateCcw className="h-3 w-3" />
                  Kembali ke Partner Default
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
