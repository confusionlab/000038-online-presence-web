'use client';

import { useEffect, useRef } from 'react';
import { WatercolorSketch, WatercolorSketchApi } from '../three/WatercolorSketch';
import styles from '../styles/WatercolorCanvas.module.css';

export interface WatercolorCanvasProps {
  stampUrl?: string;
  mapUrl?: string;
  inkEnabled?: boolean;
  onReady?: (api: WatercolorSketchApi) => void;
}

export function WatercolorCanvas({
  stampUrl,
  mapUrl,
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
    inkEnabled,
    onReady,
  ]);

  return (
    <div ref={containerRef} className={styles.container} />
  );
}
