import React, { useEffect, useState } from 'react';
import { isColorDark } from '@/components/canvas/canvasPalette';
import { useAssetUrl } from '@/hooks/useAssetUrl';
import {
  resolveBrandDefaultLogo,
  type BrandConfig,
  type SlideFooterOverride,
} from '@/types/studio';

interface BrandElementProps {
  brand: BrandConfig;
  isDarkBackground: boolean;
  slideIndex: number;
  totalSlides: number;
  imageQuality?: 'thumbnail' | 'original';
  assetOverrides?: Record<string, string>;
  footerOverride?: SlideFooterOverride;
}

const DefaultBrandLogoBadge: React.FC<{ brand: BrandConfig }> = ({ brand }) => {
  const isUbsi =
    brand.shortName.toUpperCase() === 'UBSI' ||
    brand.institutionName.toLowerCase().includes('bina sarana informatika');

  if (isUbsi) {
    return (
      <svg width="74" height="78" viewBox="0 0 74 78" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect
          x="1.5"
          y="1.5"
          width="71"
          height="75"
          rx="9"
          fill="#1A329B"
          stroke="#FFFFFF"
          strokeWidth="2.2"
        />
        <circle cx="37" cy="34" r="22" fill="#E5E7EB" stroke="#FFFFFF" strokeWidth="1.8" />
        <circle cx="37" cy="34" r="15.5" fill="#FFFFFF" stroke="#1A329B" strokeWidth="1.4" />
        <path
          d="M27 36.5L32.5 28L37 33.5L41.5 27.5L47 36.5H27Z"
          fill="#DF0B2B"
          opacity="0.92"
        />
        <text
          x="37"
          y="43"
          textAnchor="middle"
          fill="#0B023E"
          fontFamily="Inter, sans-serif"
          fontSize="11"
          fontWeight="800"
          letterSpacing="0.04em"
        >
          {(brand.shortName || 'BSI').slice(0, 4).toUpperCase()}
        </text>
        <text
          x="37"
          y="69"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="Inter, sans-serif"
          fontSize="8.2"
          fontWeight="700"
          letterSpacing="0.06em"
        >
          UNIVERSITAS
        </text>
      </svg>
    );
  }

  // Clean modern monogram badge for custom/non-UBSI brands (e.g. JOYO, CGCOM)
  const bg = brand.primaryColor || '#0B023E';
  const accent = brand.accentColor || '#DF0B2B';
  const cleanHex = bg.replace('#', '');
  const r = parseInt(cleanHex.slice(0, 2), 16) || 0;
  const g = parseInt(cleanHex.slice(2, 4), 16) || 0;
  const b = parseInt(cleanHex.slice(4, 6), 16) || 0;
  const isBgLight = (0.299 * r + 0.587 * g + 0.114 * b) / 255 >= 0.58;
  const fg = isBgLight ? '#0F172A' : '#FFFFFF';
  const code = (brand.shortName || 'BRD').slice(0, 5).toUpperCase();

  return (
    <svg width="74" height="74" viewBox="0 0 74 74" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect
        x="2"
        y="2"
        width="70"
        height="70"
        rx="14"
        fill={bg}
        stroke={isBgLight ? 'rgba(15,23,42,0.22)' : 'rgba(255,255,255,0.4)'}
        strokeWidth="2.2"
      />
      <rect x="14" y="54" width="46" height="5" rx="2.5" fill={accent} />
      <text
        x="37"
        y="41"
        textAnchor="middle"
        fill={fg}
        fontFamily="Inter, system-ui, sans-serif"
        fontSize={code.length >= 5 ? '14.5' : '17'}
        fontWeight="900"
        letterSpacing="0.03em"
      >
        {code}
      </text>
    </svg>
  );
};

