import React from 'react';
import { createRoot } from 'react-dom/client';
import { toCanvas } from 'html-to-image';
import JSZip from 'jszip';
import { slugify } from '@/lib/utils';
import { getAsset } from '@/storage/db';
import type { BrandConfig } from '@/types/studio';
import { CertificateCanvas } from '../components/CertificateCanvas';
import { buildBatchPdfFilenames } from '../core/filenameFormatter';
import { getCertificateDimensions } from '../templates/registry';
import type {
  CertificateEventDetails,
  CertificateParticipant,
  CertificateTemplateId,
  FilenamePattern,
  PdfQualityPreset,
} from '../types';
import { buildPdfFromJpegPages, type PdfJpegPageInput } from './pdfWriter';

export interface CertificateExportProgress {
  current: number;
  total: number;
  currentParticipantName: string;
  currentFilename: string;
  phase: 'preparing' | 'rendering' | 'packaging';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1800);
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () =>
      reject(reader.error ?? new Error('Gagal membaca aset gambar.'));
    reader.readAsDataURL(blob);
  });
}

async function waitForImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.complete) {
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
        });
      }
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // ignore decode error on fallback graphic
        }
      }
    })
  );
}

/**
 * Preloads all IndexedDB custom assets referenced by the certificate template ONCE
 * per export batch so rendering 100+ participants performs zero repeated IDB reads.
 */
async function preloadCertificateAssetOverrides(
  eventDetails: CertificateEventDetails,
  brand: BrandConfig
): Promise<Record<string, string>> {
  const ids = new Set<string>();
  if (brand.logoAssetId) ids.add(brand.logoAssetId);
  if (eventDetails.customHeaderLogoAssetId) ids.add(eventDetails.customHeaderLogoAssetId);
  if (eventDetails.customBackgroundAssetId) ids.add(eventDetails.customBackgroundAssetId);

  for (const sig of eventDetails.signatories) {
    if (sig.signatureAssetId) ids.add(sig.signatureAssetId);
    if (sig.stampAssetId) ids.add(sig.stampAssetId);
  }
  for (const pid of eventDetails.customPartnerLogoAssetIds) {
    if (pid) ids.add(pid);
  }

  const overrides: Record<string, string> = {};
  for (const id of ids) {
    const record = await getAsset(id);
    if (record?.blob) {
      overrides[id] = await blobToDataUrl(record.blob);
    }
  }
  return overrides;
}

function getQualityConfig(quality: PdfQualityPreset): {
  pixelRatio: number;
  jpegQuality: number;
} {
  if (quality === 'print') {
    // ~220 DPI crisp print output (2583 x 1826 px)
    return { pixelRatio: 2.3, jpegQuality: 0.95 };
  }
  // ~155 DPI fast & lightweight digital output (1752 x 1239 px, ~320-450 KB/PDF)
  return { pixelRatio: 1.56, jpegQuality: 0.92 };
}

async function captureParticipantJpegPage(
  host: HTMLElement,
  root: ReturnType<typeof createRoot>,
  params: {
    templateId: CertificateTemplateId;
    eventDetails: CertificateEventDetails;
    participant: CertificateParticipant;
    participantZeroIndex: number;
    brand: BrandConfig;
    assetOverrides: Record<string, string>;
    quality: PdfQualityPreset;
    isFirstInBatch: boolean;
  }
): Promise<PdfJpegPageInput> {
  const { width, height } = getCertificateDimensions(params.eventDetails.orientation);
  const { pixelRatio, jpegQuality } = getQualityConfig(params.quality);

  root.render(
    React.createElement(CertificateCanvas, {
      templateId: params.templateId,
      eventDetails: params.eventDetails,
      participant: params.participant,
      participantZeroIndex: params.participantZeroIndex,
      brand: params.brand,
      imageQuality: 'original',
      assetOverrides: params.assetOverrides,
    })
  );

  if (params.isFirstInBatch && document.fonts?.ready) {
    await document.fonts.ready;
  }
  await nextFrame();
  if (params.isFirstInBatch) {
    await nextFrame();
    await waitForImages(host);
  }
  await nextFrame();

  const targetNode = host.firstElementChild as HTMLElement | null;
  if (!targetNode) {
    throw new Error('Gagal merender kanvas sertifikat.');
  }

  let canvas: HTMLCanvasElement;
  try {
    canvas = await toCanvas(targetNode, {
      width,
      height,
      pixelRatio,
      cacheBust: false,
      skipFonts: false,
      backgroundColor: '#FFFFFF',
    });
  } catch {
    canvas = await toCanvas(targetNode, {
      width,
      height,
      pixelRatio,
      cacheBust: false,
      skipFonts: true,
      backgroundColor: '#FFFFFF',
    });
  }

  const jpegBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Gagal mengonversi kanvas sertifikat ke gambar.'));
      },
      'image/jpeg',
      jpegQuality
    );
  });

  const buffer = await jpegBlob.arrayBuffer();
  const pageInput: PdfJpegPageInput = {
    jpegBytes: new Uint8Array(buffer),
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
    orientation: params.eventDetails.orientation,
  };

  // Release backing store immediately for 8 GB RAM safety
  canvas.width = 1;
  canvas.height = 1;

  return pageInput;
}

