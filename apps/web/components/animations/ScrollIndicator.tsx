'use client';

import gsap from 'gsap';
import { useLayoutEffect, useRef, useState } from 'react';

type ScrollIndicatorProps = {
  className?: string;
  label?: string;
  delay?: number;
};

const FULL_CLIP_PATH = 'inset(0% 0% 0% 0%)';
const HIDDEN_LEFT_TO_RIGHT_CLIP_PATH = 'inset(0% 100% 0% 0%)';

export function ScrollIndicator({ className = '', label = 'scroll', delay = 0 }: ScrollIndicatorProps) {
  const scopeRef = useRef<HTMLDivElement | null>(null);
  const leftLineRef = useRef<HTMLSpanElement | null>(null);
  const rightLineRef = useRef<HTMLSpanElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const drawTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isHiding, setIsHiding] = useState(false);

  useLayoutEffect(() => {
    if (isDismissed || isHiding) return;

    const dismiss = () => {
      setIsHiding(true);
    };

    const handleScroll = () => {
      dismiss();
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    let dismissOnMountRafId: number | null = null;
    if (window.scrollY > 0) {
      dismissOnMountRafId = window.requestAnimationFrame(() => {
        dismiss();
      });
    }

    return () => {
      if (dismissOnMountRafId !== null) {
        window.cancelAnimationFrame(dismissOnMountRafId);
      }
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isDismissed, isHiding]);

  useLayoutEffect(() => {
    if (isDismissed || isHiding) return;

    const root = scopeRef.current;
    const leftLine = leftLineRef.current;
    const rightLine = rightLineRef.current;
    const text = textRef.current;
    if (!root || !leftLine || !rightLine || !text) return;

    const context = gsap.context(() => {
      gsap.set(root, {
        autoAlpha: 1,
        y: 0,
      });

      gsap.set([leftLine, rightLine], {
        clipPath: HIDDEN_LEFT_TO_RIGHT_CLIP_PATH,
        WebkitClipPath: HIDDEN_LEFT_TO_RIGHT_CLIP_PATH,
        willChange: 'clip-path',
      });

      gsap.set(text, {
        autoAlpha: 0,
        y: -4,
      });

      const timeline = gsap.timeline({
        delay: Math.max(0, delay),
      });
      drawTimelineRef.current = timeline;
      timeline
        .to(leftLine, {
          clipPath: FULL_CLIP_PATH,
          WebkitClipPath: FULL_CLIP_PATH,
          duration: 0.24,
          ease: 'power2.in',
        })
        .to(
          rightLine,
          {
            clipPath: FULL_CLIP_PATH,
            WebkitClipPath: FULL_CLIP_PATH,
            duration: 0.24,
            ease: 'power2.out',
          },
          '>'
        )
        .to(
          text,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.49,
            ease: 'power2.out',
          },
          '>'
        );
    }, scopeRef);

    return () => {
      drawTimelineRef.current?.kill();
      drawTimelineRef.current = null;
      context.revert();
    };
  }, [delay, isDismissed, isHiding, label]);

  useLayoutEffect(() => {
    if (!isHiding) return;

    const root = scopeRef.current;
    if (!root) return;

    drawTimelineRef.current?.kill();
    drawTimelineRef.current = null;

    const fadeOutTween = gsap.to(root, {
      autoAlpha: 0,
      y: 3,
      duration: 0.2,
      ease: 'power1.out',
      onComplete: () => {
        setIsDismissed(true);
      },
    });

    return () => {
      fadeOutTween.kill();
    };
  }, [isHiding]);

  if (isDismissed) return null;

  return (
    <div
      ref={scopeRef}
      className={`pointer-events-none absolute bottom-[clamp(1.25rem,3vh,2.5rem)] left-1/2 z-20 flex -translate-x-1/2 flex-col items-center ${className}`}
      aria-hidden="true"
      style={{ opacity: 0, visibility: 'hidden' }}
    >
      <div className="relative h-[13px] w-[26px]">
        <span
          ref={leftLineRef}
          className="ui-line-h absolute left-1/2 top-[9px] block h-[1.875px] w-[14px] -translate-x-full origin-right rotate-[45deg]"
          style={{
            clipPath: HIDDEN_LEFT_TO_RIGHT_CLIP_PATH,
            WebkitClipPath: HIDDEN_LEFT_TO_RIGHT_CLIP_PATH,
          }}
        />
        <span
          ref={rightLineRef}
          className="ui-line-h absolute left-1/2 top-[9px] block h-[1.875px] w-[14px] origin-left -rotate-[45deg]"
          style={{
            clipPath: HIDDEN_LEFT_TO_RIGHT_CLIP_PATH,
            WebkitClipPath: HIDDEN_LEFT_TO_RIGHT_CLIP_PATH,
          }}
        />
      </div>

      <span
        ref={textRef}
        className="mt-1 [font-family:var(--font-space-mono)] text-[12px] lowercase tracking-[0.22em] text-[#141414]"
        style={{ opacity: 0, visibility: 'hidden', transform: 'translateY(-4px)' }}
      >
        {label}
      </span>
    </div>
  );
}
