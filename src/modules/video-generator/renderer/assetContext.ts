import React from 'react';

export interface VideoBrandOverlay {
  enabled: boolean;
  institutionName: string;
  shortName: string;
  tagline: string;
  primaryColor: string;
  accentColor: string;
  secondaryColor: string;
  website: string;
  instagram: string;
  whatsapp: string;
  /** Resolved logo URL (data: URI, object URL, or /UBSI.png, /joyoalkes.png, /cumangitucom.png) */
  logoUrl?: string | null;
  logoLayout?: 'square' | 'wide';
}

export interface VideoRuntimeContextValue {
  /** Pre-resolved data: URLs keyed by asset ID (used during browser video rendering) */
  assetOverrides?: Record<string, string>;
  /** Async browser resolver for `asset:<id>` references stored in IndexedDB */
  resolveAssetRef?: (ref: string) => Promise<string | null>;
  /** Active Brand Strategy overlay for stylish on-brand video header/footer */
  brand?: VideoBrandOverlay;
}

export const VideoRuntimeContext = React.createContext<VideoRuntimeContextValue>({});
