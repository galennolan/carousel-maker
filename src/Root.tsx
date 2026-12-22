import { NewComposition } from './NewComposition';
import React from 'react';
import { Composition } from 'remotion';
import { AutoVideo } from './AutoVideo';
import demoConfig from '../projects/demo.json';
import {
  calculateTotalFrames,
  getDimensions,
  type VideoProjectConfig,
} from './types';

const defaultProps = demoConfig as VideoProjectConfig;

export const RemotionRoot: React.FC = () => {
  return (
    <>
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
