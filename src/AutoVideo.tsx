import { NewsArticleHighlight as NewsArticleHighlight2 } from './news-article-highlight-copy.element';
import { NewsArticleHighlight } from './news-article-highlight.element';
import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Series,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { SceneView } from './components/SceneView';
import { DEFAULT_THEME, type VideoProjectConfig } from './types';

export const AutoVideo: React.FC<VideoProjectConfig> = (props) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const theme = {
    ...DEFAULT_THEME,
    ...(props.theme ?? {}),
  };

  const progressPct = Math.min(100, (frame / Math.max(1, durationInFrames - 1)) * 100);

  return (
    <>
      <AbsoluteFill style={{ backgroundColor: theme.background }}>
        {props.audio?.src ? (
          <Audio
            src={
              props.audio.src.startsWith('http')
                ? props.audio.src
                : staticFile(props.audio.src)
            }
            volume={props.audio.volume ?? 0.5}
          />
        ) : null}
      
        <Series>
          {props.scenes.map((scene, idx) => {
            const sceneDuration = Math.max(
              Math.round(0.5 * fps),
              Math.round(scene.durationSec * fps)
            );
            return (
              <Series.Sequence key={idx} durationInFrames={sceneDuration}>
                <SceneView
                  scene={scene}
                  theme={theme}
                  durationInFrames={sceneDuration}
                  index={idx}
                  totalScenes={props.scenes.length}
                />
              </Series.Sequence>
            );
          })}
        </Series>
      
        {props.watermark ? (
          <div
            style={{
              position: 'absolute',
              bottom: 28,
              left: 36,
              fontSize: 16,
              fontWeight: 600,
              color: theme.muted,
              fontFamily: 'system-ui, sans-serif',
              opacity: 0.7,
            }}
          >
            {props.watermark}
          </div>
        ) : null}
      
        {props.showProgressBar !== false ? (
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              width: '100%',
              height: 6,
              backgroundColor: 'rgba(255,255,255,0.12)',
            }}
          >
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                backgroundColor: theme.accent,
              }}
            />
          </div>
        ) : null}
      </AbsoluteFill>
      <NewsArticleHighlight
        durationInFrames={150}
        name="News Article Highlight"
        from={37}
        style={{ position: 'absolute' }}
      />
      <NewsArticleHighlight2
        durationInFrames={150}
        name="News Article Highlight"
        from={37}
        style={{ position: 'absolute' }}
      />
    </>
  );
};
