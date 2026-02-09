import gsap from 'gsap';

type LineDrawAxis = 'horizontal' | 'vertical';
type LineDrawAnchor = 'start' | 'end';

type LineDrawConfig = {
  duration?: number;
  ease?: string;
  stagger?: number;
};

const AXIS_ATTR = 'data-line-draw';
const ANCHOR_ATTR = 'data-line-anchor';
const LINE_SELECTOR = `[${AXIS_ATTR}]`;

const getAxis = (element: HTMLElement): LineDrawAxis =>
  element.getAttribute(AXIS_ATTR) === 'vertical' ? 'vertical' : 'horizontal';

const getAnchor = (element: HTMLElement): LineDrawAnchor =>
  element.getAttribute(ANCHOR_ATTR) === 'end' ? 'end' : 'start';

const getHiddenClipPath = (axis: LineDrawAxis, anchor: LineDrawAnchor) => {
  if (axis === 'horizontal') {
    return anchor === 'end' ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)';
  }

  return anchor === 'end' ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)';
};

const FULL_CLIP_PATH = 'inset(0% 0% 0% 0%)';
let lineDrawGroupCount = 0;

export const getLineDrawTargets = (scope?: Element | Document | null) => {
  const targetRoot = scope ?? document;
  return Array.from(targetRoot.querySelectorAll<HTMLElement>(LINE_SELECTOR));
};

export const primeLineDraw = (targets: HTMLElement[]) => {
  targets.forEach((target) => {
    const axis = getAxis(target);
    const anchor = getAnchor(target);
    const hiddenClipPath = getHiddenClipPath(axis, anchor);

    gsap.set(target, {
      willChange: 'clip-path',
      clipPath: hiddenClipPath,
      WebkitClipPath: hiddenClipPath,
    });
  });
};

export const animateLineDraw = (
  targets: HTMLElement[],
  { duration = 0.7, ease = 'power2.out', stagger = 0.06 }: LineDrawConfig = {}
) => {
  const timeline = gsap.timeline();
  const groupLabel = `line-draw-group-${lineDrawGroupCount++}`;
  timeline.addLabel(groupLabel, 0);

  targets.forEach((target, index) => {
    const axis = getAxis(target);
    const anchor = getAnchor(target);
    const hiddenClipPath = getHiddenClipPath(axis, anchor);

    timeline.fromTo(
      target,
      {
        clipPath: hiddenClipPath,
        WebkitClipPath: hiddenClipPath,
      },
      {
        clipPath: FULL_CLIP_PATH,
        WebkitClipPath: FULL_CLIP_PATH,
        duration,
        ease,
        immediateRender: false,
      },
      `${groupLabel}+=${index * stagger}`
    );
  });

  return timeline;
};

export const appendLineDraw = (
  timeline: gsap.core.Timeline,
  targets: HTMLElement[],
  { duration = 0.7, ease = 'power2.out', stagger = 0.06 }: LineDrawConfig = {},
  position: gsap.Position = '>'
) => {
  const groupLabel = `line-draw-group-${lineDrawGroupCount++}`;
  timeline.addLabel(groupLabel, position);

  targets.forEach((target, index) => {
    const axis = getAxis(target);
    const anchor = getAnchor(target);
    const hiddenClipPath = getHiddenClipPath(axis, anchor);

    timeline.fromTo(
      target,
      {
        clipPath: hiddenClipPath,
        WebkitClipPath: hiddenClipPath,
      },
      {
        clipPath: FULL_CLIP_PATH,
        WebkitClipPath: FULL_CLIP_PATH,
        duration,
        ease,
        immediateRender: false,
      },
      `${groupLabel}+=${index * stagger}`
    );
  });
};
