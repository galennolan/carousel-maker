import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Code2,
  Copy,
  Download,
  FileJson,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Badge, Button, Input, Label, Textarea } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import {
  ANIMATION_STYLE_DESCRIPTIONS,
  generateSceneAiPrompt,
  parseSingleSceneJson,
  type SingleSceneParseResult,
} from '../core/scenePrompt';
import type { VideoValidationResult } from '../core/validator';
import type { MotionVideoDocument, VideoScene } from '../schemas/video.schema';

interface JsonImporterProps {
  document: MotionVideoDocument;
  activeSceneIndex: number;
  completedSceneIds: string[];
  sceneTitle: string;
  sceneDiscussion: string;
  sceneSubtitle?: string;
  sceneImageSrc?: string;
  onSceneTitleChange: (val: string) => void;
  onSceneDiscussionChange: (val: string) => void;
  onSceneImageSrcChange: (val: string) => void;
  onSelectScene: (idx: number, seekPlayer?: boolean) => void;
  onApplySingleScene: (scene: VideoScene, subtitleText?: string, advanceNext?: boolean) => void;
  onApplyFullDocument: (doc: MotionVideoDocument) => void;
  rawJson: string;
  validation: VideoValidationResult;
  onRawJsonChange: (nextRaw: string) => void;
  onLoadExample: () => void;
  onExportJson: () => void;
}

