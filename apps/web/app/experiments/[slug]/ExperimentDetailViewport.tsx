'use client';

import gsap from 'gsap';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { ApothecarySlot } from '@/components/ApothecarySlot';
import { ApothecaryTaggedText } from '@/components/ApothecaryTaggedText';
import { AnimatedArrow } from '@/components/animations/AnimatedArrow';
import { appendLineDraw, getLineDrawTargets, primeLineDraw } from '@/components/animations/lineDraw';
import { ROUTE_MEMORY_KEYS, type ExperimentNavDirection } from '@/components/navigation/routeMemoryKeys';

type ExperimentDetailPanelItem = {
  slug: string;
  name: string;
  no: string;
  date: string;
  tag: string;
  attempt: string;
  challenges: string;
  lessons: string;
};

type ExperimentDetailViewportProps = {
  previous2: ExperimentDetailPanelItem;
  prev: ExperimentDetailPanelItem;
  current: ExperimentDetailPanelItem;
  next: ExperimentDetailPanelItem;
  next2: ExperimentDetailPanelItem;
  bodyContent?: ReactNode;
};

type PanelKey = 'previous2' | 'prev' | 'current' | 'next' | 'next2';
type DividerKey = 'previous2Prev' | 'prevCurrent' | 'currentNext' | 'nextNext2';
type DividerLayout = 'current' | 'next' | 'prev';
type TypedField = 'name' | 'tags' | 'number' | 'date' | 'attempt' | 'challenges' | 'lessons';
type NameTagLabels = Record<PanelKey, string>;
type PanelTargets = {
  nameChars: HTMLElement[];
  nameTagChars: HTMLElement[];
  detailTagChars: HTMLElement[];
  detailBodyChars: HTMLElement[];
  detailChars: HTMLElement[];
  lines: HTMLElement[];
};

const DETAIL_PATH_PATTERN = /^\/experiments\/[^/]+$/;
const FULL_CLIP_PATH = 'inset(0% 0% 0% 0%)';
const HIDDEN_CLIP_PATH = 'inset(0% 0% 100% 0%)';
const HIDDEN_HORIZONTAL_CLIP_PATH = 'inset(0% 100% 0% 0%)';
const HIDDEN_HORIZONTAL_LEFT_CLIP_PATH = 'inset(0% 0% 0% 100%)';
const HIDDEN_VERTICAL_CLIP_PATH = 'inset(0% 0% 100% 0%)';
const HOVER_DIRECTION_STORAGE_KEY = 'expDetailHoverDirection';
const SPLIT_TEXT_TIME_SCALE = 1.5;
const LINE_IN_TIME_SCALE = 2;
const LINE_OUT_TIME_SCALE = 1.3;
const DETAIL_REVEAL_STAGGER_SPAN = 0.24 * SPLIT_TEXT_TIME_SCALE;
const DETAIL_EXIT_STAGGER_SPAN = 0.16 * SPLIT_TEXT_TIME_SCALE;
const SPLIT_TEXT_EASE = 'power3.inOut';
const INTRO_LINE_TEXT_START = 0.06;
const INTRO_START_DELAY_SECONDS = 0.3;
const TAG_CHAR_WEIGHT = 0.012 / 0.0022;
const BODY_CHAR_WEIGHT = 1;
const PANEL_COLUMN_PERCENT = 40;
const SIDE_COLUMN_PERCENT = PANEL_COLUMN_PERCENT;
const CENTER_COLUMN_PERCENT = PANEL_COLUMN_PERCENT;
const PANEL_COLUMN_WIDTH_RATIO = PANEL_COLUMN_PERCENT / 100;
const DIVIDER_LEFT_OFFSET_PX = 1.25;
const DEFAULT_NAME_TAG_LABELS: NameTagLabels = {
  previous2: 'PREVIOUS',
  prev: 'PREVIOUS',
  current: 'NAME',
  next: 'NEXT',
  next2: 'NEXT',
};

const readPersistedHoverDirection = (): ExperimentNavDirection | null => {
  if (typeof window === 'undefined') return null;

  const storage = window.sessionStorage;
  const storedDirection = storage.getItem(HOVER_DIRECTION_STORAGE_KEY);
  return storedDirection === 'prev' || storedDirection === 'next' ? storedDirection : null;
};

const shouldReduceMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isReloadNavigation = () => {
  if (typeof window === 'undefined' || typeof performance === 'undefined') return false;

  const navigationEntry = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;

  if (navigationEntry?.type) {
    return navigationEntry.type === 'reload';
  }

  return (
    typeof performance.navigation !== 'undefined' &&
    performance.navigation.type === performance.navigation.TYPE_RELOAD
  );
};

const toDisplayText = (value: string | null | undefined, fallback = '-') => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length > 0 ? trimmed : fallback;
};

const setPanelMode = (panel: HTMLDivElement | null, mode: 'side' | 'center') => {
  if (!panel) return;
  panel.setAttribute('data-exp-panel-mode', mode);
  const panelContent = panel.querySelector<HTMLElement>('[data-exp-panel]');
  if (panelContent) {
    panelContent.setAttribute('data-exp-panel-mode', mode);
  }
};

