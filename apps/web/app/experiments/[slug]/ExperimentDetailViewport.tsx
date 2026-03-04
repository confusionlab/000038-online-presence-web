'use client';

import gsap from 'gsap';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { ApothecarySlot } from '@/components/ApothecarySlot';
import { ApothecaryTaggedText } from '@/components/ApothecaryTaggedText';
import { AnimatedArrow } from '@/components/animations/AnimatedArrow';
import { appendLineDraw, getLineDrawTargets, primeLineDraw } from '@/components/animations/lineDraw';
import { Line } from '@/components/Line';
import { ROUTE_MEMORY_KEYS, type ExperimentNavDirection } from '@/components/navigation/routeMemoryKeys';
import { preloadImageUrls } from '@/lib/imagePreloadCache';

type ExperimentDetailPanelItem = {
  slug: string;
  name: string;
  no: string;
  date: string;
  tag: string;
  imageUrl: string | null;
  attempt: string;
  lessons: string;
};

type ExperimentDetailViewportProps = {
  previous2: ExperimentDetailPanelItem;
  prev: ExperimentDetailPanelItem;
  current: ExperimentDetailPanelItem;
  next: ExperimentDetailPanelItem;
  next2: ExperimentDetailPanelItem;
  bodyContent?: ReactNode;
  prevBodyContent?: ReactNode;
  nextBodyContent?: ReactNode;
};

type PanelKey = 'previous2' | 'prev' | 'current' | 'next' | 'next2';
type DividerKey = 'previous2Prev' | 'prevCurrent' | 'currentNext' | 'nextNext2';
type DividerLayout = 'current' | 'next' | 'prev';
type TextField = 'name' | 'tags' | 'number' | 'date' | 'attempt' | 'lessons';
type PosterHoverKey = 'prev' | 'current' | 'next';
type NameTagLabels = Record<PanelKey, string>;
type PanelTargets = {
  nameElements: HTMLElement[];
  detailElements: HTMLElement[];
  lines: HTMLElement[];
};

const DETAIL_PATH_PATTERN = /^\/experiments\/[^/]+$/;
const FULL_CLIP_PATH = 'inset(0% 0% 0% 0%)';
const HIDDEN_CLIP_PATH = 'inset(0% 0% 100% 0%)';
const HIDDEN_HORIZONTAL_CLIP_PATH = 'inset(0% 100% 0% 0%)';
const HIDDEN_HORIZONTAL_LEFT_CLIP_PATH = 'inset(0% 0% 0% 100%)';
const HIDDEN_VERTICAL_CLIP_PATH = 'inset(0% 0% 100% 0%)';
const HOVER_DIRECTION_STORAGE_KEY = 'expDetailHoverDirection';
const LINE_IN_TIME_SCALE = 2;
const LINE_OUT_TIME_SCALE = 1.3;
const INTRO_LINE_TEXT_START = 0.06;
const INTRO_START_DELAY_SECONDS = 0.3;
const PANEL_COLUMN_PERCENT = 40;
const SIDE_COLUMN_PERCENT = PANEL_COLUMN_PERCENT;
const CENTER_COLUMN_PERCENT = PANEL_COLUMN_PERCENT;
const PANEL_COLUMN_WIDTH_RATIO = PANEL_COLUMN_PERCENT / 100;
const SIDE_HOVER_ZONE_RATIO = (1 - PANEL_COLUMN_WIDTH_RATIO) / 2;
const DIVIDER_LEFT_OFFSET_PX = 1.25;
const NAME_ROW_SIDE_WIDTH_RATIO_WIDE = 0.82;
const NAME_ROW_SIDE_WIDTH_RATIO_NARROW = 0.68;
const NAME_ROW_RATIO_MIN_VIEWPORT = 960;
const NAME_ROW_RATIO_MAX_VIEWPORT = 1680;
const DEFAULT_NAME_TAG_LABELS: NameTagLabels = {
  previous2: 'PREVIOUS',
  prev: 'PREVIOUS',
  current: 'NAME',
  next: 'NEXT',
  next2: 'NEXT',
};
let lastKnownPointerPosition: { x: number; y: number } | null = null;
const lastPosterPreviewSnapshot: {
  hoveredPosterKey: PosterHoverKey | null;
  displayPosterUrl: string | null;
  motion: {
    targetX: number;
    targetY: number;
    currentX: number;
    currentY: number;
    lastX: number;
    lastY: number;
    rotateZ: number;
    initialized: boolean;
  };
  transform: string;
} = {
  hoveredPosterKey: null,
  displayPosterUrl: null,
  motion: {
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    lastX: 0,
    lastY: 0,
    rotateZ: 0,
    initialized: false,
  },
  transform: 'translate3d(0px, 0px, 0) rotate(0deg)',
};
type PosterOverlayElements = {
  root: HTMLDivElement;
  frame: HTMLDivElement;
  shadow: HTMLDivElement;
  image: HTMLImageElement;
};
let posterOverlayElements: PosterOverlayElements | null = null;
let posterOverlayRafId: number | null = null;
let globalPointerTrackingAttached = false;
let posterOverlayOwnerCount = 0;
let posterOverlayHideTimeoutId: number | null = null;

