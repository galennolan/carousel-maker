import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileJson,
  Image as ImageIcon,
  Lock,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ScaledSlidePreview } from '@/components/canvas/ScaledSlidePreview';
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Select,
  Separator,
  Textarea,
} from '@/components/ui/primitives';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import {
  generateBrandAiPrompt,
  parseAndApplyBrandJson,
  type BrandJsonImportResult,
} from '@/lib/brandPromptGenerator';
import { cn, generateId } from '@/lib/utils';
import { importImageAsset } from '@/storage/assetManager';
import { TEMPLATES } from '@/templates/registry';
import {
  BRAND_PRESETS,
  BUILTIN_BRAND_BACKGROUNDS,
  DEFAULT_BRAND_CONFIG,
  FONT_OPTIONS,
  applyBrandPreset,
  findBrandBackground,
  resolveBrandDefaultLogo,
  type BrandBackgroundItem,
  type BrandConfig,
  type BrandPreset,
} from '@/types/studio';

const UploadedBgTile: React.FC<{
  item: BrandBackgroundItem;
  selected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}> = ({ item, selected, onSelect, onDelete }) => {
  const thumbUrl = useAssetUrl(item.assetId, 'thumbnail');
  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-lg border transition-all',
        selected
          ? 'border-ubsi-600 ring-2 ring-ubsi-600/70'
          : 'border-slate-200 hover:border-slate-300'
      )}
    >
      <button type="button" onClick={onSelect} className="block w-full text-left">
        <div className="relative h-16 w-full bg-slate-200">
          {thumbUrl ? (
            <img src={thumbUrl} alt={item.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-400">
              <ImageIcon className="h-4 w-4" />
            </div>
          )}
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: item.overlayColor ?? '#0B023E',
              opacity: item.overlayOpacity ?? 0.45,
            }}
          />
          {selected ? (
            <span className="absolute left-1.5 top-1.5 rounded bg-ubsi-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
              Aktif
            </span>
          ) : null}
        </div>
        <div className="truncate bg-white px-2 py-1 text-[11px] font-medium text-slate-700">
          {item.name}
        </div>
      </button>
      <button
        type="button"
        title="Hapus background"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="absolute right-1 top-1 rounded bg-slate-900/70 p-1 text-white opacity-0 transition-opacity hover:bg-red-600 group-hover:opacity-100"
      >
        <Trash2 className="h-3 w-3" />
      </button>
    </div>
  );
};

interface BrandSettingsPageProps {
  brand: BrandConfig;
  onSaveBrand: (next: BrandConfig) => Promise<void>;
}

