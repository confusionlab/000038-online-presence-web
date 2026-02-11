'use client';

import gsap from 'gsap';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { ApothecarySlot } from '@/components/ApothecarySlot';
import { ApothecaryTaggedText } from '@/components/ApothecaryTaggedText';
import { appendLineDraw, getLineDrawTargets, primeLineDraw } from '@/components/animations/lineDraw';
import {
  ROUTE_MEMORY_KEYS,
  type ExperimentNavDirection,
} from '@/components/navigation/routeMemoryKeys';

type ExperimentDetailNavItem = {
  slug: string;
  name: string;
};

type ExperimentDetailCurrentItem = {
  slug: string;
  name: string;
  no: string;
  date: string;
  tag: string;
  attempt: string;
  failure: string;
  lesson: string;
};

type ExperimentDetailViewportProps = {
  current: ExperimentDetailCurrentItem;
  prev: ExperimentDetailNavItem;
  next: ExperimentDetailNavItem;
};

type TypedTextProps = {
  value: string;
  id: string;
};

const DETAIL_PATH_PATTERN = /^\/experiments\/[^/]+$/;

const shouldReduceMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const toDisplayText = (value: string | null | undefined, fallback = '-') => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : fallback;
};

function TypedText({ value, id }: TypedTextProps) {
  const lines = useMemo(() => value.split('\n'), [value]);

  return (
    <span>
      {lines.map((line, lineIndex) => (
        <Fragment key={`${id}-line-${lineIndex}`}>
          {Array.from(line).map((character, charIndex) => (
            <span
              key={`${id}-char-${lineIndex}-${charIndex}`}
              data-exp-typed-char
              className="inline-block"
            >
              {character === ' ' ? '\u00A0' : character}
            </span>
          ))}
          {lineIndex < lines.length - 1 ? <br /> : null}
        </Fragment>
      ))}
    </span>
  );
}

function SideNavButton({
  direction,
  name,
  onNavigate,
  disabled,
}: {
  direction: ExperimentNavDirection;
  name: string;
  onNavigate: () => void;
  disabled: boolean;
}) {
  const isPrevious = direction === 'prev';

  return (
    <button
      type="button"
      onClick={onNavigate}
      disabled={disabled}
      className="group block w-full cursor-pointer text-left disabled:cursor-not-allowed"
      aria-label={`${isPrevious ? 'Previous' : 'Next'} experiment: ${name}`}
    >
      <div
        data-exp-side
        className={`flex items-start gap-5 text-[clamp(20px,2.08vw,38px)] leading-[1.15] tracking-[0.01em] text-[#111] [font-family:'TypewriterCustom','Courier_New',monospace] ${
          isPrevious ? '' : 'justify-end text-right'
        }`}
      >
        {isPrevious ? (
          <Image
            src="/images/ui/arrow-small.png"
            alt=""
            width={112}
            height={24}
            className="mt-[0.34em] h-[20px] w-[112px] shrink-0 -scale-x-100 object-contain"
            aria-hidden="true"
          />
        ) : null}

        <span className="max-w-[17ch]">
          <TypedText value={name} id={`side-${direction}`} />
        </span>

        {!isPrevious ? (
          <Image
            src="/images/ui/arrow-small.png"
            alt=""
            width={112}
            height={24}
            className="mt-[0.34em] h-[20px] w-[112px] shrink-0 object-contain"
            aria-hidden="true"
          />
        ) : null}
      </div>
    </button>
  );
}