const ensurePosterOverlayElements = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (posterOverlayElements) return posterOverlayElements;

  const root = document.createElement('div');
  root.style.position = 'fixed';
  root.style.left = '0';
  root.style.top = '0';
  root.style.zIndex = '70';
  root.style.pointerEvents = 'none';
  root.style.opacity = '0';
  root.style.transition = 'opacity 220ms ease';
  root.style.transformOrigin = '16% 16%';
  root.style.willChange = 'transform';
  root.style.transform = lastPosterPreviewSnapshot.transform;

  const frame = document.createElement('div');
  frame.style.position = 'relative';
  frame.style.width = '140px';
  frame.style.height = '200px';
  frame.style.overflow = 'visible';
  frame.style.borderRadius = '1px';

  const shadow = document.createElement('div');
  shadow.style.position = 'absolute';
  shadow.style.inset = '10px';
  shadow.style.zIndex = '0';
  shadow.style.borderRadius = '2px';
  shadow.style.boxShadow = '0 10px 22px rgba(0,0,0,0.34)';

  const image = document.createElement('img');
  image.alt = '';
  image.setAttribute('aria-hidden', 'true');
  image.style.position = 'relative';
  image.style.zIndex = '10';
  image.style.width = '100%';
  image.style.height = '100%';
  image.style.objectFit = 'cover';

  frame.appendChild(shadow);
  frame.appendChild(image);
  root.appendChild(frame);
  document.body.appendChild(root);

  posterOverlayElements = { root, frame, shadow, image };
  return posterOverlayElements;
};

const ensureGlobalPointerTracking = () => {
  if (typeof window === 'undefined' || globalPointerTrackingAttached) return;
  globalPointerTrackingAttached = true;

  window.addEventListener(
    'pointermove',
    (event) => {
      const nextPointerPosition = { x: event.clientX, y: event.clientY };
      lastKnownPointerPosition = nextPointerPosition;

      const hasVisiblePoster =
        !!lastPosterPreviewSnapshot.hoveredPosterKey && !!lastPosterPreviewSnapshot.displayPosterUrl;
      if (!hasVisiblePoster) return;

      const state = lastPosterPreviewSnapshot.motion;
      state.targetX = event.clientX;
      state.targetY = event.clientY + 14;
    },
    { passive: true }
  );
};

const ensurePosterOverlayAnimation = () => {
  if (typeof window === 'undefined') return;
  if (posterOverlayRafId !== null) return;

  const animate = () => {
    const elements = ensurePosterOverlayElements();
    if (elements) {
      const state = lastPosterPreviewSnapshot.motion;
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

      const transform = `translate3d(${state.currentX}px, ${state.currentY}px, 0) rotate(${state.rotateZ}deg)`;
      lastPosterPreviewSnapshot.transform = transform;
      elements.root.style.transform = transform;
    }

    posterOverlayRafId = window.requestAnimationFrame(animate);
  };

  posterOverlayRafId = window.requestAnimationFrame(animate);
};

const setPosterOverlayVisibility = (visible: boolean) => {
  const elements = ensurePosterOverlayElements();
  if (!elements) return;
  elements.root.style.opacity = visible ? '1' : '0';
};

const setPosterOverlayImage = (imageUrl: string | null) => {
  const elements = ensurePosterOverlayElements();
  if (!elements) return;

  const nextSrc = imageUrl ?? '';
  if (elements.image.src !== nextSrc) {
    elements.image.src = nextSrc;
  }
};

const setPosterOverlayTarget = (x: number, y: number, snap = false) => {
  const state = lastPosterPreviewSnapshot.motion;
  state.targetX = x;
  state.targetY = y + 14;

  if (snap || !state.initialized) {
    state.currentX = state.targetX;
    state.currentY = state.targetY;
    state.lastX = state.targetX;
    state.lastY = state.targetY;
    state.rotateZ = 0;
    state.initialized = true;
  }
};

