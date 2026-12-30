import React from 'react';
import { RotateCcw, Stamp, Upload, Users, X } from 'lucide-react';
import {
  Button,
  Input,
  Label,
  Select,
  Separator,
} from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { importImageAsset } from '@/storage/assetManager';
import {
  AUDIENCE_PRESETS,
  type AudiencePresetDefinition,
} from '../core/presets';
import type {
  CertificateEventDetails,
  SignatoryConfig,
  TitleTypographyStyle,
} from '../types';

interface EventDetailsFormProps {
  eventDetails: CertificateEventDetails;
  onChange: (patch: Partial<CertificateEventDetails>) => void;
  onApplyPreset: (preset: AudiencePresetDefinition) => void;
}

export const EventDetailsForm: React.FC<EventDetailsFormProps> = ({
  eventDetails,
  onChange,
  onApplyPreset,
}) => {
  const updateSignatory = (
    idx: 0 | 1,
    patch: Partial<SignatoryConfig>
  ) => {
    const next: [SignatoryConfig, SignatoryConfig] = [
      { ...eventDetails.signatories[0] },
      { ...eventDetails.signatories[1] },
    ];
    next[idx] = { ...next[idx], ...patch };
    onChange({ signatories: next });
  };

  const handleUploadSignatoryImage = async (
    idx: 0 | 1,
    kind: 'signature' | 'stamp',
    file: File | undefined
  ) => {
    if (!file) return;
    try {
      const record = await importImageAsset(file);
      if (kind === 'signature') {
        updateSignatory(idx, { signatureAssetId: record.id });
      } else {
        updateSignatory(idx, { stampAssetId: record.id });
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Quick Audience Presets */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-1.5 text-slate-800">
            <Users className="h-3.5 w-3.5 text-ubsi-600" />
            Preset Kategori Penerima
          </Label>
          <span className="text-[11px] text-slate-500">Semua teks bebas diedit</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {AUDIENCE_PRESETS.map((preset) => {
            const active = eventDetails.audiencePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset)}
                className={cn(
                  'flex flex-col items-start rounded-lg border px-3 py-2 text-left transition-colors',
                  active
                    ? 'border-ubsi-600 bg-ubsi-50/70 text-ubsi-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                <span className="text-xs font-semibold">{preset.label}</span>
                <span className="mt-0.5 line-clamp-1 text-[10px] text-slate-500">
                  {preset.shortDesc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      {/* Heading & Intro */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="cert-title">Judul Sertifikat / Piagam</Label>
            <Input
              id="cert-title"
              value={eventDetails.certificateTitle}
              onChange={(e) => onChange({ certificateTitle: e.target.value })}
              placeholder="Piagam Penghargaan / Sertifikat"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cert-title-style">Gaya Judul</Label>
            <Select
              id="cert-title-style"
              value={eventDetails.titleStyle}
              onChange={(e) =>
                onChange({ titleStyle: e.target.value as TitleTypographyStyle })
              }
            >
              <option value="script">Kaligrafi</option>
              <option value="serif">Klasik Serif</option>
              <option value="sans">Modern Tegas</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="cert-intro">Kalimat Pengantar</Label>
            <Input
              id="cert-intro"
              value={eventDetails.introText}
              onChange={(e) => onChange({ introText: e.target.value })}
              placeholder="Dengan Bangga Diberikan Kepada:"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="cert-num">Nomor Sertifikat (Opsional)</Label>
            <Input
              id="cert-num"
              value={eventDetails.certificateNumberPrefix}
              onChange={(e) =>
                onChange({ certificateNumberPrefix: e.target.value })
              }
              placeholder="Contoh: 001/WS-UBSI/XI/2026"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={eventDetails.showAffiliation}
            onChange={(e) => onChange({ showAffiliation: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-ubsi-600 focus:ring-ubsi-600"
          />
          <span>
            Tampilkan baris <strong>Instansi / Sekolah / Prodi</strong> tepat di
            bawah nama penerima
          </span>
        </label>
      </div>

      <Separator />

      {/* Activity Details */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <Label htmlFor="role-prefix">Kata Penghubung Peran</Label>
            <Input
              id="role-prefix"
              value={eventDetails.rolePrefix}
              onChange={(e) => onChange({ rolePrefix: e.target.value })}
              placeholder="Sebagai"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="default-role">Peran Default</Label>
            <Input
              id="default-role"
              value={eventDetails.defaultRole}
              onChange={(e) => onChange({ defaultRole: e.target.value })}
              placeholder="PESERTA / PEMATERI"
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="activity-headline">Jenis & Nama Kegiatan Utama</Label>
          <Input
            id="activity-headline"
            value={eventDetails.activityHeadline}
            onChange={(e) => onChange({ activityHeadline: e.target.value })}
            placeholder="WORKSHOP DIGITAL KREATIF"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="event-theme">Tema / Topik Kegiatan (Opsional)</Label>
          <Input
            id="event-theme"
            value={eventDetails.eventTheme}
            onChange={(e) => onChange({ eventTheme: e.target.value })}
            placeholder="“Public Speaking: Speak with Confidence...”"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="event-date">Hari & Tanggal</Label>
            <Input
              id="event-date"
              value={eventDetails.eventDate}
              onChange={(e) => onChange({ eventDate: e.target.value })}
              placeholder="Selasa 03 November 2026"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="event-location">Lokasi Kegiatan</Label>
            <Input
              id="event-location"
              value={eventDetails.eventLocation}
              onChange={(e) => onChange({ eventLocation: e.target.value })}
              placeholder="di SMK Negeri 5 Surakarta"
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="extra-note">
            Keterangan Tambahan / Jam Pelajaran (Opsional)
          </Label>
          <Input
            id="extra-note"
            value={eventDetails.extraNote}
            onChange={(e) => onChange({ extraNote: e.target.value })}
            placeholder="Contoh: Setara dengan 32 Jam Pelajaran (JP)"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="org-1">Penyelenggara (Baris 1)</Label>
            <Input
              id="org-1"
              value={eventDetails.organizerLine1}
              onChange={(e) => onChange({ organizerLine1: e.target.value })}
              placeholder="Universitas Bina Sarana Informatika"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="org-2">Unit / Cabang (Baris 2)</Label>
            <Input
              id="org-2"
              value={eventDetails.organizerLine2}
              onChange={(e) => onChange({ organizerLine2: e.target.value })}
              placeholder="Kampus Surakarta"
            />
          </div>
        </div>
      </div>

      <Separator />

      {/* Signatories & Wet Stamp */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-slate-800">Penandatangan & Stempel</Label>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
            {([1, 2] as const).map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => onChange({ signatoryCount: count })}
                className={cn(
                  'rounded-md px-2.5 py-1 font-semibold transition-colors',
                  eventDetails.signatoryCount === count
                    ? 'bg-white text-ubsi-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {count} Pejabat
              </button>
            ))}
          </div>
        </div>

        {([0, 1] as const)
          .slice(0, eventDetails.signatoryCount)
          .map((sigIndex) => {
            const sig = eventDetails.signatories[sigIndex];
            const hasSig = Boolean(
              sig.signatureAssetId || sig.defaultSignatureUrl
            );
            const hasStamp = Boolean(sig.stampAssetId || sig.defaultStampUrl);

            return (
              <div
                key={sig.id}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
              >
                <div className="text-xs font-semibold text-slate-700">
                  {eventDetails.signatoryCount === 1
                    ? 'Pejabat Penandatangan'
                    : sigIndex === 0
                      ? 'Penandatangan Kiri'
                      : 'Penandatangan Kanan'}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Jabatan</Label>
                    <Input
                      value={sig.roleTitle}
                      onChange={(e) =>
                        updateSignatory(sigIndex, { roleTitle: e.target.value })
                      }
                      placeholder="Kepala Kampus UBSI Surakarta"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Nama Lengkap & Gelar</Label>
                    <Input
                      value={sig.personName}
                      onChange={(e) =>
                        updateSignatory(sigIndex, { personName: e.target.value })
                      }
                      placeholder="Ahmad Fauzi, M. Kom"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label>NIP / NIDN / Keterangan Pejabat (Opsional)</Label>
                  <Input
                    value={sig.personSubtext ?? ''}
                    onChange={(e) =>
                      updateSignatory(sigIndex, {
                        personSubtext: e.target.value,
                      })
                    }
                    placeholder="Kosongkan jika tidak ditampilkan"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {/* Upload Signature PNG */}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5 text-ubsi-600" />
                    <span>{hasSig ? 'Ganti TTD PNG' : 'Unggah TTD PNG'}</span>
                    <input
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadSignatoryImage(
                          sigIndex,
                          'signature',
                          e.target.files?.[0]
                        );
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>

                  {hasSig ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() =>
                        updateSignatory(sigIndex, {
                          signatureAssetId: null,
                          defaultSignatureUrl: null,
                        })
                      }
                    >
                      <X className="h-3.5 w-3.5" />
                      Hapus TTD
                    </Button>
                  ) : null}

                  {/* Upload Stamp PNG */}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Stamp className="h-3.5 w-3.5 text-ubsi-600" />
                    <span>
                      {hasStamp ? 'Ganti Stempel PNG' : 'Unggah Stempel PNG'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadSignatoryImage(
                          sigIndex,
                          'stamp',
                          e.target.files?.[0]
                        );
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>

                  {hasStamp ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() =>
                        updateSignatory(sigIndex, {
                          stampAssetId: null,
                          defaultStampUrl: null,
                        })
                      }
                    >
                      <X className="h-3.5 w-3.5" />
                      Hapus Stempel
                    </Button>
                  ) : null}

                  {sigIndex === 0 && (!hasSig || !hasStamp) ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-slate-600"
                      onClick={() =>
                        updateSignatory(0, {
                          signatureAssetId: null,
                          defaultSignatureUrl:
                            '/certificate-assets/signature-default.png',
                          stampAssetId: null,
                          defaultStampUrl: '/certificate-assets/stamp-ubsi.png',
                        })
                      }
                    >
                      <RotateCcw className="h-3 w-3" />
                      Pulihkan Contoh
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
};
