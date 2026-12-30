import React, { useMemo } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  Label,
  Select,
  Separator,
  Textarea,
} from '@/components/ui/primitives';
import { cn, generateId } from '@/lib/utils';
import { buildBatchPdfFilenames } from '../core/filenameFormatter';
import type { SpreadsheetParseResult } from '../core/spreadsheetParser';
import type { CertificateParticipant, FilenamePattern } from '../types';

interface ParticipantPastePanelProps {
  rawSpreadsheetText: string;
  skipFirstRowAsHeader: 'auto' | 'yes' | 'no';
  parseInfo: SpreadsheetParseResult;
  participants: CertificateParticipant[];
  selectedIndex: number;
  filenamePattern: FilenamePattern;
  affiliationLabel: string;
  onRawTextChange: (nextText: string) => void;
  onSkipHeaderChange: (mode: 'auto' | 'yes' | 'no') => void;
  onSelectParticipant: (index: number) => void;
  onUpdateParticipant: (
    index: number,
    patch: Partial<CertificateParticipant>
  ) => void;
  onAddManualParticipant: () => void;
  onRemoveParticipant: (index: number) => void;
  onClearAll: () => void;
  onLoadSampleData: () => void;
}

const DELIMITER_LABEL: Record<
  SpreadsheetParseResult['detectedDelimiter'],
  string
> = {
  tab: 'Tab Spreadsheet (Excel / Sheets)',
  semicolon: 'Titik Koma (;)',
  pipe: 'Pemisah (|)',
  comma: 'CSV Koma (,)',
  'single-column': '1 Kolom Nama',
};

