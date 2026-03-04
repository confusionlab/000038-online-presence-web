'use client';

import { useEffect, useRef } from 'react';
import { WatercolorSketch, WatercolorSketchApi } from '../three/WatercolorSketch';

export interface WatercolorCanvasProps {
  stampUrl?: string;
  mapUrl?: string;
  paperUrl?: string;
  introVideoUrl?: string;
  inkEnabled?: boolean;
  onReady?: (api: WatercolorSketchApi) => void;
  onIntroEnded?: () => void;
  onError?: (error: unknown) => void;
}

function hasWebglSupport(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

export function WatercolorCanvas({
  stampUrl,
  mapUrl,
  paperUrl,
  introVideoUrl,
  inkEnabled,
  onReady,
  onIntroEnded,
  onError,
}: WatercolorCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sketchRef = useRef<WatercolorSketch | null>(null);

  useEffect(() => {
    if (!containerRef.current || sketchRef.current) return;
    if (!hasWebglSupport()) {
      onError?.(new Error('WebGL not supported on this device.'));
      return;
    }

    let sketch: WatercolorSketch;
    try {
      sketch = new WatercolorSketch({
        container: containerRef.current,
        stampUrl,
        mapUrl,
        paperUrl,
        introVideoUrl,
        inkEnabled,
        onIntroEnded,
      });
    } catch (error) {
      onError?.(error);
      return;
    }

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
    introVideoUrl,
    inkEnabled,
    onReady,
    onIntroEnded,
    onError,
  ]);

  return (
    <div ref={containerRef} className="absolute inset-0 h-full w-full" />
  );
}