const setPanelNameAlignment = (panel: HTMLDivElement | null, align: 'left' | 'right') => {
  if (!panel) return;
  panel.setAttribute('data-exp-name-align', align);
  const panelContent = panel.querySelector<HTMLElement>('[data-exp-panel]');
  if (panelContent) {
    panelContent.setAttribute('data-exp-name-align', align);
  }
};

const collectPanelTargets = (panel: HTMLDivElement | null): PanelTargets => {
  if (!panel) {
    return {
      nameChars: [],
      nameTagChars: [],
      detailTagChars: [],
      detailBodyChars: [],
      detailChars: [],
      lines: [],
    };
  }

  return {
    nameChars: Array.from(
      panel.querySelectorAll<HTMLElement>('[data-exp-split-char][data-exp-field="name"]')
    ),
    nameTagChars: Array.from(
      panel.querySelectorAll<HTMLElement>(
        '[data-exp-split-char][data-exp-field="name"][data-exp-kind="tag"]'
      )
    ),
    detailTagChars: Array.from(
      panel.querySelectorAll<HTMLElement>(
        '[data-exp-split-char][data-exp-kind="tag"]:not([data-exp-field="name"])'
      )
    ),
    detailBodyChars: Array.from(
      panel.querySelectorAll<HTMLElement>(
        '[data-exp-split-char][data-exp-kind="body"]:not([data-exp-field="name"])'
      )
    ),
    detailChars: Array.from(
      panel.querySelectorAll<HTMLElement>(
        '[data-exp-split-char]:not([data-exp-field="name"])'
      )
    ),
    lines: Array.from(panel.querySelectorAll<HTMLElement>('[data-line-draw]')),
  };
};

const buildDetailRevealDelays = (chars: HTMLElement[], totalSpan = DETAIL_REVEAL_STAGGER_SPAN) => {
  if (chars.length <= 1) return chars.map(() => 0);

  const weights = chars.map((char) =>
    char.getAttribute('data-exp-kind') === 'tag' ? TAG_CHAR_WEIGHT : BODY_CHAR_WEIGHT
  );
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  if (totalWeight <= 0) return chars.map(() => 0);

  const delays: number[] = [];
  let consumedWeight = 0;

  for (const weight of weights) {
    delays.push((consumedWeight / totalWeight) * totalSpan);
    consumedWeight += weight;
  }

  return delays;
};

const getConsistentStaggerEach = (itemCount: number, totalSpan: number) => {
  if (itemCount <= 1) return 0;
  return totalSpan / (itemCount - 1);
};

const getHiddenLineClipPath = (
  line: HTMLElement,
  horizontalInsetSide: 'right' | 'left' = 'right'
) => {
  if (line.getAttribute('data-line-draw') === 'horizontal') {
    return horizontalInsetSide === 'left'
      ? HIDDEN_HORIZONTAL_LEFT_CLIP_PATH
      : HIDDEN_HORIZONTAL_CLIP_PATH;
  }

  return HIDDEN_VERTICAL_CLIP_PATH;
};

const setLinesToFull = (lines: HTMLElement[]) => {
  lines.forEach((line) => {
    gsap.set(line, {
      autoAlpha: 1,
      clipPath: FULL_CLIP_PATH,
      WebkitClipPath: FULL_CLIP_PATH,
    });
  });
};

const setLinesToHidden = (lines: HTMLElement[], horizontalInsetSide: 'right' | 'left' = 'right') => {
  lines.forEach((line) => {
    const hiddenClipPath = getHiddenLineClipPath(line, horizontalInsetSide);

    gsap.set(line, {
      autoAlpha: 1,
      clipPath: hiddenClipPath,
      WebkitClipPath: hiddenClipPath,
    });
  });
};

const getDividerPercents = (layout: DividerLayout): Record<DividerKey, number> => {
  if (layout === 'next') {
    return {
      previous2Prev: SIDE_COLUMN_PERCENT,
      prevCurrent: SIDE_COLUMN_PERCENT * 2,
      currentNext: SIDE_COLUMN_PERCENT * 3,
      nextNext2: SIDE_COLUMN_PERCENT * 3 + CENTER_COLUMN_PERCENT,
    };
  }

  if (layout === 'prev') {
    return {
      previous2Prev: SIDE_COLUMN_PERCENT,
      prevCurrent: SIDE_COLUMN_PERCENT + CENTER_COLUMN_PERCENT,
      currentNext: SIDE_COLUMN_PERCENT * 2 + CENTER_COLUMN_PERCENT,
      nextNext2: SIDE_COLUMN_PERCENT * 3 + CENTER_COLUMN_PERCENT,
    };
  }

  return {
    previous2Prev: SIDE_COLUMN_PERCENT,
    prevCurrent: SIDE_COLUMN_PERCENT * 2,
    currentNext: SIDE_COLUMN_PERCENT * 2 + CENTER_COLUMN_PERCENT,
    nextNext2: SIDE_COLUMN_PERCENT * 3 + CENTER_COLUMN_PERCENT,
  };
};

const setDividerLayout = (
  dividers: Record<DividerKey, HTMLSpanElement | null>,
  layout: DividerLayout
) => {
  const percents = getDividerPercents(layout);
  (Object.keys(percents) as DividerKey[]).forEach((key) => {
    const divider = dividers[key];
    if (!divider) return;
    divider.style.left = `calc(${percents[key]}% - ${DIVIDER_LEFT_OFFSET_PX}px)`;
  });
};

