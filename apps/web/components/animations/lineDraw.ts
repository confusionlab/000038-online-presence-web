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
    return anchor === 'end'
      ? 'polygon(100% 0, 100% 0, 100% 100%, 100% 100%)'
      : 'polygon(0 0, 0 0, 0 100%, 0 100%)';
  }

  return anchor === 'end'
    ? 'polygon(0 100%, 100% 100%, 100% 100%, 0 100%)'
    : 'polygon(0 0, 100% 0, 100% 0, 0 0)';
};

const FULL_CLIP_PATH = 'polygon(0 0, 100% 0, 100% 100%, 0 100%)';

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
  targets.forEach((target, index) => {
    const axis = getAxis(target);
    const anchor = getAnchor(target);
    const hiddenClipPath = getHiddenClipPath(axis, anchor);

    timeline.fromTo(
      target,
      {
        clipPath: hiddenClipPath,
        webkitClipPath: hiddenClipPath,
      },
      {
        clipPath: FULL_CLIP_PATH,
        WebkitClipPath: FULL_CLIP_PATH,
        duration,
        ease,
      },
      index * stagger
    );
  });

  return timeline;
};