export const BrandSettingsPage: React.FC<BrandSettingsPageProps> = ({
  brand,
  onSaveBrand,
}) => {
  const [draft, setDraft] = useState<BrandConfig>(brand);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [brandContext, setBrandContext] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const [showFullPrompt, setShowFullPrompt] = useState(false);
  const [brandJsonInput, setBrandJsonInput] = useState('');
  const [jsonResult, setJsonResult] = useState<BrandJsonImportResult | null>(null);

  const generatedBrandPrompt = useMemo(
    () => generateBrandAiPrompt(brandContext),
    [brandContext]
  );
  const logoInputRef = useRef<HTMLInputElement>(null);
  const accreditationInputRef = useRef<HTMLInputElement>(null);
  const taglineLogoInputRef = useRef<HTMLInputElement>(null);
  const bgUploadInputRef = useRef<HTMLInputElement>(null);
  const [uploadingBg, setUploadingBg] = useState(false);

  const logoUrl = useAssetUrl(draft.logoAssetId, 'thumbnail');
  const defaultMainLogo = resolveBrandDefaultLogo(draft);
  const accreditationLogoUrl = useAssetUrl(draft.accreditationLogoAssetId, 'thumbnail');
  const taglineLogoUrl = useAssetUrl(draft.taglineLogoAssetId, 'thumbnail');
  const previewTemplate = TEMPLATES[0];
  const previewSlide = previewTemplate.initialSlides[0];

  const updateField = <K extends keyof BrandConfig>(key: K, value: BrandConfig[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSavedNotice(false);
  };

  const handleUploadBrandAsset =
    (
      field: 'logoAssetId' | 'accreditationLogoAssetId' | 'taglineLogoAssetId',
      ref: React.RefObject<HTMLInputElement>
    ) =>
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const asset = await importImageAsset(file);
      setDraft((prev) => ({
        ...prev,
        [field]: asset.id,
        ...(field === 'accreditationLogoAssetId' || field === 'taglineLogoAssetId'
          ? { hideRightHeaderLogo: false }
          : {}),
      }));
      setSavedNotice(false);
      if (ref.current) ref.current.value = '';
    };

  const handleUploadCustomBackground = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBg(true);
    try {
      const asset = await importImageAsset(file);
      const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Background Custom';
      const newBg: BrandBackgroundItem = {
        id: generateId('brand_bg'),
        name: cleanName,
        kind: 'uploaded',
        assetId: asset.id,
        overlayColor: draft.primaryColor || '#0B023E',
        overlayOpacity: 0.45,
        textTone: 'auto',
      };
      setDraft((prev) => ({
        ...prev,
        customBackgrounds: [...(prev.customBackgrounds ?? []), newBg],
        defaultBackgroundId: newBg.id,
      }));
      setSavedNotice(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah gambar background.');
    } finally {
      setUploadingBg(false);
      if (bgUploadInputRef.current) bgUploadInputRef.current.value = '';
    }
  };

  const handleDeleteCustomBackground = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      customBackgrounds: (prev.customBackgrounds ?? []).filter((b) => b.id !== id),
      defaultBackgroundId: prev.defaultBackgroundId === id ? null : prev.defaultBackgroundId,
    }));
    setSavedNotice(false);
  };

  const handleUpdateSelectedUploadedBg = (patch: Partial<BrandBackgroundItem>) => {
    const selectedId = draft.defaultBackgroundId;
    if (!selectedId) return;
    setDraft((prev) => ({
      ...prev,
      customBackgrounds: (prev.customBackgrounds ?? []).map((b) =>
        b.id === selectedId ? { ...b, ...patch } : b
      ),
    }));
    setSavedNotice(false);
  };

  const selectedBrandBg = findBrandBackground(draft, draft.defaultBackgroundId);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveBrand(draft);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleSelectPreset = async (preset: BrandPreset) => {
    const nextBrand = applyBrandPreset(preset, draft);
    setDraft(nextBrand);
    setJsonResult(null);
    setSaving(true);
    try {
      await onSaveBrand(nextBrand);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleResetToBsi = async () => {
    if (
      window.confirm(
        'Kembalikan seluruh Brand Management ke pengaturan resmi default Universitas BSI (Visionary Navy, Progressive Red, Inter, @bsi_surakarta, WA 085799203851)?'
      )
    ) {
      const resetBrand: BrandConfig = {
        ...DEFAULT_BRAND_CONFIG,
        customBackgrounds: draft.customBackgrounds ?? [],
        updatedAt: Date.now(),
      };
      setDraft(resetBrand);
      setJsonResult(null);
      setSaving(true);
      try {
        await onSaveBrand(resetBrand);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2500);
      } finally {
        setSaving(false);
      }
    }
  };

  const handleCopyBrandPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedBrandPrompt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = generatedBrandPrompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setPromptCopied(true);
    window.setTimeout(() => setPromptCopied(false), 2200);
  };

  const handlePasteBrandJson = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setBrandJsonInput(text);
        setJsonResult(null);
      }
    } catch {
      alert('Gunakan Ctrl+V langsung pada kotak JSON di bawah.');
    }
  };

  const handleApplyBrandJson = async () => {
    const res = parseAndApplyBrandJson(brandJsonInput, draft);
    setJsonResult(res);
    if (res.ok && res.updatedBrand) {
      setDraft(res.updatedBrand);
      setSaving(true);
      try {
        await onSaveBrand(res.updatedBrand);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2500);
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">Brand Settings</h1>
            <Badge variant="default">
              <Lock className="h-3 w-3" /> Global Brand System
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Pengaturan ini berlaku global untuk seluruh template dan proyek. Elemen logo & footer terkunci di editor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleResetToBsi} disabled={saving}>
            <RotateCcw className="h-4 w-4" />
            Reset ke BSI
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {savedNotice ? (
              <>
                <Check className="h-4 w-4" />
                Tersimpan
              </>
            ) : saving ? (
              'Menyimpan...'
            ) : (
              'Simpan Brand'
            )}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Column */}
        <Card className="space-y-6 p-4 sm:p-5 lg:col-span-7">
          {/* Quick Built-in Brand Preset Switcher */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Pilihan Profil Brand Siap Pakai
                </h2>
                <p className="text-[11px] text-slate-500">
                  Klik salah satu brand untuk langsung mengubah warna, font, kontak, background default, dan status logo kanan atas.
                </p>
              </div>
              <Badge variant="outline">{BRAND_PRESETS.length} brand</Badge>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {BRAND_PRESETS.map((preset) => {
                const isActive =
                  draft.shortName.toUpperCase() === preset.config.shortName.toUpperCase() &&
                  draft.institutionName.toLowerCase() ===
                    preset.config.institutionName.toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={saving}
                    onClick={() => handleSelectPreset(preset)}
                    className={cn(
                      'flex flex-col justify-between gap-2 rounded-xl border p-3 text-left transition-all',
                      isActive
                        ? 'border-ubsi-600 bg-ubsi-50/70 ring-2 ring-ubsi-600/40'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    )}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex min-w-0 items-center gap-2">
                          {preset.config.defaultLogoUrl ? (
                            <div
                              className={cn(
                                'flex h-7 flex-shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 px-1',
                                preset.config.defaultLogoLayout === 'wide'
                                  ? 'w-14 bg-white'
                                  : 'w-7 bg-slate-50'
                              )}
                            >
                              <img
                                src={preset.config.defaultLogoUrl}
                                alt={preset.label}
                                className="max-h-full max-w-full object-contain"
                              />
                            </div>
                          ) : null}
                          <span className="truncate text-xs font-bold text-slate-900">
                            {preset.label}
                          </span>
                        </div>
                        {isActive ? (
                          <span className="flex-shrink-0 rounded-full bg-ubsi-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            Aktif
                          </span>
                        ) : null}
                      </div>
                      <p className="line-clamp-2 text-[10.5px] leading-snug text-slate-500">
                        {preset.config.tagline}
                      </p>
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          {[
                            preset.config.primaryColor,
                            preset.config.accentColor,
                            preset.config.secondaryColor,
                          ].map((hex, i) => (
                            <span
                              key={i}
                              className="h-3.5 w-3.5 rounded-full border border-slate-300"
                              style={{ backgroundColor: hex }}
                              title={hex}
                            />
                          ))}
                        </div>
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[9.5px] font-semibold',
                            preset.config.hideRightHeaderLogo
                              ? 'bg-slate-100 text-slate-500'
                              : 'bg-emerald-50 text-emerald-700'
                          )}
                        >
                          {preset.config.hideRightHeaderLogo
                            ? 'Logo Kanan: OFF'
                            : 'Logo Kanan: ON'}
                        </span>
                      </div>
                      <div className="truncate text-[10px] text-slate-500">
                        IG: {preset.config.instagram} • WA: {preset.config.whatsapp}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <Separator />

          {/* AI Prompt -> JSON Brand Rebranding Section */}
          <div className="space-y-3 rounded-xl border border-ubsi-200 bg-ubsi-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-bold text-ubsi-800">
                <Sparkles className="h-4 w-4 text-ubsi-600" />
                Ubah Brand Otomatis via AI Prompt &amp; JSON
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-7 bg-white text-[11px]"
                onClick={handleResetToBsi}
                disabled={saving}
              >
                <RotateCcw className="h-3 w-3" />
                Reset ke BSI
              </Button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Default memakai identitas resmi <strong>Universitas BSI</strong>. Ingin memakai
              identitas organisasi/fakultas/brand lain? Salin prompt di bawah ke AI pilihan Anda,
              lalu tempel hasil JSON-nya agar seluruh Brand Management otomatis berubah.
            </p>

            {/* Step 1: Context + Copy Prompt */}
            <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
              <Label>1. Template Prompt Brand AI</Label>
              <Input
                value={brandContext}
                onChange={(e) => setBrandContext(e.target.value)}
                placeholder="Opsional: Contoh 'HIMA Sistem Informasi UBSI Surakarta, warna biru & emas, IG @himasi_solo'"
                className="text-xs"
              />
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-500">
                  Preview prompt ({generatedBrandPrompt.length} karakter)
                </span>
                <button
                  type="button"
                  onClick={() => setShowFullPrompt((v) => !v)}
                  className="text-[11px] font-semibold text-ubsi-700 hover:underline"
                >
                  {showFullPrompt ? 'Ringkas' : 'Lihat Penuh'}
                </button>
              </div>
              <pre
                className={cn(
                  'overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[10.5px] leading-relaxed text-slate-700',
                  showFullPrompt ? 'max-h-72' : 'max-h-24'
                )}
              >
                {generatedBrandPrompt}
              </pre>
              <Button size="sm" className="w-full" onClick={handleCopyBrandPrompt}>
                {promptCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Prompt Brand Tersalin!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Prompt Brand AI
                  </>
                )}
              </Button>
            </div>

            {/* Step 2: Paste & Apply Brand JSON */}
            <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5">
                  <FileJson className="h-3.5 w-3.5 text-ubsi-600" />
                  2. Paste JSON Brand dari AI
                </Label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handlePasteBrandJson}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                  >
                    <ClipboardPaste className="h-3 w-3" />
                    Paste
                  </button>
                  {brandJsonInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setBrandJsonInput('');
                        setJsonResult(null);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
              </div>

              <Textarea
                rows={4}
                value={brandJsonInput}
                onChange={(e) => {
                  setBrandJsonInput(e.target.value);
                  if (jsonResult) setJsonResult(null);
                }}
                placeholder={'Tempel output JSON Brand dari ChatGPT / Gemini / Claude di sini...\nContoh: { "institutionName": "...", "primaryColor": "#0B023E", "accentColor": "#DF0B2B" }'}
                className="min-h-[96px] font-mono text-[11px]"
              />

              <Button
                className="w-full"
                size="sm"
                disabled={!brandJsonInput.trim() || saving}
                onClick={handleApplyBrandJson}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Terapkan JSON &amp; Ubah Brand Otomatis
              </Button>

              {jsonResult && !jsonResult.ok ? (
                <div className="space-y-1 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-600" />
                    JSON Brand Tidak Valid
                  </div>
                  <ul className="list-disc space-y-0.5 pl-4 text-[11px]">
                    {jsonResult.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {jsonResult && jsonResult.ok ? (
                <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-600" />
                    Brand otomatis diperbarui ({jsonResult.appliedFields.length} field tersimpan)!
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    Field diperbarui: {jsonResult.appliedFields.join(', ')}.
                  </p>
                  {jsonResult.warnings.length > 0 ? (
                    <div className="flex items-start gap-1.5 rounded bg-amber-50 p-2 text-[11px] text-amber-800">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-amber-600" />
                      <span>{jsonResult.warnings.join(' ')}</span>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          <Separator />

          {/* Logo & Identity */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Logo & Lencana Resmi Header (PNG / SVG Transparan)
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    field: 'logoAssetId' as const,
                    title: `Logo Utama (${draft.shortName})`,
                    hint: defaultMainLogo.url
                      ? `Default: public${defaultMainLogo.url}`
                      : 'Kiri Header',
                    url: logoUrl,
                    staticDefaultUrl: defaultMainLogo.url,
                    isWideDefault: defaultMainLogo.layout === 'wide',
                    ref: logoInputRef,
                    fallback: (draft.shortName || 'UBSI').slice(0, 4).toUpperCase(),
                  },
                  {
                    field: 'accreditationLogoAssetId' as const,
                    title: 'Logo Kanan Atas',
                    hint: 'Default: public/kanan_atas.png',
                    url: accreditationLogoUrl,
                    staticDefaultUrl: null,
                    isWideDefault: false,
                    ref: accreditationInputRef,
                    fallback: 'kanan_atas.png',
                  },
                  {
                    field: 'taglineLogoAssetId' as const,
                    title: 'Logo Kanan 2 (Opsional)',
                    hint: 'Jika dipisah dari kanan_atas.png',
                    url: taglineLogoUrl,
                    staticDefaultUrl: null,
                    isWideDefault: false,
                    ref: taglineLogoInputRef,
                    fallback: 'Opsional',
                  },
                ]
              ).map((item) => {
                  const isRightPrimary = item.field === 'accreditationLogoAssetId';
                  const isHiddenDefault = isRightPrimary && Boolean(draft.hideRightHeaderLogo) && !item.url;
                  const canDelete = Boolean(draft[item.field]) || (isRightPrimary && !draft.hideRightHeaderLogo);

                  return (
                    <div
                      key={item.field}
                      className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {isHiddenDefault ? 'Dihapus (Kosong)' : item.hint}
                        </div>
                      </div>

                      {/* Backdrop adapts to white for wide dark-ink logos, or brand primary color */}
                      <div
                        className="flex h-16 w-full items-center justify-center overflow-hidden rounded-lg border border-slate-200/70 p-2"
                        style={{
                          backgroundColor: item.isWideDefault && !item.url
                            ? '#FFFFFF'
                            : draft.primaryColor || '#0B023E',
                        }}
                      >
                        {item.url ? (
                          <img
                            src={item.url}
                            alt={item.title}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : item.staticDefaultUrl ? (
                          <img
                            src={item.staticDefaultUrl}
                            alt={item.title}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : isHiddenDefault ? (
                          <span className="text-[11px] font-medium text-white/50">
                            Kosong (Dihapus)
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold tracking-wider text-white/70">
                            Default: {item.fallback}
                          </span>
                        )}
                      </div>

                      <input
                        ref={item.ref}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={handleUploadBrandAsset(item.field, item.ref)}
                      />
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 bg-white text-xs"
                          onClick={() => item.ref.current?.click()}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          {item.url ? 'Ganti' : 'Insert'}
                        </Button>
                        {isHiddenDefault ? (
                          <Button
                            variant="outline"
                            size="icon"
                            title="Kembalikan default kanan_atas.png"
                            className="h-8 w-8 bg-white text-ubsi-700 hover:bg-ubsi-50"
                            onClick={() => updateField('hideRightHeaderLogo', false)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        ) : canDelete ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            title={
                              isRightPrimary
                                ? 'Hapus logo kanan atas'
                                : 'Hapus logo'
                            }
                            className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() => {
                              if (isRightPrimary) {
                                setDraft((prev) => ({
                                  ...prev,
                                  accreditationLogoAssetId: null,
                                  hideRightHeaderLogo: true,
                                }));
                                setSavedNotice(false);
                              } else {
                                updateField(item.field, null);
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  );
              })}
            </div>
            <p className="text-[11px] text-slate-500">
              Disarankan format PNG/SVG transparan (warna putih untuk latar Visionary Navy). Disimpan lokal sebagai Blob di IndexedDB.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Nama Institusi</Label>
                <Input
                  value={draft.institutionName}
                  onChange={(e) => updateField('institutionName', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Singkatan</Label>
                <Input
                  value={draft.shortName}
                  maxLength={8}
                  onChange={(e) => updateField('shortName', e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Tagline Kampus</Label>
              <Input
                value={draft.tagline}
                onChange={(e) => updateField('tagline', e.target.value)}
              />
            </div>
          </div>

          <Separator />

          {/* Colors */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Palet Warna Resmi (UBSI Guideline 2026)
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {(
                [
                  { key: 'primaryColor', label: 'Primary — Visionary Navy (#0B023E)' },
                  { key: 'accentColor', label: 'Accent — Progressive Red (#DF0B2B)' },
                  { key: 'secondaryColor', label: 'Secondary — Dark Charcoal (#1A1A1A)' },
                ] as const
              ).map(({ key, label }) => (
                <div key={key} className="space-y-1.5">
                  <Label>{label}</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={draft[key]}
                      onChange={(e) => updateField(key, e.target.value)}
                      className="h-9 w-11 cursor-pointer rounded-md border border-slate-200 bg-white p-1"
                    />
                    <Input
                      value={draft[key]}
                      onChange={(e) => updateField(key, e.target.value)}
                      className="font-mono text-xs uppercase"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Brand Background Strategy (Built-in + User Upload) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Background Brand (Pilihan & Upload Sendiri)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Pilih background default global atau unggah desain background Anda sendiri (PNG/JPG/WebP).
                </p>
              </div>
              <div>
                <input
                  ref={bgUploadInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleUploadCustomBackground}
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={uploadingBg}
                  onClick={() => bgUploadInputRef.current?.click()}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {uploadingBg ? 'Mengunggah...' : 'Upload Background'}
                </Button>
              </div>
            </div>

            {/* Mode Option: Ikut Preset Template vs Default Brand */}
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <span className="text-xs font-medium text-slate-700">
                Background Default Aktif:{' '}
                <strong className="text-ubsi-700">
                  {selectedBrandBg ? selectedBrandBg.name : 'Otomatis Sesuai Template'}
                </strong>
              </span>
              {draft.defaultBackgroundId ? (
                <button
                  type="button"
                  onClick={() => updateField('defaultBackgroundId', null)}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-900"
                >
                  Pakai Default Template
                </button>
              ) : null}
            </div>

            {/* Built-in UBSI 2026 Backgrounds */}
            <div className="space-y-2">
              <Label>Pilihan Background Brand (Solid, Gradasi &amp; Gambar)</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {BUILTIN_BRAND_BACKGROUNDS.map((bg) => {
                  const selected = draft.defaultBackgroundId === bg.id;
                  const gradientCss =
                    bg.fillType === 'gradient'
                      ? {
                          backgroundImage: `linear-gradient(${bg.gradientAngle ?? 135}deg, ${bg.gradientFrom ?? '#0B023E'}, ${bg.gradientTo ?? '#DF0B2B'})`,
                        }
                      : undefined;
                  const patternCss =
                    bg.pattern === 'grid'
                      ? {
                          backgroundImage:
                            'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
                          backgroundSize: '12px 12px',
                        }
                      : bg.pattern === 'dots'
                        ? {
                            backgroundImage:
                              'radial-gradient(rgba(11,2,62,0.18) 1.5px, transparent 1.5px)',
                            backgroundSize: '10px 10px',
                          }
                        : bg.pattern === 'lines'
                          ? {
                              backgroundImage:
                                'repeating-linear-gradient(-45deg, rgba(255,255,255,0.1), rgba(255,255,255,0.1) 1px, transparent 1px, transparent 8px)',
                            }
                          : undefined;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => updateField('defaultBackgroundId', bg.id)}
                      className={cn(
                        'overflow-hidden rounded-lg border text-left transition-all',
                        selected
                          ? 'border-ubsi-600 ring-2 ring-ubsi-600/70'
                          : 'border-slate-200 hover:border-slate-300'
                      )}
                    >
                      <div
                        className="relative h-12 w-full overflow-hidden"
                        style={{ backgroundColor: bg.color ?? '#0B023E', ...gradientCss, ...patternCss }}
                      >
                        {bg.imageSrc ? (
                          <>
                            <img
                              src={bg.imageSrc}
                              alt=""
                              className="absolute inset-0 h-full w-full object-cover"
                            />
                            <div
                              className="absolute inset-0"
                              style={{
                                backgroundColor: bg.overlayColor ?? '#0B023E',
                                opacity: bg.overlayOpacity ?? 0.35,
                              }}
                            />
                          </>
                        ) : null}
                        {bg.pattern === 'corner-frame' ? (
                          <div className="absolute inset-1.5 border border-white/35" />
                        ) : null}
                        {selected ? (
                          <span className="absolute left-1.5 top-1.5 rounded bg-ubsiRed-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            Aktif
                          </span>
                        ) : null}
                      </div>
                      <div className="truncate bg-white px-2 py-1 text-[10.5px] font-medium text-slate-700">
                        {bg.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* User-Uploaded Brand Backgrounds */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>
                  Background Upload Anda ({(draft.customBackgrounds ?? []).length})
                </Label>
              </div>
              {(draft.customBackgrounds ?? []).length === 0 ? (
                <button
                  type="button"
                  onClick={() => bgUploadInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 py-5 text-xs font-medium text-slate-500 transition-colors hover:border-ubsi-600 hover:bg-ubsi-50/40 hover:text-ubsi-700"
                >
                  <Upload className="h-4 w-4" />
                  Klik untuk unggah gambar background sendiri (PNG / JPG / WebP)
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(draft.customBackgrounds ?? []).map((item) => (
                    <UploadedBgTile
                      key={item.id}
                      item={item}
                      selected={draft.defaultBackgroundId === item.id}
                      onSelect={() => updateField('defaultBackgroundId', item.id)}
                      onDelete={() => handleDeleteCustomBackground(item.id)}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Overlay Controls when an Uploaded Brand Background is selected */}
            {selectedBrandBg?.kind === 'uploaded' ? (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-ubsi-200 bg-ubsi-50/50 p-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-700">Warna Overlay</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={selectedBrandBg.overlayColor ?? '#0B023E'}
                      onChange={(e) =>
                        handleUpdateSelectedUploadedBg({ overlayColor: e.target.value })
                      }
                      className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
                    />
                    <span className="font-mono text-[11px] text-slate-600">
                      {selectedBrandBg.overlayColor ?? '#0B023E'}
                    </span>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-700">
                    Gelap Overlay ({Math.round((selectedBrandBg.overlayOpacity ?? 0.45) * 100)}%)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={85}
                    value={Math.round((selectedBrandBg.overlayOpacity ?? 0.45) * 100)}
                    onChange={(e) =>
                      handleUpdateSelectedUploadedBg({
                        overlayOpacity: Number(e.target.value) / 100,
                      })
                    }
                    className="w-full accent-ubsi-600"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-700">Warna Teks</span>
                  <Select
                    value={selectedBrandBg.textTone ?? 'auto'}
                    onChange={(e) =>
                      handleUpdateSelectedUploadedBg({
                        textTone: e.target.value as 'auto' | 'light' | 'dark',
                      })
                    }
                    className="h-8 text-xs"
                  >
                    <option value="auto">Otomatis</option>
                    <option value="light">Teks Terang</option>
                    <option value="dark">Teks Gelap</option>
                  </Select>
                </div>
              </div>
            ) : null}
          </div>

          <Separator />

          {/* Fonts */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Tipografi (Offline-Safe)</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Font Heading</Label>
                <Select
                  value={draft.fontHeading}
                  onChange={(e) => updateField('fontHeading', e.target.value)}
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Font Body</Label>
                <Select
                  value={draft.fontBody}
                  onChange={(e) => updateField('fontBody', e.target.value)}
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          <Separator />

          {/* Social & Footer Channels */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Kanal Resmi (Tampil di Footer Terkunci)
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Website</Label>
                <Input
                  value={draft.website}
                  placeholder="www.bsi.ac.id"
                  onChange={(e) => updateField('website', e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Instagram / Threads / TikTok</Label>
                <Input
                  value={draft.instagram}
                  placeholder="@bsi_surakarta"
                  onChange={(e) => {
                    updateField('instagram', e.target.value);
                    updateField('tiktok', e.target.value);
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label>WhatsApp</Label>
                <Input
                  value={draft.whatsapp}
                  placeholder="085799203851"
                  onChange={(e) => updateField('whatsapp', e.target.value)}
                />
              </div>
            </div>
          </div>
        </Card>

        {/* Live Brand Preview Column */}
        <div className="space-y-3 lg:col-span-5">
          <Card className="sticky top-6 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Live Preview Brand</h2>
              <Badge variant="outline">1080 × 1350</Badge>
            </div>
            <div className="flex justify-center overflow-x-auto rounded-xl bg-slate-100 p-3 sm:p-4">
              <div className="overflow-hidden rounded-lg shadow-md ring-1 ring-slate-900/10">
                <ScaledSlidePreview
                  template={previewTemplate}
                  slide={{
                    id: 'brand_preview',
                    layoutId: previewSlide.layoutId,
                    backgroundId: previewSlide.backgroundId ?? 'ubsi-primary',
                    values: previewSlide.values,
                  }}
                  slideIndex={0}
                  totalSlides={previewTemplate.initialSlides.length}
                  brand={draft}
                  displayWidth={280}
                  imageQuality="thumbnail"
                />
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Header (logo & nama kampus) serta footer (website, Instagram, TikTok, WhatsApp)
              otomatis diperbarui di semua slide dan tidak dapat dihapus dari editor.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
};
