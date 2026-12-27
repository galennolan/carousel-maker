import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileJson,
  LayoutGrid,
  Pencil,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { Badge, Button, Label, Textarea } from '@/components/ui/primitives';
import {
  generateTemplateAiPrompt,
  getTextSlots,
  parseAndApplyAiJson,
  type AiPromptScope,
  type JsonValidationError,
} from '@/lib/aiPromptGenerator';
import {
  generateDynamicLayoutPrompt,
  parseAndApplyDynamicLayoutJson,
} from '@/lib/dynamicLayoutJson';
import { cn, padSlideNumber } from '@/lib/utils';
import type { BrandConfig, ProjectRecord, SlideData, TemplateConfig } from '@/types/studio';

type AiAssistantSubMode = 'dynamic-layout' | 'template-slots';

interface UnifiedImportResult {
  ok: boolean;
  mode: AiAssistantSubMode;
  errors: JsonValidationError[];
  warnings: string[];
  appliedSlideCount: number;
  appliedItemCount: number;
  imagePlaceholderCount?: number;
}

interface AiContentAssistantPanelProps {
  template: TemplateConfig;
  project: ProjectRecord;
  brand: BrandConfig;
  activeSlideIndex: number;
  onApplyAiData: (updatedSlides: SlideData[], updatedTitle?: string) => void;
  onSwitchToManual: () => void;
}

const SLIDE_COUNT_OPTIONS = [3, 5, 7, 10] as const;

