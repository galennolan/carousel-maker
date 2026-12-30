import type { CertificateTemplateId, PaperOrientation } from '../types';

export interface CertificateTemplateMeta {
  id: CertificateTemplateId;
  name: string;
  badge: string;
  description: string;
  accentPreview: {
    bg: string;
    primary: string;
    secondary: string;
  };
}

/**
 * Native logical canvas size matching exact A4 aspect ratio (297 : 210 = sqrt(2))
 * at ~96 DPI logical layout coordinates (scaled cleanly by pixelRatio during PDF capture).
 */
export const CERT_A4_LONG_PX = 1123;
export const CERT_A4_SHORT_PX = 794;

export function getCertificateDimensions(orientation: PaperOrientation): {
  width: number;
  height: number;
} {
  return orientation === 'landscape'
    ? { width: CERT_A4_LONG_PX, height: CERT_A4_SHORT_PX }
    : { width: CERT_A4_SHORT_PX, height: CERT_A4_LONG_PX };
}

/**
 * Dynamically scales recipient name font size so short names command authority
 * while long academic names with multiple degrees never overflow or wrap awkwardly.
 */
export function computeRecipientNameFontSize(
  name: string,
  orientation: PaperOrientation
): number {
  const len = name.trim().length;
  const isPortrait = orientation === 'portrait';

  if (len <= 20) return isPortrait ? 38 : 46;
  if (len <= 28) return isPortrait ? 33 : 41;
  if (len <= 36) return isPortrait ? 28 : 35;
  if (len <= 46) return isPortrait ? 24 : 30;
  return isPortrait ? 21 : 25;
}

export const CERTIFICATE_TEMPLATES: CertificateTemplateMeta[] = [
  {
    id: 'piagam-ubsi-resmi',
    name: 'Piagam Resmi Kampus (Default)',
    badge: 'Sesuai Referensi PDF',
    description:
      'Pita merah-putih & navy-emas resmi, watermark diamond, badge Kampus Digital Kreatif, stempel + TTD overlap, & baris logo partner.',
    accentPreview: {
      bg: '#F8FAFC',
      primary: '#0B023E',
      secondary: '#DF0B2B',
    },
  },
  {
    id: 'academic-classic',
    name: 'Akademik Klasik',
    badge: 'Dosen / Guru / Seminar',
    description:
      'Bingkai ganda garis emas & navy bergaya piagam akademik formal di atas kertas krem hangat.',
    accentPreview: {
      bg: '#FCFBF7',
      primary: '#172554',
      secondary: '#B48A3E',
    },
  },
  {
    id: 'modern-workshop',
    name: 'Modern Editorial Tech',
    badge: 'Mahasiswa / Bootcamp',
    description:
      'Komposisi editorial modern dengan pita vertikal warna brand tegas, tipografi kontemporer bersih untuk workshop & IT.',
    accentPreview: {
      bg: '#FFFFFF',
      primary: '#0B023E',
      secondary: '#2563EB',
    },
  },
  {
    id: 'corporate-clean',
    name: 'Universal Profesional',
    badge: 'Umum / Komunitas',
    description:
      'Desain minimalis berwibawa yang fleksibel untuk webinar umum, sertifikat komunitas, panitia, maupun perusahaan.',
    accentPreview: {
      bg: '#FFFFFF',
      primary: '#0F172A',
      secondary: '#0EA5E9',
    },
  },
  {
    id: 'custom-background',
    name: 'Upload Desain Sendiri',
    badge: 'Kustom PNG / JPG',
    description:
      'Gunakan gambar background sertifikat kosongan dari desainer Anda (mendukung A4 Landscape & Portrait).',
    accentPreview: {
      bg: '#F1F5F9',
      primary: '#334155',
      secondary: '#64748B',
    },
  },
];
