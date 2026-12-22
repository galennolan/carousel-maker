import React from 'react';
import { SlideCanvas, type SlideCanvasProps } from '@/components/canvas/SlideCanvas';

interface ScaledSlidePreviewProps extends Omit<SlideCanvasProps, 'canvasScale'> {
  displayWidth: number;
  className?: string;
}

/**
 * Renders SlideCanvas at native 1080x1350 coordinate space scaled cleanly via CSS transform.
 * Guarantees 100% layout parity between preview and exported PNG/JPG.
 * When `interactive` is true, images can be freely dragged and resized directly on canvas.
 */
export const ScaledSlidePreview: React.FC<ScaledSlidePreviewProps> = React.memo(
  ({ displayWidth, className, interactive = false, ...canvasProps }) => {
    const { width, height } = canvasProps.template.dimensions;
    const scale = displayWidth / width;
    const displayHeight = Math.round(height * scale);

    return (
      <div
        className={className}
        style={{
          width: displayWidth,
          height: displayHeight,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            width,
            height,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            pointerEvents: interactive ? 'auto' : 'none',
          }}
        >
          <SlideCanvas {...canvasProps} interactive={interactive} canvasScale={scale} />
        </div>
      </div>
    );
  }
);

ScaledSlidePreview.displayName = 'ScaledSlidePreview';