const acquirePosterOverlayOwner = () => {
  posterOverlayOwnerCount += 1;
  ensureGlobalPointerTracking();
  ensurePosterOverlayElements();
  ensurePosterOverlayAnimation();
  if (posterOverlayHideTimeoutId !== null && typeof window !== 'undefined') {
    window.clearTimeout(posterOverlayHideTimeoutId);
    posterOverlayHideTimeoutId = null;
  }
};

const releasePosterOverlayOwner = () => {
  posterOverlayOwnerCount = Math.max(0, posterOverlayOwnerCount - 1);
  if (posterOverlayOwnerCount > 0 || typeof window === 'undefined') return;
  if (posterOverlayHideTimeoutId !== null) {
    window.clearTimeout(posterOverlayHideTimeoutId);
  }
  posterOverlayHideTimeoutId = window.setTimeout(() => {
    if (posterOverlayOwnerCount === 0) {
      lastPosterPreviewSnapshot.hoveredPosterKey = null;
      setPosterOverlayVisibility(false);
    }
  }, 600);
};

const getCenteredTrackX = (viewport: HTMLDivElement) => {
  const panelWidth = viewport.clientWidth * PANEL_COLUMN_WIDTH_RATIO;
  return viewport.clientWidth * 0.5 - panelWidth * 2.5;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const getSideNameRowWidthRatio = (viewportWidth: number) => {
  const span = NAME_ROW_RATIO_MAX_VIEWPORT - NAME_ROW_RATIO_MIN_VIEWPORT;
  const progress = span > 0
    ? clamp01((viewportWidth - NAME_ROW_RATIO_MIN_VIEWPORT) / span)
    : 1;
  return (
    NAME_ROW_SIDE_WIDTH_RATIO_NARROW
    + (NAME_ROW_SIDE_WIDTH_RATIO_WIDE - NAME_ROW_SIDE_WIDTH_RATIO_NARROW) * progress
  );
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
      nameElements: [],
      detailElements: [],
      lines: [],
    };
  }

  return {
    nameElements: Array.from(
      panel.querySelectorAll<HTMLElement>('[data-exp-text][data-exp-field="name"]')
    ),
    detailElements: Array.from(
      panel.querySelectorAll<HTMLElement>(
        '[data-exp-text]:not([data-exp-field="name"])'
      )
    ),
    lines: Array.from(panel.querySelectorAll<HTMLElement>('[data-line-draw]')),
  };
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

const setPanelNameRowLayout = (
  panel: HTMLDivElement | null,
  options?: { animate?: boolean; duration?: number }
) => {
  if (!panel) return;

  const nameRow = panel.querySelector<HTMLElement>('[data-exp-name-row]');
  if (!nameRow) return;

  const mode = panel.getAttribute('data-exp-panel-mode');
  const align = panel.getAttribute('data-exp-name-align');
  const viewportWidth = panel.parentElement?.clientWidth ?? panel.clientWidth;
  const sideWidthRatio = getSideNameRowWidthRatio(viewportWidth);
  const targetWidthPercent = (mode === 'side' ? sideWidthRatio : 1) * 100;
  nameRow.style.marginLeft = mode === 'side' && align === 'right' ? 'auto' : '0px';

  if (options?.animate) {
    gsap.to(nameRow, {
      width: `${targetWidthPercent}%`,
      x: 0,
      duration: options.duration ?? 0.56,
      ease: 'power2.inOut',
      overwrite: 'auto',
    });
    return;
  }

  gsap.set(nameRow, {
    width: `${targetWidthPercent}%`,
    x: 0,
    overwrite: 'auto',
  });
};

const setPanelToCenter = (targets: PanelTargets) => {
  gsap.set([...targets.detailElements, ...targets.nameElements], {
    autoAlpha: 1,
    y: 0,
    clearProps: 'transform',
  });
  setLinesToFull(targets.lines);
};

const setPanelToSide = (targets: PanelTargets) => {
  gsap.set(targets.nameElements, { autoAlpha: 1, y: 0, clearProps: 'transform' });
  gsap.set(targets.detailElements, {
    autoAlpha: 0,
    y: 0,
    clearProps: 'transform',
  });
  setLinesToHidden(targets.lines);
};