export const JsonImporter: React.FC<JsonImporterProps> = ({
  document: doc,
  activeSceneIndex,
  completedSceneIds,
  sceneTitle,
  sceneDiscussion,
  sceneSubtitle,
  sceneImageSrc,
  onSceneTitleChange,
  onSceneDiscussionChange,
  onSceneImageSrcChange,
  onSelectScene,
  onApplySingleScene,
  onApplyFullDocument,
  rawJson,
  validation,
  onRawJsonChange,
  onLoadExample,
  onExportJson,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'per-scene' | 'full-json'>('per-scene');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showFullPrompt, setShowFullPrompt] = useState(false);
  const [sceneJsonInput, setSceneJsonInput] = useState('');
  const [sceneResult, setSceneResult] = useState<SingleSceneParseResult | null>(null);

  const activeScene = doc.scenes[activeSceneIndex] ?? doc.scenes[0];
  const sceneNum = String(activeSceneIndex + 1).padStart(2, '0');
  const hasNextScene = activeSceneIndex < doc.scenes.length - 1;
  const styleLabel =
    ANIMATION_STYLE_DESCRIPTIONS[doc.config.animationStyle ?? 'tech-dynamic'].label;

  // Clear paste input & feedback when user advances to a new scene
  useEffect(() => {
    setSceneJsonInput('');
    setSceneResult(null);
    setCopiedPrompt(false);
  }, [activeSceneIndex]);

  const generatedScenePrompt = useMemo(
    () =>
      generateSceneAiPrompt({
        document: doc,
        sceneIndex: activeSceneIndex,
        sceneTitle,
        sceneDiscussion,
        sceneSubtitle,
        sceneImageSrc,
        prevSceneTitle: activeSceneIndex > 0 ? doc.scenes[activeSceneIndex - 1]?.name : undefined,
        nextSceneTitle: hasNextScene ? doc.scenes[activeSceneIndex + 1]?.name : undefined,
      }),
    [doc, activeSceneIndex, sceneTitle, sceneDiscussion, sceneSubtitle, sceneImageSrc, hasNextScene]
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onRawJsonChange(text);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleCopyScenePrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedScenePrompt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = generatedScenePrompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handlePasteSceneJson = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setSceneJsonInput(text);
        setSceneResult(null);
      }
    } catch {
      alert('Gunakan Ctrl+V langsung pada kotak JSON Scene di bawah.');
    }
  };

  const handleApplySceneJson = (advanceNext: boolean) => {
    const res = parseSingleSceneJson(
      sceneJsonInput,
      activeScene?.id ?? `scene-${sceneNum}`
    );
    setSceneResult(res);
    if (res.valid) {
      if (res.fullDocument) {
        onApplyFullDocument(res.fullDocument);
      } else if (res.scene) {
        onApplySingleScene(res.scene, res.subtitleText, advanceNext);
      }
    }
  };

  return (
    <div className="space-y-2.5 border-b border-slate-200 p-3">
      {/* Header + Mode Switch */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
          <FileJson className="h-3.5 w-3.5 text-ubsi-600" />
          Produksi AI Prompt
        </div>
        <Badge variant={validation.valid ? 'success' : 'warning'}>
          {validation.valid ? (
            <>
              <CheckCircle2 className="h-3 w-3" /> Valid
            </>
          ) : (
            <>
              <AlertCircle className="h-3 w-3" /> {validation.errors.length} Error
            </>
          )}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setMode('per-scene')}
          className={cn(
            'rounded-md py-1 text-[11px] font-bold transition-colors',
            mode === 'per-scene'
              ? 'bg-ubsi-600 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          )}
        >
          Per Scene ({sceneNum}/{String(doc.scenes.length).padStart(2, '0')})
        </button>
        <button
          type="button"
          onClick={() => setMode('full-json')}
          className={cn(
            'rounded-md py-1 text-[11px] font-bold transition-colors',
            mode === 'full-json'
              ? 'bg-white text-ubsi-700 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          )}
        >
          Full Video JSON
        </button>
      </div>

      {/* TAB A: GUIDED PER-SCENE AI PROMPT & JSON WORKFLOW */}
      {mode === 'per-scene' ? (
        <div className="space-y-2">
          {/* Scene Stepper Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {doc.scenes.map((sc, idx) => {
              const isCurrent = idx === activeSceneIndex;
              const isDone = completedSceneIds.includes(sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScene(idx, true)}
                  className={cn(
                    'flex flex-shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold transition-colors',
                    isCurrent
                      ? 'border-ubsi-600 bg-ubsi-600 text-white'
                      : isDone
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  )}
                >
                  {isDone ? <Check className="h-2.5 w-2.5" /> : null}
                  S{String(idx + 1).padStart(2, '0')}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between rounded-md bg-ubsi-50/70 px-2 py-1 text-[10.5px] text-ubsi-800">
            <span>
              Gaya: <strong>{styleLabel}</strong>
            </span>
            <span className="font-mono">{activeScene?.duration ?? 5}s</span>
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] text-slate-700">Judul Scene {sceneNum}</Label>
            <Input
              value={sceneTitle}
              onChange={(e) => onSceneTitleChange(e.target.value)}
              placeholder={`Judul Scene ${activeSceneIndex + 1}...`}
              className="h-8 text-xs font-medium"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-[11px] text-slate-700">
              Pembahasan Scene {sceneNum}
            </Label>
            <Textarea
              rows={2}
              value={sceneDiscussion}
              onChange={(e) => onSceneDiscussionChange(e.target.value)}
              placeholder="Poin pembahasan, contoh kode, chart, atau diagram untuk scene ini..."
              className="min-h-[60px] text-[11.5px] leading-snug"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <ImageIcon className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
            <Input
              value={sceneImageSrc ?? ''}
              onChange={(e) => onSceneImageSrcChange(e.target.value)}
              placeholder="Opsional gambar: video-assets/foto.png"
              className="h-7 font-mono text-[10.5px]"
            />
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowFullPrompt((v) => !v)}
              className="text-[10.5px] font-semibold text-ubsi-700 hover:underline"
            >
              {showFullPrompt ? 'Sembunyikan Prompt' : 'Lihat Prompt Scene'}
            </button>
            <span className="text-[10px] text-slate-400">
              {generatedScenePrompt.length} kar
            </span>
          </div>

          {showFullPrompt ? (
            <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-[10px] leading-relaxed text-slate-700">
              {generatedScenePrompt}
            </pre>
          ) : null}

          <Button size="sm" className="h-8 w-full text-xs" onClick={handleCopyScenePrompt}>
            {copiedPrompt ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Prompt Scene {sceneNum} Tersalin!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                1. Copy Prompt Scene {sceneNum}
              </>
            )}
          </Button>

          {/* Paste Single-Scene JSON */}
          <div className="space-y-1.5 border-t border-slate-200 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700">
                2. Paste JSON Scene {sceneNum}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePasteSceneJson}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  <ClipboardPaste className="h-3 w-3" />
                  Paste
                </button>
                {sceneJsonInput ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSceneJsonInput('');
                      setSceneResult(null);
                    }}
                    className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                ) : null}
              </div>
            </div>

            <Textarea
              rows={3}
              value={sceneJsonInput}
              onChange={(e) => {
                setSceneJsonInput(e.target.value);
                if (sceneResult) setSceneResult(null);
              }}
              placeholder={`Tempel JSON Scene ${sceneNum} dari ChatGPT/Gemini/Claude di sini...`}
              className="min-h-[64px] font-mono text-[10.5px]"
            />

            <div className="grid grid-cols-1 gap-1.5">
              {hasNextScene ? (
                <Button
                  size="sm"
                  variant="default"
                  className="h-8 w-full text-xs"
                  disabled={!sceneJsonInput.trim()}
                  onClick={() => handleApplySceneJson(true)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Terapkan &amp; Lanjut Scene {String(activeSceneIndex + 2).padStart(2, '0')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              ) : null}

              <Button
                size="sm"
                variant={hasNextScene ? 'outline' : 'default'}
                className="h-7 w-full text-[11px]"
                disabled={!sceneJsonInput.trim()}
                onClick={() => handleApplySceneJson(false)}
              >
                Terapkan ke Scene {sceneNum} Saja
              </Button>
            </div>

            {/* Quick Prev / Next Scene Navigation */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={activeSceneIndex <= 0}
                onClick={() => onSelectScene(activeSceneIndex - 1, true)}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-600 hover:text-ubsi-700 disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Scene Prev
              </button>
              <button
                type="button"
                disabled={!hasNextScene}
                onClick={() => onSelectScene(activeSceneIndex + 1, true)}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-ubsi-700 hover:underline disabled:opacity-35"
              >
                Lanjut Scene Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {sceneResult && !sceneResult.valid ? (
              <div className="space-y-0.5 rounded-lg border border-red-200 bg-red-50 p-2 text-[10.5px] text-red-800">
                <div className="font-bold">JSON Scene tidak valid:</div>
                {sceneResult.errors.slice(0, 4).map((e, i) => (
                  <div key={i}>
                    <span className="font-mono font-semibold">[{e.path}]</span> {e.message}
                  </div>
                ))}
              </div>
            ) : null}

            {sceneResult && sceneResult.valid ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-[10.5px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-600" />
                {sceneResult.fullDocument
                  ? `Seluruh video (${sceneResult.fullDocument.scenes.length} scene) diperbarui!`
                  : `Scene ${sceneNum} diperbarui (${sceneResult.scene?.layers.length ?? 0} layer)!`}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        /* TAB B: FULL VIDEO JSON IMPORT / RAW EDITOR / EXAMPLE */
        <div className="space-y-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileUpload}
          />

          <div className="grid grid-cols-2 gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-[11px]"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              Import .json
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-[11px]"
              onClick={onLoadExample}
            >
              <Sparkles className="h-3.5 w-3.5 text-ubsi-600" />
              Contoh NLP
            </Button>
          </div>

          <div className="flex items-center justify-between text-[10.5px] text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium">
              <Code2 className="h-3 w-3" /> Raw JSON ({rawJson.length.toLocaleString('id-ID')} kar)
            </span>
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1 font-semibold text-ubsi-700 hover:underline"
            >
              <Download className="h-3 w-3" />
              Download .json
            </button>
          </div>

          <Textarea
            rows={8}
            value={rawJson}
            onChange={(e) => onRawJsonChange(e.target.value)}
            placeholder="Tempel Full JSON Video Schema v1.0 di sini..."
            className="min-h-[160px] font-mono text-[10.5px] leading-relaxed"
          />
        </div>
      )}

      {/* Global Validation Diagnostics */}
      {!validation.valid ? (
        <div className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-2 text-[10.5px] text-red-800">
          <div className="flex items-center gap-1 font-bold">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 text-red-600" />
            Validasi JSON Gagal:
          </div>
          <ul className="list-disc space-y-0.5 pl-4">
            {validation.errors.slice(0, 5).map((err, i) => (
              <li key={i}>
                <span className="font-mono font-semibold">[{err.path}]</span> {err.message}
              </li>
            ))}
          </ul>
        </div>
      ) : validation.warnings.length > 0 ? (
        <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[10.5px] text-amber-800">
          <div className="flex items-center gap-1 font-semibold">
            <AlertTriangle className="h-3 w-3 flex-shrink-0 text-amber-600" />
            Catatan Performa:
          </div>
          {validation.warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </div>
      ) : null}
    </div>
  );
};
