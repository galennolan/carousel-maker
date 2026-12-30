import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileArchive,
  FileSpreadsheet,
  LayoutTemplate,
  Loader2,
  Printer,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Badge,
  Button,
  Modal,
  Select,
} from '@/components/ui/primitives';
import { cn, generateId } from '@/lib/utils';
import type { BrandConfig } from '@/types/studio';
import { buildBatchPdfFilenames } from '../core/filenameFormatter';
import {
  AUDIENCE_PRESETS,
  createDefaultEventDetails,
  type AudiencePresetDefinition,
} from '../core/presets';
import {
  parseSpreadsheetParticipants,
  type SpreadsheetParseResult,
} from '../core/spreadsheetParser';
import {
  exportBulkCertificatesZip,
  exportMergedPrintPdf,
  exportSingleCertificatePdf,
  type CertificateExportProgress,
} from '../export/certificatePdfExporter';
import type {
  CertificateDraftState,
  CertificateEventDetails,
  CertificateParticipant,
  CertificateTemplateId,
  FilenamePattern,
  PdfQualityPreset,
} from '../types';
import { EventDetailsForm } from './EventDetailsForm';
import { ParticipantPastePanel } from './ParticipantPastePanel';
import { ScaledCertificatePreview } from './ScaledCertificatePreview';
import { TemplateSelector } from './TemplateSelector';

const STORAGE_DRAFT_KEY = 'ccs_certificate_draft_v1';

type LeftStepTab = 'event' | 'template' | 'participants';

interface CertificateDashboardProps {
  brand: BrandConfig;
  onBackDashboard?: () => void;
}

function createInitialDraft(): CertificateDraftState {
  const defaultSample = AUDIENCE_PRESETS[0].sampleRawPaste;
  const parsed = parseSpreadsheetParticipants(defaultSample, 'auto');
  return {
    version: 1,
    templateId: 'piagam-ubsi-resmi',
    eventDetails: createDefaultEventDetails(),
    rawSpreadsheetText: defaultSample,
    skipFirstRowAsHeader: 'auto',
    participants: parsed.participants,
    filenamePattern: 'name',
    pdfQuality: 'standard',
    updatedAt: Date.now(),
  };
}

function loadSavedDraft(): CertificateDraftState {
  try {
    const raw = window.localStorage.getItem(STORAGE_DRAFT_KEY);
    if (!raw) return createInitialDraft();
    const parsed = JSON.parse(raw) as Partial<CertificateDraftState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.eventDetails) {
      return createInitialDraft();
    }
    const defaults = createInitialDraft();
    return {
      ...defaults,
      ...parsed,
      eventDetails: {
        ...defaults.eventDetails,
        ...parsed.eventDetails,
      },
      participants: Array.isArray(parsed.participants)
        ? parsed.participants
        : defaults.participants,
    };
  } catch {
    return createInitialDraft();
  }
}