function TextContent({
  value,
  field,
  kind = 'body',
}: {
  value: string;
  field: TextField;
  kind?: 'body' | 'tag';
}) {
  return (
    <span data-exp-text data-exp-field={field} data-exp-kind={kind} className="whitespace-pre-line">
      {value}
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
  const isCurrentPanel = panelKey === 'current';
  const shouldShowPointerCursor = interactive || panelKey === 'prev' || panelKey === 'next';
  const isSidePanel = panelKey !== 'current';

  return (
    <div
      data-exp-panel={panelKey}
      data-exp-panel-mode={panelKey === 'current' ? 'center' : 'side'}
      data-exp-name-align={shouldAnchorNameToRight ? 'right' : 'left'}
      className={`group relative h-full w-full ${
        shouldShowPointerCursor ? 'cursor-pointer' : ''
      } ${isSidePanel ? 'pointer-events-none' : ''} ${isCurrentPanel ? 'cursor-default' : ''}`}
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
          <div data-exp-name-row className="min-w-0 w-full will-change-[width,transform]">
            <ApothecaryTaggedText
              size="compact"
              tag={
                <TextContent
                  value={nameTagLabel}
                  field="name"
                  kind="tag"
                />
              }
              body={<TextContent value={toDisplayText(item.name)} field="name" />}
              className="w-full pt-5"
              tagClassName="exp-tag exp-name-tag"
            />
          </div>
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[126px]">
          <ApothecarySlot direction="col" width="72%">
            <ApothecaryTaggedText
              size="compact"
              tag={<TextContent value="TAGS" field="tags" kind="tag" />}
              body={<TextContent value={toDisplayText(item.tag)} field="tags" />}
              className="h-full w-full pt-5"
              tagClassName="exp-tag"
            />
          </ApothecarySlot>

          <ApothecarySlot direction="col" width="28%">
            <ApothecarySlot direction="row" height="50%" className="min-h-[44px]">
              <ApothecaryTaggedText
                size="compact"
                tag={<TextContent value="NO." field="number" kind="tag" />}
                body={<TextContent value={item.no} field="number" />}
                className="h-full w-full pt-5"
                tagClassName="exp-tag"
              />
            </ApothecarySlot>

            <ApothecarySlot direction="row" height="50%" className="min-h-[44px]">
              <ApothecaryTaggedText
                size="compact"
                tag={<TextContent value="DATE" field="date" kind="tag" />}
                body={<TextContent value={toDisplayText(item.date)} field="date" />}
                className="h-full w-full pt-5"
                tagClassName="exp-tag"
              />
            </ApothecarySlot>
          </ApothecarySlot>
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[116px]">
          <ApothecaryTaggedText
            size="compact"
            tag={<TextContent value="ATTEMPT" field="attempt" kind="tag" />}
            body={<TextContent value={toDisplayText(item.attempt)} field="attempt" />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
            bodyClassName="h-[4.72em] overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:4]"
          />
        </ApothecarySlot>

        <ApothecarySlot direction="row" className="min-h-[116px] flex-1">
          <ApothecaryTaggedText
            size="compact"
            tag={<TextContent value="DISCOVERY" field="lessons" kind="tag" />}
            body={<TextContent value={toDisplayText(item.lessons)} field="lessons" />}
            className="h-full w-full pt-5"
            tagClassName="exp-tag"
            bodyClassName="h-[4.72em] overflow-hidden [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:4]"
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
  prevBodyContent,
  nextBodyContent,
}: ExperimentDetailViewportProps) {
  const router = useRouter();
  const pathname = usePathname();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const incomingBodyRef = useRef<HTMLDivElement | null>(null);
  const headingUnderlineRef = useRef<HTMLSpanElement | null>(null);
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
  const [hoveredPosterKey, setHoveredPosterKey] = useState<PosterHoverKey | null>(
    () => lastPosterPreviewSnapshot.hoveredPosterKey
  );
  const [displayPosterUrl, setDisplayPosterUrl] = useState<string | null>(
    () => lastPosterPreviewSnapshot.displayPosterUrl
  );
  const [incomingBodyContent, setIncomingBodyContent] = useState<ReactNode | null>(null);
  const hoveredPosterKeyRef = useRef<PosterHoverKey | null>(lastPosterPreviewSnapshot.hoveredPosterKey);
  const navigationLockRef = useRef(false);
  const activeNavigationDirectionRef = useRef<ExperimentNavDirection | null>(null);

  const resolvePosterHoverKey = useCallback((clientX: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return null;

    const rect = viewport.getBoundingClientRect();
    if (rect.width <= 0) return null;

    const relativeX = (clientX - rect.left) / rect.width;
    if (relativeX < 0 || relativeX > 1) return null;
    if (relativeX < SIDE_HOVER_ZONE_RATIO) return 'prev';
    if (relativeX > 1 - SIDE_HOVER_ZONE_RATIO) return 'next';
    return 'current';
  }, []);

  const resolvePosterImageForKey = useCallback((key: PosterHoverKey | null) => {
    if (!key) return null;

    const direction = activeNavigationDirectionRef.current;
    if (direction === 'next') {
      if (key === 'prev') return current.imageUrl ?? prev.imageUrl;
      if (key === 'current') return next.imageUrl ?? current.imageUrl;
      return next2.imageUrl ?? next.imageUrl ?? current.imageUrl;
    }

    if (direction === 'prev') {
      if (key === 'prev') return previous2.imageUrl ?? prev.imageUrl ?? current.imageUrl;
      if (key === 'current') return prev.imageUrl ?? current.imageUrl;
      return current.imageUrl ?? next.imageUrl;
    }

    if (key === 'prev') return prev.imageUrl;
    if (key === 'current') return current.imageUrl;
    return next.imageUrl;
  }, [current.imageUrl, next.imageUrl, next2.imageUrl, prev.imageUrl, previous2.imageUrl]);

  const updatePosterPreview = useCallback((key: PosterHoverKey | null, clientX?: number, clientY?: number) => {
    const imageUrl = resolvePosterImageForKey(key);
    if (!key || !imageUrl) {
      setHoveredPosterKey(null);
      return;
    }

    if (typeof clientX === 'number' && typeof clientY === 'number') {
      setPosterOverlayTarget(clientX, clientY, hoveredPosterKeyRef.current === null);
    }

    setDisplayPosterUrl(imageUrl);
    setHoveredPosterKey(key);
  }, [resolvePosterImageForKey]);

  const animateHeadingUnderline = useCallback((isActive: boolean) => {
    const underlineTarget = headingUnderlineRef.current?.querySelector<HTMLElement>('[data-line-draw]');
    if (!underlineTarget) return;

    const clipPath = isActive ? FULL_CLIP_PATH : HIDDEN_HORIZONTAL_CLIP_PATH;
    gsap.to(underlineTarget, {
      clipPath,
      WebkitClipPath: clipPath,
      duration: isActive ? 0.28 : 0.22,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }, []);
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
    hoveredPosterKeyRef.current = hoveredPosterKey;
  }, [hoveredPosterKey]);

  useLayoutEffect(() => {
    const underlineTarget = headingUnderlineRef.current?.querySelector<HTMLElement>('[data-line-draw]');
    if (!underlineTarget) return;

    gsap.set(underlineTarget, {
      willChange: 'clip-path',
      clipPath: HIDDEN_HORIZONTAL_CLIP_PATH,
      WebkitClipPath: HIDDEN_HORIZONTAL_CLIP_PATH,
    });

    return () => {
      gsap.killTweensOf(underlineTarget);
      gsap.set(underlineTarget, {
        clearProps: 'clipPath,WebkitClipPath,willChange',
      });
    };
  }, []);

  useEffect(() => {
    acquirePosterOverlayOwner();
    return () => {
      releasePosterOverlayOwner();
    };
  }, []);

  useEffect(() => {
    lastPosterPreviewSnapshot.hoveredPosterKey = hoveredPosterKey;
  }, [hoveredPosterKey]);

  useEffect(() => {
    lastPosterPreviewSnapshot.displayPosterUrl = displayPosterUrl;
  }, [displayPosterUrl]);

  useEffect(() => {
    setPosterOverlayImage(displayPosterUrl);
    setPosterOverlayVisibility(!!hoveredPosterKey && !!displayPosterUrl);
  }, [displayPosterUrl, hoveredPosterKey]);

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
  }, [pathname, resolvePosterHoverKey, updatePosterPreview]);

  useLayoutEffect(() => {
    navigationLockRef.current = false;
    activeNavigationDirectionRef.current = null;
    lastPointerPositionRef.current = lastPointerPositionRef.current ?? lastKnownPointerPosition;

    const syncHoverState = () => {
      const prevZone = prevHoverZoneRef.current;
      const nextZone = nextHoverZoneRef.current;
      const viewport = viewportRef.current;

      if (nextZone?.matches(':hover')) {
        setPersistentHoveredNavDirection('next');
      } else if (prevZone?.matches(':hover')) {
        setPersistentHoveredNavDirection('prev');
      } else {
        const pointerPosition = lastPointerPositionRef.current;
        if (pointerPosition) {
          const pointedElement = document.elementFromPoint(
            pointerPosition.x,
            pointerPosition.y
          ) as HTMLElement | null;

          if (pointedElement) {
            if (nextZone?.contains(pointedElement)) {
              setPersistentHoveredNavDirection('next');
            } else if (prevZone?.contains(pointedElement)) {
              setPersistentHoveredNavDirection('prev');
            } else {
              setPersistentHoveredNavDirection(null);
            }
          } else {
            setPersistentHoveredNavDirection(null);
          }
        } else {
          setPersistentHoveredNavDirection(null);
        }
      }

      const pointerPosition = lastPointerPositionRef.current;
      if (!pointerPosition || !viewport) {
        setHoveredPosterKey(null);
        return;
      }

      const rect = viewport.getBoundingClientRect();
      const isInsideViewport =
        pointerPosition.x >= rect.left &&
        pointerPosition.x <= rect.right &&
        pointerPosition.y >= rect.top &&
        pointerPosition.y <= rect.bottom;

      if (!isInsideViewport) {
        setHoveredPosterKey(null);
        return;
      }

      updatePosterPreview(
        resolvePosterHoverKey(pointerPosition.x),
        pointerPosition.x,
        pointerPosition.y
      );
    };

    const rafId = window.requestAnimationFrame(syncHoverState);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [pathname, resolvePosterHoverKey, updatePosterPreview]);

  useEffect(() => {
    const relatedSlugs = new Set([previous2.slug, prev.slug, next.slug, next2.slug]);

    relatedSlugs.forEach((relatedSlug) => {
      router.prefetch(`/experiments/${relatedSlug}`);
    });
  }, [next.slug, next2.slug, prev.slug, previous2.slug, router]);

  useEffect(() => {
    preloadImageUrls([
      previous2.imageUrl,
      prev.imageUrl,
      current.imageUrl,
      next.imageUrl,
      next2.imageUrl,
    ]);
  }, [current.imageUrl, next.imageUrl, next2.imageUrl, prev.imageUrl, previous2.imageUrl]);

  useEffect(
    () => () => {
      introTimelineRef.current?.kill();
      slideTimelineRef.current?.kill();
    },
    []
  );

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const nextPosition = { x: event.clientX, y: event.clientY };
      lastPointerPositionRef.current = nextPosition;
      lastKnownPointerPosition = nextPosition;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  useEffect(() => {
    let frameId: number | null = null;
    const syncLayout = () => {
      setPanelNameRowLayout(panelRefs.current.previous2);
      setPanelNameRowLayout(panelRefs.current.prev);
      setPanelNameRowLayout(panelRefs.current.current);
      setPanelNameRowLayout(panelRefs.current.next);
      setPanelNameRowLayout(panelRefs.current.next2);

      const viewport = viewportRef.current;
      const track = trackRef.current;
      if (!viewport || !track) return;
      if (navigationLockRef.current || slideTimelineRef.current?.isActive()) return;

      gsap.set(track, { x: getCenteredTrackX(viewport), overwrite: 'auto' });
    };

    const requestSyncLayout = () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }

      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        syncLayout();
      });
    };

    const resizeObserver = new ResizeObserver(() => {
      requestSyncLayout();
    });
    const viewport = viewportRef.current;
    if (viewport) {
      resizeObserver.observe(viewport);
    }

    window.addEventListener('resize', requestSyncLayout);
    requestSyncLayout();

    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
      resizeObserver.disconnect();
      window.removeEventListener('resize', requestSyncLayout);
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
      if (target.closest('[data-exp-heading-underline]')) return false;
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
    setPanelNameRowLayout(panelRefs.current.previous2);
    setPanelNameRowLayout(panelRefs.current.prev);
    setPanelNameRowLayout(panelRefs.current.current);
    setPanelNameRowLayout(panelRefs.current.next);
    setPanelNameRowLayout(panelRefs.current.next2);

    gsap.set(track, { x: getCenteredTrackX(viewport) });

    const skipIntro =
      shouldReduceMotion() ||
      hasCompletedTransition ||
      (fromExperimentRoute && !isReloadNavigation());
    const shouldShowBodyImmediately =
      shouldReduceMotion() ||
      hasCompletedTransition ||
      (fromExperimentRoute && !isReloadNavigation());

    if (skipIntro) {
      let bodyFadeRafId: number | null = null;
      let bodyFadeTween: gsap.core.Tween | null = null;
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
        if (shouldShowBodyImmediately) {
          gsap.set(body, { autoAlpha: 1 });
        } else {
          gsap.set(body, { autoAlpha: 0 });
          bodyFadeRafId = window.requestAnimationFrame(() => {
            bodyFadeTween = gsap.to(body, {
              autoAlpha: 1,
              duration: 0.22,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          });
        }
      }
      root.classList.remove('exp-intro-pending');
      return () => {
        if (bodyFadeRafId !== null) {
          window.cancelAnimationFrame(bodyFadeRafId);
        }
        bodyFadeTween?.kill();
      };
    }

    const context = gsap.context(() => {
      setPanelToSide(previous2Targets);
      setPanelToSide(prevTargets);
      setPanelToSide(currentTargets);
      setPanelToSide(nextTargets);
      setPanelToSide(next2Targets);
      const introNameTargets = [
        ...prevTargets.nameElements,
        ...currentTargets.nameElements,
        ...nextTargets.nameElements,
      ];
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
          duration: 0.3,
          ease: 'power2.out',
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
        currentTargets.detailElements,
        {
          autoAlpha: 0,
          y: 6,
        },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.22,
          ease: 'power2.out',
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

  const handleNavigate = (
    direction: ExperimentNavDirection,
    targetSlug: string,
    pointerPosition?: { x: number; y: number }
  ) => {
    if (navigationLockRef.current) return;
    navigationLockRef.current = true;
    activeNavigationDirectionRef.current = direction;
    const navPosterKey: PosterHoverKey = direction === 'next' ? 'next' : 'prev';
    const navPosterUrl = resolvePosterImageForKey(navPosterKey);
    const navigationIncomingBodyContent = direction === 'next' ? nextBodyContent : prevBodyContent;
    flushSync(() => {
      setIncomingBodyContent(navigationIncomingBodyContent ?? null);
      if (navPosterUrl) {
        setDisplayPosterUrl(navPosterUrl);
        setHoveredPosterKey(navPosterKey);
      }
    });
    const resolvedPointerPosition = pointerPosition ?? lastPointerPositionRef.current;
    if (resolvedPointerPosition) {
      setPosterOverlayTarget(
        resolvedPointerPosition.x,
        resolvedPointerPosition.y,
        hoveredPosterKeyRef.current === null
      );
    }
    setPersistentHoveredNavDirection(direction);
    const track = trackRef.current;
    const viewport = viewportRef.current;
    const body = bodyRef.current;
    const incomingBody = incomingBodyRef.current;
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
    const centeredTrackX = getCenteredTrackX(viewport);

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
    setPanelNameRowLayout(panelRefs.current.previous2, { animate: true, duration: 0.56 });
    setPanelNameRowLayout(panelRefs.current.prev, { animate: true, duration: 0.56 });
    setPanelNameRowLayout(panelRefs.current.current, { animate: true, duration: 0.56 });
    setPanelNameRowLayout(panelRefs.current.next, { animate: true, duration: 0.56 });
    setPanelNameRowLayout(panelRefs.current.next2, { animate: true, duration: 0.56 });

    setPanelToSide(outerSideTargets);
    gsap.set(enteringCenterTargets.detailElements, { autoAlpha: 0 });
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
    if (incomingBody) {
      gsap.set(incomingBody, { autoAlpha: 0 });
      slideTimelineRef.current.to(
        incomingBody,
        {
          autoAlpha: 1,
          duration: 0.24,
          ease: 'power2.out',
        },
        0.18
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
      leavingCenterTargets.detailElements,
      {
        autoAlpha: 0,
        y: -6,
        duration: 0.24,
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
      enteringCenterTargets.detailElements,
      {
        autoAlpha: 0,
        y: 8,
      },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.22,
        ease: 'power2.out',
      },
      0.16
    );
  };

  return (
    <main className="min-h-[100svh] box-border px-4 pt-8 pb-16">
      <section
        ref={rootRef}
        className="mx-auto flex w-full max-w-[1680px] flex-col exp-intro-pending"
      >
        <h1
          data-exp-heading
          className="shrink-0 text-center text-[clamp(48px,2.7vw,51px)] leading-[0.95] text-[#101010] italic [font-family:'EBGaramondItalicCustom','EB_Garamond',serif]"
        >
          <Link
            href="/experiments#experiments-grid"
            className="relative inline-block"
            onMouseEnter={() => animateHeadingUnderline(true)}
            onMouseLeave={() => animateHeadingUnderline(false)}
            onFocus={() => animateHeadingUnderline(true)}
            onBlur={() => animateHeadingUnderline(false)}
          >
            Experiments
            <span
              ref={headingUnderlineRef}
              data-exp-heading-underline
              className="pointer-events-none absolute inset-x-0 top-[calc(100%-0.02em)]"
              aria-hidden="true"
            >
              <Line />
            </span>
          </Link>
        </h1>

        <div className="relative mt-[24px] flex min-h-0 flex-1 flex-col">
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
            ref={viewportRef}
            className="relative min-h-0 flex-1 cursor-pointer overflow-hidden pt-[6px]"
            onMouseMove={(event) => {
              lastPointerPositionRef.current = { x: event.clientX, y: event.clientY };
              updatePosterPreview(resolvePosterHoverKey(event.clientX), event.clientX, event.clientY);
            }}
            onMouseLeave={() => {
              if (navigationLockRef.current) return;
              setHoveredPosterKey(null);
            }}
          >
            <button
              ref={prevHoverZoneRef}
              type="button"
              className="absolute inset-y-0 left-0 z-50 cursor-pointer border-0 bg-transparent p-0"
              style={{ width: `${(100 - PANEL_COLUMN_PERCENT) / 2}%` }}
              aria-label="Go to previous experiment"
              onMouseEnter={(event) => {
                setPersistentHoveredNavDirection('prev');
                updatePosterPreview('prev', event.clientX, event.clientY);
              }}
              onMouseLeave={() => {
                setPersistentHoveredNavDirection((currentDirection) =>
                  currentDirection === 'prev' ? null : currentDirection
                );
              }}
              onFocus={() => {
                setPersistentHoveredNavDirection('prev');
                updatePosterPreview('prev');
              }}
              onBlur={() => {
                if (navigationLockRef.current) return;
                setPersistentHoveredNavDirection((currentDirection) =>
                  currentDirection === 'prev' ? null : currentDirection
                );
                setHoveredPosterKey((currentKey) => (currentKey === 'prev' ? null : currentKey));
              }}
              onClick={(event) => {
                const pointerPosition = { x: event.clientX, y: event.clientY };
                lastPointerPositionRef.current = pointerPosition;
                lastKnownPointerPosition = pointerPosition;
                handleNavigate('prev', prev.slug, pointerPosition);
              }}
            />
            <button
              ref={nextHoverZoneRef}
              type="button"
              className="absolute inset-y-0 right-0 z-50 cursor-pointer border-0 bg-transparent p-0"
              style={{ width: `${(100 - PANEL_COLUMN_PERCENT) / 2}%` }}
              aria-label="Go to next experiment"
              onMouseEnter={(event) => {
                setPersistentHoveredNavDirection('next');
                updatePosterPreview('next', event.clientX, event.clientY);
              }}
              onMouseLeave={() => {
                setPersistentHoveredNavDirection((currentDirection) =>
                  currentDirection === 'next' ? null : currentDirection
                );
              }}
              onFocus={() => {
                setPersistentHoveredNavDirection('next');
                updatePosterPreview('next');
              }}
              onBlur={() => {
                if (navigationLockRef.current) return;
                setPersistentHoveredNavDirection((currentDirection) =>
                  currentDirection === 'next' ? null : currentDirection
                );
                setHoveredPosterKey((currentKey) => (currentKey === 'next' ? null : currentKey));
              }}
              onClick={(event) => {
                const pointerPosition = { x: event.clientX, y: event.clientY };
                lastPointerPositionRef.current = pointerPosition;
                lastKnownPointerPosition = pointerPosition;
                handleNavigate('next', next.slug, pointerPosition);
              }}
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
            <div ref={trackRef} className="relative flex h-full w-full min-h-0">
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
                className="h-full shrink-0 grow-0 basis-[40%]"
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
                className="h-full shrink-0 grow-0 basis-[40%]"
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
                className="h-full shrink-0 grow-0 basis-[40%]"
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
                className="h-full shrink-0 grow-0 basis-[40%]"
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
                className="h-full shrink-0 grow-0 basis-[40%]"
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
      {bodyContent || incomingBodyContent ? (
        <div className="relative mx-auto w-full max-w-7xl pt-[7.5rem]">
          <div ref={bodyRef}>
            {bodyContent}
          </div>
          {incomingBodyContent ? (
            <div ref={incomingBodyRef} className="pointer-events-none absolute inset-x-0 top-[7.5rem]">
              {incomingBodyContent}
            </div>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}

export type { ExperimentDetailPanelItem, ExperimentDetailViewportProps };
