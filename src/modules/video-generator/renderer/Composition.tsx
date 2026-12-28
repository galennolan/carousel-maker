import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  Series,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { compileVideoTimeline } from '../core/compiler';
import type { MotionVideoDocument } from '../schemas/video.schema';
import { VideoRuntimeContext } from './assetContext';
import { SceneRenderer } from './SceneRenderer';

/**
 * Plays either a browser-uploaded IndexedDB audio asset (`asset:<id>`) or a static public/ audio file.
 */
const ResolvedLocalAudio: React.FC<{
  src: string;
  volume?: number;
  loop?: boolean;
}> = ({ src, volume = 1, loop = false }) => {
  const runtime = useContext(VideoRuntimeContext);
  const isIndexedDb = src.startsWith('asset:');
  const assetId = isIndexedDb ? src.slice(6) : null;
  const overrideUrl = assetId ? runtime.assetOverrides?.[assetId] : undefined;
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isIndexedDb || overrideUrl || !runtime.resolveAssetRef) {
      setResolvedUrl(null);
      return;
    }
    let alive = true;
    void runtime.resolveAssetRef(src).then((url) => {
      if (alive) setResolvedUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [isIndexedDb, overrideUrl, runtime, src]);

  const finalSrc = isIndexedDb
    ? overrideUrl || resolvedUrl || ''
    : staticFile(src);

  if (!finalSrc) return null;
  return <Audio src={finalSrc} volume={volume} loop={loop} />;
};

function isBgLightHex(hex?: string): boolean {
  if (!hex) return false;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 >= 0.58;
}

export interface MotionVideoCompositionProps {
  document: MotionVideoDocument;
}