export const ParticipantPastePanel: React.FC<ParticipantPastePanelProps> = ({
  rawSpreadsheetText,
  skipFirstRowAsHeader,
  parseInfo,
  participants,
  selectedIndex,
  filenamePattern,
  affiliationLabel,
  onRawTextChange,
  onSkipHeaderChange,
  onSelectParticipant,
  onUpdateParticipant,
  onAddManualParticipant,
  onRemoveParticipant,
  onClearAll,
  onLoadSampleData,
}) => {
  const previewFilenames = useMemo(
    () => buildBatchPdfFilenames(participants, filenamePattern),
    [participants, filenamePattern]
  );

  const handleImportCsvFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      onRawTextChange(text);
    } catch {
      alert('Gagal membaca file CSV/TSV.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Spreadsheet Paste Area */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label
            htmlFor="spreadsheet-paste"
            className="flex items-center gap-1.5 text-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Paste dari Excel / Google Sheets
          </Label>

          <div className="flex items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
              <Upload className="h-3 w-3 text-ubsi-600" />
              <span>Impor CSV/TSV</span>
              <input
                type="file"
                accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                className="hidden"
                onChange={(e) => {
                  handleImportCsvFile(e.target.files?.[0]);
                  e.currentTarget.value = '';
                }}
              />
            </label>

            <Button
              variant="secondary"
              size="sm"
              className="h-7 px-2.5 text-[11px]"
              onClick={onLoadSampleData}
            >
              <Sparkles className="h-3 w-3 text-ubsi-600" />
              Data Contoh
            </Button>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500">
          Blok kolom di Excel / Google Sheets lalu tekan{' '}
          <kbd className="rounded border border-slate-300 bg-slate-100 px-1 py-0.5 font-mono text-[10px]">
            Ctrl+V
          </kbd>
          . Mendukung 1–4 kolom:{' '}
          <strong>Nama | {affiliationLabel} | Peran | No. Sertifikat</strong>{' '}
          (kolom nomor urut & header otomatis dikenali).
        </p>

        <Textarea
          id="spreadsheet-paste"
          rows={5}
          value={rawSpreadsheetText}
          onChange={(e) => onRawTextChange(e.target.value)}
          placeholder={
            'Nama Lengkap\tInstansi / Asal Sekolah\tPeran (Opsional)\nAlroy Theola Ardanta\tSMK Negeri 5 Surakarta\tPESERTA\nNovita Dwi Saputri\tSMK Negeri 5 Surakarta\tPESERTA'
          }
          className="font-mono text-xs leading-relaxed"
        />

        {/* Parse Status Badges & Header Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={participants.length > 0 ? 'success' : 'secondary'}>
              {participants.length} Peserta
            </Badge>
            {rawSpreadsheetText.trim() ? (
              <Badge variant="outline">
                {DELIMITER_LABEL[parseInfo.detectedDelimiter]}
              </Badge>
            ) : null}
            {parseInfo.headerSkipped ? (
              <Badge variant="default">Header Dilewati</Badge>
            ) : null}
            {parseInfo.leadingNumberColumnStripped ? (
              <Badge variant="outline">Kolom No. Diabaikan</Badge>
            ) : null}
            {parseInfo.duplicateNameCount > 0 ? (
              <Badge variant="warning">
                {parseInfo.duplicateNameCount} Nama Kembar (Auto-Dedup Aktif)
              </Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <Select
              aria-label="Perlakuan baris pertama"
              value={skipFirstRowAsHeader}
              onChange={(e) =>
                onSkipHeaderChange(e.target.value as 'auto' | 'yes' | 'no')
              }
              className="h-7 w-auto px-2 py-0.5 text-[11px]"
            >
              <option value="auto">Header: Otomatis</option>
              <option value="yes">Lewati Baris ke-1</option>
              <option value="no">Baris ke-1 = Peserta</option>
            </Select>

            {participants.length > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[11px] text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={onClearAll}
              >
                Kosongkan
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <Separator />

      {/* Interactive Participant List + Live Filename Verification */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-slate-800">
            Daftar Sertifikat & Preview Nama File PDF
          </Label>
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={onAddManualParticipant}
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Baris
          </Button>
        </div>

        {participants.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
            Tempel daftar nama dari spreadsheet di kotak atas atau klik{' '}
            <strong>Tambah Baris</strong> untuk mulai membuat sertifikat.
          </div>
        ) : (
          <div className="max-h-[370px] space-y-2 overflow-y-auto pr-1">
            {participants.map((p, idx) => {
              const active = idx === selectedIndex;
              const pdfName = previewFilenames[idx] ?? `${p.name}.pdf`;

              return (
                <div
                  key={p.id || generateId('row')}
                  onClick={() => onSelectParticipant(idx)}
                  className={cn(
                    'cursor-pointer rounded-xl border p-2.5 transition-colors',
                    active
                      ? 'border-ubsi-600 bg-ubsi-50/60 ring-1 ring-ubsi-600/15'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  )}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex h-5 min-w-[22px] items-center justify-center rounded px-1.5 text-[10px] font-bold',
                          active
                            ? 'bg-ubsi-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        )}
                      >
                        {idx + 1}
                      </span>
                      <span
                        className=" flex min-w-0 items-center gap-1 truncate text-[11px] font-medium text-emerald-700"
                        title={pdfName}
                      >
                        <FileText className="h-3 w-3 flex-shrink-0" />
                        <span className="truncate">{pdfName}</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label={`Hapus ${p.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveParticipant(idx);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-12">
                    <Input
                      value={p.name}
                      onChange={(e) =>
                        onUpdateParticipant(idx, { name: e.target.value })
                      }
                      placeholder="Nama Lengkap & Gelar"
                      className="h-8 text-xs font-semibold sm:col-span-5"
                    />
                    <Input
                      value={p.affiliation}
                      onChange={(e) =>
                        onUpdateParticipant(idx, {
                          affiliation: e.target.value,
                        })
                      }
                      placeholder={`${affiliationLabel} (Opsional)`}
                      className="h-8 text-xs sm:col-span-5"
                    />
                    <Input
                      value={p.role ?? ''}
                      onChange={(e) =>
                        onUpdateParticipant(idx, { role: e.target.value })
                      }
                      placeholder="Peran"
                      title="Kosongkan untuk memakai Peran Default kegiatan"
                      className="h-8 text-xs sm:col-span-2"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