const setPanelToCenter = (targets: PanelTargets) => {
  gsap.set([...targets.detailChars, ...targets.nameChars], {
    autoAlpha: 1,
    y: 0,
    clearProps: 'transform',
  });
  setLinesToFull(targets.lines);
};

const setPanelToSide = (targets: PanelTargets) => {
  gsap.set(targets.nameChars, { autoAlpha: 1, y: 0, clearProps: 'transform' });
  gsap.set(targets.detailChars, {
    autoAlpha: 0,
    y: 0,
    clearProps: 'transform',
  });
  setLinesToHidden(targets.lines);
};

function TypedText({
  value,
  id,
  field,
  kind = 'body',
}: {
  value: string;
  id: string;
  field: TypedField;
  kind?: 'body' | 'tag';
}) {
  const lines = useMemo(
    () => value.split('\n').map((line) => line.match(/\S+|\s+/g) ?? []),
    [value]
  );

  return (
    <span>
      {lines.map((tokens, lineIndex) => (
        <Fragment key={`${id}-line-${lineIndex}`}>
          {tokens.map((token, tokenIndex) => {
            if (/^\s+$/.test(token)) {
              return <span key={`${id}-space-${lineIndex}-${tokenIndex}`}>{token}</span>;
            }

            return (
              <span
                key={`${id}-word-${lineIndex}-${tokenIndex}`}
                className="inline-block whitespace-nowrap"
              >
                {Array.from(token).map((character, charIndex) => (
                  <span
                    key={`${id}-char-${lineIndex}-${tokenIndex}-${charIndex}`}
                    data-exp-typed-char
                    data-exp-split-char
                    data-exp-field={field}
                    data-exp-kind={kind}
                    className="inline-block"
                  >
                    {character}
                  </span>
                ))}
              </span>
            );
          })}
          {lineIndex < lines.length - 1 ? <br /> : null}
        </Fragment>
      ))}
    </span>
  );
}

