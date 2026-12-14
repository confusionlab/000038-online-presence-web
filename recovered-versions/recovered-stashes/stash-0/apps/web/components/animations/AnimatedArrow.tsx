'use client';

import gsap from 'gsap';
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';

type AnimatedArrowDirection = 'left' | 'right';

type AnimatedArrowProps = {
  direction: AnimatedArrowDirection;
  isActive: boolean;
  className?: string;
};

type AnimatedArrowHandle = {
  animateIn: () => void;
  animateOut: () => void;
};

const FULL_CLIP_PATH = 'inset(0% 0% 0% 0%)';
const HIDDEN_VERTICAL_CLIP_PATH = 'inset(0% 0% 100% 0%)';

const getStemHiddenClipPath = (direction: AnimatedArrowDirection) =>
  direction === 'right' ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 0% 100%)';

export const AnimatedArrow = forwardRef<AnimatedArrowHandle, AnimatedArrowProps>(function AnimatedArrow(
  { direction, isActive, className = '' },
  ref
) {
  const stemRef = useRef<HTMLSpanElement | null>(null);
  const headTopRef = useRef<HTMLSpanElement | null>(null);
  const headBottomRef = useRef<HTMLSpanElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const activeRef = useRef(isActive);

  useLayoutEffect(() => {
    activeRef.current = isActive;
  }, [isActive]);

  useLayoutEffect(() => {
    const stem = stemRef.current;
    const headTop = headTopRef.current;
    const headBottom = headBottomRef.current;
    if (!stem || !headTop || !headBottom) return;

    const stemHiddenClipPath = getStemHiddenClipPath(direction);

    const context = gsap.context(() => {
      gsap.set(stem, {
        clipPath: stemHiddenClipPath,
        WebkitClipPath: stemHiddenClipPath,
      });
      gsap.set([headTop, headBottom], {
        clipPath: HIDDEN_VERTICAL_CLIP_PATH,
        WebkitClipPath: HIDDEN_VERTICAL_CLIP_PATH,
      });

      const timeline = gsap.timeline({ paused: true });
      timeline
        .to(
          stem,
          {
            clipPath: FULL_CLIP_PATH,
            WebkitClipPath: FULL_CLIP_PATH,
            duration: 0.22,
            ease: 'power2.out',
          },
          0
        )
        .to(
          headTop,
          {
            clipPath: FULL_CLIP_PATH,
            WebkitClipPath: FULL_CLIP_PATH,
            duration: 0.13,
            ease: 'power2.out',
          },
          '>'
        )
        .to(
          headBottom,
          {
            clipPath: FULL_CLIP_PATH,
            WebkitClipPath: FULL_CLIP_PATH,
            duration: 0.13,
            ease: 'power2.out',
          },
          '>'
        );

      timeline.progress(activeRef.current ? 1 : 0).pause();
      timelineRef.current = timeline;
    });

    return () => {
      timelineRef.current?.kill();
      timelineRef.current = null;
      context.revert();
    };
  }, [direction]);

  useLayoutEffect(() => {
    const timeline = timelineRef.current;
    if (!timeline) return;

    if (isActive) {
      timeline.play();
      return;
    }

    timeline.reverse();
  }, [isActive]);

  useImperativeHandle(ref, () => ({
    animateIn: () => timelineRef.current?.play(),
    animateOut: () => timelineRef.current?.reverse(),
  }));

  return (
    <span
      className={`pointer-events-none absolute block h-[22px] w-[78px] ${className}`}
      aria-hidden="true"
    >
      <span
        ref={stemRef}
        className="ui-line-h absolute left-0 top-1/2 h-[2.5px] w-full -translate-y-1/2"
      />
      <span
        ref={headTopRef}
        className={`ui-line-v absolute top-1/2 block h-[11px] w-[2.5px] -translate-y-full origin-bottom ${direction === 'right' ? 'right-0 -rotate-45' : 'left-0 rotate-45'}`}
      />
      <span
        ref={headBottomRef}
        className={`ui-line-v absolute top-1/2 block h-[11px] w-[2.5px] origin-top ${direction === 'right' ? 'right-0 rotate-45' : 'left-0 -rotate-45'}`}
      />
    </span>
  );
});

export type { AnimatedArrowDirection, AnimatedArrowHandle, AnimatedArrowProps };
