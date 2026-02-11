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

type ExperimentDetailPanelItem = {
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
  current: ExperimentDetailPanelItem;
  prev: ExperimentDetailPanelItem;
  next: ExperimentDetailPanelItem;
};

type PanelKey = 'prev' | 'current' | 'next';

type TypedTextProps = {
  value: string;
  id: string;
  animated?: boolean;
};

const DETAIL_PATH_PATTERN = /^\/experiments\/[^/]+$/;
const TRACK_POSITION: Record<PanelKey, number> = {
  prev: 0,
  current: -33.333333,
  next: -66.666667,
};

const shouldReduceMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const toDisplayText = (value: string | null | undefined, fallback = '-') => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : fallback;
};

function TypedText({ value, id, animated = true }: TypedTextProps) {
  const lines = useMemo(() => value.split('\n'), [value]);

  return (
    <span>
      {lines.map((line, lineIndex) => (
        <Fragment key={`${id}-line-${lineIndex}`}>
          {Array.from(line).map((character, charIndex) => {
            const charContent = character === ' ' ? '\u00A0' : character;

            if (!animated) {
              return <span key={`${id}-char-${lineIndex}-${charIndex}`}>{charContent}</span>;
            }

            return (
              <span
                key={`${id}-char-${lineIndex}-${charIndex}`}
                data-exp-typed-char
                className="inline-block"
              >
                {charContent}
              </span>
            );
          })}
          {lineIndex < lines.length - 1 ? <br /> : null}
        </Fragment>
      ))}
    </span>
  );
}