export function ExperimentDetailViewport({ current, prev, next }: ExperimentDetailViewportProps) {
  const router = useRouter();
  const pathname = usePathname();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const introTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const exitTweenRef = useRef<gsap.core.Tween | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    router.prefetch(`/experiments/${prev.slug}`);
    router.prefetch(`/experiments/${next.slug}`);
  }, [next.slug, prev.slug, router]);

  useEffect(
    () => () => {
      introTimelineRef.current?.kill();
      exitTweenRef.current?.kill();
    },
    []
  );

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reducedMotion = shouldReduceMotion();
    const rawDirection = window.sessionStorage.getItem(ROUTE_MEMORY_KEYS.experimentNavDirection);
    const navDirection: ExperimentNavDirection | null =
      rawDirection === 'next' || rawDirection === 'prev' ? rawDirection : null;

    if (navDirection) {
      window.sessionStorage.removeItem(ROUTE_MEMORY_KEYS.experimentNavDirection);
    }

    const previousPath = window.sessionStorage.getItem(ROUTE_MEMORY_KEYS.prevPath);
    const fromExperimentRoute =
      typeof previousPath === 'string' &&
      DETAIL_PATH_PATTERN.test(previousPath) &&
      previousPath !== pathname;

    const shouldUseDirectionalIntro = Boolean(fromExperimentRoute && navDirection);

    const context = gsap.context(() => {
      const row = rowRef.current;
      const lineTargets = getLineDrawTargets(root);
      const headingTarget = root.querySelector<HTMLElement>('[data-exp-heading]');
      const tagTargets = gsap.utils.toArray<HTMLElement>('.exp-tag');
      const typedTargets = gsap.utils.toArray<HTMLElement>('[data-exp-typed-char]');
      const sideTargets = gsap.utils.toArray<HTMLElement>('[data-exp-side]');

      if (reducedMotion) {
        gsap.set(
          [headingTarget, row, ...tagTargets, ...typedTargets, ...sideTargets].filter(
            (target): target is HTMLElement => Boolean(target)
          ),
          {
            clearProps: 'all',
            autoAlpha: 1,
            x: 0,
            xPercent: 0,
            y: 0,
          }
        );
        return;
      }

      if (row && shouldUseDirectionalIntro) {
        gsap.set(row, {
          xPercent: navDirection === 'next' ? -8 : 8,
          autoAlpha: 0,
        });
      }

      gsap.set(typedTargets, { autoAlpha: 0 });
      gsap.set(tagTargets, { autoAlpha: 0 });
      gsap.set(sideTargets, { autoAlpha: 0, y: 10 });

      if (headingTarget) {
        gsap.set(headingTarget, { autoAlpha: 0, y: 14 });
      }

      primeLineDraw(lineTargets);

      const timeline = gsap.timeline({ defaults: { ease: 'power2.out' } });
      introTimelineRef.current = timeline;

      if (row && shouldUseDirectionalIntro) {
        timeline.to(
          row,
          {
            xPercent: 0,
            autoAlpha: 1,
            duration: 0.56,
          },
          0
        );
      }

      if (headingTarget) {
        timeline.to(
          headingTarget,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.45,
          },
          shouldUseDirectionalIntro ? 0.08 : 0
        );
      }

      appendLineDraw(
        timeline,
        lineTargets,
        { duration: 0.7, ease: 'power2.out', stagger: 0.03 },
        shouldUseDirectionalIntro ? 0.12 : 0.16
      );

      timeline.to(
        tagTargets,
        {
          autoAlpha: 1,
          duration: 0.28,
          stagger: 0.03,
        },
        '>-0.28'
      );

      timeline.to(
        sideTargets,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.34,
          stagger: 0.04,
        },
        '<'
      );

      timeline.to(
        typedTargets,
        {
          autoAlpha: 1,
          duration: 0.01,
          stagger: 0.006,
          ease: 'none',
        },
        '<+0.08'
      );
    }, root);

    return () => {
      introTimelineRef.current?.kill();
      introTimelineRef.current = null;
      context.revert();
    };
  }, [pathname]);

  const previousName = toDisplayText(prev.name, 'Untitled');
  const nextName = toDisplayText(next.name, 'Untitled');

  const handleNavigate = (direction: ExperimentNavDirection, targetSlug: string) => {
    if (isNavigating) return;

    const href = `/experiments/${targetSlug}`;
    window.sessionStorage.setItem(ROUTE_MEMORY_KEYS.experimentNavDirection, direction);
    setIsNavigating(true);

    if (shouldReduceMotion()) {
      router.push(href);
      return;
    }

    introTimelineRef.current?.kill();
    exitTweenRef.current?.kill();

    const row = rowRef.current;
    if (!row) {
      router.push(href);
      return;
    }

    exitTweenRef.current = gsap.to(row, {
      xPercent: direction === 'next' ? 10 : -10,
      autoAlpha: 0,
      duration: 0.42,
      ease: 'power2.in',
      onComplete: () => {
        router.push(href);
      },
    });
  };

  return (
    <main className="min-h-screen px-4 pt-20 pb-16">
      <section ref={rootRef} className="mx-auto w-full max-w-[1580px]">
        <h1
          data-exp-heading
          className="text-center text-[clamp(48px,5.4vw,102px)] leading-[0.95] text-[#101010] italic [font-family:'EBGaramondItalicCustom','EB_Garamond',serif]"
        >
          Experiments
        </h1>

        <div
          ref={rowRef}
          className="relative mt-10 overflow-hidden pb-[3px] pt-10 lg:pt-12"
          aria-live="polite"
        >
          <span
            className="ui-line-h pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
            data-line-draw="horizontal"
            data-line-anchor="start"
            aria-hidden="true"
          />
          <span
            className="ui-line-h pointer-events-none absolute inset-x-0 top-[6px] h-[2.5px]"
            data-line-draw="horizontal"
            data-line-anchor="start"
            aria-hidden="true"
          />
          <span
            className="ui-line-h pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px]"
            data-line-draw="horizontal"
            data-line-anchor="start"
            aria-hidden="true"
          />

          <div className="grid grid-cols-1 gap-8 px-2 pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(480px,560px)_minmax(0,1fr)] lg:gap-0 lg:px-0 lg:pb-0">
            <aside className="relative hidden min-h-[780px] items-start justify-center px-[clamp(24px,3vw,46px)] pt-[96px] lg:flex">
              <span
                className="ui-line-v pointer-events-none absolute inset-y-0 right-0 w-[2.5px]"
                data-line-draw="vertical"
                data-line-anchor="start"
                aria-hidden="true"
              />

              <div className="w-full max-w-[450px]">
                <SideNavButton
                  direction="prev"
                  name={previousName}
                  onNavigate={() => handleNavigate('prev', prev.slug)}
                  disabled={isNavigating}
                />
              </div>
            </aside>

            <div className="relative min-h-[780px]">
              <ApothecarySlot
                direction="col"
                lineVisibility={{ top: true, right: true, bottom: true, left: true }}
                className="h-full w-full bg-transparent"
              >
                <ApothecarySlot direction="row" className="min-h-[154px]">
                  <ApothecaryTaggedText
                    tag="EXPERIMENT"
                    body={<TypedText value={toDisplayText(current.name)} id={`${current.slug}-experiment`} />}
                    className="w-full pt-6"
                    tagClassName="exp-tag"
                    bodyClassName="text-[clamp(37px,2.8vw,48px)] leading-[1.13]"
                  />
                </ApothecarySlot>

                <ApothecarySlot direction="row" className="min-h-[188px]">
                  <ApothecarySlot direction="col" width="72%">
                    <ApothecaryTaggedText
                      tag="TAGS"
                      body={<TypedText value={toDisplayText(current.tag)} id={`${current.slug}-tags`} />}
                      className="h-full w-full pt-6"
                      tagClassName="exp-tag"
                      bodyClassName="text-[clamp(34px,2.45vw,43px)] leading-[1.13]"
                    />
                  </ApothecarySlot>

                  <ApothecarySlot direction="col" width="28%">
                    <ApothecarySlot direction="row" height="50%" className="min-h-[94px]">
                      <ApothecaryTaggedText
                        tag="NO."
                        body={<TypedText value={current.no} id={`${current.slug}-number`} />}
                        className="h-full w-full pt-6"
                        tagClassName="exp-tag"
                        bodyClassName="text-[clamp(35px,2.25vw,42px)] leading-[1.08]"
                      />
                    </ApothecarySlot>

                    <ApothecarySlot direction="row" height="50%" className="min-h-[94px]">
                      <ApothecaryTaggedText
                        tag="DATE"
                        body={<TypedText value={toDisplayText(current.date)} id={`${current.slug}-date`} />}
                        className="h-full w-full pt-6"
                        tagClassName="exp-tag"
                        bodyClassName="text-[clamp(35px,2.25vw,42px)] leading-[1.08]"
                      />
                    </ApothecarySlot>
                  </ApothecarySlot>
                </ApothecarySlot>

                <ApothecarySlot direction="row" className="min-h-[172px]">
                  <ApothecaryTaggedText
                    tag="ATTEMPT"
                    body={<TypedText value={toDisplayText(current.attempt)} id={`${current.slug}-attempt`} />}
                    className="h-full w-full pt-6"
                    tagClassName="exp-tag"
                    bodyClassName="text-[clamp(36px,2.45vw,44px)] leading-[1.22]"
                  />
                </ApothecarySlot>

                <ApothecarySlot direction="row" className="min-h-[172px]">
                  <ApothecaryTaggedText
                    tag="FAILURE"
                    body={<TypedText value={toDisplayText(current.failure)} id={`${current.slug}-failure`} />}
                    className="h-full w-full pt-6"
                    tagClassName="exp-tag"
                    bodyClassName="text-[clamp(36px,2.45vw,44px)] leading-[1.22]"
                  />
                </ApothecarySlot>

                <ApothecarySlot direction="row" className="min-h-[172px]">
                  <ApothecaryTaggedText
                    tag="LESSON"
                    body={<TypedText value={toDisplayText(current.lesson)} id={`${current.slug}-lesson`} />}
                    className="h-full w-full pt-6"
                    tagClassName="exp-tag"
                    bodyClassName="text-[clamp(36px,2.45vw,44px)] leading-[1.22]"
                  />
                </ApothecarySlot>
              </ApothecarySlot>
            </div>

            <aside className="relative hidden min-h-[780px] items-start justify-center px-[clamp(24px,3vw,46px)] pt-[96px] lg:flex">
              <span
                className="ui-line-v pointer-events-none absolute inset-y-0 left-0 w-[2.5px]"
                data-line-draw="vertical"
                data-line-anchor="start"
                aria-hidden="true"
              />

              <div className="w-full max-w-[450px]">
                <SideNavButton
                  direction="next"
                  name={nextName}
                  onNavigate={() => handleNavigate('next', next.slug)}
                  disabled={isNavigating}
                />
              </div>
            </aside>
          </div>

          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_2.5px_minmax(0,1fr)] gap-3 px-2 lg:hidden">
            <SideNavButton
              direction="prev"
              name={previousName}
              onNavigate={() => handleNavigate('prev', prev.slug)}
              disabled={isNavigating}
            />
            <span
              className="ui-line-v pointer-events-none h-full w-[2.5px]"
              data-line-draw="vertical"
              data-line-anchor="start"
              aria-hidden="true"
            />
            <SideNavButton
              direction="next"
              name={nextName}
              onNavigate={() => handleNavigate('next', next.slug)}
              disabled={isNavigating}
            />
          </div>
        </div>
      </section>
    </main>
  );
}

export type { ExperimentDetailCurrentItem, ExperimentDetailNavItem, ExperimentDetailViewportProps };
