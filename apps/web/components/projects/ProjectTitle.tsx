"use client";

import gsap from "gsap";
import { useCallback, useLayoutEffect, useRef, type CSSProperties } from "react";

import { appendLineDraw, getLineDrawTargets, primeLineDraw } from "@/components/animations/lineDraw";

type ProjectTitleProps = {
  title: string;
  fusionA?: string | null;
  fusionB?: string | null;
  onIntroComplete?: () => void;
};

export function ProjectTitle({ title, fusionA, fusionB, onIntroComplete }: ProjectTitleProps) {
  const rootRef = useRef<HTMLElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const fusionRef = useRef<HTMLDivElement | null>(null);
  const onIntroCompleteRef = useRef(onIntroComplete);

  useLayoutEffect(() => {
    onIntroCompleteRef.current = onIntroComplete;
  }, [onIntroComplete]);

  const fitTitle = useCallback(() => {
    const root = rootRef.current;
    const titleElement = titleRef.current;
    if (!root || !titleElement) return;

    const baseFontSize = Number.parseFloat(titleElement.dataset.baseFontSize ?? "");
    if (!Number.isFinite(baseFontSize)) {
      titleElement.dataset.baseFontSize = window.getComputedStyle(titleElement).fontSize;
      titleElement.style.fontSize = "";
    }

    const measuredBaseFont = Number.parseFloat(titleElement.dataset.baseFontSize ?? "0");
    if (!Number.isFinite(measuredBaseFont) || measuredBaseFont <= 0) return;

    titleElement.style.fontSize = "";

    const rootWidth = root.clientWidth;
    const rootStyles = window.getComputedStyle(root);
    const gap = Number.parseFloat(rootStyles.columnGap || rootStyles.gap || "0") || 0;
    const fusionWidth = fusionRef.current?.offsetWidth ?? 0;
    const isMobileStack = window.innerWidth <= 720;

    const availableByLayout = isMobileStack
      ? rootWidth
      : Math.max(0, rootWidth - fusionWidth - gap);

    const maxWidth = Number.parseFloat(window.getComputedStyle(titleElement).maxWidth || "0");
    const available =
      Number.isFinite(maxWidth) && maxWidth > 0
        ? Math.min(availableByLayout, maxWidth)
        : availableByLayout;

    const needed = titleElement.scrollWidth;
    if (available <= 0 || needed <= 0) return;

    const scale = Math.min(1, available / needed);
    const clampedScale = Math.max(0.5, scale);
    titleElement.style.fontSize = `${Math.floor(measuredBaseFont * clampedScale)}px`;
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const context = gsap.context(() => {
      const titleChars = gsap.utils.toArray<HTMLElement>('[data-fusion-text="title-char"]');
      const fusionAChars = gsap.utils.toArray<HTMLElement>('[data-fusion-text="a-char"]');
      const fusionBChars = gsap.utils.toArray<HTMLElement>('[data-fusion-text="b-char"]');
      const lineTargets = getLineDrawTargets(root);
      const dashTargets = gsap.utils.toArray<HTMLElement>('[data-fusion-line="dash"]');
      const verticalTargets = gsap.utils.toArray<HTMLElement>('[data-fusion-line="vertical"]');
      const stemTargets = gsap.utils.toArray<HTMLElement>('[data-fusion-line="stem"]');
      const arrowTopTargets = gsap.utils.toArray<HTMLElement>('[data-fusion-line="arrow-top"]');
      const arrowBottomTargets = gsap.utils.toArray<HTMLElement>('[data-fusion-line="arrow-bottom"]');

      gsap.set([...titleChars, ...fusionAChars, ...fusionBChars], { autoAlpha: 0, x: 12 });
      primeLineDraw(lineTargets);

      const timeline = gsap.timeline({ defaults: { ease: "power2.out" } });

      timeline.to(
        fusionAChars,
        {
          autoAlpha: 1,
          x: 0,
          duration: 0.91,
          stagger: { each: 0.028, from: "start" },
        },
        0.1
      );

      timeline.to(
        fusionBChars,
        {
          autoAlpha: 1,
          x: 0,
          duration: 0.91,
          stagger: { each: 0.028, from: "start" },
        },
        0.25
      );

      appendLineDraw(timeline, dashTargets, { duration: 0.24, ease: "power2.in", stagger: 0 }, 0.4);
      appendLineDraw(timeline, verticalTargets, { duration: 0.24, ease: "none", stagger: 0 }, ">");
      appendLineDraw(timeline, stemTargets, { duration: 0.27, ease: "none", stagger: 0 }, ">");
      timeline.addLabel("arrowHeadStart", ">");
      appendLineDraw(timeline, arrowTopTargets, { duration: 0.23, ease: "none", stagger: 0 }, "arrowHeadStart");
      appendLineDraw(timeline, arrowBottomTargets, { duration: 0.23, ease: "power2.out", stagger: 0 }, ">");

      timeline.to(
        titleChars,
        {
          autoAlpha: 1,
          x: 0,
          duration: 0.7,
          stagger: { each: 0.028, from: "end" },
        },
        "arrowHeadStart"
      );

      timeline.eventCallback("onComplete", () => {
        onIntroCompleteRef.current?.();
      });
    }, root);

    return () => context.revert();
  }, []);

  useLayoutEffect(() => {
    fitTitle();

    const root = rootRef.current;
    if (!root) return;

    const onResize = () => requestAnimationFrame(fitTitle);
    const resizeObserver = new ResizeObserver(() => onResize());

    resizeObserver.observe(root);
    if (fusionRef.current) {
      resizeObserver.observe(fusionRef.current);
    }
    window.addEventListener("resize", onResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [fitTitle]);

  const hiddenLineStyle = (axis: "horizontal" | "vertical", anchor: "start" | "end"): CSSProperties => {
    if (axis === "horizontal") {
      const clipPath = anchor === "end" ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)";
      return { clipPath, WebkitClipPath: clipPath };
    }

    const clipPath = anchor === "end" ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)";
    return { clipPath, WebkitClipPath: clipPath };
  };

  const titleText = title || " ";
  const fusionAText = fusionA || " ";
  const fusionBText = fusionB || " ";

  return (
    <section
      ref={rootRef}
      className="m-0 flex w-fit max-w-full items-center gap-[30px] max-[720px]:w-full max-[720px]:flex-col max-[720px]:items-center max-[720px]:gap-4"
      aria-label="Project title"
    >
      <h1
        ref={titleRef}
        className="m-0 max-w-[clamp(260px,55vw,760px)] -translate-y-[5px] whitespace-nowrap text-center text-[clamp(34px,5.2vw,86px)] leading-[0.92] tracking-[-0.014em] text-[#34393a] dark:text-heading italic font-normal [font-family:'EBGaramondItalicCustom','EB_Garamond',serif] min-[721px]:text-left max-[720px]:max-w-full"
      >
        {Array.from(titleText).map((character, index) => (
          <span key={`title-${character}-${index}`} data-fusion-text="title-char" className="inline-block">
            {character === " " ? "\u00A0" : character}
          </span>
        ))}
      </h1>

      <div
        ref={fusionRef}
        className="[--fusion-height:clamp(58px,7vw,104px)] [--fusion-label-half:clamp(8.25px,1.0125vw,18px)] flex h-[var(--fusion-height)] shrink-0 items-center gap-0 overflow-visible max-[720px]:[--fusion-height:clamp(52px,16vw,84px)] max-[720px]:[--fusion-label-half:clamp(7.5px,2.85vw,12.75px)]"
      >
        <div className="relative h-[var(--fusion-height)] w-[clamp(74px,8.5vw,122px)] shrink-0 overflow-visible max-[720px]:w-[clamp(64px,22vw,100px)]">
          <span
            className="ui-line-h absolute left-0 top-1/2 h-[2.5px] w-full -translate-y-1/2"
            data-line-draw="horizontal"
            data-line-anchor="end"
            data-fusion-line="stem"
            style={hiddenLineStyle("horizontal", "end")}
            aria-hidden="true"
          />
          <span
            className="ui-line-v absolute left-0 top-1/2 block h-[clamp(9px,1.15vw,14px)] w-[2.5px] -translate-y-full origin-bottom rotate-[45deg]"
            data-line-draw="vertical"
            data-line-anchor="start"
            data-fusion-line="arrow-top"
            style={hiddenLineStyle("vertical", "start")}
            aria-hidden="true"
          />
          <span
            className="ui-line-v absolute left-0 top-1/2 block h-[clamp(9px,1.15vw,14px)] w-[2.5px] origin-top -rotate-[45deg]"
            data-line-draw="vertical"
            data-line-anchor="start"
            data-fusion-line="arrow-bottom"
            style={hiddenLineStyle("vertical", "start")}
            aria-hidden="true"
          />
        </div>

        <div className="flex h-full items-stretch">
          <div className="relative w-[2.5px]" aria-hidden="true">
            <span
              className="ui-line-v absolute left-0 top-[var(--fusion-label-half)] block h-[calc(50%-var(--fusion-label-half))] w-[2.5px]"
              data-line-draw="vertical"
              data-line-anchor="start"
              data-fusion-line="vertical"
              style={hiddenLineStyle("vertical", "start")}
            />
            <span
              className="ui-line-v absolute bottom-[var(--fusion-label-half)] left-0 block h-[calc(50%-var(--fusion-label-half))] w-[2.5px]"
              data-line-draw="vertical"
              data-line-anchor="end"
              data-fusion-line="vertical"
              style={hiddenLineStyle("vertical", "end")}
            />
          </div>
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-center gap-[clamp(8px,1vw,12px)]">
              <span
                className="ui-line-h block h-[2.5px] w-[clamp(18px,2.25vw,30px)]"
                data-line-draw="horizontal"
                data-line-anchor="end"
                data-fusion-line="dash"
                style={hiddenLineStyle("horizontal", "end")}
                aria-hidden="true"
              />
              <p className="m-0 whitespace-nowrap text-[clamp(16.5px,2.025vw,36px)] leading-[1] tracking-[0.09em] text-heading [font-family:'TypewriterCustom','Courier_New',monospace] max-[720px]:text-[clamp(15px,5.7vw,25.5px)]">
                {Array.from(fusionAText).map((character, index) => (
                  <span key={`fusion-a-${character}-${index}`} data-fusion-text="a-char" className="inline-block">
                    {character === " " ? "\u00A0" : character}
                  </span>
                ))}
              </p>
            </div>

            <div className="flex items-center gap-[clamp(8px,1vw,12px)]">
              <span
                className="ui-line-h block h-[2.5px] w-[clamp(18px,2.25vw,30px)]"
                data-line-draw="horizontal"
                data-line-anchor="end"
                data-fusion-line="dash"
                style={hiddenLineStyle("horizontal", "end")}
                aria-hidden="true"
              />
              <p className="m-0 whitespace-nowrap text-[clamp(16.5px,2.025vw,36px)] leading-[1] tracking-[0.09em] text-heading [font-family:'TypewriterCustom','Courier_New',monospace] max-[720px]:text-[clamp(15px,5.7vw,25.5px)]">
                {Array.from(fusionBText).map((character, index) => (
                  <span key={`fusion-b-${character}-${index}`} data-fusion-text="b-char" className="inline-block">
                    {character === " " ? "\u00A0" : character}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
