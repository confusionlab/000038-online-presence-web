'use client';
/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { preloadImageUrls } from '@/lib/imagePreloadCache';

type ExperimentListItem = {
  _id: string;
  slug: string;
  name: string;
  date: string;
  tag: string;
  imageUrl: string | null;
};

type ExperimentsRowsProps = {
  items: ExperimentListItem[];
};

export function ExperimentsRows({ items }: ExperimentsRowsProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [displayImageUrl, setDisplayImageUrl] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const motionRef = useRef({
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    lastX: 0,
    lastY: 0,
    rotateZ: 0,
    initialized: false,
  });

  useEffect(() => {
    preloadImageUrls(items.map((item) => item.imageUrl));
  }, [items]);

  useEffect(() => {
    let frameId = 0;

    const animate = () => {
      const state = motionRef.current;
      const follow = 0.17;
      const rotationLerp = 0.2;
      const maxRotation = 4;
      const maxVerticalRotation = 3.75;

      state.currentX += (state.targetX - state.currentX) * follow;
      state.currentY += (state.targetY - state.currentY) * follow;

      const deltaX = state.currentX - state.lastX;
      const deltaY = state.currentY - state.lastY;
      state.lastX = state.currentX;
      state.lastY = state.currentY;

      const horizontalRotation = deltaX * 1.8;
      const verticalRotation = Math.max(
        -maxVerticalRotation,
        Math.min(maxVerticalRotation, -deltaY * 1.35)
      );
      const targetRotateZ = Math.max(
        -maxRotation,
        Math.min(maxRotation, horizontalRotation + verticalRotation)
      );
      state.rotateZ += (targetRotateZ - state.rotateZ) * rotationLerp;

      if (previewRef.current) {
        previewRef.current.style.transform = `translate3d(${state.currentX}px, ${state.currentY}px, 0) rotate(${state.rotateZ}deg)`;
      }

      frameId = window.requestAnimationFrame(animate);
    };

    frameId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  return (
    <div
      onMouseMove={(event) => {
        const state = motionRef.current;
        state.targetX = event.clientX;
        state.targetY = event.clientY + 14;

        if (!state.initialized) {
          state.currentX = state.targetX;
          state.currentY = state.targetY;
          state.lastX = state.targetX;
          state.lastY = state.targetY;
          state.initialized = true;
        }
      }}
      onMouseLeave={() => {
        setHoveredId(null);
      }}
    >
      {items.map((experiment) => {
        const isHovered = hoveredId === experiment._id;

        return (
          <Link
            key={experiment._id}
            href={`/experiments/${experiment.slug}`}
            className="block"
            onMouseEnter={(event) => {
              if (hoveredId === null) {
                const state = motionRef.current;
                state.targetX = event.clientX;
                state.targetY = event.clientY + 14;
                state.currentX = state.targetX;
                state.currentY = state.targetY;
                state.lastX = state.targetX;
                state.lastY = state.targetY;
                state.rotateZ = 0;
                state.initialized = true;
              }
              setDisplayImageUrl(experiment.imageUrl);
              setHoveredId(experiment._id);
            }}
            onFocus={() => {
              setDisplayImageUrl(experiment.imageUrl);
              setHoveredId(experiment._id);
            }}
            onBlur={() => {
              setHoveredId(null);
            }}
          >
            <div className="relative">
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-[calc(var(--table-pad-x)+(100%-2*var(--table-pad-x)-2*var(--table-gap))*0.09202454)] w-[7px] bg-foreground ${isHovered ? 'opacity-100' : 'opacity-0'}`}
              />
              <div className="relative z-10 grid grid-cols-[0.75fr_4.55fr_2.85fr] gap-[var(--table-gap)] px-[var(--table-pad-x)] py-[0.6rem]">
                <p>{experiment.date}</p>
                <p className="truncate">{experiment.name}</p>
                <p className="truncate">{experiment.tag}</p>
              </div>
            </div>
            <div className="mx-[calc(var(--table-pad-x)-25px)] h-[2px] ui-line-h" />
          </Link>
        );
      })}

      <div
        ref={previewRef}
        className={`pointer-events-none fixed left-0 top-0 z-50 ${hoveredId && displayImageUrl ? 'opacity-100' : 'opacity-0'}`}
        style={{
          transition: 'opacity 220ms ease',
          transformOrigin: '16% 16%',
          willChange: 'transform',
        }}
      >
        {displayImageUrl && (
          <div className="relative h-[200px] w-[140px] overflow-visible rounded-[1px]">
            <div className="pointer-events-none absolute inset-[10px] z-0 rounded-[2px] shadow-[0_10px_22px_rgba(0,0,0,0.34)]" />
            <img
              src={displayImageUrl}
              alt=""
              aria-hidden="true"
              className="relative z-10 h-full w-full object-cover"
            />
          </div>
        )}
      </div>
    </div>
  );
}