function ExperimentColumn({
  item,
  panelKey,
  nameTagLabel,
  interactive,
  onClick,
}: {
  item: ExperimentDetailPanelItem;
  panelKey: PanelKey;
  nameTagLabel: string;
  interactive: boolean;
  onClick?: () => void;
}) {
  const shouldAnchorNameToRight = panelKey === 'prev' || panelKey === 'previous2';

  return (
    <div
      data-exp-panel={panelKey}
      data-exp-panel-mode={panelKey === 'current' ? 'center' : 'side'}
      data-exp-name-align={shouldAnchorNameToRight ? 'right' : 'left'}
      className={`group relative h-full w-full ${interactive ? 'cursor-pointer' : ''}`}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={() => {
        if (!interactive || !onClick) return;
        onClick();
      }}
      onKeyDown={(event) => {
        if (!interactive || !onClick) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
    >
      <ApothecarySlot
        direction="col"
        className="h-full w-full bg-transparent"
      >
        <ApothecarySlot direction="row" className="min-h-[110px]">
          <div className="w-full transition-[max-width] duration-500 ease-in-out group-data-[exp-panel-mode=side]:max-w-[76%] group-data-[exp-panel-mode=center]:max-w-full group-data-[exp-name-align=right]:ml-auto group-data-[exp-name-align=left]:ml-0">
            <ApothecaryTaggedText
              size="compact"
              tag={
                <TypedText
                  value={nameTagLabel}
                  id={`${item.slug}-${panelKey}-name-tag`}
                  field="name"
                  kind="tag"
                />
              }
              body={<TypedText value={toDisplayText(item.name)} id={`${item.slug}-${panelKey}-experiment`} field="name" />}
              className="w-full pt-5"
              tagClassName="exp-tag exp-name-tag"
            />
          </div>
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[126px]">
          <ApothecarySlot direction="col" width="72%">
            <ApothecaryTaggedText
              size="compact"
              tag={<TypedText value="TAGS" id={`${item.slug}-${panelKey}-tags-tag`} field="tags" kind="tag" />}
              body={<TypedText value={toDisplayText(item.tag)} id={`${item.slug}-${panelKey}-tags`} field="tags" />}
              className="h-full w-full pt-5"
              tagClassName="exp-tag"
            />
          </ApothecarySlot>

          <ApothecarySlot direction="col" width="28%">
            <ApothecarySlot direction="row" height="50%" className="min-h-[44px]">
              <ApothecaryTaggedText
                size="compact"
                tag={<TypedText value="NO." id={`${item.slug}-${panelKey}-number-tag`} field="number" kind="tag" />}
                body={<TypedText value={item.no} id={`${item.slug}-${panelKey}-number`} field="number" />}
                className="h-full w-full pt-5"
                tagClassName="exp-tag"
              />
            </ApothecarySlot>

            <ApothecarySlot direction="row" height="50%" className="min-h-[44px]">
              <ApothecaryTaggedText
                size="compact"
                tag={<TypedText value="DATE" id={`${item.slug}-${panelKey}-date-tag`} field="date" kind="tag" />}
                body={<TypedText value={toDisplayText(item.date)} id={`${item.slug}-${panelKey}-date`} field="date" />}
                className="h-full w-full pt-5"
                tagClassName="exp-tag"
              />
            </ApothecarySlot>
          </ApothecarySlot>
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[116px]">
          <ApothecaryTaggedText
            size="compact"
            tag={<TypedText value="ATTEMPT" id={`${item.slug}-${panelKey}-attempt-tag`} field="attempt" kind="tag" />}
            body={<TypedText value={toDisplayText(item.attempt)} id={`${item.slug}-${panelKey}-attempt`} field="attempt" />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
          />
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[116px]">
          <ApothecaryTaggedText
            size="compact"
            tag={<TypedText value="CHALLENGES" id={`${item.slug}-${panelKey}-challenges-tag`} field="challenges" kind="tag" />}
            body={<TypedText value={toDisplayText(item.challenges)} id={`${item.slug}-${panelKey}-challenges`} field="challenges" />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
          />
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[116px]">
          <ApothecaryTaggedText
            size="compact"
            tag={<TypedText value="LESSONS" id={`${item.slug}-${panelKey}-lessons-tag`} field="lessons" kind="tag" />}
            body={<TypedText value={toDisplayText(item.lessons)} id={`${item.slug}-${panelKey}-lessons`} field="lessons" />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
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
  bodyContent,
}: ExperimentDetailViewportProps) {
  const router = useRouter();
  const pathname = usePathname();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const prevHoverZoneRef = useRef<HTMLButtonElement | null>(null);
  const nextHoverZoneRef = useRef<HTMLButtonElement | null>(null);
  const lastPointerPositionRef = useRef<{ x: number; y: number } | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const introTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const slideTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const dividerRefs = useRef<Record<DividerKey, HTMLSpanElement | null>>({
    previous2Prev: null,
    prevCurrent: null,
    currentNext: null,
    nextNext2: null,
  });
  const panelRefs = useRef<Record<PanelKey, HTMLDivElement | null>>({
    previous2: null,
    prev: null,
    current: null,
    next: null,
    next2: null,
  });

  const [nameTagLabels, setNameTagLabels] = useState<NameTagLabels>(DEFAULT_NAME_TAG_LABELS);
  const [hoveredNavDirection, setHoveredNavDirection] = useState<ExperimentNavDirection | null>(
    () => readPersistedHoverDirection()
  );
  const navigationLockRef = useRef(false);
  const setPersistentHoveredNavDirection = (
    value:
      | ExperimentNavDirection
      | null
      | ((currentDirection: ExperimentNavDirection | null) => ExperimentNavDirection | null)
  ) => {
    setHoveredNavDirection((currentDirection) => {
      const nextDirection = typeof value === 'function' ? value(currentDirection) : value;

      if (typeof window !== 'undefined') {
        const storage = window.sessionStorage;
        if (nextDirection) {
          storage.setItem(HOVER_DIRECTION_STORAGE_KEY, nextDirection);
        } else {
          storage.removeItem(HOVER_DIRECTION_STORAGE_KEY);
        }
      }

      return nextDirection;
    });
  };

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
    navigationLockRef.current = false;

    const syncHoverState = () => {
      const prevZone = prevHoverZoneRef.current;
      const nextZone = nextHoverZoneRef.current;

      if (nextZone?.matches(':hover')) {
        setPersistentHoveredNavDirection('next');
        return;
      }

      if (prevZone?.matches(':hover')) {
        setPersistentHoveredNavDirection('prev');
        return;
      }

      const pointerPosition = lastPointerPositionRef.current;
      if (pointerPosition) {
        const pointedElement = document.elementFromPoint(
          pointerPosition.x,
          pointerPosition.y
        ) as HTMLElement | null;

        if (pointedElement) {
          if (nextZone?.contains(pointedElement)) {
            setPersistentHoveredNavDirection('next');
            return;
          }

          if (prevZone?.contains(pointedElement)) {
            setPersistentHoveredNavDirection('prev');
            return;
          }
        }
      }

      setPersistentHoveredNavDirection(null);
    };

    const rafId = window.requestAnimationFrame(syncHoverState);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [pathname]);

  useEffect(() => {
    const relatedSlugs = new Set([previous2.slug, prev.slug, next.slug, next2.slug]);

    relatedSlugs.forEach((relatedSlug) => {
      router.prefetch(`/experiments/${relatedSlug}`);
    });
  }, [next.slug, next2.slug, prev.slug, previous2.slug, router]);

  useEffect(
    () => () => {
      introTimelineRef.current?.kill();
      slideTimelineRef.current?.kill();
    },
    []
  );

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      lastPointerPositionRef.current = { x: event.clientX, y: event.clientY };
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const body = bodyRef.current;
    if (!root || !viewport || !track) return;
    root.classList.add('exp-intro-pending');

    const storage = window.sessionStorage;
    const completedTransitionPath = storage.getItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete);
    const hasCompletedTransition = completedTransitionPath === pathname;
    const previousPath = storage.getItem(ROUTE_MEMORY_KEYS.prevPath);
    const fromExperimentRoute =
      typeof previousPath === 'string' &&
      DETAIL_PATH_PATTERN.test(previousPath) &&
      previousPath !== pathname;

    const headingTarget = root.querySelector<HTMLElement>('[data-exp-heading]');
    const lineTargets = getLineDrawTargets(root).filter((target) => {
      const panel = target.closest<HTMLElement>('[data-exp-panel]');
      if (!panel) return true;
      return panel.getAttribute('data-exp-panel') === 'current';
    });
    const dividerTargets = {
      previous2Prev: dividerRefs.current.previous2Prev,
      prevCurrent: dividerRefs.current.prevCurrent,
      currentNext: dividerRefs.current.currentNext,
      nextNext2: dividerRefs.current.nextNext2,
    };
    setDividerLayout(dividerTargets, 'current');
    const alwaysVisibleDividers = [dividerTargets.prevCurrent, dividerTargets.currentNext].filter(
      (divider): divider is HTMLSpanElement => divider !== null
    );
    const hiddenDividers = [dividerTargets.previous2Prev, dividerTargets.nextNext2].filter(
      (divider): divider is HTMLSpanElement => divider !== null
    );

    const previous2Targets = collectPanelTargets(panelRefs.current.previous2);
    const prevTargets = collectPanelTargets(panelRefs.current.prev);
    const currentTargets = collectPanelTargets(panelRefs.current.current);
    const nextTargets = collectPanelTargets(panelRefs.current.next);
    const next2Targets = collectPanelTargets(panelRefs.current.next2);
    const currentLineTargetSet = new Set(currentTargets.lines);
    const introFrameLineTargets = lineTargets.filter((target) => !currentLineTargetSet.has(target));
    setPanelMode(panelRefs.current.previous2, 'side');
    setPanelMode(panelRefs.current.prev, 'side');
    setPanelMode(panelRefs.current.current, 'center');
    setPanelMode(panelRefs.current.next, 'side');
    setPanelMode(panelRefs.current.next2, 'side');
    setPanelNameAlignment(panelRefs.current.previous2, 'right');
    setPanelNameAlignment(panelRefs.current.prev, 'right');
    setPanelNameAlignment(panelRefs.current.current, 'left');
    setPanelNameAlignment(panelRefs.current.next, 'left');
    setPanelNameAlignment(panelRefs.current.next2, 'left');

    const panelWidth = viewport.clientWidth * PANEL_COLUMN_WIDTH_RATIO;
    const centeredTrackX = viewport.clientWidth * 0.5 - panelWidth * 2.5;
    gsap.set(track, { x: centeredTrackX });

    const skipIntro =
      shouldReduceMotion() ||
      hasCompletedTransition ||
      (fromExperimentRoute && !isReloadNavigation());

    if (skipIntro) {
      gsap.set(lineTargets, {
        clearProps: 'clipPath,WebkitClipPath,willChange',
      });
      gsap.set(alwaysVisibleDividers, {
        clipPath: FULL_CLIP_PATH,
        WebkitClipPath: FULL_CLIP_PATH,
      });
      gsap.set(hiddenDividers, {
        clipPath: HIDDEN_CLIP_PATH,
        WebkitClipPath: HIDDEN_CLIP_PATH,
      });
      setPanelToSide(previous2Targets);
      setPanelToSide(prevTargets);
      setPanelToCenter(currentTargets);
      setPanelToSide(nextTargets);
      setPanelToSide(next2Targets);
      if (headingTarget) {
        gsap.set(headingTarget, { autoAlpha: 1, y: 0 });
      }
      if (body) {
        if (shouldReduceMotion()) {
          gsap.set(body, { autoAlpha: 1 });
        } else {
          gsap.set(body, { autoAlpha: 0 });
          gsap.to(body, {
            autoAlpha: 1,
            duration: 0.22,
            ease: 'power2.out',
          });
        }
      }
      root.classList.remove('exp-intro-pending');
      return;
    }

    const context = gsap.context(() => {
      setPanelToSide(previous2Targets);
      setPanelToSide(prevTargets);
      setPanelToSide(currentTargets);
      setPanelToSide(nextTargets);
      setPanelToSide(next2Targets);
      const introNameTargets = [...prevTargets.nameChars, ...currentTargets.nameChars, ...nextTargets.nameChars];
      const currentDetailDelays = buildDetailRevealDelays(currentTargets.detailChars);
      const introNameStaggerEach = getConsistentStaggerEach(
        introNameTargets.length,
        0.2 * SPLIT_TEXT_TIME_SCALE
      );
      gsap.set(introNameTargets, { autoAlpha: 0, y: 8 });
      if (headingTarget) {
        gsap.set(headingTarget, { autoAlpha: 0, y: 14 });
      }
      if (body) {
        gsap.set(body, { autoAlpha: 0 });
      }
      gsap.set([...alwaysVisibleDividers, ...hiddenDividers], {
        willChange: 'clip-path',
        clipPath: HIDDEN_CLIP_PATH,
        WebkitClipPath: HIDDEN_CLIP_PATH,
      });

      primeLineDraw([...introFrameLineTargets, ...currentTargets.lines]);

      const timeline = gsap.timeline({ defaults: { ease: 'power2.out' }, paused: true });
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

      appendLineDraw(
        timeline,
        introFrameLineTargets,
        {
          duration: 0.64 * LINE_IN_TIME_SCALE,
          ease: 'power2.out',
          stagger: 0.02 * LINE_IN_TIME_SCALE,
        },
        INTRO_LINE_TEXT_START
      );
      timeline.to(
        alwaysVisibleDividers,
        {
          clipPath: FULL_CLIP_PATH,
          WebkitClipPath: FULL_CLIP_PATH,
          duration: 0.64 * LINE_IN_TIME_SCALE,
          ease: 'power2.out',
        },
        INTRO_LINE_TEXT_START
      );

      timeline.to(
        introNameTargets,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.28 * SPLIT_TEXT_TIME_SCALE,
          stagger: { each: introNameStaggerEach },
          ease: SPLIT_TEXT_EASE,
        },
        INTRO_LINE_TEXT_START
      );

      appendLineDraw(
        timeline,
        currentTargets.lines,
        {
          duration: 0.24 * LINE_IN_TIME_SCALE,
          ease: 'power2.out',
          stagger: 0,
        },
        INTRO_LINE_TEXT_START
      );

      timeline.fromTo(
        currentTargets.detailChars,
        {
          autoAlpha: 0,
          y: 6,
        },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.16 * SPLIT_TEXT_TIME_SCALE,
          stagger: (index: number) => currentDetailDelays[index] ?? 0,
          ease: SPLIT_TEXT_EASE,
        },
        INTRO_LINE_TEXT_START
      );
      if (body) {
        timeline.to(
          body,
          {
            autoAlpha: 1,
            duration: 0.22,
            ease: 'power2.out',
          },
          INTRO_LINE_TEXT_START + 0.14
        );
      }

      timeline.eventCallback('onComplete', () => {
        root.classList.remove('exp-intro-pending');
      });
    }, root);

    const introStartTimeoutId = window.setTimeout(() => {
      const timeline = introTimelineRef.current;
      if (!timeline) return;

      window.requestAnimationFrame(() => {
        timeline.play(0);
      });
    }, INTRO_START_DELAY_SECONDS * 1000);

    return () => {
      window.clearTimeout(introStartTimeoutId);
      introTimelineRef.current?.kill();
      introTimelineRef.current = null;
      root.classList.remove('exp-intro-pending');
      context.revert();
    };
  }, [pathname]);

  const handleNavigate = (direction: ExperimentNavDirection, targetSlug: string) => {
    if (navigationLockRef.current) return;
    navigationLockRef.current = true;
    setPersistentHoveredNavDirection(direction);
    const track = trackRef.current;
    const viewport = viewportRef.current;
    const body = bodyRef.current;
    if (!track || !viewport) {
      router.push(`/experiments/${targetSlug}`, { scroll: false });
      return;
    }

    const href = `/experiments/${targetSlug}`;
    const transitionNameTagLabels: NameTagLabels = {
      ...DEFAULT_NAME_TAG_LABELS,
      current: direction === 'next' ? 'PREVIOUS' : 'NEXT',
      [direction === 'next' ? 'next' : 'prev']: 'NAME',
    };

    introTimelineRef.current?.kill();
    slideTimelineRef.current?.kill();

    if (shouldReduceMotion()) {
      window.sessionStorage.setItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete, href);
      router.push(href, { scroll: false });
      return;
    }

    const panelWidth = viewport.clientWidth * PANEL_COLUMN_WIDTH_RATIO;
    const centeredTrackX = viewport.clientWidth * 0.5 - panelWidth * 2.5;

    slideTimelineRef.current = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      onComplete: () => {
        window.sessionStorage.setItem(ROUTE_MEMORY_KEYS.experimentTransitionComplete, href);
        router.push(href, { scroll: false });
      },
    });

    const dividerTargets = {
      previous2Prev: dividerRefs.current.previous2Prev,
      prevCurrent: dividerRefs.current.prevCurrent,
      currentNext: dividerRefs.current.currentNext,
      nextNext2: dividerRefs.current.nextNext2,
    };
    setDividerLayout(dividerTargets, direction === 'next' ? 'next' : 'prev');
    const exitingDivider =
      direction === 'next' ? dividerTargets.prevCurrent : dividerTargets.currentNext;
    const enteringDivider =
      direction === 'next' ? dividerTargets.nextNext2 : dividerTargets.previous2Prev;
    const previous2Targets = collectPanelTargets(panelRefs.current.previous2);
    const prevTargets = collectPanelTargets(panelRefs.current.prev);
    const currentTargets = collectPanelTargets(panelRefs.current.current);
    const nextTargets = collectPanelTargets(panelRefs.current.next);
    const next2Targets = collectPanelTargets(panelRefs.current.next2);
    const enteringCenterTargets = direction === 'next' ? nextTargets : prevTargets;
    const leavingCenterTargets = currentTargets;
    const outerSideTargets = direction === 'next' ? next2Targets : previous2Targets;
    const horizontalInsetSide = direction === 'prev' ? 'left' : 'right';

    setPanelMode(panelRefs.current.current, 'side');
    setPanelMode(direction === 'next' ? panelRefs.current.next : panelRefs.current.prev, 'center');
    if (direction === 'next') {
      setPanelNameAlignment(panelRefs.current.current, 'right');
      setPanelNameAlignment(panelRefs.current.next, 'left');
      setPanelNameAlignment(panelRefs.current.next2, 'left');
    } else {
      setPanelNameAlignment(panelRefs.current.current, 'left');
      setPanelNameAlignment(panelRefs.current.prev, 'left');
      setPanelNameAlignment(panelRefs.current.previous2, 'right');
    }

    setPanelToSide(outerSideTargets);
    const enteringDetailDelays = buildDetailRevealDelays(
      enteringCenterTargets.detailChars,
      DETAIL_REVEAL_STAGGER_SPAN
    );
    const leavingDetailStaggerEach = getConsistentStaggerEach(
      leavingCenterTargets.detailBodyChars.length,
      DETAIL_EXIT_STAGGER_SPAN
    );
    gsap.set(enteringCenterTargets.detailChars, { autoAlpha: 0 });
    setLinesToHidden(enteringCenterTargets.lines, horizontalInsetSide);

    slideTimelineRef.current.to(track, {
      x: direction === 'next' ? centeredTrackX - panelWidth : centeredTrackX + panelWidth,
      duration: 0.56,
    }, 0);
    if (body) {
      slideTimelineRef.current.to(
        body,
        {
          autoAlpha: 0,
          duration: 0.18,
          ease: 'power2.inOut',
        },
        0
      );
    }

    if (exitingDivider) {
      slideTimelineRef.current.to(
        exitingDivider,
        {
          clipPath: HIDDEN_CLIP_PATH,
          WebkitClipPath: HIDDEN_CLIP_PATH,
          duration: 0.56 * LINE_OUT_TIME_SCALE,
        },
        0
      );
    }

    if (enteringDivider) {
      slideTimelineRef.current.to(
        enteringDivider,
        {
          clipPath: FULL_CLIP_PATH,
          WebkitClipPath: FULL_CLIP_PATH,
          duration: 0.56 * LINE_IN_TIME_SCALE,
        },
        0
      );
    }

    slideTimelineRef.current.to(
      leavingCenterTargets.lines,
      {
        clipPath: (_index: number, target: Element) =>
          getHiddenLineClipPath(target as HTMLElement, horizontalInsetSide),
        WebkitClipPath: (_index: number, target: Element) =>
          getHiddenLineClipPath(target as HTMLElement, horizontalInsetSide),
        duration: 0.3 * LINE_OUT_TIME_SCALE,
      },
      0
    );
    slideTimelineRef.current.to(
      leavingCenterTargets.detailBodyChars,
      {
        autoAlpha: 0,
        y: -6,
        duration: 0.26 * SPLIT_TEXT_TIME_SCALE,
        stagger: { each: leavingDetailStaggerEach, from: 'end' },
        ease: SPLIT_TEXT_EASE,
      },
      0
    );
    slideTimelineRef.current.to(
      leavingCenterTargets.detailTagChars,
      {
        autoAlpha: 0,
        duration: 0.24,
        ease: 'power2.inOut',
      },
      0
    );
    slideTimelineRef.current.to(
      leavingCenterTargets.nameTagChars,
      {
        autoAlpha: 0,
        duration: 0.2,
        ease: 'power2.inOut',
      },
      0
    );

    slideTimelineRef.current.call(() => {
      setNameTagLabels(transitionNameTagLabels);
    }, [], 0.48);

    slideTimelineRef.current.to(
      enteringCenterTargets.lines,
      {
        clipPath: FULL_CLIP_PATH,
        WebkitClipPath: FULL_CLIP_PATH,
        duration: 0.3 * LINE_IN_TIME_SCALE,
        ease: 'power2.out',
      },
      0.14
    );
    slideTimelineRef.current.fromTo(
      enteringCenterTargets.detailChars,
      {
        autoAlpha: 0,
        y: 8,
      },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.16 * SPLIT_TEXT_TIME_SCALE,
        stagger: (index: number) => enteringDetailDelays[index] ?? 0,
        ease: SPLIT_TEXT_EASE,
      },
      0.16
    );
  };

  return (
    <main className="min-h-screen px-4 pt-8 pb-16">
      <section ref={rootRef} className="mx-auto w-full max-w-[1680px] exp-intro-pending">
        <h1
          data-exp-heading
          className="text-center text-[clamp(48px,2.7vw,51px)] leading-[0.95] text-[#101010] italic [font-family:'EBGaramondItalicCustom','EB_Garamond',serif]"
        >
          Experiments
        </h1>

        <div className="relative mt-[24px]">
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
          <div ref={viewportRef} className="relative overflow-hidden pt-[6px]">
            <button
              ref={prevHoverZoneRef}
              type="button"
              className="absolute inset-y-0 left-0 z-30 cursor-pointer border-0 bg-transparent p-0"
              style={{ width: `${(100 - PANEL_COLUMN_PERCENT) / 2}%` }}
              aria-label="Go to previous experiment"
              onMouseEnter={() => {
                setPersistentHoveredNavDirection('prev');
              }}
              onMouseLeave={() => {
                setPersistentHoveredNavDirection((currentDirection) =>
                  currentDirection === 'prev' ? null : currentDirection
                );
              }}
              onFocus={() => {
                setPersistentHoveredNavDirection('prev');
              }}
              onBlur={() => {
                if (navigationLockRef.current) return;
                setPersistentHoveredNavDirection((currentDirection) =>
                  currentDirection === 'prev' ? null : currentDirection
                );
              }}
              onClick={() => handleNavigate('prev', prev.slug)}
            />
            <button
              ref={nextHoverZoneRef}
              type="button"
              className="absolute inset-y-0 right-0 z-30 cursor-pointer border-0 bg-transparent p-0"
              style={{ width: `${(100 - PANEL_COLUMN_PERCENT) / 2}%` }}
              aria-label="Go to next experiment"
              onMouseEnter={() => {
                setPersistentHoveredNavDirection('next');
              }}
              onMouseLeave={() => {
                setPersistentHoveredNavDirection((currentDirection) =>
                  currentDirection === 'next' ? null : currentDirection
                );
              }}
              onFocus={() => {
                setPersistentHoveredNavDirection('next');
              }}
              onBlur={() => {
                if (navigationLockRef.current) return;
                setPersistentHoveredNavDirection((currentDirection) =>
                  currentDirection === 'next' ? null : currentDirection
                );
              }}
              onClick={() => handleNavigate('next', next.slug)}
            />
            <AnimatedArrow
              direction="left"
              isActive={hoveredNavDirection === 'prev'}
              className="bottom-5 left-5 z-40"
            />
            <AnimatedArrow
              direction="right"
              isActive={hoveredNavDirection === 'next'}
              className="bottom-5 right-5 z-40"
            />
            <div ref={trackRef} className="relative flex min-h-[585px] w-full">
              <span
                ref={(node) => {
                  dividerRefs.current.previous2Prev = node;
                }}
                className="ui-line-v pointer-events-none absolute inset-y-0 z-30 w-[2.5px]"
                style={{
                  left: `calc(${SIDE_COLUMN_PERCENT}% - 1.25px)`,
                  clipPath: HIDDEN_CLIP_PATH,
                  WebkitClipPath: HIDDEN_CLIP_PATH,
                }}
                aria-hidden="true"
              />
              <span
                ref={(node) => {
                  dividerRefs.current.prevCurrent = node;
                }}
                className="ui-line-v pointer-events-none absolute inset-y-0 z-30 w-[2.5px]"
                style={{
                  left: `calc(${SIDE_COLUMN_PERCENT * 2}% - 1.25px)`,
                  clipPath: HIDDEN_CLIP_PATH,
                  WebkitClipPath: HIDDEN_CLIP_PATH,
                }}
                aria-hidden="true"
              />
              <span
                ref={(node) => {
                  dividerRefs.current.currentNext = node;
                }}
                className="ui-line-v pointer-events-none absolute inset-y-0 z-30 w-[2.5px]"
                style={{
                  left: `calc(${SIDE_COLUMN_PERCENT * 2 + CENTER_COLUMN_PERCENT}% - 1.25px)`,
                  clipPath: HIDDEN_CLIP_PATH,
                  WebkitClipPath: HIDDEN_CLIP_PATH,
                }}
                aria-hidden="true"
              />
              <span
                ref={(node) => {
                  dividerRefs.current.nextNext2 = node;
                }}
                className="ui-line-v pointer-events-none absolute inset-y-0 z-30 w-[2.5px]"
                style={{
                  left: `calc(${SIDE_COLUMN_PERCENT * 3 + CENTER_COLUMN_PERCENT}% - 1.25px)`,
                  clipPath: HIDDEN_CLIP_PATH,
                  WebkitClipPath: HIDDEN_CLIP_PATH,
                }}
                aria-hidden="true"
              />
              <div
                ref={(node) => {
                  panelRefs.current.previous2 = node;
                }}
                data-exp-panel-mode="side"
                className="shrink-0 grow-0 basis-[40%]"
              >
                <ExperimentColumn
                  item={previous2}
                  panelKey="previous2"
                  nameTagLabel={nameTagLabels.previous2}
                  interactive={false}
                />
              </div>

              <div
                ref={(node) => {
                  panelRefs.current.prev = node;
                }}
                data-exp-panel-mode="side"
                className="shrink-0 grow-0 basis-[40%]"
              >
                <ExperimentColumn
                  item={prev}
                  panelKey="prev"
                  nameTagLabel={nameTagLabels.prev}
                  interactive={false}
                />
              </div>

              <div
                ref={(node) => {
                  panelRefs.current.current = node;
                }}
                data-exp-panel-mode="center"
                className="shrink-0 grow-0 basis-[40%]"
              >
                <ExperimentColumn
                  item={current}
                  panelKey="current"
                  nameTagLabel={nameTagLabels.current}
                  interactive={false}
                />
              </div>

              <div
                ref={(node) => {
                  panelRefs.current.next = node;
                }}
                data-exp-panel-mode="side"
                className="shrink-0 grow-0 basis-[40%]"
              >
                <ExperimentColumn
                  item={next}
                  panelKey="next"
                  nameTagLabel={nameTagLabels.next}
                  interactive={false}
                />
              </div>

              <div
                ref={(node) => {
                  panelRefs.current.next2 = node;
                }}
                data-exp-panel-mode="side"
                className="shrink-0 grow-0 basis-[40%]"
              >
                <ExperimentColumn
                  item={next2}
                  panelKey="next2"
                  nameTagLabel={nameTagLabels.next2}
                  interactive={false}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
      {bodyContent ? (
        <div ref={bodyRef} className="mx-auto w-full max-w-7xl pt-[7.5rem]">
          {bodyContent}
        </div>
      ) : null}
    </main>
  );
}

export type { ExperimentDetailPanelItem, ExperimentDetailViewportProps };
