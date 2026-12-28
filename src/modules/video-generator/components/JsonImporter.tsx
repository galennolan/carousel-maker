import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileJson,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Badge, Button, Textarea } from '@/components/ui/primitives';
import type { VideoValidationResult } from '../core/validator';

interface JsonImporterProps {
  rawJson: string;
  validation: VideoValidationResult;
  onRawJsonChange: (nextRaw: string) => void;
  onLoadExample: () => void;
  onExportJson: () => void;
}

const AI_VIDEO_JSON_PROMPT = [
  'Kamu adalah Motion Graphics Director & Technical Educator.',
  'Buatkan file JSON valid untuk Campus Content Studio — Motion Video Generator (Schema v1.0, 9:16 1080x1920, 30fps).',
  '',
  'TOPIK VIDEO: [TULIS TOPIK EDUKASI / AI / CODING / KAMPUS ANDA DI SINI]',
  '',
  'ATURAN WAJIB:',
  '1. Output WAJIB HANYA JSON valid (tanpa teks tambahan di luar JSON).',
  '2. Wajib memiliki: version ("1.0"), meta, config (width: 1080, height: 1920, fps: 30, background), theme, scenes (minimal 5 scene), output ({ "format": "mp4", "codec": "h264" }).',
  '3. Koordinat position { x, y } berpusat di tengah layer (x=540 adalah tengah horizontal kanvas 1080x1920).',
  '4. Tipe layer yang diizinkan: "text", "shape" (circle|rectangle|line|arrow|polygon), "image" (mediaType: "icon" pakai iconName: cpu|brain|sparkles|code|database|network|check|zap|layers|arrow-right, atau "image" pakai src lokal "video-assets/..."), "diagram" (flowchart|process|node|tree|architecture|sequence), "chart" (bar|pie|line|counter|progress), "code" (editor|terminal).',
  '5. Animasi "in" yang diizinkan: fade-in, slide-up, slide-down, slide-left, slide-right, spring-up, scale-in, typewriter, kinetic-typography, word-highlight, shape-reveal, animated-border, image-reveal, image-zoom.',
  '6. Transisi scene: fade, slide, zoom, wipe, none (duration 10-20 frame).',
  '7. JANGAN gunakan URL eksternal (http/https) pada gambar/audio. Sertakan juga array "subtitles" bila relevan.',
].join('\n');

export const JsonImporter: React.FC<JsonImporterProps> = ({
  rawJson,
  validation,
  onRawJsonChange,
  onLoadExample,
  onExportJson,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [showRawEditor, setShowRawEditor] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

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

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_VIDEO_JSON_PROMPT);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = AI_VIDEO_JSON_PROMPT;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedPrompt(true);
    window.setTimeout(() => setCopiedPrompt(false), 2000);
  };

  return (
    <div className="space-y-2.5 border-b border-slate-200 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
          <FileJson className="h-3.5 w-3.5 text-ubsi-600" />
          JSON Video Source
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
          Import JSON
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

      <div className="grid grid-cols-2 gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          className="h-7 text-[10.5px]"
          onClick={handleCopyPrompt}
        >
          {copiedPrompt ? (
            <>
              <Check className="h-3 w-3 text-emerald-600" />
              Prompt Tersalin
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy Prompt AI
            </>
          )}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 border border-slate-200 text-[10.5px]"
          onClick={() => setShowRawEditor((v) => !v)}
        >
          <Code2 className="h-3 w-3" />
          {showRawEditor ? 'Tutup JSON' : 'Edit / Paste JSON'}
        </Button>
      </div>

      {showRawEditor ? (
        <div className="space-y-1.5">
          <Textarea
            rows={10}
            value={rawJson}
            onChange={(e) => onRawJsonChange(e.target.value)}
            placeholder="Tempel JSON Video Schema v1.0 di sini..."
            className="min-h-[190px] font-mono text-[10.5px] leading-relaxed"
          />
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-400">
              {rawJson.length.toLocaleString('id-ID')} karakter
            </span>
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-ubsi-700 hover:underline"
            >
              <Download className="h-3 w-3" />
              Download .json
            </button>
          </div>
        </div>
      ) : null}

      {/* Validation Diagnostics */}
      {!validation.valid ? (
        <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] text-red-800">
          <div className="flex items-center gap-1 font-bold">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0 text-red-600" />
            Validasi JSON Gagal:
          </div>
          <ul className="list-disc space-y-0.5 pl-4">
            {validation.errors.slice(0, 6).map((err, i) => (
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
