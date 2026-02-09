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

const setHorizontalAnchor = (element: HTMLElement, anchor: LineDrawAnchor) => {
  gsap.set(element, {
    left: anchor === 'start' ? 0 : 'auto',
    right: anchor === 'end' ? 0 : 'auto',
    marginLeft: anchor === 'end' ? 'auto' : 0,
    marginRight: anchor === 'start' ? 'auto' : 0,
  });
};

const setVerticalAnchor = (element: HTMLElement, anchor: LineDrawAnchor) => {
  gsap.set(element, {
    top: anchor === 'start' ? 0 : 'auto',
    bottom: anchor === 'end' ? 0 : 'auto',
    marginTop: anchor === 'end' ? 'auto' : 0,
    marginBottom: anchor === 'start' ? 'auto' : 0,
  });
};

export const getLineDrawTargets = (scope?: Element | Document | null) => {
  const targetRoot = scope ?? document;
  return Array.from(targetRoot.querySelectorAll<HTMLElement>(LINE_SELECTOR));
};

export const primeLineDraw = (targets: HTMLElement[]) => {
  targets.forEach((target) => {
    const axis = getAxis(target);
    const anchor = getAnchor(target);

    if (axis === 'horizontal') {
      setHorizontalAnchor(target, anchor);
      gsap.set(target, { width: '0%' });
      return;
    }

    setVerticalAnchor(target, anchor);
    gsap.set(target, { height: '0%' });
  });
};

export const animateLineDraw = (
  targets: HTMLElement[],
  { duration = 0.7, ease = 'power2.out', stagger = 0.06 }: LineDrawConfig = {}
) => {
  const horizontalTargets = targets.filter((target) => getAxis(target) === 'horizontal');
  const verticalTargets = targets.filter((target) => getAxis(target) === 'vertical');

  const timeline = gsap.timeline();

  if (horizontalTargets.length > 0) {
    timeline.to(
      horizontalTargets,
      {
        width: '100%',
        duration,
        ease,
        stagger,
      },
      0
    );
  }

  if (verticalTargets.length > 0) {
    timeline.to(
      verticalTargets,
      {
        height: '100%',
        duration,
        ease,
        stagger,
      },
      0
    );
  }

  return timeline;
};
