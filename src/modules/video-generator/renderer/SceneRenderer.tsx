import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { computeSceneTransitionStyle } from '../animations/transitions';
import type { CompiledScene } from '../core/compiler';
import { ChartLayer } from '../layers/ChartLayer';
import { CodeLayer } from '../layers/CodeLayer';
import { DiagramLayer } from '../layers/DiagramLayer';
import { ImageLayer } from '../layers/ImageLayer';
import { ShapeLayer } from '../layers/ShapeLayer';
import { TextLayer } from '../layers/TextLayer';
import type { MotionVideoDocument, VideoLayer } from '../schemas/video.schema';

interface SceneRendererProps {
  scene: CompiledScene;
  theme: MotionVideoDocument['theme'];
}

export const SceneRenderer: React.FC<SceneRendererProps> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  const transitionStyle = computeSceneTransitionStyle({
    frame,
    durationInFrames: scene.durationInFrames,
    width,
    height,
    enter: scene.enterTransition,
    exit: scene.exitTransition,
  });

  const renderLayer = (layer: VideoLayer) => {
    switch (layer.type) {
      case 'text':
        return (
          <TextLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'shape':
        return (
          <ShapeLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'image':
        return (
          <ImageLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'diagram':
        return (
          <DiagramLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'chart':
        return (
          <ChartLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
      case 'code':
        return (
          <CodeLayer
            key={layer.id}
            layer={layer}
            theme={theme}
            sceneDurationInFrames={scene.durationInFrames}
          />
        );
    }
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: scene.background,
        overflow: 'hidden',
      }}
    >
      <AbsoluteFill style={transitionStyle}>
        {scene.layers.map((layer) => renderLayer(layer))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