function createOffscreenHost(width: number, height: number): {
  host: HTMLElement;
  root: ReturnType<typeof createRoot>;
  cleanup: () => void;
} {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-20000px';
  host.style.top = '0';
  host.style.width = `${width}px`;
  host.style.height = `${height}px`;
  host.style.overflow = 'hidden';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  document.body.appendChild(host);

  const root = createRoot(host);
  return {
    host,
    root,
    cleanup: () => {
      root.unmount();
      if (host.parentNode) {
        host.parentNode.removeChild(host);
      }
    },
  };
}

/**
 * Downloads 1 single PDF certificate for the currently previewed participant,
 * using the exact deduplicated filename for that participant in the batch.
 */
export async function exportSingleCertificatePdf(params: {
  templateId: CertificateTemplateId;
  eventDetails: CertificateEventDetails;
  participants: CertificateParticipant[];
  targetIndex: number;
  brand: BrandConfig;
  filenamePattern: FilenamePattern;
  quality: PdfQualityPreset;
}): Promise<string> {
  const participant = params.participants[params.targetIndex];
  if (!participant) {
    throw new Error('Peserta tidak ditemukan.');
  }

  const allFilenames = buildBatchPdfFilenames(
    params.participants,
    params.filenamePattern
  );
  const filename = allFilenames[params.targetIndex] ?? `${participant.name}.pdf`;

  const assetOverrides = await preloadCertificateAssetOverrides(
    params.eventDetails,
    params.brand
  );
  const { width, height } = getCertificateDimensions(params.eventDetails.orientation);
  const { host, root, cleanup } = createOffscreenHost(width, height);

  try {
    const page = await captureParticipantJpegPage(host, root, {
      templateId: params.templateId,
      eventDetails: params.eventDetails,
      participant,
      participantZeroIndex: params.targetIndex,
      brand: params.brand,
      assetOverrides,
      quality: params.quality,
      isFirstInBatch: true,
    });

    const pdfBlob = buildPdfFromJpegPages([page], {
      title: `${params.eventDetails.certificateTitle} - ${participant.name}`,
    });
    triggerDownload(pdfBlob, filename);
    return filename;
  } finally {
    cleanup();
  }
}

/**
 * Core MVP feature: Bulk-renders all N participants into individual `.pdf` files,
 * each deterministically named after the exact participant inside that PDF (with auto-dedup),
 * packaged cleanly into a single `.zip` download.
 */
