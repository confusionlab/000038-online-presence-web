'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import type { Mesh } from 'three';
import { WatercolorCanvas } from './WatercolorCanvas';
import type { WatercolorSketchApi } from '../three/WatercolorSketch';

interface MenuItem {
  index: string;
  label: string;
  href: string;
}

const MENU_ITEMS: MenuItem[] = [
  { index: '(01)', label: 'Manifesto', href: '/manifesto' },
  { index: '(02)', label: 'Projects', href: '/projects' },
  { index: '(03)', label: 'Experiments', href: '/experiments' },
  { index: '(04)', label: 'Collaborate', href: '/collaborate' },
];

const INTRO_FALLBACK_TIMEOUT_MS = 7000;

function subscribeMediaQueryChange(query: MediaQueryList, handler: () => void): () => void {
  if (typeof query.addEventListener === 'function') {
    query.addEventListener('change', handler);
    return () => query.removeEventListener('change', handler);
  }

  query.addListener(handler);
  return () => query.removeListener(handler);
}

export function WatercolorHome() {
  const router = useRouter();

  const [sketchApi, setSketchApi] = useState<WatercolorSketchApi | null>(null);
  const [videoFinished, setVideoFinished] = useState(false);
  const [showClickHint, setShowClickHint] = useState(false);
  const [activated, setActivated] = useState(false);
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);

  const headerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const introVideoRef = useRef<HTMLVideoElement | null>(null);
  const didBootInkRef = useRef(false);
  const hoverStampsRef = useRef<Map<number, Mesh>>(new Map());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const coarsePointerQuery = window.matchMedia('(pointer: coarse)');
    const hoverNoneQuery = window.matchMedia('(hover: none)');

    const updatePointerMode = () => {
      const coarse =
        coarsePointerQuery.matches ||
        hoverNoneQuery.matches ||
        (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
      setIsCoarsePointer(coarse);
    };

    updatePointerMode();

    const unsubscribeCoarse = subscribeMediaQueryChange(coarsePointerQuery, updatePointerMode);
    const unsubscribeHoverNone = subscribeMediaQueryChange(hoverNoneQuery, updatePointerMode);

    return () => {
      unsubscribeCoarse();
      unsubscribeHoverNone();
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const bodyStyle = document.body.style;
    const htmlStyle = document.documentElement.style;

    const previousBodyOverflow = bodyStyle.overflow;
    const previousBodyTouchAction = bodyStyle.touchAction;
    const previousBodyOverscrollBehavior = bodyStyle.overscrollBehavior;
    const previousHtmlOverscrollBehavior = htmlStyle.overscrollBehavior;

    bodyStyle.overflow = 'hidden';
    bodyStyle.touchAction = 'none';
    bodyStyle.overscrollBehavior = 'none';
    htmlStyle.overscrollBehavior = 'none';

    return () => {
      bodyStyle.overflow = previousBodyOverflow;
      bodyStyle.touchAction = previousBodyTouchAction;
      bodyStyle.overscrollBehavior = previousBodyOverscrollBehavior;
      htmlStyle.overscrollBehavior = previousHtmlOverscrollBehavior;
    };
  }, []);

  useEffect(() => {
    if (isCoarsePointer) return;

    const cursorSize = 12;
    const cursorOffset = cursorSize / 2;

    const handleMouseMove = (event: globalThis.MouseEvent) => {
      if (!cursorRef.current) return;
      cursorRef.current.style.left = `${event.clientX - cursorOffset}px`;
      cursorRef.current.style.top = `${event.clientY - cursorOffset}px`;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [isCoarsePointer]);

  useEffect(() => {
    if (!videoFinished || activated) return;

    const hintTimer = window.setTimeout(() => {
      setShowClickHint(true);
    }, 1000);

    return () => {
      window.clearTimeout(hintTimer);
    };
  }, [videoFinished, activated]);

  useEffect(() => {
    if (videoFinished || activated) return;

    const fallbackTimer = window.setTimeout(() => {
      setVideoFinished(true);
    }, INTRO_FALLBACK_TIMEOUT_MS);

    return () => {
      window.clearTimeout(fallbackTimer);
    };
  }, [videoFinished, activated]);

  useEffect(() => {
    if (!activated) return;

    const animationTargets = [headerRef.current, ...itemRefs.current].filter(
      (item): item is HTMLDivElement => Boolean(item)
    );

    if (animationTargets.length === 0) return;

    const tween = gsap.to(animationTargets, {
      opacity: 1,
      y: 0,
      duration: 0.7,
      stagger: {
        each: 0.12,
        from: 'start',
      },
      ease: 'power3.out',
    });

    return () => {
      tween.kill();
    };
  }, [activated]);

  useEffect(() => {
    if (!activated || !sketchApi || didBootInkRef.current) return;

    didBootInkRef.current = true;
    sketchApi.placeStampAtScreen(window.innerWidth / 2, window.innerHeight / 2, 1.5, 0);
    sketchApi.enableInk();
    sketchApi.animateMapInfluence(1.0, 2.0, 0.4);
  }, [activated, sketchApi]);

  useEffect(() => {
    const activeHoverStamps = hoverStampsRef.current;

    return () => {
      if (!sketchApi) return;

      activeHoverStamps.forEach((stamp) => {
        sketchApi.removeRect(stamp);
      });
      activeHoverStamps.clear();
    };
  }, [sketchApi]);

  const handleSketchReady = useCallback((api: WatercolorSketchApi) => {
    setSketchApi(api);
  }, []);

  const handleSketchError = useCallback((error: unknown) => {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('Watercolor canvas unavailable; continuing without WebGL effects.', error);
    }
    setSketchApi(null);
  }, []);

  const tryPlayIntroVideo = useCallback(() => {
    const introVideo = introVideoRef.current;
    if (!introVideo || activated) {
      return;
    }

    const playPromise = introVideo.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Autoplay can be blocked by browser policy; user tap still activates.
      });
    }
  }, [activated]);

  useEffect(() => {
    if (activated) return;

    tryPlayIntroVideo();

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        tryPlayIntroVideo();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activated, tryPlayIntroVideo]);

  const handleActivate = useCallback(() => {
    if (activated) return;

    setVideoFinished(true);
    setActivated(true);
    setShowClickHint(false);
  }, [activated]);

  const handleMenuEnter = useCallback(
    (itemIndex: number, event: ReactMouseEvent<HTMLButtonElement>) => {
      if (!activated || isCoarsePointer || !sketchApi) return;

      const content = event.currentTarget.querySelector<HTMLElement>('[data-menu-content="true"]');
      if (!content) return;

      const bounds = content.getBoundingClientRect();
      const padding = 12;
      const borderRadius = 50;

      const stamp = sketchApi.placeRectAtScreenBounds(
        bounds.left - padding,
        bounds.top - padding,
        bounds.width + padding * 2,
        bounds.height + padding * 2,
        true,
        borderRadius
      );

      hoverStampsRef.current.set(itemIndex, stamp);
    },
    [activated, isCoarsePointer, sketchApi]
  );

  const handleMenuLeave = useCallback(
    (itemIndex: number) => {
      if (!sketchApi) return;

      const stamp = hoverStampsRef.current.get(itemIndex);
      if (!stamp) return;

      sketchApi.removeRect(stamp);
      hoverStampsRef.current.delete(itemIndex);
    },
    [sketchApi]
  );

  const handleMenuClick = useCallback(
    (href: string) => {
      router.push(href);
    },
    [router]
  );

  return (
    <main
      className={`relative min-h-dvh w-screen overflow-hidden bg-white touch-none overscroll-none ${!isCoarsePointer ? 'cursor-none [&_*]:cursor-none' : ''}`}
    >
      <div className="absolute inset-0 z-[1]">
        <WatercolorCanvas
          stampUrl="/watercolor/stamp.png"
          mapUrl="/watercolor/map.png"
          inkEnabled={false}
          onReady={handleSketchReady}
          onError={handleSketchError}
        />
      </div>

      <div
        className={`pointer-events-none absolute inset-0 z-[1000] bg-[url('/images/ui/paper-texture-seamless.jpeg')] bg-[size:680px_680px] bg-repeat ${
          isCoarsePointer
            ? activated
              ? 'opacity-[0.28] mix-blend-normal'
              : 'opacity-[0.12] mix-blend-normal'
            : 'opacity-100 mix-blend-multiply'
        }`}
        aria-hidden="true"
      />

      {!activated && (
        <div className="pointer-events-auto absolute top-1/2 left-1/2 z-[200] -translate-x-1/2 -translate-y-1/2">
          <video
            ref={introVideoRef}
            className={`block h-auto w-[min(560px,56vw)] select-none object-contain [backface-visibility:hidden] [transform:translateZ(0)] ${
              isCoarsePointer ? 'mix-blend-normal' : 'mix-blend-multiply'
            } max-[768px]:w-[min(420px,80vw)]`}
            muted
            playsInline
            autoPlay
            preload="auto"
            onLoadedData={tryPlayIntroVideo}
            onCanPlay={tryPlayIntroVideo}
            onEnded={() => setVideoFinished(true)}
            onError={() => setVideoFinished(true)}
            onAbort={() => setVideoFinished(true)}
            onClick={handleActivate}
            aria-label={videoFinished ? 'Activate homepage experience' : 'Intro video'}
          >
            <source src="/watercolor/intro.mp4" type="video/mp4" />
            <source src="/watercolor/intro.webm" type="video/webm" />
          </video>
          {showClickHint && (
            <span
              className="absolute right-[28%] bottom-[8%] opacity-0 [animation:fadeInHint_0.8s_ease_forwards] font-['SpaceMonoCustom'] text-[10px] text-[#2a2a2a] max-[768px]:right-[14%] max-[768px]:bottom-[14%]"
              style={{ fontFamily: 'SpaceMonoCustom, monospace' }}
            >
              {isCoarsePointer ? 'tap' : 'click'}
            </span>
          )}
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 z-[50] flex flex-col items-center justify-end">
        <div className="pointer-events-none flex w-full flex-col items-stretch pr-[50vw] pb-[14vh] max-[1100px]:pr-[36vw] max-[1100px]:pb-[10vh] max-[768px]:px-6 max-[768px]:pb-[7vh]">
          <div
            ref={headerRef}
            className="mb-[6px] flex translate-y-[30px] flex-col items-end gap-[10.8px] opacity-0 max-[768px]:items-start"
          >
            <Image
              src="/watercolor/confusion-lab-text-logo.png"
              alt="ConFusion Lab"
              className="block h-auto w-[min(468px,54vw)] select-none pb-[15px] drop-shadow-[0_4px_12px_rgba(0,0,0,0.15)] max-[1100px]:w-[min(440px,62vw)] max-[768px]:w-[min(360px,80vw)] max-[768px]:pb-2 max-[768px]:drop-shadow-none"
              width={468}
              height={120}
              sizes="(max-width: 768px) 80vw, (max-width: 1100px) 62vw, 54vw"
              priority
            />
            <div
              className="h-[3.6px] w-full bg-[image:var(--ui-line-image)] bg-[length:100%_3.6px] bg-left bg-no-repeat opacity-70"
              aria-hidden="true"
            />
          </div>

          <div className="flex w-full flex-col items-stretch">
            {MENU_ITEMS.map((item, itemIndex) => (
              <div
                key={item.href}
                ref={(element) => {
                  itemRefs.current[itemIndex] = element;
                }}
                className="flex w-full translate-y-[30px] flex-col opacity-0"
              >
                <button
                  type="button"
                  className="group pointer-events-auto flex w-full items-start justify-end border-0 bg-transparent px-0 py-[13px] text-inherit disabled:pointer-events-none max-[768px]:justify-start"
                  onMouseEnter={(event) => handleMenuEnter(itemIndex, event)}
                  onMouseLeave={() => handleMenuLeave(itemIndex)}
                  onClick={() => handleMenuClick(item.href)}
                  disabled={!activated}
                  aria-label={item.label}
                >
                  <span className="inline-flex items-start gap-3" data-menu-content="true">
                    <span
                      className="mt-[6.3px] font-[var(--font-space-mono)] text-[8.19px] tracking-[0.02em] text-[#2a2a2a] opacity-85 transition-colors duration-[400ms] group-hover:text-[#e2eae5]"
                      style={{ fontFamily: 'var(--font-space-mono)' }}
                    >
                      {item.index}
                    </span>
                    <span
                      className="font-[var(--font-confusion-sans)] text-[clamp(27.72px,3.15vw,35.28px)] leading-none -tracking-[0.02em] font-medium text-[#2a2a2a] transition-colors duration-[400ms] group-hover:text-[#e2eae5] max-[768px]:text-[clamp(28px,8.5vw,44px)]"
                      style={{ fontFamily: 'var(--font-confusion-sans)' }}
                    >
                      {item.label}
                    </span>
                  </span>
                </button>
                <div
                  className="h-[3.6px] w-full bg-[image:var(--ui-line-image)] bg-[length:100%_3.6px] bg-left bg-no-repeat opacity-70"
                  aria-hidden="true"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {!isCoarsePointer && (
        <div
          ref={cursorRef}
          className="pointer-events-none fixed top-0 left-0 z-[9999] h-3 w-3 rounded-full bg-[#1c2b1f]"
          aria-hidden="true"
        />
      )}
    </main>
  );
}
