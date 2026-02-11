'use client';

import gsap from 'gsap';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { ApothecarySlot } from '@/components/ApothecarySlot';
import { ApothecaryTaggedText } from '@/components/ApothecaryTaggedText';
import { appendLineDraw, getLineDrawTargets, primeLineDraw } from '@/components/animations/lineDraw';
import { ROUTE_MEMORY_KEYS, type ExperimentNavDirection } from '@/components/navigation/routeMemoryKeys';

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
  previous2: ExperimentDetailPanelItem;
  prev: ExperimentDetailPanelItem;
  current: ExperimentDetailPanelItem;
  next: ExperimentDetailPanelItem;
  next2: ExperimentDetailPanelItem;
};

type PanelKey = 'previous2' | 'prev' | 'current' | 'next' | 'next2';

const DETAIL_PATH_PATTERN = /^\/experiments\/[^/]+$/;

const shouldReduceMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const toDisplayText = (value: string | null | undefined, fallback = '-') => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : fallback;
};

function TypedText({ value, id }: { value: string; id: string }) {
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

function ExperimentColumn({
  item,
  panelKey,
  interactive,
  onClick,
  disabled,
}: {
  item: ExperimentDetailPanelItem;
  panelKey: PanelKey;
  interactive: boolean;
  onClick?: () => void;
  disabled: boolean;
}) {
  return (
    <div
      data-exp-panel={panelKey}
      className={`basis-1/3 shrink-0 grow ${interactive ? 'cursor-pointer' : ''}`}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-disabled={interactive ? disabled : undefined}
      onClick={() => {
        if (!interactive || disabled || !onClick) return;
        onClick();
      }}
      onKeyDown={(event) => {
        if (!interactive || disabled || !onClick) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
    >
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
            bodyClassName="text-[clamp(21px,1.42vw,28px)] leading-[1.15]"
          />
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[168px]">
          <ApothecarySlot direction="col" width="72%">
            <ApothecaryTaggedText
              tag="TAGS"
              body={<TypedText value={toDisplayText(item.tag)} id={`${item.slug}-${panelKey}-tags`} />}
              className="h-full w-full pt-5"
              tagClassName="exp-tag"
              bodyClassName="text-[clamp(19px,1.25vw,25px)] leading-[1.16]"
            />
          </ApothecarySlot>

          <ApothecarySlot direction="col" width="28%">
            <ApothecarySlot direction="row" height="50%" className="min-h-[84px]">
              <ApothecaryTaggedText
                tag="NO."
                body={<TypedText value={item.no} id={`${item.slug}-${panelKey}-number`} />}
                className="h-full w-full pt-5"
                tagClassName="exp-tag"
                bodyClassName="text-[clamp(19px,1.25vw,25px)] leading-[1.1]"
              />
            </ApothecarySlot>

            <ApothecarySlot direction="row" height="50%" className="min-h-[84px]">
              <ApothecaryTaggedText
                tag="DATE"
                body={<TypedText value={toDisplayText(item.date)} id={`${item.slug}-${panelKey}-date`} />}
                className="h-full w-full pt-5"
                tagClassName="exp-tag"
                bodyClassName="text-[clamp(19px,1.25vw,25px)] leading-[1.1]"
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
            bodyClassName="text-[clamp(20px,1.3vw,26px)] leading-[1.24]"
          />
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[154px]">
          <ApothecaryTaggedText
            tag="FAILURE"
            body={<TypedText value={toDisplayText(item.failure)} id={`${item.slug}-${panelKey}-failure`} />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
            bodyClassName="text-[clamp(20px,1.3vw,26px)] leading-[1.24]"
          />
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[154px]">
          <ApothecaryTaggedText
            tag="LESSON"
            body={<TypedText value={toDisplayText(item.lesson)} id={`${item.slug}-${panelKey}-lesson`} />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
            bodyClassName="text-[clamp(20px,1.3vw,26px)] leading-[1.24]"
          />
        </ApothecarySlot>
      </ApothecarySlot>
    </div>
  );
}

export function ExperimentDetailViewport({
  previous2,
  prev,
  current,
  next,
  next2,
}: ExperimentDetailViewportProps) {
  const router = useRouter();
  const pathname = usePathname();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const introTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const slideTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const panelRefs = useRef<Record<PanelKey, HTMLDivElement | null>>({
    previous2: null,
    prev: null,
    current: null,
    next: null,
    next2: null,
  });

  const [isNavigating, setIsNavigating] = useState(false);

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

  useEffect(() => {
    router.prefetch(`/experiments/${prev.slug}`);
    router.prefetch(`/experiments/${next.slug}`);
  }, [next.slug, prev.slug, router]);

  useEffect(
    () => () => {
      introTimelineRef.current?.kill();
      slideTimelineRef.current?.kill();
    },
    []
  );

  useLayoutEffect(() => {
    const root = rootRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!root || !viewport || !track) return;

    const storage = window.sessionStorage;
    const completedTransitionPath = storage.getItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete);
    const hasCompletedTransition = completedTransitionPath === pathname;
    const previousPath = storage.getItem(ROUTE_MEMORY_KEYS.prevPath);
    const fromExperimentRoute =
      typeof previousPath === 'string' &&
      DETAIL_PATH_PATTERN.test(previousPath) &&
      previousPath !== pathname;

    const headingTarget = root.querySelector<HTMLElement>('[data-exp-heading]');
    const lineTargets = getLineDrawTargets(root);

    const collectPanelTargets = (panel: HTMLDivElement | null) => {
      if (!panel) {
        return { tags: [] as HTMLElement[], chars: [] as HTMLElement[] };
      }

      return {
        tags: Array.from(panel.querySelectorAll<HTMLElement>('.exp-tag')),
        chars: Array.from(panel.querySelectorAll<HTMLElement>('[data-exp-typed-char]')),
      };
    };

    const previous2Targets = collectPanelTargets(panelRefs.current.previous2);
    const prevTargets = collectPanelTargets(panelRefs.current.prev);
    const currentTargets = collectPanelTargets(panelRefs.current.current);
    const nextTargets = collectPanelTargets(panelRefs.current.next);
    const next2Targets = collectPanelTargets(panelRefs.current.next2);

    const hiddenTargets = [...previous2Targets.tags, ...previous2Targets.chars, ...next2Targets.tags, ...next2Targets.chars];
    const visibleTargets = [
      ...prevTargets.tags,
      ...prevTargets.chars,
      ...currentTargets.tags,
      ...currentTargets.chars,
      ...nextTargets.tags,
      ...nextTargets.chars,
    ];

    const panelWidth = viewport.clientWidth / 3;
    gsap.set(track, { x: -panelWidth });
    gsap.set(hiddenTargets, { autoAlpha: 0 });

    const skipIntro = shouldReduceMotion() || hasCompletedTransition || fromExperimentRoute;

    if (skipIntro) {
      gsap.set(lineTargets, {
        clearProps: 'clipPath,WebkitClipPath,willChange',
      });

      gsap.set(visibleTargets, { autoAlpha: 1 });
      if (headingTarget) {
        gsap.set(headingTarget, { autoAlpha: 1, y: 0 });
      }
      return;
    }

    const context = gsap.context(() => {
      gsap.set(visibleTargets, { autoAlpha: 0 });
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
            duration: 0.4,
          },
          0
        );
      }

      appendLineDraw(timeline, lineTargets, { duration: 0.64, ease: 'power2.out', stagger: 0.02 }, 0.06);

      timeline.to(
        [...prevTargets.tags, ...currentTargets.tags, ...nextTargets.tags],
        {
          autoAlpha: 1,
          duration: 0.22,
          stagger: 0.012,
        },
        '>-0.24'
      );

      timeline.to(
        [...prevTargets.chars, ...currentTargets.chars, ...nextTargets.chars],
        {
          autoAlpha: 1,
          duration: 0.01,
          stagger: 0.0025,
          ease: 'none',
        },
        '<+0.04'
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

    const track = trackRef.current;
    const viewport = viewportRef.current;
    if (!track || !viewport) {
      router.push(`/experiments/${targetSlug}`);
      return;
    }

    const href = `/experiments/${targetSlug}`;

    setIsNavigating(true);
    introTimelineRef.current?.kill();
    slideTimelineRef.current?.kill();

    if (shouldReduceMotion()) {
      window.sessionStorage.setItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete, href);
      router.push(href);
      return;
    }

    const panelWidth = viewport.clientWidth / 3;

    slideTimelineRef.current = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      onComplete: () => {
        window.sessionStorage.setItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete, href);
        router.push(href);
      },
    });

    slideTimelineRef.current.to(track, {
      x: direction === 'next' ? -panelWidth * 2 : 0,
      duration: 0.56,
    });
  };

  return (
    <main className="min-h-screen px-4 pt-20 pb-16">
      <section ref={rootRef} className="mx-auto w-full max-w-[1680px]">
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

          <div ref={viewportRef} className="relative overflow-hidden pb-8 lg:pb-0">
            <div ref={trackRef} className="flex min-h-[780px] w-full">
              <div
                ref={(node) => {
                  panelRefs.current.previous2 = node;
                }}
                className="basis-1/3 shrink-0 grow"
              >
                <ExperimentColumn
                  item={previous2}
                  panelKey="previous2"
                  interactive={false}
                  disabled={isNavigating}
                />
              </div>

              <div
                ref={(node) => {
                  panelRefs.current.prev = node;
                }}
                className="basis-1/3 shrink-0 grow"
              >
                <ExperimentColumn
                  item={prev}
                  panelKey="prev"
                  interactive
                  onClick={() => handleNavigate('prev', prev.slug)}
                  disabled={isNavigating}
                />
              </div>

              <div
                ref={(node) => {
                  panelRefs.current.current = node;
                }}
                className="basis-1/3 shrink-0 grow"
              >
                <ExperimentColumn
                  item={current}
                  panelKey="current"
                  interactive={false}
                  disabled={isNavigating}
                />
              </div>

              <div
                ref={(node) => {
                  panelRefs.current.next = node;
                }}
                className="basis-1/3 shrink-0 grow"
              >
                <ExperimentColumn
                  item={next}
                  panelKey="next"
                  interactive
                  onClick={() => handleNavigate('next', next.slug)}
                  disabled={isNavigating}
                />
              </div>

              <div
                ref={(node) => {
                  panelRefs.current.next2 = node;
                }}
                className="basis-1/3 shrink-0 grow"
              >
                <ExperimentColumn
                  item={next2}
                  panelKey="next2"
                  interactive={false}
                  disabled={isNavigating}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export type { ExperimentDetailPanelItem, ExperimentDetailViewportProps };