export const MotionVideoComposition: React.FC<MotionVideoCompositionProps> = ({
  document: doc,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const runtime = useContext(VideoRuntimeContext);

  const timeline = useMemo(() => compileVideoTimeline(doc), [doc]);
  const animationStyle = doc.config.animationStyle ?? 'tech-dynamic';
  const subtitleStyle = doc.config.subtitleStyle ?? 'karaoke';
  const showBrandOverlay = doc.config.showBrandOverlay !== false && Boolean(runtime.brand?.enabled);

  const currentScene = useMemo(
    () =>
      timeline.scenes.find(
        (sc) => frame >= sc.startFrame && frame < sc.endFrame
      ),
    [timeline.scenes, frame]
  );

  // Only show legacy root subtitles if current scene doesn't have its own synced scene.subtitle
  const activeLegacySubtitle = useMemo(() => {
    if (subtitleStyle === 'off' || currentScene?.subtitle) return undefined;
    return timeline.subtitles.find(
      (cue) => frame >= cue.startFrame && frame <= cue.endFrame
    );
  }, [subtitleStyle, currentScene?.subtitle, timeline.subtitles, frame]);

  const progressPct = Math.min(
    100,
    (frame / Math.max(1, durationInFrames - 1)) * 100
  );

  const voStartFrame = doc.audio?.voiceover?.startSec
    ? Math.max(0, Math.round(doc.audio.voiceover.startSec * fps))
    : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: doc.config.background,
        fontFamily: `"${doc.theme.font}", Inter, system-ui, sans-serif`,
      }}
    >
      {/* Optional Local Background Music (supports both browser-uploaded MP3 & static public/ files) */}
      {doc.audio?.bgm?.src ? (
        <ResolvedLocalAudio
          src={doc.audio.bgm.src}
          volume={doc.audio.bgm.volume ?? 0.35}
          loop={doc.audio.bgm.loop ?? true}
        />
      ) : null}

      {/* Optional Local Voiceover (supports both browser-uploaded MP3 & static public/ files) */}
      {doc.audio?.voiceover?.src ? (
        <Sequence from={voStartFrame}>
          <ResolvedLocalAudio
            src={doc.audio.voiceover.src}
            volume={doc.audio.voiceover.volume ?? 0.9}
          />
        </Sequence>
      ) : null}

      {/* Compiled Scene Timeline */}
      <Series>
        {timeline.scenes.map((scene) => (
          <Series.Sequence
            key={scene.id}
            durationInFrames={scene.durationInFrames}
          >
            <SceneRenderer
              scene={scene}
              theme={doc.theme}
              animationStyle={animationStyle}
              subtitleStyle={subtitleStyle}
            />
          </Series.Sequence>
        ))}
      </Series>

      {/* Legacy Root Subtitles Fallback (Reels/TikTok Safe Zone) */}
      {activeLegacySubtitle ? (
        <div
          style={{
            position: 'absolute',
            left: height > width ? 52 : 56,
            right: height > width ? 120 : 56,
            bottom: height > width ? Math.round(height * 0.19) : 84,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 80,
          }}
        >
          <div
            style={{
              backgroundColor: 'rgba(9, 10, 11, 0.84)',
              border: '1.5px solid rgba(255, 255, 255, 0.16)',
              borderRadius: 14,
              padding: '14px 26px',
              color: '#F3F4F6',
              fontSize: 30,
              fontWeight: 600,
              lineHeight: 1.35,
              textAlign: 'center',
              maxWidth: '92%',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.4)',
            }}
          >
            {activeLegacySubtitle.text}
          </div>
        </div>
      ) : null}

      {/* Subtle Brand Strategy Header & Footer Overlay */}
      {showBrandOverlay && runtime.brand ? (
        (() => {
          const b = runtime.brand;
          const sceneLight = isBgLightHex(currentScene?.background ?? doc.config.background);
          const textCol = sceneLight ? '#0F172A' : '#F3F4F6';
          const pillBg = sceneLight ? 'rgba(255,255,255,0.88)' : 'rgba(9,10,11,0.58)';
          const pillBorder = sceneLight ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.16)';
          const sceneNum = currentScene ? currentScene.index + 1 : 1;

          return (
            <>
              <div
                style={{
                  position: 'absolute',
                  top: 32,
                  left: 44,
                  right: 44,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  pointerEvents: 'none',
                  zIndex: 85,
                }}
              >
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '10px 18px',
                    borderRadius: 999,
                    backgroundColor: pillBg,
                    border: `1.5px solid ${pillBorder}`,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
                  }}
                >
                  {b.logoUrl ? (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: 36,
                        padding: b.logoLayout === 'wide' && !sceneLight ? '4px 8px' : 0,
                        borderRadius: b.logoLayout === 'wide' ? 6 : 999,
                        backgroundColor:
                          b.logoLayout === 'wide' && !sceneLight ? '#FFFFFF' : 'transparent',
                      }}
                    >
                      <img
                        src={b.logoUrl}
                        alt={b.shortName}
                        style={{
                          height: b.logoLayout === 'wide' ? 28 : 36,
                          width: 'auto',
                          maxWidth: 120,
                          objectFit: 'contain',
                          borderRadius: b.logoLayout === 'wide' ? 2 : 999,
                          display: 'block',
                        }}
                      />
                    </div>
                  ) : null}
                  <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
                    <span
                      style={{
                        fontSize: 20,
                        fontWeight: 800,
                        color: textCol,
                        letterSpacing: '0.02em',
                      }}
                    >
                      {b.institutionName}
                    </span>
                    {b.tagline ? (
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 600,
                          color: sceneLight ? '#475569' : 'rgba(243,244,246,0.75)',
                        }}
                      >
                        {b.tagline}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div
                  style={{
                    padding: '9px 18px',
                    borderRadius: 999,
                    backgroundColor: pillBg,
                    border: `1.5px solid ${pillBorder}`,
                    fontFamily: 'Consolas, "Courier New", monospace',
                    fontSize: 18,
                    fontWeight: 800,
                    color: b.accentColor || doc.theme.accent,
                  }}
                >
                  {String(sceneNum).padStart(2, '0')} / {String(timeline.scenes.length).padStart(2, '0')}
                </div>
              </div>

              <div
                style={{
                  position: 'absolute',
                  left: 48,
                  right: 48,
                  bottom: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  pointerEvents: 'none',
                  zIndex: 85,
                  fontSize: 19,
                  fontWeight: 600,
                  color: sceneLight ? 'rgba(15,23,42,0.72)' : 'rgba(243,244,246,0.72)',
                }}
              >
                <span>{b.website || b.shortName}</span>
                <span>
                  {[b.instagram, b.whatsapp].filter(Boolean).join('  •  ')}
                </span>
              </div>
            </>
          );
        })()
      ) : null}

      {/* Subtle Bottom Timeline Progress Bar */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 8,
          backgroundColor: 'rgba(255, 255, 255, 0.1)',
          zIndex: 90,
        }}
      >
        <div
          style={{
            width: `${progressPct.toFixed(2)}%`,
            height: '100%',
            backgroundColor: doc.theme.accent,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