const AkreditasiUnggulBadge: React.FC<{ color: string }> = ({ color }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color }}>
    <svg width="26" height="50" viewBox="0 0 26 50" fill="none">
      <path
        d="M22 44C11 40 6 30 7 18C7.6 11 11 5.5 16 2"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse cx="11" cy="11" rx="4.5" ry="2.2" transform="rotate(-35 11 11)" fill={color} />
      <ellipse cx="7.5" cy="18" rx="4.8" ry="2.2" transform="rotate(-15 7.5 18)" fill={color} />
      <ellipse cx="7" cy="26" rx="4.8" ry="2.2" transform="rotate(10 7 26)" fill={color} />
      <ellipse cx="9.5" cy="34" rx="4.8" ry="2.2" transform="rotate(30 9.5 34)" fill={color} />
      <ellipse cx="15" cy="40.5" rx="4.8" ry="2.2" transform="rotate(48 15 40.5)" fill={color} />
    </svg>

    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        lineHeight: 1.05,
        textAlign: 'center',
        fontFamily: 'Inter, system-ui, sans-serif',
      }}
    >
      <span style={{ fontSize: 13.5, fontWeight: 700, letterSpacing: '0.04em' }}>AKREDITASI</span>
      <span style={{ fontSize: 9.5, fontWeight: 600, letterSpacing: '0.03em', marginTop: 2 }}>
        PERGURUAN TINGGI
      </span>
      <span style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.03em', marginTop: 3 }}>
        UNGGUL
      </span>
    </div>

    <svg width="26" height="50" viewBox="0 0 26 50" fill="none">
      <path
        d="M4 44C15 40 20 30 19 18C18.4 11 15 5.5 10 2"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse cx="15" cy="11" rx="4.5" ry="2.2" transform="rotate(35 15 11)" fill={color} />
      <ellipse cx="18.5" cy="18" rx="4.8" ry="2.2" transform="rotate(15 18.5 18)" fill={color} />
      <ellipse cx="19" cy="26" rx="4.8" ry="2.2" transform="rotate(-10 19 26)" fill={color} />
      <ellipse cx="16.5" cy="34" rx="4.8" ry="2.2" transform="rotate(-30 16.5 34)" fill={color} />
      <ellipse cx="11" cy="40.5" rx="4.8" ry="2.2" transform="rotate(-48 11 40.5)" fill={color} />
    </svg>
  </div>
);

const KampusDigitalKreatifWordmark: React.FC<{ color: string }> = ({ color }) => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      lineHeight: 1.18,
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: 16.5,
      fontWeight: 800,
      letterSpacing: '0.16em',
      color,
      textTransform: 'uppercase',
    }}
  >
    <span>KAMPUS</span>
    <span>DIGITAL</span>
    <span>KREATIF</span>
  </div>
);

function splitTagline(tagline: string): [string, string] {
  const clean = tagline.trim();
  if (!clean) return ['Kuliah...?', 'BSI Aja !!'];
  if (clean.includes('\n')) {
    const [l1, ...rest] = clean.split('\n');
    return [l1.trim(), rest.join(' ').trim()];
  }
  const match = clean.match(/^(.+?\?)\s+(.+)$/);
  if (match) return [match[1], match[2]];
  const dotMatch = clean.match(/^(.+?\.)\s+(.+)$/);
  if (dotMatch) return [dotMatch[1], dotMatch[2]];
  const words = clean.split(/\s+/);
  if (words.length >= 2) {
    return [words[0], words.slice(1).join(' ')];
  }
  return [clean, ''];
}

