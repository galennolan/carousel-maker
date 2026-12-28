import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import React, { useMemo } from 'react';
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
import { SceneRenderer } from './SceneRenderer';

export interface MotionVideoCompositionProps {
  document: MotionVideoDocument;
}

export const MotionVideoComposition: React.FC<MotionVideoCompositionProps> = ({
  document: doc,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const timeline = useMemo(() => compileVideoTimeline(doc), [doc]);
  const animationStyle = doc.config.animationStyle ?? 'tech-dynamic';
  const subtitleStyle = doc.config.subtitleStyle ?? 'karaoke';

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
      {/* Optional Local Background Music */}
      {doc.audio?.bgm?.src ? (
        <Audio
          src={staticFile(doc.audio.bgm.src)}
          volume={doc.audio.bgm.volume ?? 0.35}
          loop={doc.audio.bgm.loop ?? true}
        />
      ) : null}

      {/* Optional Local Voiceover */}
      {doc.audio?.voiceover?.src ? (
        <Sequence from={voStartFrame}>
          <Audio
            src={staticFile(doc.audio.voiceover.src)}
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

      {/* Legacy Root Subtitles Fallback (only when scene.subtitle is not set) */}
      {activeLegacySubtitle ? (
        <div
          style={{
            position: 'absolute',
            left: 56,
            right: 56,
            bottom: 72,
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
