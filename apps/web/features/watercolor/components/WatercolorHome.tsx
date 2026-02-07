'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import type { Mesh } from 'three';
import { WatercolorCanvas } from './WatercolorCanvas';
import type { WatercolorSketchApi } from '../three/WatercolorSketch';
import styles from '../styles/WatercolorHome.module.css';

interface MenuItem {
  index: string;
  label: string;
  href: string;
}

const MENU_ITEMS: MenuItem[] = [
  { index: '(01)', label: 'Manifesto', href: '/manifesto' },
  { index: '(02)', label: 'Experiments', href: '/experiments' },
  { index: '(03)', label: 'Projects', href: '/projects' },
  { index: '(04)', label: 'Collaborate', href: '/collaborate' },
];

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

    coarsePointerQuery.addEventListener('change', updatePointerMode);
    hoverNoneQuery.addEventListener('change', updatePointerMode);

    return () => {
      coarsePointerQuery.removeEventListener('change', updatePointerMode);
      hoverNoneQuery.removeEventListener('change', updatePointerMode);
    };
  }, []);

  useEffect(() => {
    if (isCoarsePointer) return;

    let rafId: number | null = null;
    let pointerX = 0;
    let pointerY = 0;

    const commitCursorPosition = () => {
      rafId = null;
      if (!cursorRef.current) return;
      cursorRef.current.style.transform = `translate3d(${pointerX}px, ${pointerY}px, 0) translate(-50%, -50%)`;
    };

    const handlePointerMove = (event: PointerEvent) => {
      pointerX = event.clientX;
      pointerY = event.clientY;

      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(commitCursorPosition);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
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

  const handleActivate = useCallback(() => {
    if (!videoFinished || activated) return;

    setActivated(true);
    setShowClickHint(false);
  }, [videoFinished, activated]);

  const handleMenuEnter = useCallback(
    (itemIndex: number, event: MouseEvent<HTMLButtonElement>) => {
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
    <main className={`${styles.page} ${!isCoarsePointer ? styles.cursorHidden : ''}`}>
      <div className={styles.canvasLayer}>
        <WatercolorCanvas
          stampUrl="/watercolor/stamp.png"
          mapUrl="/watercolor/map.png"
          inkEnabled={false}
          onReady={setSketchApi}
        />
      </div>

      <div className={styles.paperOverlay} aria-hidden="true" />

      {!activated && (
        <div className={styles.logoWrap}>
          <video
            className={styles.introVideo}
            src="/watercolor/intro.webm"
            muted
            playsInline
            autoPlay
            onEnded={() => setVideoFinished(true)}
            onClick={handleActivate}
            aria-label={videoFinished ? 'Activate homepage experience' : 'Intro video'}
          />
          {showClickHint && (
            <span className={styles.clickHint}>{isCoarsePointer ? 'tap' : 'click'}</span>
          )}
        </div>
      )}

      <div className={styles.menuOverlay}>
        <div className={styles.menuFrame}>
          <div ref={headerRef} className={styles.menuHeader}>
            <Image
              src="/watercolor/confusion-lab-text-logo.png"
              alt="ConFusion Lab"
              className={styles.wordmark}
              width={468}
              height={120}
              priority
            />
            <div className={styles.divider} aria-hidden="true" />
          </div>

          <div className={styles.menuContainer}>
            {MENU_ITEMS.map((item, itemIndex) => (
              <div
                key={item.href}
                ref={(element) => {
                  itemRefs.current[itemIndex] = element;
                }}
                className={styles.menuItem}
              >
                <button
                  type="button"
                  className={styles.menuButton}
                  onMouseEnter={(event) => handleMenuEnter(itemIndex, event)}
                  onMouseLeave={() => handleMenuLeave(itemIndex)}
                  onClick={() => handleMenuClick(item.href)}
                  disabled={!activated}
                  aria-label={item.label}
                >
                  <span className={styles.menuRowContent} data-menu-content="true">
                    <span className={styles.menuNumber}>{item.index}</span>
                    <span className={styles.menuText}>{item.label}</span>
                  </span>
                </button>
                <div className={styles.divider} aria-hidden="true" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {!isCoarsePointer && <div ref={cursorRef} className={styles.customCursor} aria-hidden="true" />}
    </main>
  );
}