export const LockedBrandHeader: React.FC<BrandElementProps> = React.memo(
  ({ brand, isDarkBackground, imageQuality = 'thumbnail', assetOverrides }) => {
    const logoUrl = useAssetUrl(brand.logoAssetId, imageQuality, assetOverrides);
    const accreditationUrl = useAssetUrl(
      brand.accreditationLogoAssetId,
      imageQuality,
      assetOverrides
    );
    const taglineLogoUrl = useAssetUrl(
      brand.taglineLogoAssetId,
      imageQuality,
      assetOverrides
    );

    // Default top-right image: /kanan_atas.png (placed in public/kanan_atas.png)
    const [kananAtasMissing, setKananAtasMissing] = useState(false);
    const defaultLogo = resolveBrandDefaultLogo(brand);
    const [defaultLogoMissing, setDefaultLogoMissing] = useState(false);

    useEffect(() => {
      setDefaultLogoMissing(false);
    }, [defaultLogo.url]);

    const brandLightInk = isColorDark(brand.primaryColor || '#0B023E')
      ? brand.primaryColor || '#0B023E'
      : isColorDark(brand.secondaryColor || '#1A1A1A')
        ? brand.secondaryColor || '#1A1A1A'
        : '#0B023E';
    const inkColor = isDarkBackground ? '#FFFFFF' : brandLightInk;
    const dividerColor = isDarkBackground ? 'rgba(255,255,255,0.45)' : 'rgba(11,2,62,0.28)';
    const [tagLine1, tagLine2] = splitTagline(brand.tagline);

    const hasCustomRightUploads = Boolean(accreditationUrl || taglineLogoUrl);
    const isCircleBrand = defaultLogo.url === '/cumangitucom.png';

    return (
      <div
        data-locked="brand-header"
        style={{
          padding: '50px 72px 0 72px',
          width: '100%',
          boxSizing: 'border-box',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        {/* Left: Logo + Divider + Stacked Tagline */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={brand.shortName}
              style={{
                height: 76,
                maxWidth: 220,
                objectFit: 'contain',
                borderRadius: 6,
              }}
            />
          ) : defaultLogo.url && !defaultLogoMissing ? (
            defaultLogo.layout === 'wide' ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: 72,
                  padding: isDarkBackground ? '8px 14px' : '2px 0',
                  borderRadius: isDarkBackground ? 10 : 0,
                  backgroundColor: isDarkBackground ? '#FFFFFF' : 'transparent',
                  boxSizing: 'border-box',
                }}
              >
                <img
                  src={defaultLogo.url}
                  alt={brand.institutionName}
                  onError={() => setDefaultLogoMissing(true)}
                  style={{
                    height: isDarkBackground ? 54 : 62,
                    width: 'auto',
                    maxWidth: 235,
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              </div>
            ) : (
              <img
                src={defaultLogo.url}
                alt={brand.institutionName}
                onError={() => setDefaultLogoMissing(true)}
                style={{
                  width: 76,
                  height: 76,
                  objectFit: 'contain',
                  borderRadius: isCircleBrand ? '50%' : 8,
                  border:
                    isCircleBrand && isDarkBackground
                      ? '2.5px solid rgba(250, 217, 0, 0.55)'
                      : 'none',
                  display: 'block',
                }}
              />
            )
          ) : (
            <DefaultBrandLogoBadge brand={brand} />
          )}

          <div
            style={{
              width: 1.5,
              height: 66,
              backgroundColor: dividerColor,
              flexShrink: 0,
            }}
          />

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              fontFamily: brand.fontHeading,
              color: inkColor,
              lineHeight: 1.2,
            }}
          >
            <span style={{ fontSize: 22, fontWeight: 400 }}>{tagLine1}</span>
            {tagLine2 ? (
              <span style={{ fontSize: 25, fontWeight: 700, letterSpacing: '-0.01em' }}>
                {tagLine2}
              </span>
            ) : null}
          </div>
        </div>

        {/* Right: Uploaded logos OR /kanan_atas.png (hidden if user deleted default) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          {hasCustomRightUploads ? (
            <>
              {accreditationUrl ? (
                <img
                  src={accreditationUrl}
                  alt="Logo Kanan Atas / Akreditasi"
                  style={{
                    height: 64,
                    maxWidth: taglineLogoUrl ? 220 : 380,
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              ) : null}

              {taglineLogoUrl ? (
                <img
                  src={taglineLogoUrl}
                  alt="Logo Kampus Digital Kreatif"
                  style={{
                    height: 58,
                    maxWidth: 210,
                    objectFit: 'contain',
                    display: 'block',
                  }}
                />
              ) : null}
            </>
          ) : brand.hideRightHeaderLogo ? null : !kananAtasMissing ? (
            <img
              src="/kanan_atas.png"
              alt="Logo Kanan Atas"
              onError={() => setKananAtasMissing(true)}
              style={{
                height: 68,
                maxWidth: 380,
                objectFit: 'contain',
                display: 'block',
              }}
            />
          ) : (
            <>
              <AkreditasiUnggulBadge color={inkColor} />
              <KampusDigitalKreatifWordmark color={inkColor} />
            </>
          )}
        </div>
      </div>
    );
  }
);
LockedBrandHeader.displayName = 'LockedBrandHeader';

// Crisp monochrome icons for Footer: Globe + Instagram + Threads + TikTok
const GlobeIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth="1.8" />
    <ellipse cx="12" cy="12" rx="4.2" ry="9.5" stroke={color} strokeWidth="1.6" />
    <line x1="2.8" y1="9" x2="21.2" y2="9" stroke={color} strokeWidth="1.5" />
    <line x1="2.8" y1="15" x2="21.2" y2="15" stroke={color} strokeWidth="1.5" />
  </svg>
);

const InstagramIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
    <rect x="2.5" y="2.5" width="19" height="19" rx="5" stroke={color} strokeWidth="1.9" />
    <circle cx="12" cy="12" r="4.3" stroke={color} strokeWidth="1.9" />
    <circle cx="17.4" cy="6.6" r="1.2" fill={color} />
  </svg>
);

const ThreadsIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
    <path
      d="M19.5 11.4c-.15-4.7-3.15-7.75-7.55-7.75-4.55 0-7.7 3.45-7.7 8.35 0 4.95 3.25 8.35 7.95 8.35 2.95 0 5.3-1.2 6.6-3.25"
      stroke={color}
      strokeWidth="1.95"
      strokeLinecap="round"
    />
    <path
      d="M15.4 11.65c0 2.35-1.35 3.8-3.4 3.8-1.75 0-2.95-1.05-2.95-2.55 0-1.6 1.25-2.65 3.15-2.65 1.3 0 2.35.38 3.2 1.05.05-2.05-.95-3.25-2.95-3.25-1.35 0-2.45.5-3.1 1.35"
      stroke={color}
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M15.4 11.2c2.25.78 3.8 2.2 3.8 4.2 0 2.95-2.7 4.95-7.1 4.95"
      stroke={color}
      strokeWidth="1.95"
      strokeLinecap="round"
    />
  </svg>
);

const TikTokIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill={color}>
    <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" />
  </svg>
);

const WhatsAppIcon: React.FC<{ color: string }> = ({ color }) => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
    <path
      d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.45L3.5 20.5l1.5-4.2A8.5 8.5 0 1 1 20.5 11.6Z"
      stroke={color}
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path
      d="M9.3 8.8c.2-.4.5-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.4-.1.6l-.5.6c-.1.1-.1.3 0 .5.4.8 1.2 1.6 2 2 .2.1.4.1.5 0l.6-.6c.2-.2.4-.2.6-.1l1.6.7c.3.1.4.3.4.5v.5c0 .3-.2.6-.6.8-.5.3-1.3.4-2.4 0-1.4-.5-3-1.8-4.1-3.4-.9-1.3-1.2-2.5-.5-3.7Z"
      fill={color}
    />
  </svg>
);

export const LockedBrandFooter: React.FC<BrandElementProps> = React.memo(
  ({ brand, isDarkBackground, footerOverride }) => {
    if (footerOverride?.visible === false) {
      return <div style={{ height: 34, flexShrink: 0 }} />;
    }

    const brandLightInk = isColorDark(brand.primaryColor || '#0B023E')
      ? brand.primaryColor || '#0B023E'
      : isColorDark(brand.secondaryColor || '#1A1A1A')
        ? brand.secondaryColor || '#1A1A1A'
        : '#0B023E';
    const inkColor = isDarkBackground ? '#FFFFFF' : brandLightInk;
    const showIcons = footerOverride?.showSocials !== false;

    const websiteVal =
      footerOverride?.websiteText !== undefined
        ? footerOverride.websiteText
        : footerOverride?.leftText !== undefined && footerOverride.leftText !== ''
          ? footerOverride.leftText
          : brand.website;

    const socialVal =
      footerOverride?.socialHandle !== undefined
        ? footerOverride.socialHandle
        : brand.instagram || brand.tiktok;

    const whatsappVal =
      footerOverride?.whatsappText !== undefined
        ? footerOverride.whatsappText
        : footerOverride?.rightText !== undefined && footerOverride.rightText !== ''
          ? footerOverride.rightText
          : brand.whatsapp;

    return (
      <div
        data-editable="brand-footer"
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: '0 72px 44px 72px',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 20,
          fontFamily: brand.fontBody,
          color: inkColor,
        }}
      >
        {/* Left: Globe + Website */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
          {showIcons && websiteVal ? <GlobeIcon color={inkColor} /> : null}
          <span
            style={{
              fontSize: 21,
              fontWeight: 500,
              letterSpacing: '-0.01em',
              whiteSpace: 'nowrap',
            }}
          >
            {websiteVal}
          </span>
        </div>

        {/* Right: Instagram + Threads + TikTok & WhatsApp */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 26, flexShrink: 0 }}>
          {socialVal ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              {showIcons ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <InstagramIcon color={inkColor} />
                  <ThreadsIcon color={inkColor} />
                  <TikTokIcon color={inkColor} />
                </div>
              ) : null}
              <span style={{ fontSize: 20, fontWeight: 500 }}>{socialVal}</span>
            </div>
          ) : null}

          {whatsappVal ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {showIcons ? <WhatsAppIcon color={inkColor} /> : null}
              <span style={{ fontSize: 20, fontWeight: 500, whiteSpace: 'nowrap' }}>
                {whatsappVal}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    );
  }
);
LockedBrandFooter.displayName = 'LockedBrandFooter';
