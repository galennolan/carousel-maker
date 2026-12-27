import React from 'react';
import { createRoot } from 'react-dom/client';
import { toCanvas } from 'html-to-image';
import JSZip from 'jszip';
import { SlideCanvas } from '@/components/canvas/SlideCanvas';
import { padSlideNumber, slugify } from '@/lib/utils';
import { collectBlockAssetIds, extractAssetId } from '@/storage/assetManager';
import { getAsset } from '@/storage/db';
import {
  findBrandBackground,
  type BrandConfig,
  type ProjectRecord,
  type TemplateConfig,
} from '@/types/studio';

export type ExportImageFormat = 'png' | 'jpg';

export interface ExportProgress {
  current: number;
  total: number;
  label: string;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Gagal membaca file gambar.'));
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
          // ignore decode errors on fallback images
        }
      }
    })
  );
}

/**
 * Renders a single slide at native 1080x1350 resolution using ORIGINAL image Blobs.
 * Immediately cleans up DOM node and revokes temporary Object URLs after capture
 * to keep memory footprint flat on 8 GB RAM laptops.
 */
async function renderSlideToBlob(
  project: ProjectRecord,
  template: TemplateConfig,
  brand: BrandConfig,
  slideIndex: number,
  format: ExportImageFormat
): Promise<Blob> {
  const slide = project.slides[slideIndex];
  if (!slide) {
    throw new Error(`Slide ${slideIndex + 1} tidak ditemukan.`);
  }

  // Load ONLY original blobs required for this slide + global logos & brand default BG
  const assetIds = new Set<string>();
  if (brand.logoAssetId) assetIds.add(brand.logoAssetId);
  if (brand.accreditationLogoAssetId) assetIds.add(brand.accreditationLogoAssetId);
  if (brand.taglineLogoAssetId) assetIds.add(brand.taglineLogoAssetId);
  const bgAssetId = extractAssetId(slide.backgroundOverride?.imageAssetRef);
  if (bgAssetId) {
    assetIds.add(bgAssetId);
  } else if (!slide.backgroundOverride && brand.defaultBackgroundId) {
    const brandBg = findBrandBackground(brand, brand.defaultBackgroundId);
    if (brandBg?.assetId) assetIds.add(brandBg.assetId);
  }
  for (const val of Object.values(slide.values)) {
    const id = extractAssetId(val);
    if (id) assetIds.add(id);
  }
  collectBlockAssetIds(slide.blocks, assetIds);

  const assetOverrides: Record<string, string> = {};

  for (const id of assetIds) {
    const asset = await getAsset(id);
    if (asset?.blob) {
      assetOverrides[id] = await blobToDataUrl(asset.blob);
    }
  }

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-20000px';
  host.style.top = '0';
  host.style.width = `${template.dimensions.width}px`;
  host.style.height = `${template.dimensions.height}px`;
  host.style.overflow = 'hidden';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  document.body.appendChild(host);

  const root = createRoot(host);

  try {
    root.render(
      React.createElement(SlideCanvas, {
        template,
        slide,
        slideIndex,
        totalSlides: project.slides.length,
        brand,
        imageQuality: 'original',
        assetOverrides,
      })
    );

    // Wait for fonts + React commit + layout + image decode (+ fallback SVG swap if any)
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    await nextFrame();
    await nextFrame();
    await waitForImages(host);
    await nextFrame();
    await nextFrame();

    const targetNode = host.firstElementChild as HTMLElement | null;
    if (!targetNode) {
      throw new Error('Gagal merender kanvas slide.');
    }

    // Preserve the exact rendered background color of THIS slide (light or dark)
    const computedBg = window.getComputedStyle(targetNode).backgroundColor;
    const safeBg =
      computedBg && computedBg !== 'rgba(0, 0, 0, 0)' && computedBg !== 'transparent'
        ? computedBg
        : undefined;

    let canvas: HTMLCanvasElement;
    try {
      canvas = await toCanvas(targetNode, {
        width: template.dimensions.width,
        height: template.dimensions.height,
        pixelRatio: 1,
        cacheBust: false,
        skipFonts: false,
        backgroundColor: safeBg,
      });
    } catch {
      canvas = await toCanvas(targetNode, {
        width: template.dimensions.width,
        height: template.dimensions.height,
        pixelRatio: 1,
        cacheBust: false,
        skipFonts: true,
        backgroundColor: safeBg,
      });
    }

    const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
    const quality = format === 'jpg' ? 0.92 : undefined;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Gagal mengonversi slide ke gambar.'));
        },
        mime,
        quality
      );
    });

    return blob;
  } finally {
    root.unmount();
    document.body.removeChild(host);
  }
}

export async function exportSingleSlide(
  project: ProjectRecord,
  template: TemplateConfig,
  brand: BrandConfig,
  slideIndex: number,
  format: ExportImageFormat
): Promise<string> {
  const blob = await renderSlideToBlob(project, template, brand, slideIndex, format);
  const ext = format === 'jpg' ? 'jpg' : 'png';
  const filename = `${padSlideNumber(slideIndex)}-${slugify(project.title)}.${ext}`;
  triggerDownload(blob, filename);
  return filename;
}

export async function exportAllSlidesSequential(
  project: ProjectRecord,
  template: TemplateConfig,
  brand: BrandConfig,
  format: ExportImageFormat,
  onProgress?: (progress: ExportProgress) => void
): Promise<number> {
  const ext = format === 'jpg' ? 'jpg' : 'png';
  const slug = slugify(project.title);
  const total = project.slides.length;

  for (let i = 0; i < total; i++) {
    onProgress?.({
      current: i + 1,
      total,
      label: `Merender slide ${i + 1} dari ${total}...`,
    });
    const blob = await renderSlideToBlob(project, template, brand, i, format);
    const filename = `${padSlideNumber(i)}-${slug}.${ext}`;
    triggerDownload(blob, filename);
    // Short yield so browser stays responsive on low-end laptops
    await new Promise((r) => setTimeout(r, 220));
  }

  return total;
}

export async function exportAllSlidesZip(
  project: ProjectRecord,
  template: TemplateConfig,
  brand: BrandConfig,
  format: ExportImageFormat,
  onProgress?: (progress: ExportProgress) => void
): Promise<string> {
  const zip = new JSZip();
  const ext = format === 'jpg' ? 'jpg' : 'png';
  const slug = slugify(project.title);
  const total = project.slides.length;

  for (let i = 0; i < total; i++) {
    onProgress?.({
      current: i + 1,
      total,
      label: `Merender slide ${i + 1} dari ${total}...`,
    });
    const blob = await renderSlideToBlob(project, template, brand, i, format);
    zip.file(`${padSlideNumber(i)}-${slug}.${ext}`, blob);
  }

  onProgress?.({
    current: total,
    total,
    label: 'Mengemas file ZIP...',
  });

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipFilename = `${slug}-slides-${ext}.zip`;
  triggerDownload(zipBlob, zipFilename);
  return zipFilename;
}
