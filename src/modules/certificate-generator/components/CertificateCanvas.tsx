import React from 'react';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import { resolveBrandDefaultLogo, type BrandConfig } from '@/types/studio';
import { resolveCertificateNumber } from '../core/filenameFormatter';
import {
  computeRecipientNameFontSize,
  getCertificateDimensions,
} from '../templates/registry';
import {
  DEFAULT_SAMPLE_PARTNER_LOGOS,
  type CertificateEventDetails,
  type CertificateParticipant,
  type CertificateTemplateId,
  type SignatoryConfig,
  type TitleTypographyStyle,
} from '../types';

export interface CertificateCanvasProps {
  templateId: CertificateTemplateId;
  eventDetails: CertificateEventDetails;
  participant: CertificateParticipant;
  participantZeroIndex: number;
  brand: BrandConfig;
  imageQuality?: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
}

function getTitleFontFamily(style: TitleTypographyStyle): string {
  switch (style) {
    case 'script':
      return '"Dancing Script", Georgia, cursive';
    case 'serif':
      return '"Playfair Display", Georgia, "Times New Roman", serif';
    case 'sans':
      return '"Plus Jakarta Sans", "Inter", system-ui, sans-serif';
  }
}

interface SignatoryBlockProps {
  signatory: SignatoryConfig;
  isPortrait: boolean;
  compact: boolean;
  textColor: string;
  mutedColor: string;
  showRuleLine?: boolean;
  ruleColor?: string;
  imageQuality: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
}

const SignatoryBlock: React.FC<SignatoryBlockProps> = ({
  signatory,
  isPortrait,
  compact,
  textColor,
  mutedColor,
  showRuleLine = false,
  ruleColor = '#CBD5E1',
  imageQuality,
  assetOverrides,
}) => {
  const uploadedSigUrl = useAssetUrl(
    signatory.signatureAssetId,
    imageQuality,
    assetOverrides
  );
  const uploadedStampUrl = useAssetUrl(
    signatory.stampAssetId,
    imageQuality,
    assetOverrides
  );

  const sigUrl = uploadedSigUrl ?? signatory.defaultSignatureUrl ?? null;
  const stampUrl = uploadedStampUrl ?? signatory.defaultStampUrl ?? null;

  const stageHeight = compact ? 74 : isPortrait ? 86 : 84;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        minWidth: compact ? 210 : 250,
        maxWidth: 320,
      }}
    >
      {signatory.roleTitle ? (
        <div
          style={{
            fontSize: compact ? 13.5 : 15.5,
            fontWeight: 500,
            color: textColor,
            lineHeight: 1.25,
            marginBottom: 2,
          }}
        >
          {signatory.roleTitle}
        </div>
      ) : null}

      <div
        style={{
          position: 'relative',
          width: compact ? 210 : 246,
          height: stageHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {stampUrl ? (
          <img
            src={stampUrl}
            alt="Stempel"
            crossOrigin="anonymous"
            style={{
              position: 'absolute',
              left: sigUrl ? (compact ? 14 : 22) : '50%',
              top: '50%',
              transform: sigUrl ? 'translateY(-50%)' : 'translate(-50%, -50%)',
              width: compact ? 78 : 92,
              height: compact ? 78 : 92,
              objectFit: 'contain',
              opacity: 0.92,
              zIndex: 1,
            }}
          />
        ) : null}

        {sigUrl ? (
          <img
            src={sigUrl}
            alt="Tanda Tangan"
            crossOrigin="anonymous"
            style={{
              position: 'relative',
              zIndex: 2,
              maxWidth: compact ? 155 : 178,
              maxHeight: stageHeight - 2,
              objectFit: 'contain',
              transform: stampUrl ? 'translateX(22px)' : 'none',
            }}
          />
        ) : null}
      </div>

      {showRuleLine ? (
        <div
          style={{
            width: compact ? 180 : 210,
            height: 1.5,
            backgroundColor: ruleColor,
            marginBottom: 5,
          }}
        />
      ) : null}

      <div
        style={{
          fontSize: compact ? 13.5 : 15,
          fontWeight: 700,
          color: textColor,
          lineHeight: 1.25,
        }}
      >
        {signatory.personName}
      </div>

      {signatory.personSubtext ? (
        <div
          style={{
            fontSize: 12,
            fontWeight: 500,
            color: mutedColor,
            marginTop: 1,
          }}
        >
          {signatory.personSubtext}
        </div>
      ) : null}
    </div>
  );
};

const PartnerLogoItem: React.FC<{
  assetId?: string;
  staticSrc?: string;
  maxHeight: number;
  imageQuality: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
}> = ({ assetId, staticSrc, maxHeight, imageQuality, assetOverrides }) => {
  const uploadedUrl = useAssetUrl(assetId, imageQuality, assetOverrides);
  const src = uploadedUrl ?? staticSrc ?? null;
  if (!src) return null;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        borderRadius: 6,
        padding: '3px 7px',
        height: maxHeight + 6,
      }}
    >
      <img
        src={src}
        alt="Partner"
        crossOrigin="anonymous"
        style={{
          maxHeight,
          maxWidth: maxHeight * 2.9,
          width: 'auto',
          height: 'auto',
          objectFit: 'contain',
        }}
      />
    </div>
  );
};

