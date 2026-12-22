import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileJson,
  Pencil,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Label, Textarea } from '@/components/ui/primitives';
import {
  generateTemplateAiPrompt,
  getTextSlots,
  parseAndApplyAiJson,
  type AiPromptScope,
  type JsonImportResult,
} from '@/lib/aiPromptGenerator';
import { cn, padSlideNumber } from '@/lib/utils';
import type { BrandConfig, ProjectRecord, SlideData, TemplateConfig } from '@/types/studio';

interface AiContentAssistantPanelProps {
  template: TemplateConfig;
  project: ProjectRecord;
  brand: BrandConfig;
  activeSlideIndex: number;
  onApplyAiData: (updatedSlides: SlideData[], updatedTitle?: string) => void;
  onSwitchToManual: () => void;
}

export const AiContentAssistantPanel: React.FC<AiContentAssistantPanelProps> = ({
  template,
  project,
  brand,
  activeSlideIndex,
  onApplyAiData,
  onSwitchToManual,
}) => {
  const [scope, setScope] = useState<AiPromptScope>('all-slides');
  const [topicContext, setTopicContext] = useState('');
  const [copied, setCopied] = useState(false);
  const [showFullPrompt, setShowFullPrompt] = useState(false);

  const [jsonInput, setJsonInput] = useState('');
  const [lastResult, setLastResult] = useState<JsonImportResult | null>(null);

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

  const generatedPrompt = useMemo(
    () =>
      generateTemplateAiPrompt({
        template,
        project,
        brand,
        activeSlideIndex,
        scope,
        topicContext,
      }),
    [template, project, brand, activeSlideIndex, scope, topicContext]
  );

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback for older/non-secure contexts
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
    const result = parseAndApplyAiJson({
      rawJson: jsonInput,
      template,
      project,
      activeSlideIndex,
    });
    setLastResult(result);

    if (result.ok && result.updatedSlides) {
      onApplyAiData(result.updatedSlides, result.updatedTitle);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Step Banner */}
      <div className="rounded-xl border border-ubsi-200 bg-ubsi-50/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-ubsi-800">
            <Sparkles className="h-3.5 w-3.5 text-ubsi-600" />
            Alur Cepat AI → JSON
          </div>
          <Badge variant="default">{detectedFieldCount} field terdeteksi</Badge>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
          <strong>1.</strong> Copy Prompt → <strong>2.</strong> Jalankan di ChatGPT / Gemini /
          Claude → <strong>3.</strong> Paste JSON di bawah → konten otomatis terisi ke desain.
        </p>
      </div>

      {/* Step 1: Dynamic Prompt Generator */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-slate-900">1. Prompt AI Otomatis</Label>
          <span className="text-[10px] font-medium text-slate-400">{template.name}</span>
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
            Semua Slide ({project.slides.length})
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

        {/* Optional Topic Context */}
        <div className="space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            Topik / Detail Singkat (Opsional, otomatis masuk ke prompt)
          </span>
          <Textarea
            rows={2}
            value={topicContext}
            onChange={(e) => setTopicContext(e.target.value)}
            placeholder="Contoh: Kisah alumni Fadila Chika (Telesales di Teleperformance), atau Info Workshop AI UBSI Surakarta tgl 25 Mei..."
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
          placeholder={'Tempel output JSON dari ChatGPT / Gemini / Claude di sini...\nContoh:\n{\n  "slides": [ { "headline": "...", "subtitle": "..." } ]\n}'}
          className="min-h-[128px] font-mono text-[11px] leading-relaxed"
        />

        <Button
          className="w-full"
          variant="default"
          onClick={handleImportJson}
          disabled={!jsonInput.trim()}
        >
          <Sparkles className="h-4 w-4" />
          Terapkan JSON ke Template
        </Button>

        {/* Validation Errors */}
        {lastResult && !lastResult.ok ? (
          <div className="space-y-1.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-600" />
              JSON Tidak Valid — Perlu Diperbaiki
            </div>
            <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed">
              {lastResult.errors.map((err, i) => (
                <li key={i}>
                  <span className="font-mono font-semibold">[{err.path}]</span> {err.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Success Feedback */}
        {lastResult && lastResult.ok ? (
          <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <div className="flex items-center gap-1.5 font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-600" />
              Berhasil diterapkan ke {lastResult.appliedSlideCount} slide (
              {lastResult.appliedFieldCount} field)!
            </div>

            {lastResult.warnings.length > 0 ? (
              <div className="space-y-1 rounded border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">
                <div className="flex items-center gap-1 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 text-amber-600" />
                  Catatan batas karakter:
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
              Edit Hasil Secara Manual
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
};
