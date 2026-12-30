import React, { useEffect, useRef, useState } from 'react';
import type { BrandConfig } from '@/types/studio';
import { getCertificateDimensions } from '../templates/registry';
import type {
  CertificateEventDetails,
  CertificateParticipant,
  CertificateTemplateId,
} from '../types';
import { CertificateCanvas } from './CertificateCanvas';

interface ScaledCertificatePreviewProps {
  templateId: CertificateTemplateId;
  eventDetails: CertificateEventDetails;
  participant: CertificateParticipant;
  participantZeroIndex: number;
  brand: BrandConfig;
}

export const ScaledCertificatePreview: React.FC<ScaledCertificatePreviewProps> = ({
  templateId,
  eventDetails,
  participant,
  participantZeroIndex,
  brand,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { width: nativeWidth, height: nativeHeight } = getCertificateDimensions(
    eventDetails.orientation
  );
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const updateScale = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const scaleX = (rect.width - 16) / nativeWidth;
      const scaleY = (rect.height - 16) / nativeHeight;
      setScale(Math.max(0.15, Math.min(1, scaleX, scaleY)));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(node);
    return () => observer.disconnect();
  }, [nativeWidth, nativeHeight]);

  const scaledWidth = Math.round(nativeWidth * scale);
  const scaledHeight = Math.round(nativeHeight * scale);

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full items-center justify-center overflow-hidden p-2"
    >
      <div
        className="relative overflow-hidden rounded-lg bg-white shadow-xl ring-1 ring-slate-900/10 transition-[width,height] duration-200"
        style={{ width: scaledWidth, height: scaledHeight }}
      >
        <div
          style={{
            width: nativeWidth,
            height: nativeHeight,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <CertificateCanvas
            templateId={templateId}
            eventDetails={eventDetails}
            participant={participant}
            participantZeroIndex={participantZeroIndex}
            brand={brand}
            imageQuality="thumbnail"
          />
        </div>
      </div>
    </div>
  );
};