export const CertificateCanvas: React.FC<CertificateCanvasProps> = ({
  templateId,
  eventDetails,
  participant,
  participantZeroIndex,
  brand,
  imageQuality = 'thumbnail',
  assetOverrides,
}) => {
  const { orientation } = eventDetails;
  const isPortrait = orientation === 'portrait';
  const { width, height } = getCertificateDimensions(orientation);

  // Resolve header logo (custom -> sample emblem / brand uploaded -> brand default)
  const customHeaderLogoUrl = useAssetUrl(
    eventDetails.customHeaderLogoAssetId,
    imageQuality,
    assetOverrides
  );
  const brandUploadedLogoUrl = useAssetUrl(
    brand.logoAssetId,
    imageQuality,
    assetOverrides
  );
  const brandFallbackLogo = resolveBrandDefaultLogo(brand).url;

  const customBgUrl = useAssetUrl(
    eventDetails.customBackgroundAssetId,
    imageQuality,
    assetOverrides
  );

  const headerLogoUrl =
    customHeaderLogoUrl ??
    (templateId === 'piagam-ubsi-resmi' && eventDetails.useSampleOfficialBadges
      ? '/certificate-assets/ubsi-emblem.png'
      : brandUploadedLogoUrl ?? brandFallbackLogo ?? '/UBSI.png');

  const resolvedCertNumber = resolveCertificateNumber(
    eventDetails.certificateNumberPrefix,
    participant,
    participantZeroIndex
  );

  const recipientName = participant.name.trim() || 'Nama Peserta';
  const recipientAffiliation = participant.affiliation.trim();
  const recipientRole = (participant.role?.trim() || eventDetails.defaultRole || '').trim();
  const nameFontSize = computeRecipientNameFontSize(recipientName, orientation);

  const roleHeadlineText = [
    eventDetails.rolePrefix.trim(),
    recipientRole,
    eventDetails.activityHeadline.trim(),
  ]
    .filter(Boolean)
    .join(' ');

  const activeSignatories =
    eventDetails.signatoryCount === 2
      ? [eventDetails.signatories[0], eventDetails.signatories[1]]
      : [eventDetails.signatories[0]];

  const hasPartnerStrip =
    eventDetails.showPartnerLogos &&
    (eventDetails.customPartnerLogoAssetIds.length > 0 ||
      eventDetails.useDefaultPartnerLogos);

  const isDefaultKdkTagline =
    eventDetails.useSampleOfficialBadges &&
    eventDetails.topRightTagline
      .trim()
      .toUpperCase()
      .replace(/\s+/g, ' ') === 'KAMPUS DIGITAL KREATIF';

  const renderPartnerLogosStrip = (maxLogoH: number) => {
    if (!hasPartnerStrip) return null;
    if (eventDetails.customPartnerLogoAssetIds.length > 0) {
      return eventDetails.customPartnerLogoAssetIds.map((id) => (
        <PartnerLogoItem
          key={id}
          assetId={id}
          maxHeight={maxLogoH}
          imageQuality={imageQuality}
          assetOverrides={assetOverrides}
        />
      ));
    }
    if (eventDetails.useDefaultPartnerLogos) {
      return DEFAULT_SAMPLE_PARTNER_LOGOS.map((src) => (
        <PartnerLogoItem
          key={src}
          staticSrc={src}
          maxHeight={maxLogoH}
          imageQuality={imageQuality}
          assetOverrides={assetOverrides}
        />
      ));
    }
    return null;
  };

  // ============================================================================
  // TEMPLATE 1: PIAGAM RESMI KAMPUS (1:1 Modular Reference from sample.pdf)
  // ============================================================================
  if (templateId === 'piagam-ubsi-resmi') {
    const compactVertical =
      Boolean(resolvedCertNumber) ||
      (eventDetails.showAffiliation && Boolean(recipientAffiliation)) ||
      Boolean(eventDetails.extraNote);

    return (
      <div
        style={{
          position: 'relative',
          width,
          height,
          overflow: 'hidden',
          backgroundColor: '#FFFFFF',
          fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
          color: '#0A0A0A',
          userSelect: 'none',
        }}
      >
        {/* Subtle Diamond Paper Background */}
        <img
          src="/certificate-assets/bg-diamond.jpg"
          alt=""
          crossOrigin="anonymous"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.94,
            pointerEvents: 'none',
          }}
        />

        {/* Top-Left Red & White 3D Ribbon */}
        <img
          src="/certificate-assets/ribbon-red-tl.png"
          alt=""
          crossOrigin="anonymous"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: isPortrait ? 305 : 430,
            height: 'auto',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />

        {/* Top-Right Navy & Gold Wave Ribbon */}
        <img
          src="/certificate-assets/ribbon-navy-tr.svg"
          alt=""
          crossOrigin="anonymous"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: isPortrait ? 315 : 445,
            height: 'auto',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />

        {/* Bottom-Left Navy & Gold Wave + Dotted Mesh */}
        <img
          src="/certificate-assets/ribbon-navy-bl.svg"
          alt=""
          crossOrigin="anonymous"
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            width: isPortrait ? 275 : 395,
            height: 'auto',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />

        {/* Bottom-Right Red & White 3D Folded Ribbon */}
        <img
          src="/certificate-assets/ribbon-red-br.png"
          alt=""
          crossOrigin="anonymous"
          style={{
            position: 'absolute',
            bottom: 0,
            right: 0,
            width: isPortrait ? 235 : 335,
            height: 'auto',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />

        {/* Top-Left Official University Emblem */}
        {eventDetails.showHeaderLogo && headerLogoUrl ? (
          <img
            src={headerLogoUrl}
            alt="Logo Institusi"
            crossOrigin="anonymous"
            style={{
              position: 'absolute',
              top: isPortrait ? 24 : 26,
              left: isPortrait ? 52 : 98,
              width: isPortrait ? 118 : 154,
              height: isPortrait ? 118 : 154,
              objectFit: 'contain',
              zIndex: 4,
              filter: 'drop-shadow(0 4px 10px rgba(11, 2, 62, 0.16))',
            }}
          />
        ) : null}

        {/* Top-Right Tagline ("KAMPUS DIGITAL KREATIF" official graphic or custom text) */}
        {eventDetails.showTopRightTagline && eventDetails.topRightTagline.trim() ? (
          <div
            style={{
              position: 'absolute',
              top: isPortrait ? 18 : 24,
              right: isPortrait ? 18 : 28,
              zIndex: 4,
              textAlign: 'right',
            }}
          >
            {isDefaultKdkTagline ? (
              <img
                src="/certificate-assets/kampus-digital-kreatif.png"
                alt="Kampus Digital Kreatif"
                crossOrigin="anonymous"
                style={{
                  width: isPortrait ? 105 : 138,
                  height: 'auto',
                  objectFit: 'contain',
                }}
              />
            ) : (
              <div
                style={{
                  fontFamily: '"Space Grotesk", "Plus Jakarta Sans", sans-serif',
                  fontSize: isPortrait ? 14 : 18,
                  fontWeight: 700,
                  letterSpacing: '0.16em',
                  lineHeight: 1.2,
                  color: '#FFFFFF',
                  whiteSpace: 'pre-line',
                  textTransform: 'uppercase',
                  textShadow: '0 2px 6px rgba(0,0,0,0.35)',
                }}
              >
                {eventDetails.topRightTagline}
              </div>
            )}
          </div>
        ) : null}

        {/* Main Center Content Area */}
        <div
          style={{
            position: 'absolute',
            top: isPortrait ? 168 : compactVertical ? 76 : 92,
            bottom: hasPartnerStrip
              ? isPortrait
                ? 112
                : 78
              : isPortrait
                ? 64
                : 38,
            left: isPortrait ? 48 : 110,
            right: isPortrait ? 48 : 110,
            zIndex: 5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {/* Title + Certificate Number + Intro */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontFamily: getTitleFontFamily(eventDetails.titleStyle),
                fontSize:
                  eventDetails.titleStyle === 'script'
                    ? isPortrait
                      ? 56
                      : 66
                    : isPortrait
                      ? 42
                      : 50,
                fontWeight: 700,
                lineHeight: 1.08,
                color: '#09090B',
                letterSpacing:
                  eventDetails.titleStyle === 'sans' ? '0.06em' : 'normal',
                textTransform:
                  eventDetails.titleStyle === 'sans' ? 'uppercase' : 'none',
              }}
            >
              {eventDetails.certificateTitle}
            </div>

            {resolvedCertNumber ? (
              <div
                style={{
                  marginTop: 4,
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: '#334155',
                  letterSpacing: '0.04em',
                }}
              >
                Nomor: {resolvedCertNumber}
              </div>
            ) : null}

            {eventDetails.introText ? (
              <div
                style={{
                  marginTop: compactVertical ? 6 : 10,
                  fontSize: isPortrait ? 17 : 18.5,
                  fontWeight: 500,
                  color: '#111827',
                }}
              >
                {eventDetails.introText}
              </div>
            ) : null}
          </div>

          {/* Recipient Name + Affiliation + Role */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              maxWidth: isPortrait ? 670 : 880,
              marginTop: isPortrait ? 6 : 2,
            }}
          >
            <div
              style={{
                fontSize: nameFontSize,
                fontWeight: 800,
                lineHeight: 1.16,
                color: '#09090B',
                letterSpacing: '-0.01em',
                wordBreak: 'break-word',
              }}
            >
              {recipientName}
            </div>

            {eventDetails.showAffiliation && recipientAffiliation ? (
              <div
                style={{
                  marginTop: 5,
                  fontSize: isPortrait ? 16.5 : 18,
                  fontWeight: 600,
                  color: '#334155',
                }}
              >
                {recipientAffiliation}
              </div>
            ) : null}

            {roleHeadlineText ? (
              <div
                style={{
                  marginTop: compactVertical ? 8 : 12,
                  fontSize: isPortrait ? 18.5 : 21.5,
                  fontWeight: 800,
                  color: '#09090B',
                  lineHeight: 1.28,
                }}
              >
                {roleHeadlineText}
              </div>
            ) : null}
          </div>

          {/* Event Theme, Date, Location, Extra Note & Organizer */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              maxWidth: isPortrait ? 660 : 860,
            }}
          >
            {eventDetails.eventTheme ? (
              <div
                style={{
                  fontSize: isPortrait ? 16.5 : 19.5,
                  fontWeight: 700,
                  fontStyle: 'italic',
                  color: '#0F172A',
                  lineHeight: 1.32,
                }}
              >
                {eventDetails.eventTheme}
              </div>
            ) : null}

            {eventDetails.eventDate ? (
              <div
                style={{
                  marginTop: 2,
                  fontSize: isPortrait ? 16.5 : 19.5,
                  fontWeight: 700,
                  color: '#0F172A',
                  lineHeight: 1.3,
                }}
              >
                {eventDetails.eventDate}
              </div>
            ) : null}

            {eventDetails.eventLocation ? (
              <div
                style={{
                  fontSize: isPortrait ? 16.5 : 19.5,
                  fontWeight: 700,
                  color: '#0F172A',
                  lineHeight: 1.3,
                }}
              >
                {eventDetails.eventLocation}
              </div>
            ) : null}

            {eventDetails.extraNote ? (
              <div
                style={{
                  marginTop: 5,
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#1E293B',
                  backgroundColor: 'rgba(15, 23, 42, 0.06)',
                  padding: '2px 12px',
                  borderRadius: 999,
                }}
              >
                {eventDetails.extraNote}
              </div>
            ) : null}

            {(eventDetails.organizerLine1 || eventDetails.organizerLine2) ? (
              <div
                style={{
                  marginTop: isPortrait ? 18 : compactVertical ? 10 : 14,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                {eventDetails.organizerLine1 ? (
                  <div
                    style={{
                      fontSize: isPortrait ? 20.5 : 24.5,
                      fontWeight: 800,
                      color: '#09090B',
                      lineHeight: 1.24,
                    }}
                  >
                    {eventDetails.organizerLine1}
                  </div>
                ) : null}
                {eventDetails.organizerLine2 ? (
                  <div
                    style={{
                      fontSize: isPortrait ? 20.5 : 24.5,
                      fontWeight: 800,
                      color: '#09090B',
                      lineHeight: 1.24,
                    }}
                  >
                    {eventDetails.organizerLine2}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Signatories (1 centered or 2 balanced) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent:
                activeSignatories.length === 2 ? 'space-around' : 'center',
              width: '100%',
              maxWidth: isPortrait ? 650 : 760,
              gap: 32,
              marginTop: isPortrait ? 12 : 4,
            }}
          >
            {activeSignatories.map((sig) => (
              <SignatoryBlock
                key={sig.id}
                signatory={sig}
                isPortrait={isPortrait}
                compact={compactVertical || activeSignatories.length === 2}
                textColor="#09090B"
                mutedColor="#475569"
                imageQuality={imageQuality}
                assetOverrides={assetOverrides}
              />
            ))}
          </div>
        </div>

        {/* Bottom Partner / Media Sponsor Logos Strip */}
        {hasPartnerStrip ? (
          <div
            style={{
              position: 'absolute',
              bottom: isPortrait ? 18 : 14,
              left: isPortrait ? 72 : 104,
              right: isPortrait ? 86 : 138,
              zIndex: 6,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: isPortrait ? '6px 10px' : '6px 12px',
            }}
          >
            {renderPartnerLogosStrip(isPortrait ? 30 : 36)}
          </div>
        ) : null}
      </div>
    );
  }

  // ============================================================================
  // TEMPLATE 2: AKADEMIK KLASIK (Warm Archival Cream, Double Gold & Navy Frame)
  // ============================================================================
  if (templateId === 'academic-classic') {
    const primary = brand.primaryColor || '#172554';
    const gold = '#B48A3E';

    return (
      <div
        style={{
          position: 'relative',
          width,
          height,
          overflow: 'hidden',
          backgroundColor: '#FCFBF7',
          fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
          color: '#1E293B',
          userSelect: 'none',
        }}
      >
        {/* Classic Double Architectural Frame SVG */}
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          <rect
            x={24}
            y={24}
            width={width - 48}
            height={height - 48}
            fill="none"
            stroke={primary}
            strokeWidth={3}
          />
          <rect
            x={34}
            y={34}
            width={width - 68}
            height={height - 68}
            fill="none"
            stroke={gold}
            strokeWidth={1.5}
          />
          {/* Corner geometric finials */}
          {[
            [24, 24, 1, 1],
            [width - 24, 24, -1, 1],
            [24, height - 24, 1, -1],
            [width - 24, height - 24, -1, -1],
          ].map(([cx, cy, sx, sy], idx) => (
            <g
              key={idx}
              transform={`translate(${cx}, ${cy}) scale(${sx}, ${sy})`}
            >
              <path
                d="M 0 0 L 44 0 L 44 6 L 6 6 L 6 44 L 0 44 Z"
                fill={primary}
              />
              <rect x={14} y={14} width={12} height={12} fill={gold} />
            </g>
          ))}
        </svg>

        <div
          style={{
            position: 'absolute',
            inset: isPortrait ? '56px 54px' : '48px 76px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            textAlign: 'center',
          }}
        >
          {/* Crest + Institution Header */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {eventDetails.showHeaderLogo && headerLogoUrl ? (
              <img
                src={headerLogoUrl}
                alt="Logo"
                crossOrigin="anonymous"
                style={{
                  height: isPortrait ? 76 : 68,
                  width: 'auto',
                  objectFit: 'contain',
                  marginBottom: 8,
                }}
              />
            ) : null}
            {eventDetails.organizerLine1 ? (
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: primary,
                }}
              >
                {eventDetails.organizerLine1}
                {eventDetails.organizerLine2 ? ` — ${eventDetails.organizerLine2}` : ''}
              </div>
            ) : null}
          </div>

          {/* Serif Title & Number */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div
              style={{
                fontFamily: '"Playfair Display", Georgia, serif',
                fontSize: isPortrait ? 44 : 52,
                fontWeight: 700,
                color: primary,
                lineHeight: 1.1,
              }}
            >
              {eventDetails.certificateTitle}
            </div>
            {resolvedCertNumber ? (
              <div
                style={{
                  marginTop: 6,
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#64748B',
                  letterSpacing: '0.06em',
                }}
              >
                No. {resolvedCertNumber}
              </div>
            ) : null}
            <div
              style={{
                width: 120,
                height: 2,
                backgroundColor: gold,
                marginTop: 10,
              }}
            />
          </div>

          {/* Recipient Block */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              maxWidth: isPortrait ? 640 : 860,
            }}
          >
            {eventDetails.introText ? (
              <div style={{ fontSize: 16, color: '#475569', fontStyle: 'italic' }}>
                {eventDetails.introText}
              </div>
            ) : null}
            <div
              style={{
                marginTop: 8,
                fontFamily: '"Playfair Display", Georgia, serif',
                fontSize: nameFontSize,
                fontWeight: 700,
                color: '#0F172A',
                lineHeight: 1.18,
              }}
            >
              {recipientName}
            </div>
            {eventDetails.showAffiliation && recipientAffiliation ? (
              <div
                style={{
                  marginTop: 6,
                  fontSize: 17,
                  fontWeight: 600,
                  color: primary,
                }}
              >
                {recipientAffiliation}
              </div>
            ) : null}
          </div>

          {/* Activity Details */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              maxWidth: isPortrait ? 630 : 820,
              gap: 4,
            }}
          >
            {roleHeadlineText ? (
              <div style={{ fontSize: 18.5, fontWeight: 700, color: '#1E293B' }}>
                {roleHeadlineText}
              </div>
            ) : null}
            {eventDetails.eventTheme ? (
              <div
                style={{
                  fontFamily: '"Playfair Display", Georgia, serif',
                  fontSize: 18,
                  fontStyle: 'italic',
                  color: '#334155',
                  lineHeight: 1.35,
                }}
              >
                {eventDetails.eventTheme}
              </div>
            ) : null}
            <div style={{ fontSize: 15.5, fontWeight: 600, color: '#475569', marginTop: 2 }}>
              {[eventDetails.eventDate, eventDetails.eventLocation]
                .filter(Boolean)
                .join(' • ')}
            </div>
            {eventDetails.extraNote ? (
              <div
                style={{
                  marginTop: 4,
                  fontSize: 14,
                  fontWeight: 700,
                  color: primary,
                  border: `1px solid ${gold}`,
                  padding: '2px 14px',
                  borderRadius: 999,
                }}
              >
                {eventDetails.extraNote}
              </div>
            ) : null}
          </div>

          {/* Signatories + Optional Partners */}
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                display: 'flex',
                justifyContent:
                  activeSignatories.length === 2 ? 'space-around' : 'center',
                width: '100%',
                maxWidth: 740,
              }}
            >
              {activeSignatories.map((sig) => (
                <SignatoryBlock
                  key={sig.id}
                  signatory={sig}
                  isPortrait={isPortrait}
                  compact
                  textColor="#0F172A"
                  mutedColor="#64748B"
                  showRuleLine
                  ruleColor={gold}
                  imageQuality={imageQuality}
                  assetOverrides={assetOverrides}
                />
              ))}
            </div>

            {hasPartnerStrip ? (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: '4px 10px',
                }}
              >
                {renderPartnerLogosStrip(26)}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // TEMPLATE 3: MODERN EDITORIAL TECH (Left Architectural Spine, Asymmetric)
  // ============================================================================
  if (templateId === 'modern-workshop') {
    const primary = brand.primaryColor || '#0B023E';
    const accent = brand.accentColor || '#DF0B2B';

    return (
      <div
        style={{
          position: 'relative',
          width,
          height,
          overflow: 'hidden',
          backgroundColor: '#FFFFFF',
          fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
          color: '#0F172A',
          userSelect: 'none',
          display: 'flex',
          flexDirection: isPortrait ? 'column' : 'row',
        }}
      >
        {/* Structural Brand Spine */}
        <div
          style={{
            position: 'relative',
            width: isPortrait ? '100%' : 92,
            height: isPortrait ? 86 : '100%',
            backgroundColor: primary,
            flexShrink: 0,
            display: 'flex',
            flexDirection: isPortrait ? 'row' : 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: isPortrait ? '0 36px' : '36px 0',
          }}
        >
          <div
            style={{
              width: isPortrait ? 56 : 8,
              height: isPortrait ? 8 : 72,
              backgroundColor: accent,
              borderRadius: 99,
            }}
          />
          {eventDetails.showTopRightTagline && eventDetails.topRightTagline.trim() ? (
            <div
              style={{
                color: 'rgba(255,255,255,0.85)',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                writingMode: isPortrait ? 'horizontal-tb' : 'vertical-rl',
                transform: isPortrait ? 'none' : 'rotate(180deg)',
              }}
            >
              {eventDetails.topRightTagline.replace(/\s+/g, ' ')}
            </div>
          ) : null}
        </div>

        {/* Asymmetric Editorial Content */}
        <div
          style={{
            flex: 1,
            padding: isPortrait ? '42px 54px 36px' : '46px 68px 34px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {/* Header Row: Logo + Organizer + Cert Number */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 20,
              borderBottom: '1.5px solid #E2E8F0',
              paddingBottom: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {eventDetails.showHeaderLogo && headerLogoUrl ? (
                <img
                  src={headerLogoUrl}
                  alt="Logo"
                  crossOrigin="anonymous"
                  style={{ height: 56, width: 'auto', objectFit: 'contain' }}
                />
              ) : null}
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: primary }}>
                  {eventDetails.organizerLine1}
                </div>
                {eventDetails.organizerLine2 ? (
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: '#64748B' }}>
                    {eventDetails.organizerLine2}
                  </div>
                ) : null}
              </div>
            </div>

            {resolvedCertNumber ? (
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: primary,
                  backgroundColor: '#F1F5F9',
                  padding: '6px 12px',
                  borderRadius: 8,
                }}
              >
                ID: {resolvedCertNumber}
              </div>
            ) : null}
          </div>

          {/* Main Left-Aligned Body */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                fontSize: isPortrait ? 38 : 44,
                fontWeight: 800,
                color: primary,
                letterSpacing: '-0.02em',
                lineHeight: 1.08,
              }}
            >
              {eventDetails.certificateTitle}
            </div>

            {eventDetails.introText ? (
              <div style={{ fontSize: 16, fontWeight: 500, color: '#64748B' }}>
                {eventDetails.introText}
              </div>
            ) : null}

            <div
              style={{
                fontSize: nameFontSize,
                fontWeight: 800,
                color: '#09090B',
                lineHeight: 1.15,
                paddingLeft: 16,
                borderLeft: `5px solid ${accent}`,
                marginTop: 4,
                marginBottom: 4,
              }}
            >
              {recipientName}
              {eventDetails.showAffiliation && recipientAffiliation ? (
                <div
                  style={{
                    fontSize: 17,
                    fontWeight: 600,
                    color: '#475569',
                    marginTop: 4,
                  }}
                >
                  {recipientAffiliation}
                </div>
              ) : null}
            </div>

            {roleHeadlineText ? (
              <div style={{ fontSize: 19, fontWeight: 800, color: '#0F172A', marginTop: 4 }}>
                {roleHeadlineText}
              </div>
            ) : null}

            {eventDetails.eventTheme ? (
              <div
                style={{
                  fontSize: 17.5,
                  fontWeight: 600,
                  color: '#334155',
                  lineHeight: 1.35,
                  maxWidth: 820,
                }}
              >
                {eventDetails.eventTheme}
              </div>
            ) : null}

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '6px 20px',
                marginTop: 4,
                fontSize: 14.5,
                fontWeight: 600,
                color: '#475569',
              }}
            >
              {eventDetails.eventDate ? <span>{eventDetails.eventDate}</span> : null}
              {eventDetails.eventLocation ? <span>• {eventDetails.eventLocation}</span> : null}
              {eventDetails.extraNote ? (
                <span style={{ color: accent, fontWeight: 700 }}>
                  • {eventDetails.extraNote}
                </span>
              ) : null}
            </div>
          </div>

          {/* Footer Signatories & Partner Logos */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent:
                  activeSignatories.length === 2 ? 'space-between' : 'flex-end',
                paddingRight: activeSignatories.length === 1 ? 28 : 0,
              }}
            >
              {activeSignatories.map((sig) => (
                <SignatoryBlock
                  key={sig.id}
                  signatory={sig}
                  isPortrait={isPortrait}
                  compact
                  textColor="#0F172A"
                  mutedColor="#64748B"
                  showRuleLine
                  ruleColor="#CBD5E1"
                  imageQuality={imageQuality}
                  assetOverrides={assetOverrides}
                />
              ))}
            </div>

            {hasPartnerStrip ? (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '4px 10px',
                  borderTop: '1px solid #F1F5F9',
                  paddingTop: 8,
                }}
              >
                {renderPartnerLogosStrip(25)}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // TEMPLATE 4: UNIVERSAL PROFESIONAL (Clean Institutional / Community / General)
  // ============================================================================
  if (templateId === 'corporate-clean') {
    const primary = brand.primaryColor || '#0F172A';
    const accent = brand.accentColor || '#0EA5E9';

    return (
      <div
        style={{
          position: 'relative',
          width,
          height,
          overflow: 'hidden',
          backgroundColor: '#FFFFFF',
          fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
          color: '#0F172A',
          userSelect: 'none',
        }}
      >
        {/* Top Accent Band */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 12,
            background: `linear-gradient(90deg, ${primary} 0%, ${primary} 72%, ${accent} 72%, ${accent} 100%)`,
          }}
        />

        {/* Subtle Inner Card Frame */}
        <div
          style={{
            position: 'absolute',
            inset: isPortrait ? '42px 44px 36px' : '38px 56px 30px',
            border: '1px solid #E2E8F0',
            borderRadius: 16,
            padding: isPortrait ? '36px 40px' : '32px 56px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            textAlign: 'center',
          }}
        >
          {/* Header Logo & Institution */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}>
              {eventDetails.showHeaderLogo && headerLogoUrl ? (
                <img
                  src={headerLogoUrl}
                  alt="Logo"
                  crossOrigin="anonymous"
                  style={{ height: 50, width: 'auto', objectFit: 'contain' }}
                />
              ) : null}
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
                  {eventDetails.organizerLine1}
                </div>
                {eventDetails.organizerLine2 ? (
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: '#64748B' }}>
                    {eventDetails.organizerLine2}
                  </div>
                ) : null}
              </div>
            </div>

            {resolvedCertNumber ? (
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#64748B' }}>
                No. {resolvedCertNumber}
              </div>
            ) : null}
          </div>

          {/* Title & Recipient */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              maxWidth: isPortrait ? 620 : 840,
            }}
          >
            <div
              style={{
                fontFamily: getTitleFontFamily(eventDetails.titleStyle),
                fontSize:
                  eventDetails.titleStyle === 'script'
                    ? 56
                    : isPortrait
                      ? 38
                      : 44,
                fontWeight: 800,
                color: primary,
                lineHeight: 1.12,
              }}
            >
              {eventDetails.certificateTitle}
            </div>

            {eventDetails.introText ? (
              <div style={{ marginTop: 10, fontSize: 16, color: '#64748B', fontWeight: 500 }}>
                {eventDetails.introText}
              </div>
            ) : null}

            <div
              style={{
                marginTop: 10,
                fontSize: nameFontSize,
                fontWeight: 800,
                color: '#09090B',
                lineHeight: 1.16,
              }}
            >
              {recipientName}
            </div>

            {eventDetails.showAffiliation && recipientAffiliation ? (
              <div
                style={{
                  marginTop: 6,
                  fontSize: 16.5,
                  fontWeight: 600,
                  color: '#475569',
                }}
              >
                {recipientAffiliation}
              </div>
            ) : null}

            <div
              style={{
                width: 88,
                height: 3,
                backgroundColor: accent,
                borderRadius: 99,
                marginTop: 14,
              }}
            />
          </div>

          {/* Event Info */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              maxWidth: isPortrait ? 620 : 800,
              gap: 4,
            }}
          >
            {roleHeadlineText ? (
              <div style={{ fontSize: 18.5, fontWeight: 800, color: '#0F172A' }}>
                {roleHeadlineText}
              </div>
            ) : null}
            {eventDetails.eventTheme ? (
              <div style={{ fontSize: 17, fontWeight: 600, color: '#334155', lineHeight: 1.35 }}>
                {eventDetails.eventTheme}
              </div>
            ) : null}
            <div style={{ fontSize: 15, fontWeight: 600, color: '#64748B', marginTop: 2 }}>
              {[eventDetails.eventDate, eventDetails.eventLocation]
                .filter(Boolean)
                .join('  |  ')}
            </div>
            {eventDetails.extraNote ? (
              <div style={{ fontSize: 13.5, fontWeight: 700, color: primary, marginTop: 2 }}>
                {eventDetails.extraNote}
              </div>
            ) : null}
          </div>

          {/* Signatories & Optional Partners */}
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                display: 'flex',
                justifyContent:
                  activeSignatories.length === 2 ? 'space-around' : 'center',
                width: '100%',
                maxWidth: 740,
              }}
            >
              {activeSignatories.map((sig) => (
                <SignatoryBlock
                  key={sig.id}
                  signatory={sig}
                  isPortrait={isPortrait}
                  compact
                  textColor="#0F172A"
                  mutedColor="#64748B"
                  showRuleLine
                  ruleColor="#CBD5E1"
                  imageQuality={imageQuality}
                  assetOverrides={assetOverrides}
                />
              ))}
            </div>

            {hasPartnerStrip ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 10px' }}>
                {renderPartnerLogosStrip(25)}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // TEMPLATE 5: CUSTOM BACKGROUND (Upload Own PNG/JPG Blank Certificate)
  // ============================================================================
  const isLightText = eventDetails.customTextTone === 'light';
  const fgPrimary = isLightText ? '#FFFFFF' : '#09090B';
  const fgSecondary = isLightText ? 'rgba(255,255,255,0.84)' : '#334155';

  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        overflow: 'hidden',
        backgroundColor: isLightText ? '#0F172A' : '#F8FAFC',
        fontFamily: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
        color: fgPrimary,
        userSelect: 'none',
      }}
    >
      {customBgUrl ? (
        <img
          src={customBgUrl}
          alt="Background Sertifikat"
          crossOrigin="anonymous"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      ) : (
        <div
          style={{
            position: 'absolute',
            inset: 24,
            border: '2px dashed #CBD5E1',
            borderRadius: 16,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            paddingTop: 18,
            color: '#94A3B8',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          Unggah gambar background A4 ({isPortrait ? 'Portrait' : 'Landscape'}) di tab Template
        </div>
      )}

      <div
        style={{
          position: 'absolute',
          inset: isPortrait ? '110px 56px 76px' : '74px 96px 56px',
          transform: `translateY(${eventDetails.customVerticalOffsetPx || 0}px)`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          textAlign: 'center',
        }}
      >
        <div>
          {eventDetails.certificateTitle ? (
            <div
              style={{
                fontFamily: getTitleFontFamily(eventDetails.titleStyle),
                fontSize: eventDetails.titleStyle === 'script' ? 60 : 46,
                fontWeight: 700,
                color: fgPrimary,
                lineHeight: 1.1,
              }}
            >
              {eventDetails.certificateTitle}
            </div>
          ) : null}
          {resolvedCertNumber ? (
            <div style={{ marginTop: 4, fontSize: 13.5, fontWeight: 600, color: fgSecondary }}>
              Nomor: {resolvedCertNumber}
            </div>
          ) : null}
          {eventDetails.introText ? (
            <div style={{ marginTop: 8, fontSize: 17.5, fontWeight: 500, color: fgSecondary }}>
              {eventDetails.introText}
            </div>
          ) : null}
        </div>

        <div style={{ maxWidth: isPortrait ? 650 : 860 }}>
          <div
            style={{
              fontSize: nameFontSize,
              fontWeight: 800,
              color: fgPrimary,
              lineHeight: 1.16,
            }}
          >
            {recipientName}
          </div>
          {eventDetails.showAffiliation && recipientAffiliation ? (
            <div style={{ marginTop: 6, fontSize: 18, fontWeight: 600, color: fgSecondary }}>
              {recipientAffiliation}
            </div>
          ) : null}
          {roleHeadlineText ? (
            <div style={{ marginTop: 10, fontSize: 20, fontWeight: 800, color: fgPrimary }}>
              {roleHeadlineText}
            </div>
          ) : null}
        </div>

        <div style={{ maxWidth: isPortrait ? 640 : 840 }}>
          {eventDetails.eventTheme ? (
            <div style={{ fontSize: 18.5, fontWeight: 700, fontStyle: 'italic', color: fgPrimary }}>
              {eventDetails.eventTheme}
            </div>
          ) : null}
          {eventDetails.eventDate ? (
            <div style={{ fontSize: 18, fontWeight: 700, color: fgPrimary, marginTop: 2 }}>
              {eventDetails.eventDate}
            </div>
          ) : null}
          {eventDetails.eventLocation ? (
            <div style={{ fontSize: 18, fontWeight: 700, color: fgPrimary }}>
              {eventDetails.eventLocation}
            </div>
          ) : null}
          {eventDetails.extraNote ? (
            <div style={{ fontSize: 14.5, fontWeight: 700, color: fgSecondary, marginTop: 4 }}>
              {eventDetails.extraNote}
            </div>
          ) : null}
          {(eventDetails.organizerLine1 || eventDetails.organizerLine2) ? (
            <div style={{ marginTop: 10, fontSize: 22, fontWeight: 800, color: fgPrimary, lineHeight: 1.25 }}>
              <div>{eventDetails.organizerLine1}</div>
              <div>{eventDetails.organizerLine2}</div>
            </div>
          ) : null}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: activeSignatories.length === 2 ? 'space-around' : 'center',
            width: '100%',
            maxWidth: 740,
          }}
        >
          {activeSignatories.map((sig) => (
            <SignatoryBlock
              key={sig.id}
              signatory={sig}
              isPortrait={isPortrait}
              compact
              textColor={fgPrimary}
              mutedColor={fgSecondary}
              imageQuality={imageQuality}
              assetOverrides={assetOverrides}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
