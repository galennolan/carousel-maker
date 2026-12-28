import React from 'react';
import { Composition } from 'remotion';
import { AutoVideo } from './AutoVideo';
import { NewComposition } from './NewComposition';
import { MotionVideoComposition, type MotionVideoCompositionProps } from './modules/video-generator/renderer/Composition';
import { compileVideoTimeline } from './modules/video-generator/core/compiler';
import type { MotionVideoDocument } from './modules/video-generator/schemas/video.schema';
import demoConfig from '../projects/demo.json';
import embeddingDemoRaw from '../examples/embedding-demo.json';
import {
  calculateTotalFrames,
  getDimensions,
  type VideoProjectConfig,
} from './types';

const defaultProps = demoConfig as VideoProjectConfig;
const defaultMotionDoc = embeddingDemoRaw as MotionVideoDocument;
const defaultMotionTimeline = compileVideoTimeline(defaultMotionDoc);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition<MotionVideoCompositionProps>
        id="MotionVideo"
        component={MotionVideoComposition}
        defaultProps={{ document: defaultMotionDoc }}
        fps={defaultMotionTimeline.fps}
        width={defaultMotionTimeline.width}
        height={defaultMotionTimeline.height}
        durationInFrames={defaultMotionTimeline.totalFrames}
        calculateMetadata={({ props }) => {
          const timeline = compileVideoTimeline(props.document);
          return {
            fps: timeline.fps,
            width: timeline.width,
            height: timeline.height,
            durationInFrames: timeline.totalFrames,
          };
        }}
      />
      <Composition
        id="AutoVideo"
        component={AutoVideo}
        defaultProps={defaultProps}
        fps={defaultProps.fps ?? 30}
        width={1280}
        height={720}
        durationInFrames={calculateTotalFrames(defaultProps)}
        calculateMetadata={({ props }) => {
          const fps = props.fps ?? 30;
          const { width, height } = getDimensions(
            props.format ?? 'landscape',
            props.lightweightResolution ?? true
          );
          return {
            fps,
            width,
            height,
            durationInFrames: calculateTotalFrames(props),
          };
        }}
      />
      <Composition
        id="NewComposition"
        component={NewComposition}
        durationInFrames={300}
        fps={30}
        width={1280}
        height={720}
      />
    </>
  );
};