export const AiContentAssistantPanel: React.FC<AiContentAssistantPanelProps> = ({
  template,
  project,
  brand,
  activeSlideIndex,
  onApplyAiData,
  onSwitchToManual,
}) => {
  const [subMode, setSubMode] = useState<AiAssistantSubMode>('dynamic-layout');
  const [scope, setScope] = useState<AiPromptScope>('all-slides');
  const [desiredSlideCount, setDesiredSlideCount] = useState<number>(5);
  const [topicContext, setTopicContext] = useState('');
  const [copied, setCopied] = useState(false);
  const [showFullPrompt, setShowFullPrompt] = useState(false);

  const [jsonInput, setJsonInput] = useState('');
  const [lastResult, setLastResult] = useState<UnifiedImportResult | null>(null);

  const activeSlide = project.slides[activeSlideIndex] ?? project.slides[0];
  const activeLayout = useMemo(
    () =>
      template.slideLayouts.find((l) => l.id === activeSlide.layoutId) ??
      template.slideLayouts[0],
    [template, activeSlide.layoutId]
  );

  const detectedFieldCount = useMemo(() => {
    if (scope === 'active-slide') {
      return getTextSlots(activeLayout).length;
    }
    return project.slides.reduce((total, s) => {
      const l = template.slideLayouts.find((x) => x.id === s.layoutId) ?? template.slideLayouts[0];
      return total + getTextSlots(l).length;
    }, 0);
  }, [scope, activeLayout, project.slides, template.slideLayouts]);

  const generatedPrompt = useMemo(() => {
    if (subMode === 'dynamic-layout') {
      return generateDynamicLayoutPrompt({
        brand,
        activeSlideIndex,
        scope,
        slideCount: desiredSlideCount,
        topicContext,
      });
    }
    return generateTemplateAiPrompt({
      template,
      project,
      brand,
      activeSlideIndex,
      scope,
      topicContext,
    });
  }, [
    subMode,
    template,
    project,
    brand,
    activeSlideIndex,
    scope,
    desiredSlideCount,
    topicContext,
  ]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = generatedPrompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setJsonInput(text);
        setLastResult(null);
      }
    } catch {
      alert('Gunakan Ctrl+V langsung pada kotak JSON di bawah.');
    }
  };

  const handleImportJson = () => {
    if (subMode === 'dynamic-layout') {
      const result = parseAndApplyDynamicLayoutJson({
        rawJson: jsonInput,
        template,
        project,
        activeSlideIndex,
      });
      setLastResult({
        ok: result.ok,
        mode: 'dynamic-layout',
        errors: result.errors,
        warnings: result.warnings,
        appliedSlideCount: result.appliedSlideCount,
        appliedItemCount: result.appliedBlockCount,
        imagePlaceholderCount: result.imagePlaceholderCount,
      });
      if (result.ok && result.updatedSlides) {
        onApplyAiData(result.updatedSlides, result.updatedTitle);
      }
      return;
    }

    const result = parseAndApplyAiJson({
      rawJson: jsonInput,
      template,
      project,
      activeSlideIndex,
    });
    setLastResult({
      ok: result.ok,
      mode: 'template-slots',
      errors: result.errors,
      warnings: result.warnings,
      appliedSlideCount: result.appliedSlideCount,
      appliedItemCount: result.appliedFieldCount,
    });

    if (result.ok && result.updatedSlides) {
      onApplyAiData(result.updatedSlides, result.updatedTitle);
    }
  };

  return (
    <div className="space-y-4">
      {/* AI Sub-Mode Switcher: Dynamic Layout vs Fixed Template Slots */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setSubMode('dynamic-layout');
              setLastResult(null);
            }}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-bold transition-all',
              subMode === 'dynamic-layout'
                ? 'bg-ubsi-700 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Layout Dinamis AI
          </button>
          <button
            type="button"
            onClick={() => {
              setSubMode('template-slots');
              setLastResult(null);
            }}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-bold transition-all',
              subMode === 'template-slots'
                ? 'bg-white text-ubsi-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Isi Slot Template
          </button>
        </div>

        {/* Compact Info Banner */}
        <div className="rounded-xl border border-ubsi-200 bg-ubsi-50/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ubsi-800">
              <Sparkles className="h-3.5 w-3.5 text-ubsi-600" />
              {subMode === 'dynamic-layout'
                ? 'AI Menentukan Layout & Konten'
                : 'Alur Cepat AI → Slot Template'}
            </div>
            <Badge variant="default">
              {subMode === 'dynamic-layout'
                ? '12 tipe blok'
                : `${detectedFieldCount} field`}
            </Badge>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
            {subMode === 'dynamic-layout' ? (
              <>
                AI menyusun sendiri tata letak teks, list, blok <strong>kode</strong>,{' '}
                <strong>kolom</strong>, <strong>foto</strong>, hingga{' '}
                <strong>PNG cutout</strong> via JSON. Copy Prompt → Paste JSON di bawah.
              </>
            ) : (
              <>
                <strong>1.</strong> Copy Prompt → <strong>2.</strong> Jalankan di ChatGPT /
                Gemini / Claude → <strong>3.</strong> Paste JSON untuk mengisi slot template tetap.
              </>
            )}
          </p>
        </div>
      </div>

      {/* Step 1: Dynamic Prompt Generator */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-slate-900">1. Prompt AI Otomatis</Label>
          <span className="text-[10px] font-medium text-slate-400">
            {subMode === 'dynamic-layout' ? brand.shortName : template.name}
          </span>
        </div>

        {/* Scope Selector */}
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setScope('all-slides')}
            className={cn(
              'rounded-md py-1 text-[11px] font-semibold transition-colors',
              scope === 'all-slides'
                ? 'bg-white text-ubsi-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            {subMode === 'dynamic-layout'
              ? `Multi-Slide (${desiredSlideCount})`
              : `Semua Slide (${project.slides.length})`}
          </button>
          <button
            type="button"
            onClick={() => setScope('active-slide')}
            className={cn(
              'rounded-md py-1 text-[11px] font-semibold transition-colors',
              scope === 'active-slide'
                ? 'bg-white text-ubsi-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            Slide {padSlideNumber(activeSlideIndex)} Saja
          </button>
        </div>

        {/* Desired Slide Count (Dynamic Layout + Multi-Slide) */}
        {subMode === 'dynamic-layout' && scope === 'all-slides' ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-600">Target Jumlah Slide</span>
            <div className="flex items-center gap-1">
              {SLIDE_COUNT_OPTIONS.map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setDesiredSlideCount(cnt)}
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors',
                    desiredSlideCount === cnt
                      ? 'border-ubsi-700 bg-ubsi-50 text-ubsi-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  )}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Optional Topic Context */}
        <div className="space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            Topik / Detail Materi (Opsional, otomatis masuk ke prompt)
          </span>
          <Textarea
            rows={2}
            value={topicContext}
            onChange={(e) => setTopicContext(e.target.value)}
            placeholder={
              subMode === 'dynamic-layout'
                ? 'Contoh: Tutorial Python dasar untuk maba Informatika (pakai blok kode & tips), atau Profil Alumni berprestasi pakai PNG cutout...'
                : 'Contoh: Kisah alumni Fadila Chika (Telesales di Teleperformance), atau Info Workshop AI UBSI Surakarta...'
            }
            className="min-h-[60px] text-xs"
          />
        </div>

        {/* Prompt Preview Box */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">
              Preview Prompt ({generatedPrompt.length} karakter)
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
              showFullPrompt ? 'max-h-72' : 'max-h-28'
            )}
          >
            {generatedPrompt}
          </pre>
        </div>

        <Button className="w-full" size="sm" onClick={handleCopyPrompt}>
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Prompt Tersalin! Tempel ke AI Pilihan Anda
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy Prompt AI
            </>
          )}
        </Button>
      </div>

      {/* Step 2: Import JSON Area */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between">
          <Label className="flex items-center gap-1.5 text-slate-900">
            <FileJson className="h-3.5 w-3.5 text-ubsi-600" />
            2. Paste Hasil JSON dari AI
          </Label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePasteFromClipboard}
              title="Tempel dari clipboard"
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
            >
              <ClipboardPaste className="h-3 w-3" />
              Paste
            </button>
            {jsonInput ? (
              <button
                type="button"
                onClick={() => {
                  setJsonInput('');
                  setLastResult(null);
                }}
                title="Bersihkan kotak JSON"
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            ) : null}
          </div>
        </div>

        <Textarea
          rows={6}
          value={jsonInput}
          onChange={(e) => {
            setJsonInput(e.target.value);
            if (lastResult) setLastResult(null);
          }}
          placeholder={
            subMode === 'dynamic-layout'
              ? 'Tempel JSON Layout Dinamis dari ChatGPT / Gemini / Claude di sini...\nContoh:\n{\n  "projectTitle": "...",\n  "slides": [\n    { "blocks": [ { "type": "heading", "text": "..." } ] }\n  ]\n}'
              : 'Tempel output JSON slot template di sini...\nContoh:\n{\n  "slides": [ { "headline": "...", "subtitle": "..." } ]\n}'
          }
          className="min-h-[128px] font-mono text-[11px] leading-relaxed"
        />

        <Button
          className="w-full"
          variant="default"
          onClick={handleImportJson}
          disabled={!jsonInput.trim()}
        >
          <Sparkles className="h-4 w-4" />
          {subMode === 'dynamic-layout'
            ? 'Render Layout & Konten dari JSON'
            : 'Terapkan JSON ke Template'}
        </Button>

        {/* Validation Errors */}
        {lastResult && !lastResult.ok ? (
          <div className="space-y-1.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-600" />
              JSON Tidak Valid — Perlu Diperbaiki
            </div>
            <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed">
              {lastResult.errors.slice(0, 6).map((err, i) => (
                <li key={i}>
                  <span className="font-mono font-semibold">[{err.path}]</span> {err.message}
                </li>
              ))}
              {lastResult.errors.length > 6 ? (
                <li className="italic">
                  ...dan {lastResult.errors.length - 6} error lainnya.
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}

        {/* Success Feedback */}
        {lastResult && lastResult.ok ? (
          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <div className="flex items-center gap-1.5 font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-600" />
              {lastResult.mode === 'dynamic-layout'
                ? `Berhasil merender ${lastResult.appliedSlideCount} slide (${lastResult.appliedItemCount} blok komponen)!`
                : `Berhasil diterapkan ke ${lastResult.appliedSlideCount} slide (${lastResult.appliedItemCount} field)!`}
            </div>

            {lastResult.imagePlaceholderCount && lastResult.imagePlaceholderCount > 0 ? (
              <p className="text-[11px] text-emerald-800">
                Ada <strong>{lastResult.imagePlaceholderCount} slot foto/PNG</strong> siap diisi —
                klik langsung kotak placeholder di kanvas atau unggah lewat panel di bawah.
              </p>
            ) : null}

            {lastResult.warnings.length > 0 ? (
              <div className="space-y-1 rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">
                <div className="flex items-center gap-1 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 text-amber-600" />
                  Catatan layout & keterbacaan:
                </div>
                <ul className="list-disc space-y-0.5 pl-4">
                  {lastResult.warnings.slice(0, 4).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <Button
              variant="outline"
              size="sm"
              className="w-full bg-white text-xs"
              onClick={onSwitchToManual}
            >
              <Pencil className="h-3.5 w-3.5" />
              {lastResult.mode === 'dynamic-layout'
                ? 'Edit / Susun Blok Secara Manual'
                : 'Edit Hasil Secara Manual'}
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
};
