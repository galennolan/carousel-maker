export type PaperOrientation = 'landscape' | 'portrait';

export type CertificateTemplateId =
  | 'piagam-ubsi-resmi'
  | 'academic-classic'
  | 'modern-workshop'
  | 'corporate-clean'
  | 'custom-background';

export type AudiencePresetId = 'siswa' | 'mahasiswa' | 'dosen-guru' | 'umum';

export type TitleTypographyStyle = 'script' | 'serif' | 'sans';

export type FilenamePattern =
  | 'name'
  | 'name-affiliation'
  | 'index-name'
  | 'prefix-name';

export type PdfQualityPreset = 'standard' | 'print';

export interface SignatoryConfig {
  id: string;
  roleTitle: string;
  personName: string;
  personSubtext?: string;
  /** Custom uploaded signature PNG stored in IndexedDB */
  signatureAssetId: string | null;
  /** Built-in default signature path in /public (can be cleared by user) */
  defaultSignatureUrl?: string | null;
  /** Custom uploaded stamp/cap PNG stored in IndexedDB */
  stampAssetId: string | null;
  /** Built-in default stamp path in /public (can be cleared by user) */
  defaultStampUrl?: string | null;
}

export interface CertificateEventDetails {
  orientation: PaperOrientation;
  audiencePreset: AudiencePresetId;
  certificateTitle: string;
  titleStyle: TitleTypographyStyle;
  introText: string;
  showAffiliation: boolean;
  affiliationLabel: string;
  rolePrefix: string;
  defaultRole: string;
  activityHeadline: string;
  eventTheme: string;
  eventDate: string;
  eventLocation: string;
  extraNote: string;
  organizerLine1: string;
  organizerLine2: string;
  certificateNumberPrefix: string;
  showHeaderLogo: boolean;
  customHeaderLogoAssetId: string | null;
  /** When true on piagam-ubsi-resmi, displays official UBSI emblem & Kampus Digital Kreatif graphic from sample.pdf */
  useSampleOfficialBadges: boolean;
  showTopRightTagline: boolean;
  topRightTagline: string;
  signatoryCount: 1 | 2;
  signatories: [SignatoryConfig, SignatoryConfig];
  showPartnerLogos: boolean;
  useDefaultPartnerLogos: boolean;
  customPartnerLogoAssetIds: string[];
  customBackgroundAssetId: string | null;
  customTextTone: 'dark' | 'light';
  customVerticalOffsetPx: number;
}

export interface CertificateParticipant {
  id: string;
  index: number;
  name: string;
  affiliation: string;
  role?: string;
  certificateNumber?: string;
}

export interface CertificateDraftState {
  version: 1;
  templateId: CertificateTemplateId;
  eventDetails: CertificateEventDetails;
  rawSpreadsheetText: string;
  skipFirstRowAsHeader: 'auto' | 'yes' | 'no';
  participants: CertificateParticipant[];
  filenamePattern: FilenamePattern;
  pdfQuality: PdfQualityPreset;
  updatedAt: number;
}

export const DEFAULT_SAMPLE_PARTNER_LOGOS: string[] = [
  '/certificate-assets/partner-01-dico.png',
  '/certificate-assets/partner-02-kian.png',
  '/certificate-assets/partner-03-apai.png',
  '/certificate-assets/partner-04-newsbsi.png',
  '/certificate-assets/partner-05-milenia.png',
  '/certificate-assets/partner-06-sukabumi.png',
  '/certificate-assets/partner-07-pantura.png',
  '/certificate-assets/partner-08-solohitz.png',
  '/certificate-assets/partner-09-khatulistiwa.png',
];
