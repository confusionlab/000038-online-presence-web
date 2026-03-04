'use client';

import { useEffect, useRef } from 'react';
import { WatercolorSketch, WatercolorSketchApi } from '../three/WatercolorSketch';

export interface WatercolorCanvasProps {
  stampUrl?: string;
  mapUrl?: string;
  paperUrl?: string;
  inkEnabled?: boolean;
  onReady?: (api: WatercolorSketchApi) => void;
}

export function WatercolorCanvas({
  stampUrl,
  mapUrl,
  paperUrl,
  inkEnabled,
  onReady,
}: WatercolorCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sketchRef = useRef<WatercolorSketch | null>(null);

  useEffect(() => {
    if (!containerRef.current || sketchRef.current) return;

    const sketch = new WatercolorSketch({
      container: containerRef.current,
      stampUrl,
      mapUrl,
      paperUrl,
      inkEnabled,
    });

    sketchRef.current = sketch;
    onReady?.(sketch.getApi());

    return () => {
      sketch.dispose();
      sketchRef.current = null;
    };
  }, [
    stampUrl,
    mapUrl,
    paperUrl,
    inkEnabled,
    onReady,
  ]);

  return (
    <div ref={containerRef} className="absolute inset-0 h-full w-full" />
  );
}