export async function exportBulkCertificatesZip(params: {
  templateId: CertificateTemplateId;
  eventDetails: CertificateEventDetails;
  participants: CertificateParticipant[];
  brand: BrandConfig;
  filenamePattern: FilenamePattern;
  quality: PdfQualityPreset;
  signal?: AbortSignal;
  onProgress?: (progress: CertificateExportProgress) => void;
}): Promise<{ zipFilename: string; count: number }> {
  const total = params.participants.length;
  if (total === 0) {
    throw new Error('Daftar peserta masih kosong.');
  }

  const filenames = buildBatchPdfFilenames(
    params.participants,
    params.filenamePattern
  );

  params.onProgress?.({
    current: 0,
    total,
    currentParticipantName: '',
    currentFilename: '',
    phase: 'preparing',
  });

  const assetOverrides = await preloadCertificateAssetOverrides(
    params.eventDetails,
    params.brand
  );
  const { width, height } = getCertificateDimensions(params.eventDetails.orientation);
  const { host, root, cleanup } = createOffscreenHost(width, height);
  const zip = new JSZip();

  try {
    for (let i = 0; i < total; i++) {
      if (params.signal?.aborted) {
        throw new DOMException('Proses bulk export dibatalkan.', 'AbortError');
      }

      const participant = params.participants[i];
      const filename = filenames[i];

      params.onProgress?.({
        current: i + 1,
        total,
        currentParticipantName: participant.name,
        currentFilename: filename,
        phase: 'rendering',
      });

      const page = await captureParticipantJpegPage(host, root, {
        templateId: params.templateId,
        eventDetails: params.eventDetails,
        participant,
        participantZeroIndex: i,
        brand: params.brand,
        assetOverrides,
        quality: params.quality,
        isFirstInBatch: i === 0,
      });

      const pdfBlob = buildPdfFromJpegPages([page], {
        title: `${params.eventDetails.certificateTitle} - ${participant.name}`,
      });
      const pdfBytes = await pdfBlob.arrayBuffer();
      zip.file(filename, pdfBytes);

      // Yield briefly every item so progress UI & cancel button stay snappy
      await new Promise((r) => setTimeout(r, 16));
    }

    if (params.signal?.aborted) {
      throw new DOMException('Proses bulk export dibatalkan.', 'AbortError');
    }

    params.onProgress?.({
      current: total,
      total,
      currentParticipantName: '',
      currentFilename: '',
      phase: 'packaging',
    });

    const zipBlob = await zip.generateAsync({
      type: 'blob',
      compression: 'STORE', // PDFs containing JPEG streams are already compressed; STORE is ~5x faster & saves RAM!
    });

    const eventSlug = slugify(
      params.eventDetails.activityHeadline ||
        params.eventDetails.certificateTitle ||
        'sertifikat'
    );
    const zipFilename = `sertifikat-${eventSlug}-${total}-peserta.zip`;
    triggerDownload(zipBlob, zipFilename);
    return { zipFilename, count: total };
  } finally {
    cleanup();
  }
}

/**
 * Bonus print helper: Generates 1 combined multi-page A4 PDF containing all participants
 * for one-click mass printing at a print shop.
 */
export async function exportMergedPrintPdf(params: {
  templateId: CertificateTemplateId;
  eventDetails: CertificateEventDetails;
  participants: CertificateParticipant[];
  brand: BrandConfig;
  quality: PdfQualityPreset;
  signal?: AbortSignal;
  onProgress?: (progress: CertificateExportProgress) => void;
}): Promise<string> {
  const total = params.participants.length;
  if (total === 0) {
    throw new Error('Daftar peserta masih kosong.');
  }

  const assetOverrides = await preloadCertificateAssetOverrides(
    params.eventDetails,
    params.brand
  );
  const { width, height } = getCertificateDimensions(params.eventDetails.orientation);
  const { host, root, cleanup } = createOffscreenHost(width, height);
  const pages: PdfJpegPageInput[] = [];

  try {
    for (let i = 0; i < total; i++) {
      if (params.signal?.aborted) {
        throw new DOMException('Proses export dibatalkan.', 'AbortError');
      }
      const participant = params.participants[i];

      params.onProgress?.({
        current: i + 1,
        total,
        currentParticipantName: participant.name,
        currentFilename: `Halaman ${i + 1}`,
        phase: 'rendering',
      });

      const page = await captureParticipantJpegPage(host, root, {
        templateId: params.templateId,
        eventDetails: params.eventDetails,
        participant,
        participantZeroIndex: i,
        brand: params.brand,
        assetOverrides,
        quality: params.quality,
        isFirstInBatch: i === 0,
      });
      pages.push(page);
      await new Promise((r) => setTimeout(r, 16));
    }

    params.onProgress?.({
      current: total,
      total,
      currentParticipantName: '',
      currentFilename: '',
      phase: 'packaging',
    });

    const mergedBlob = buildPdfFromJpegPages(pages, {
      title: `${params.eventDetails.certificateTitle} - Gabungan ${total} Peserta`,
    });
    const eventSlug = slugify(
      params.eventDetails.activityHeadline || 'sertifikat'
    );
    const filename = `cetak-gabungan-${eventSlug}-${total}-halaman.pdf`;
    triggerDownload(mergedBlob, filename);
    return filename;
  } finally {
    cleanup();
  }
}