export const CertificateDashboard: React.FC<CertificateDashboardProps> = ({
  brand,
  onBackDashboard,
}) => {
  const [draft, setDraft] = useState<CertificateDraftState>(() =>
    loadSavedDraft()
  );
  const [activeTab, setActiveTab] = useState<LeftStepTab>('event');
  const [mobilePane, setMobilePane] = useState<'form' | 'preview'>('form');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [exportProgress, setExportProgress] =
    useState<CertificateExportProgress | null>(null);
  const [isExportingSingle, setIsExportingSingle] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const showNotice = useCallback((msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => {
      setStatusToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }, []);

  // Persist draft automatically to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage quota errors
    }
  }, [draft]);

  const parseInfo: SpreadsheetParseResult = useMemo(
    () =>
      parseSpreadsheetParticipants(
        draft.rawSpreadsheetText,
        draft.skipFirstRowAsHeader
      ),
    [draft.rawSpreadsheetText, draft.skipFirstRowAsHeader]
  );

  const safeIndex =
    draft.participants.length === 0
      ? 0
      : Math.min(selectedIndex, draft.participants.length - 1);

  const activeParticipant: CertificateParticipant = draft.participants[
    safeIndex
  ] ?? {
    id: 'preview-placeholder',
    index: 1,
    name: 'Alroy Theola Ardanta',
    affiliation: 'SMK Negeri 5 Surakarta',
  };

  const batchFilenames = useMemo(
    () => buildBatchPdfFilenames(draft.participants, draft.filenamePattern),
    [draft.participants, draft.filenamePattern]
  );

  const activeFilename =
    batchFilenames[safeIndex] ?? `${activeParticipant.name}.pdf`;

  const handlePatchEventDetails = useCallback(
    (patch: Partial<CertificateEventDetails>) => {
      setDraft((prev) => ({
        ...prev,
        eventDetails: { ...prev.eventDetails, ...patch },
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const handleApplyPreset = useCallback(
    (preset: AudiencePresetDefinition) => {
      setDraft((prev) => {
        // Also replace sample spreadsheet if user hasn't customized away from built-in presets
        const isUsingBuiltInSample = AUDIENCE_PRESETS.some(
          (p) => p.sampleRawPaste.trim() === prev.rawSpreadsheetText.trim()
        );
        const nextRaw = isUsingBuiltInSample
          ? preset.sampleRawPaste
          : prev.rawSpreadsheetText;
        const nextParticipants = isUsingBuiltInSample
          ? parseSpreadsheetParticipants(nextRaw, prev.skipFirstRowAsHeader)
              .participants
          : prev.participants;

        return {
          ...prev,
          templateId: preset.recommendedTemplate,
          eventDetails: {
            ...prev.eventDetails,
            ...preset.eventPatch,
          },
          rawSpreadsheetText: nextRaw,
          participants: nextParticipants,
          updatedAt: Date.now(),
        };
      });
      setSelectedIndex(0);
      showNotice(`Preset "${preset.label}" diterapkan.`);
    },
    [showNotice]
  );

  const handleRawSpreadsheetChange = useCallback((nextText: string) => {
    setDraft((prev) => {
      const parsed = parseSpreadsheetParticipants(
        nextText,
        prev.skipFirstRowAsHeader
      );
      return {
        ...prev,
        rawSpreadsheetText: nextText,
        participants: parsed.participants,
        updatedAt: Date.now(),
      };
    });
    setSelectedIndex(0);
  }, []);

  const handleSkipHeaderChange = useCallback(
    (mode: 'auto' | 'yes' | 'no') => {
      setDraft((prev) => {
        const parsed = parseSpreadsheetParticipants(
          prev.rawSpreadsheetText,
          mode
        );
        return {
          ...prev,
          skipFirstRowAsHeader: mode,
          participants: parsed.participants,
          updatedAt: Date.now(),
        };
      });
      setSelectedIndex(0);
    },
    []
  );

  const handleUpdateParticipant = useCallback(
    (index: number, patch: Partial<CertificateParticipant>) => {
      setDraft((prev) => {
        const next = prev.participants.map((item, idx) =>
          idx === index ? { ...item, ...patch } : item
        );
        return { ...prev, participants: next, updatedAt: Date.now() };
      });
    },
    []
  );

  const handleAddManualParticipant = useCallback(() => {
    setDraft((prev) => {
      const nextItem: CertificateParticipant = {
        id: generateId('cert_p'),
        index: prev.participants.length + 1,
        name: `Peserta Baru ${prev.participants.length + 1}`,
        affiliation: '',
      };
      const nextList = [...prev.participants, nextItem];
      setSelectedIndex(nextList.length - 1);
      return { ...prev, participants: nextList, updatedAt: Date.now() };
    });
  }, []);

  const handleRemoveParticipant = useCallback((index: number) => {
    setDraft((prev) => {
      const nextList = prev.participants
        .filter((_, idx) => idx !== index)
        .map((item, idx) => ({ ...item, index: idx + 1 }));
      return { ...prev, participants: nextList, updatedAt: Date.now() };
    });
  }, []);

  const handleClearAllParticipants = useCallback(() => {
    setDraft((prev) => ({
      ...prev,
      rawSpreadsheetText: '',
      participants: [],
      updatedAt: Date.now(),
    }));
    setSelectedIndex(0);
  }, []);

  const handleLoadSampleParticipants = useCallback(() => {
    const activePreset =
      AUDIENCE_PRESETS.find(
        (p) => p.id === draft.eventDetails.audiencePreset
      ) ?? AUDIENCE_PRESETS[0];
    handleRawSpreadsheetChange(activePreset.sampleRawPaste);
    showNotice('Contoh data peserta dimuat.');
  }, [draft.eventDetails.audiencePreset, handleRawSpreadsheetChange, showNotice]);

  const handleResetAllDraft = () => {
    if (
      !window.confirm(
        'Reset seluruh pengaturan sertifikat dan daftar peserta ke contoh awal?'
      )
    ) {
      return;
    }
    setDraft(createInitialDraft());
    setSelectedIndex(0);
    showNotice('Draft sertifikat direset ke pengaturan awal.');
  };

  // --- EXPORT HANDLERS ---

  const handleExportSinglePdf = async () => {
    const listToUse =
      draft.participants.length > 0 ? draft.participants : [activeParticipant];
    const idxToUse = draft.participants.length > 0 ? safeIndex : 0;

    setIsExportingSingle(true);
    try {
      const filename = await exportSingleCertificatePdf({
        templateId: draft.templateId,
        eventDetails: draft.eventDetails,
        participants: listToUse,
        targetIndex: idxToUse,
        brand,
        filenamePattern: draft.filenamePattern,
        quality: draft.pdfQuality,
      });
      showNotice(`Berhasil mengunduh "${filename}"`);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengekspor PDF.');
    } finally {
      setIsExportingSingle(false);
    }
  };

  const handleExportBulkZip = async () => {
    if (draft.participants.length === 0) {
      setActiveTab('participants');
      alert(
        'Daftar peserta masih kosong. Silakan paste daftar peserta terlebih dahulu.'
      );
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const { zipFilename, count } = await exportBulkCertificatesZip({
        templateId: draft.templateId,
        eventDetails: draft.eventDetails,
        participants: draft.participants,
        brand,
        filenamePattern: draft.filenamePattern,
        quality: draft.pdfQuality,
        signal: controller.signal,
        onProgress: setExportProgress,
      });
      showNotice(`${count} PDF berhasil di-rename & dikemas ke ${zipFilename}`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        showNotice('Bulk export dibatalkan.');
      } else {
        alert(
          err instanceof Error ? err.message : 'Gagal melakukan bulk export ZIP.'
        );
      }
    } finally {
      abortControllerRef.current = null;
      setExportProgress(null);
    }
  };

  const handleExportMergedPrint = async () => {
    if (draft.participants.length === 0) {
      setActiveTab('participants');
      alert('Daftar peserta masih kosong.');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const filename = await exportMergedPrintPdf({
        templateId: draft.templateId,
        eventDetails: draft.eventDetails,
        participants: draft.participants,
        brand,
        quality: draft.pdfQuality,
        signal: controller.signal,
        onProgress: setExportProgress,
      });
      showNotice(`PDF gabungan siap cetak diunduh: ${filename}`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        showNotice('Export PDF gabungan dibatalkan.');
      } else {
        alert(
          err instanceof Error
            ? err.message
            : 'Gagal membuat PDF gabungan cetak.'
        );
      }
    } finally {
      abortControllerRef.current = null;
      setExportProgress(null);
    }
  };

  const stepTabs: Array<{
    id: LeftStepTab;
    stepNum: string;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'event',
      stepNum: '1',
      label: 'Kegiatan',
      icon: <SlidersHorizontal className="h-3.5 w-3.5" />,
    },
    {
      id: 'template',
      stepNum: '2',
      label: 'Template',
      icon: <LayoutTemplate className="h-3.5 w-3.5" />,
    },
    {
      id: 'participants',
      stepNum: '3',
      label: `Peserta (${draft.participants.length})`,
      icon: <FileSpreadsheet className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-100">
      {/* Top Workspace Header */}
      <header className="flex h-14 flex-shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
        <div className="flex min-w-0 items-center gap-3">
          {onBackDashboard ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onBackDashboard}
              className="gap-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
            </Button>
          ) : null}

          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-ubsi-600 text-white">
              <Award className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-bold text-slate-900">
                  Pembuat Sertifikat Otomatis
                </h1>
                <Badge variant="default" className="hidden md:inline-flex">
                  A4 {draft.eventDetails.orientation === 'landscape' ? 'Landscape' : 'Portrait'}
                </Badge>
              </div>
              <p className="hidden truncate text-[11px] text-slate-500 sm:block">
                Bulk PDF Auto-Rename sesuai nama peserta — 100% lokal tanpa Canva
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleResetAllDraft}
            title="Reset ke contoh awal"
            className="hidden text-xs text-slate-600 md:inline-flex"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>

          <Button
            variant="default"
            size="sm"
            disabled={draft.participants.length === 0 || Boolean(exportProgress)}
            onClick={handleExportBulkZip}
            className="gap-1.5"
          >
            <FileArchive className="h-3.5 w-3.5" />
            <span>
              Unduh {draft.participants.length} PDF (.ZIP)
            </span>
          </Button>
        </div>
      </header>

      {/* Mobile Form / Preview Switcher */}
      <div className="grid grid-cols-2 border-b border-slate-200 bg-white p-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane('form')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold',
            mobilePane === 'form'
              ? 'bg-ubsi-50 text-ubsi-700'
              : 'text-slate-600'
          )}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Pengaturan & Peserta
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold',
            mobilePane === 'preview'
              ? 'bg-ubsi-50 text-ubsi-700'
              : 'text-slate-600'
          )}
        >
          <Eye className="h-3.5 w-3.5" />
          Live Preview & Export
        </button>
      </div>

      {/* Main 2-Panel Split Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANEL: 3-Step Input Workflow */}
        <aside
          className={cn(
            'flex w-full flex-shrink-0 flex-col border-r border-slate-200 bg-white lg:flex lg:w-[450px] xl:w-[490px]',
            mobilePane === 'form' ? 'flex' : 'hidden'
          )}
        >
          {/* Step Tabs */}
          <div className="grid grid-cols-3 gap-1 border-b border-slate-200 bg-slate-50/80 p-2">
            {stepTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors',
                    active
                      ? 'bg-white text-ubsi-700 shadow-sm ring-1 ring-slate-200'
                      : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold',
                      active
                        ? 'bg-ubsi-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    )}
                  >
                    {tab.stepNum}
                  </span>
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Step Body */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {activeTab === 'event' ? (
              <EventDetailsForm
                eventDetails={draft.eventDetails}
                onChange={handlePatchEventDetails}
                onApplyPreset={handleApplyPreset}
              />
            ) : null}

            {activeTab === 'template' ? (
              <TemplateSelector
                templateId={draft.templateId}
                eventDetails={draft.eventDetails}
                onSelectTemplate={(id) =>
                  setDraft((prev) => ({
                    ...prev,
                    templateId: id,
                    updatedAt: Date.now(),
                  }))
                }
                onChangeDetails={handlePatchEventDetails}
              />
            ) : null}

            {activeTab === 'participants' ? (
              <ParticipantPastePanel
                rawSpreadsheetText={draft.rawSpreadsheetText}
                skipFirstRowAsHeader={draft.skipFirstRowAsHeader}
                parseInfo={parseInfo}
                participants={draft.participants}
                selectedIndex={safeIndex}
                filenamePattern={draft.filenamePattern}
                affiliationLabel={draft.eventDetails.affiliationLabel}
                onRawTextChange={handleRawSpreadsheetChange}
                onSkipHeaderChange={handleSkipHeaderChange}
                onSelectParticipant={setSelectedIndex}
                onUpdateParticipant={handleUpdateParticipant}
                onAddManualParticipant={handleAddManualParticipant}
                onRemoveParticipant={handleRemoveParticipant}
                onClearAll={handleClearAllParticipants}
                onLoadSampleData={handleLoadSampleParticipants}
              />
            ) : null}
          </div>

          {/* Bottom Step Navigation Footer */}
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5">
            {activeTab !== 'event' ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setActiveTab(activeTab === 'participants' ? 'template' : 'event')
                }
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Sebelumnya
              </Button>
            ) : (
              <span className="text-[11px] text-slate-500">
                Langkah 1 dari 3
              </span>
            )}

            {activeTab !== 'participants' ? (
              <Button
                variant="default"
                size="sm"
                onClick={() =>
                  setActiveTab(activeTab === 'event' ? 'template' : 'participants')
                }
              >
                Lanjut:{' '}
                {activeTab === 'event' ? 'Pilih Template' : 'Paste Peserta'}
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                variant="default"
                size="sm"
                disabled={draft.participants.length === 0}
                onClick={handleExportBulkZip}
              >
                <FileArchive className="h-3.5 w-3.5" />
                Export {draft.participants.length} PDF
              </Button>
            )}
          </div>
        </aside>

        {/* RIGHT PANEL: Live WYSIWYG A4 Canvas Preview & Export Controls */}
        <main
          className={cn(
            'flex min-w-0 flex-1 flex-col overflow-hidden bg-slate-100 lg:flex',
            mobilePane === 'preview' ? 'flex' : 'hidden'
          )}
        >
          {/* Participant Preview Navigator Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-4 py-2">
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon"
                disabled={safeIndex <= 0}
                onClick={() => setSelectedIndex((i) => Math.max(0, i - 1))}
                aria-label="Peserta sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>

              {draft.participants.length > 0 ? (
                <Select
                  aria-label="Pilih peserta untuk preview"
                  value={safeIndex}
                  onChange={(e) => setSelectedIndex(Number(e.target.value))}
                  className="h-8 max-w-[260px] text-xs font-semibold sm:max-w-[320px]"
                >
                  {draft.participants.map((p, idx) => (
                    <option key={p.id} value={idx}>
                      {idx + 1} / {draft.participants.length} — {p.name}
                      {p.affiliation ? ` (${p.affiliation})` : ''}
                    </option>
                  ))}
                </Select>
              ) : (
                <span className="px-2 text-xs font-medium text-slate-500">
                  Preview Contoh (belum ada daftar peserta)
                </span>
              )}

              <Button
                variant="outline"
                size="icon"
                disabled={safeIndex >= draft.participants.length - 1}
                onClick={() =>
                  setSelectedIndex((i) =>
                    Math.min(draft.participants.length - 1, i + 1)
                  )
                }
                aria-label="Peserta berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="hidden text-slate-400 sm:inline">Nama file:</span>
              <code className="max-w-[240px] truncate rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                {activeFilename}
              </code>
            </div>
          </div>

          {/* Scaled A4 Certificate Stage */}
          <div className="min-h-0 flex-1 overflow-hidden p-3 sm:p-5">
            <ScaledCertificatePreview
              templateId={draft.templateId}
              eventDetails={draft.eventDetails}
              participant={activeParticipant}
              participantZeroIndex={safeIndex}
              brand={brand}
            />
          </div>

          {/* Bottom Export & Filename Pattern Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-600">
                  Pola Nama File:
                </span>
                <Select
                  aria-label="Pola nama file PDF"
                  value={draft.filenamePattern}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      filenamePattern: e.target.value as FilenamePattern,
                    }))
                  }
                  className="h-8 w-auto text-xs font-medium"
                >
                  <option value="name">Nama Peserta.pdf</option>
                  <option value="name-affiliation">
                    Nama - Instansi/Sekolah.pdf
                  </option>
                  <option value="index-name">001 - Nama Peserta.pdf</option>
                  <option value="prefix-name">
                    Sertifikat - Nama Peserta.pdf
                  </option>
                </Select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-600">
                  Kualitas:
                </span>
                <Select
                  aria-label="Kualitas resolusi PDF"
                  value={draft.pdfQuality}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      pdfQuality: e.target.value as PdfQualityPreset,
                    }))
                  }
                  className="h-8 w-auto text-xs font-medium"
                >
                  <option value="standard">
                    Digital Ringan (150 DPI — WA/Drive)
                  </option>
                  <option value="print">Cetak Tajam HD (220 DPI)</option>
                </Select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={isExportingSingle || Boolean(exportProgress)}
                onClick={handleExportSinglePdf}
              >
                {isExportingSingle ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Unduh 1 PDF Ini
              </Button>

              <Button
                variant="secondary"
                size="sm"
                disabled={
                  draft.participants.length === 0 || Boolean(exportProgress)
                }
                onClick={handleExportMergedPrint}
                title="Gabungkan semua peserta menjadi 1 file PDF multi-halaman untuk cetak massal"
              >
                <Printer className="h-3.5 w-3.5" />
                1 PDF Gabungan Cetak
              </Button>

              <Button
                variant="default"
                size="sm"
                disabled={
                  draft.participants.length === 0 || Boolean(exportProgress)
                }
                onClick={handleExportBulkZip}
              >
                <FileArchive className="h-3.5 w-3.5" />
                Bulk Export {draft.participants.length} PDF (.ZIP)
              </Button>
            </div>
          </div>
        </main>
      </div>

      {/* Bulk Export Progress Modal */}
      <Modal
        open={Boolean(exportProgress)}
        onClose={() => {}}
        title="Membuat Sertifikat PDF Otomatis..."
        description="Mohon jangan menutup tab ini hingga pengemasan file selesai."
        maxWidth="max-w-md"
      >
        {exportProgress ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>
                  {exportProgress.phase === 'preparing'
                    ? 'Menyiapkan aset gambar...'
                    : exportProgress.phase === 'packaging'
                      ? 'Mengemas seluruh PDF ke dalam ZIP...'
                      : `Merender ${exportProgress.current} dari ${exportProgress.total}`}
                </span>
                <span>
                  {exportProgress.total > 0
                    ? Math.round(
                        (exportProgress.current / exportProgress.total) * 100
                      )
                    : 0}
                  %
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-ubsi-600 transition-all duration-150"
                  style={{
                    width: `${
                      exportProgress.total > 0
                        ? Math.round(
                            (exportProgress.current / exportProgress.total) *
                              100
                          )
                        : 5
                    }%`,
                  }}
                />
              </div>
            </div>

            {exportProgress.currentFilename ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <div className="text-[11px] text-slate-500">
                  Sedang menamai & membuat file:
                </div>
                <div className="mt-0.5 truncate font-mono font-semibold text-slate-800">
                  {exportProgress.currentFilename}
                </div>
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => abortControllerRef.current?.abort()}
              >
                Batalkan
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {statusToast ? (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {statusToast}
        </div>
      ) : null}
    </div>
  );
};