function ExperimentCenterPanel({ item, panelKey }: { item: ExperimentDetailPanelItem; panelKey: PanelKey }) {
  return (
    <div data-exp-panel={panelKey} className="w-1/3 shrink-0">
      <ApothecarySlot
        direction="col"
        lineVisibility={{ top: true, right: true, bottom: true, left: true }}
        className="h-full w-full bg-transparent"
      >
        <ApothecarySlot direction="row" className="min-h-[146px]">
          <ApothecaryTaggedText
            tag="EXPERIMENT"
            body={<TypedText value={toDisplayText(item.name)} id={`${item.slug}-${panelKey}-experiment`} />}
            className="w-full pt-5"
            tagClassName="exp-tag"
            bodyClassName="text-[clamp(24px,1.8vw,34px)] leading-[1.15]"
          />
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[170px]">
          <ApothecarySlot direction="col" width="72%">
            <ApothecaryTaggedText
              tag="TAGS"
              body={<TypedText value={toDisplayText(item.tag)} id={`${item.slug}-${panelKey}-tags`} />}
              className="h-full w-full pt-5"
              tagClassName="exp-tag"
              bodyClassName="text-[clamp(22px,1.58vw,30px)] leading-[1.16]"
            />
          </ApothecarySlot>

          <ApothecarySlot direction="col" width="28%">
            <ApothecarySlot direction="row" height="50%" className="min-h-[85px]">
              <ApothecaryTaggedText
                tag="NO."
                body={<TypedText value={item.no} id={`${item.slug}-${panelKey}-number`} />}
                className="h-full w-full pt-5"
                tagClassName="exp-tag"
                bodyClassName="text-[clamp(22px,1.58vw,30px)] leading-[1.1]"
              />
            </ApothecarySlot>

            <ApothecarySlot direction="row" height="50%" className="min-h-[85px]">
              <ApothecaryTaggedText
                tag="DATE"
                body={<TypedText value={toDisplayText(item.date)} id={`${item.slug}-${panelKey}-date`} />}
                className="h-full w-full pt-5"
                tagClassName="exp-tag"
                bodyClassName="text-[clamp(22px,1.58vw,30px)] leading-[1.1]"
              />
            </ApothecarySlot>
          </ApothecarySlot>
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[154px]">
          <ApothecaryTaggedText
            tag="ATTEMPT"
            body={<TypedText value={toDisplayText(item.attempt)} id={`${item.slug}-${panelKey}-attempt`} />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
            bodyClassName="text-[clamp(23px,1.64vw,31px)] leading-[1.24]"
          />
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[154px]">
          <ApothecaryTaggedText
            tag="FAILURE"
            body={<TypedText value={toDisplayText(item.failure)} id={`${item.slug}-${panelKey}-failure`} />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
            bodyClassName="text-[clamp(23px,1.64vw,31px)] leading-[1.24]"
          />
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[154px]">
          <ApothecaryTaggedText
            tag="LESSON"
            body={<TypedText value={toDisplayText(item.lesson)} id={`${item.slug}-${panelKey}-lesson`} />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
            bodyClassName="text-[clamp(23px,1.64vw,31px)] leading-[1.24]"
          />
        </ApothecarySlot>
      </ApothecarySlot>
    </div>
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
        className={`flex items-start gap-4 text-[clamp(18px,1.66vw,29px)] leading-[1.15] tracking-[0.01em] text-[#111] [font-family:'TypewriterCustom','Courier_New',monospace] ${
          isPrevious ? '' : 'justify-end text-right'
        }`}
      >
        {isPrevious ? (
          <Image
            src="/images/ui/arrow-small.png"
            alt=""
            width={112}
            height={24}
            className="mt-[0.34em] h-[18px] w-[98px] shrink-0 -scale-x-100 object-contain"
            aria-hidden="true"
          />
        ) : null}

        <span className="max-w-[18ch]">
          <TypedText value={name} id={`side-${direction}-${name}`} animated={false} />
        </span>

        {!isPrevious ? (
          <Image
            src="/images/ui/arrow-small.png"
            alt=""
            width={112}
            height={24}
            className="mt-[0.34em] h-[18px] w-[98px] shrink-0 object-contain"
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
  const contentRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const introTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const exitTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const panelRefs = useRef<Record<PanelKey, HTMLDivElement | null>>({
    prev: null,
    current: null,
    next: null,
  });
  const [isNavigating, setIsNavigating] = useState(false);

  useEffect(() => {
    router.prefetch(`/experiments/${prev.slug}`);
    router.prefetch(`/experiments/${next.slug}`);
  }, [next.slug, prev.slug, router]);

  useEffect(
    () => () => {
      introTimelineRef.current?.kill();
      exitTimelineRef.current?.kill();
    },
    []
  );

  useEffect(() => {
    if (!pathname) return;

    const storage = window.sessionStorage;
    if (storage.getItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete) !== pathname) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      if (storage.getItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete) === pathname) {
        storage.removeItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete);
      }
    }, 800);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [pathname]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const content = contentRef.current;
    const track = trackRef.current;
    if (!root || !content || !track) return;

    const reducedMotion = shouldReduceMotion();
    const storage = window.sessionStorage;
    const rawDirection = storage.getItem(ROUTE_MEMORY_KEYS.experimentNavDirection);
    const navDirection: ExperimentNavDirection | null =
      rawDirection === 'next' || rawDirection === 'prev' ? rawDirection : null;
    const completedTransitionPath = storage.getItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete);
    const hasCompletedTransition = completedTransitionPath === pathname;

    const previousPath = storage.getItem(ROUTE_MEMORY_KEYS.prevPath);
    const fromExperimentRoute =
      typeof previousPath === 'string' &&
      DETAIL_PATH_PATTERN.test(previousPath) &&
      previousPath !== pathname;

    if (!fromExperimentRoute && navDirection) {
      storage.removeItem(ROUTE_MEMORY_KEYS.experimentNavDirection);
    }
    if (!fromExperimentRoute && completedTransitionPath && completedTransitionPath !== pathname) {
      storage.removeItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete);
    }

    const headingTarget = root.querySelector<HTMLElement>('[data-exp-heading]');
    const lineTargets = getLineDrawTargets(root);
    const sideTargets = gsap.utils.toArray<HTMLElement>('[data-exp-side]');
    const currentPanel = panelRefs.current.current;
    const prevPanel = panelRefs.current.prev;
    const nextPanel = panelRefs.current.next;

    const collectPanelTargets = (panel: HTMLDivElement | null) => {
      if (!panel) {
        return { tags: [] as HTMLElement[], chars: [] as HTMLElement[] };
      }

      return {
        tags: Array.from(panel.querySelectorAll<HTMLElement>('.exp-tag')),
        chars: Array.from(panel.querySelectorAll<HTMLElement>('[data-exp-typed-char]')),
      };
    };

    const currentTargets = collectPanelTargets(currentPanel);
    const prevTargets = collectPanelTargets(prevPanel);
    const nextTargets = collectPanelTargets(nextPanel);

    gsap.set(track, { xPercent: TRACK_POSITION.current });
    gsap.set(content, { xPercent: 0, autoAlpha: 1 });

    const hiddenPanelTargets = [...prevTargets.tags, ...prevTargets.chars, ...nextTargets.tags, ...nextTargets.chars];

    if (hasCompletedTransition) {
      gsap.set(lineTargets, {
        clearProps: 'clipPath,WebkitClipPath,willChange',
      });
      gsap.set(hiddenPanelTargets, { autoAlpha: 0 });
      gsap.set([...currentTargets.tags, ...currentTargets.chars, ...sideTargets], { autoAlpha: 1, y: 0 });
      if (headingTarget) {
        gsap.set(headingTarget, { autoAlpha: 1, y: 0 });
      }
      return;
    }

    if (reducedMotion) {
      gsap.set(lineTargets, {
        clearProps: 'clipPath,WebkitClipPath,willChange',
      });
      gsap.set(hiddenPanelTargets, { autoAlpha: 0 });
      gsap.set([...currentTargets.tags, ...currentTargets.chars, ...sideTargets], { autoAlpha: 1, y: 0 });
      if (headingTarget) {
        gsap.set(headingTarget, { autoAlpha: 1, y: 0 });
      }
      return;
    }

    const context = gsap.context(() => {
      gsap.set(hiddenPanelTargets, { autoAlpha: 0 });
      gsap.set(sideTargets, { autoAlpha: 0, y: 10 });

      if (fromExperimentRoute && navDirection) {
        gsap.set(lineTargets, {
          clearProps: 'clipPath,WebkitClipPath,willChange',
        });

        if (headingTarget) {
          gsap.set(headingTarget, { autoAlpha: 1, y: 0 });
        }

        gsap.set(currentTargets.tags, { autoAlpha: 0 });
        gsap.set(currentTargets.chars, { autoAlpha: 0 });

        const timeline = gsap.timeline({ defaults: { ease: 'power2.out' } });
        introTimelineRef.current = timeline;

        timeline.to(sideTargets, {
          autoAlpha: 1,
          y: 0,
          duration: 0.26,
          stagger: 0.03,
        });

        timeline.to(
          currentTargets.tags,
          {
            autoAlpha: 1,
            duration: 0.22,
            stagger: 0.02,
          },
          '<+0.02'
        );

        timeline.to(
          currentTargets.chars,
          {
            autoAlpha: 1,
            duration: 0.01,
            stagger: 0.004,
            ease: 'none',
          },
          '<+0.05'
        );

        return;
      }

      gsap.set(currentTargets.tags, { autoAlpha: 0 });
      gsap.set(currentTargets.chars, { autoAlpha: 0 });

      if (headingTarget) {
        gsap.set(headingTarget, { autoAlpha: 0, y: 14 });
      }

      primeLineDraw(lineTargets);

      const timeline = gsap.timeline({ defaults: { ease: 'power2.out' } });
      introTimelineRef.current = timeline;

      if (headingTarget) {
        timeline.to(
          headingTarget,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.44,
          },
          0
        );
      }

      appendLineDraw(timeline, lineTargets, { duration: 0.68, ease: 'power2.out', stagger: 0.02 }, 0.08);

      timeline.to(
        sideTargets,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.31,
          stagger: 0.04,
        },
        '>-0.28'
      );

      timeline.to(
        currentTargets.tags,
        {
          autoAlpha: 1,
          duration: 0.24,
          stagger: 0.02,
        },
        '<+0.06'
      );

      timeline.to(
        currentTargets.chars,
        {
          autoAlpha: 1,
          duration: 0.01,
          stagger: 0.005,
          ease: 'none',
        },
        '<+0.06'
      );
    }, root);

    return () => {
      introTimelineRef.current?.kill();
      introTimelineRef.current = null;
      context.revert();
    };
  }, [pathname]);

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
    exitTimelineRef.current?.kill();

    const content = contentRef.current;
    const track = trackRef.current;
    const currentPanel = panelRefs.current.current;
    const incomingPanel = panelRefs.current[direction === 'next' ? 'next' : 'prev'];

    if (!content || !track || !currentPanel || !incomingPanel) {
      router.push(href);
      return;
    }

    const outgoingTags = Array.from(currentPanel.querySelectorAll<HTMLElement>('.exp-tag'));
    const outgoingChars = Array.from(currentPanel.querySelectorAll<HTMLElement>('[data-exp-typed-char]'));
    const incomingTags = Array.from(incomingPanel.querySelectorAll<HTMLElement>('.exp-tag'));
    const incomingChars = Array.from(incomingPanel.querySelectorAll<HTMLElement>('[data-exp-typed-char]'));

    gsap.set([...incomingTags, ...incomingChars], { autoAlpha: 0 });

    const timeline = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      onComplete: () => {
        window.sessionStorage.setItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete, href);
        router.push(href);
      },
    });

    exitTimelineRef.current = timeline;

    timeline.to(
      content,
      {
        xPercent: direction === 'next' ? -5 : 5,
        duration: 0.56,
      },
      0
    );

    timeline.to(
      track,
      {
        xPercent: direction === 'next' ? TRACK_POSITION.next : TRACK_POSITION.prev,
        duration: 0.56,
      },
      0
    );

    timeline.to(
      outgoingTags,
      {
        autoAlpha: 0,
        duration: 0.2,
        stagger: { each: 0.015, from: 'end' },
      },
      0.02
    );

    timeline.to(
      outgoingChars,
      {
        autoAlpha: 0,
        duration: 0.01,
        stagger: { each: 0.002, from: 'end' },
      },
      0.03
    );

    timeline.to(
      incomingTags,
      {
        autoAlpha: 1,
        duration: 0.24,
        stagger: 0.02,
      },
      0.2
    );

    timeline.to(
      incomingChars,
      {
        autoAlpha: 1,
        duration: 0.01,
        stagger: 0.003,
        ease: 'none',
      },
      0.24
    );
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

        <div className="relative mt-10 pb-[3px] pt-10 lg:pt-12">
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

          <div
            ref={contentRef}
            className="grid grid-cols-1 gap-8 px-2 pb-8 lg:grid-cols-[minmax(0,1fr)_minmax(480px,560px)_minmax(0,1fr)] lg:gap-0 lg:px-0 lg:pb-0"
          >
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
                  name={toDisplayText(prev.name, 'Untitled')}
                  onNavigate={() => handleNavigate('prev', prev.slug)}
                  disabled={isNavigating}
                />
              </div>
            </aside>

            <div className="relative min-h-[780px] overflow-hidden">
              <div ref={trackRef} className="flex h-full w-[300%]">
                <div
                  ref={(node) => {
                    panelRefs.current.prev = node;
                  }}
                  className="h-full w-1/3 shrink-0"
                >
                  <ExperimentCenterPanel item={prev} panelKey="prev" />
                </div>

                <div
                  ref={(node) => {
                    panelRefs.current.current = node;
                  }}
                  className="h-full w-1/3 shrink-0"
                >
                  <ExperimentCenterPanel item={current} panelKey="current" />
                </div>

                <div
                  ref={(node) => {
                    panelRefs.current.next = node;
                  }}
                  className="h-full w-1/3 shrink-0"
                >
                  <ExperimentCenterPanel item={next} panelKey="next" />
                </div>
              </div>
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
                  name={toDisplayText(next.name, 'Untitled')}
                  onNavigate={() => handleNavigate('next', next.slug)}
                  disabled={isNavigating}
                />
              </div>
            </aside>
          </div>

          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_2.5px_minmax(0,1fr)] gap-3 px-2 lg:hidden">
            <SideNavButton
              direction="prev"
              name={toDisplayText(prev.name, 'Untitled')}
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
              name={toDisplayText(next.name, 'Untitled')}
              onNavigate={() => handleNavigate('next', next.slug)}
              disabled={isNavigating}
            />
          </div>
        </div>
      </section>
    </main>
  );
}

export type { ExperimentDetailPanelItem, ExperimentDetailViewportProps };
