import type { PaperOrientation } from '../types';

/**
 * Standard A4 dimensions in PDF points (1 inch = 72 pt, 1 inch = 25.4 mm)
 * 297 mm = 841.89 pt, 210 mm = 595.28 pt
 */
const A4_SHORT_PT = 595.28;
const A4_LONG_PT = 841.89;

export interface PdfJpegPageInput {
  jpegBytes: Uint8Array;
  pixelWidth: number;
  pixelHeight: number;
  orientation: PaperOrientation;
}

function escapePdfString(value: string): string {
  // Strip characters outside WinAnsi / basic ASCII safe range for PDF literal strings
  const ascii = value
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  return ascii || 'Certificate';
}

/**
 * Zero-dependency, standards-compliant PDF 1.4 binary writer.
 * Embeds raw DCTDecode (JPEG) streams directly as Uint8Arrays without Base64 copies,
 * keeping RAM flat on 8 GB laptops even during 200+ certificate bulk exports.
 */
export function buildPdfFromJpegPages(
  pages: PdfJpegPageInput[],
  metadata?: { title?: string }
): Blob {
  if (pages.length === 0) {
    throw new Error('Tidak ada halaman sertifikat untuk dibuatkan PDF.');
  }

  const encoder = new TextEncoder();
  const chunks: BlobPart[] = [];
  let byteLength = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes as unknown as BlobPart);
    byteLength += bytes.byteLength;
  };

  const pushText = (text: string) => {
    pushBytes(encoder.encode(text));
  };

  // PDF 1.4 header + 4 high-bit binary marker bytes per ISO 32000-1
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]));
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Object ID layout:
  // 1 = Catalog
  // 2 = Pages root
  // For page i (0..N-1):
  //   base = 3 + i * 3
  //   base     = Page object
  //   base + 1 = Contents stream
  //   base + 2 = Image XObject
  // infoObjId = 3 + N * 3
  const pageCount = pages.length;
  const infoObjId = 3 + pageCount * 3;
  const totalObjects = infoObjId;
  const offsets = new Array<number>(totalObjects + 1).fill(0);

  // 1 0 obj: Catalog
  offsets[1] = byteLength;
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2 0 obj: Pages
  const kidsRefs = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  offsets[2] = byteLength;
  pushText(`2 0 obj\n<< /Type /Pages /Kids [${kidsRefs}] /Count ${pageCount} >>\nendobj\n`);

  // Each Page + Content Stream + DCTDecode Image XObject
  for (let i = 0; i < pageCount; i++) {
    const page = pages[i];
    const pageObjId = 3 + i * 3;
    const contentObjId = pageObjId + 1;
    const imageObjId = pageObjId + 2;

    const widthPt = page.orientation === 'landscape' ? A4_LONG_PT : A4_SHORT_PT;
    const heightPt = page.orientation === 'landscape' ? A4_SHORT_PT : A4_LONG_PT;
    const wStr = widthPt.toFixed(2);
    const hStr = heightPt.toFixed(2);

    // Page object
    offsets[pageObjId] = byteLength;
    pushText(
      `${pageObjId} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wStr} ${hStr}] ` +
        `/Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 ${imageObjId} 0 R >> >> ` +
        `/Contents ${contentObjId} 0 R >>\n` +
        `endobj\n`
    );

    // Content stream mapping unit square image to full A4 page
    const streamBody = `q\n${wStr} 0 0 ${hStr} 0 0 cm\n/Im0 Do\nQ\n`;
    const streamBytes = encoder.encode(streamBody);
    offsets[contentObjId] = byteLength;
    pushText(`${contentObjId} 0 obj\n<< /Length ${streamBytes.byteLength} >>\nstream\n`);
    pushBytes(streamBytes);
    pushText('endstream\nendobj\n');

    // Image XObject (raw JPEG /DCTDecode)
    offsets[imageObjId] = byteLength;
    pushText(
      `${imageObjId} 0 obj\n` +
        `<< /Type /XObject /Subtype /Image ` +
        `/Width ${Math.round(page.pixelWidth)} ` +
        `/Height ${Math.round(page.pixelHeight)} ` +
        `/ColorSpace /DeviceRGB ` +
        `/BitsPerComponent 8 ` +
        `/Filter /DCTDecode ` +
        `/Length ${page.jpegBytes.byteLength} >>\n` +
        `stream\n`
    );
    pushBytes(page.jpegBytes);
    pushText('\nendstream\nendobj\n');
  }

  // Info object
  const safeTitle = escapePdfString(metadata?.title ?? 'Sertifikat');
  offsets[infoObjId] = byteLength;
  pushText(
    `${infoObjId} 0 obj\n` +
      `<< /Title (${safeTitle}) /Creator (Campus Content Studio) /Producer (Campus Content Studio) >>\n` +
      `endobj\n`
  );

  // Cross-reference table (strictly 20 bytes per entry: "oooooooooo ggggg n \n")
  const xrefOffset = byteLength;
  pushText(`xref\n0 ${totalObjects + 1}\n`);
  pushText('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id++) {
    const offStr = String(offsets[id]).padStart(10, '0');
    pushText(`${offStr} 00000 n \n`);
  }

  // Trailer
  pushText(
    `trailer\n` +
      `<< /Size ${totalObjects + 1} /Root 1 0 R /Info ${infoObjId} 0 R >>\n` +
      `startxref\n${xrefOffset}\n%%EOF\n`
  );

  return new Blob(chunks, { type: 'application/pdf' });
}
