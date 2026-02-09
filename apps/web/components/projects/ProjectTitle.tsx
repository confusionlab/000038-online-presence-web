"use client";

import gsap from "gsap";
import { useLayoutEffect, useRef } from "react";

import { animateLineDraw, getLineDrawTargets, primeLineDraw } from "@/components/animations/lineDraw";

type ProjectTitleProps = {
  title: string;
  fusionA?: string | null;
  fusionB?: string | null;
};

export function ProjectTitle({ title, fusionA, fusionB }: ProjectTitleProps) {
  const rootRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const context = gsap.context(() => {
      const lineTargets = getLineDrawTargets(root);
      const arrowHeadTargets = gsap.utils.toArray<HTMLElement>("[data-fusion-arrow-head]");

      primeLineDraw(lineTargets);
      gsap.set(arrowHeadTargets, { autoAlpha: 0, scaleX: 0, transformOrigin: "0% 50%" });

      const timeline = gsap.timeline();
      timeline.add(animateLineDraw(lineTargets, { duration: 0.72, stagger: 0.05 }), 0);
      timeline.to(
        arrowHeadTargets,
        {
          autoAlpha: 1,
          scaleX: 1,
          duration: 0.28,
          ease: "power2.out",
          stagger: 0.04,
        },
        0.16
      );
    }, root);

    return () => context.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      className="m-0 flex w-fit max-w-full items-center gap-[30px] max-[720px]:w-full max-[720px]:flex-col max-[720px]:items-center max-[720px]:gap-4"
      aria-label="Project title"
    >
      <h1 className="m-0 max-w-[clamp(260px,55vw,760px)] -translate-y-[5px] text-center text-[clamp(34px,5.2vw,86px)] leading-[0.92] tracking-[-0.014em] text-[#34393a] italic font-normal [text-wrap:pretty] [font-family:'EBGaramondItalicCustom','EB_Garamond',serif] min-[721px]:text-left max-[720px]:max-w-full">
        {title}
      </h1>

      <div className="[--fusion-height:clamp(58px,7vw,104px)] flex h-[var(--fusion-height)] shrink-0 items-center gap-0 overflow-visible max-[720px]:[--fusion-height:clamp(52px,16vw,84px)]">
        <div className="relative h-[var(--fusion-height)] w-[clamp(74px,8.5vw,122px)] shrink-0 overflow-visible max-[720px]:w-[clamp(64px,22vw,100px)]">
          <span
            className="ui-line-h absolute left-0 top-1/2 h-[2.5px] w-full -translate-y-1/2"
            data-line-draw="horizontal"
            data-line-anchor="end"
            aria-hidden="true"
          />
          <span
            data-fusion-arrow-head
            className="ui-line-h absolute left-0 top-1/2 block h-[2.5px] w-[clamp(9px,1.15vw,14px)] -translate-y-1/2 origin-left -rotate-[35deg]"
            aria-hidden="true"
          />
          <span
            data-fusion-arrow-head
            className="ui-line-h absolute left-0 top-1/2 block h-[2.5px] w-[clamp(9px,1.15vw,14px)] -translate-y-1/2 origin-left rotate-[35deg]"
            aria-hidden="true"
          />
        </div>

        <div className="flex h-full items-stretch">
          <span
            className="ui-line-v block h-full w-[2.5px]"
            data-line-draw="vertical"
            data-line-anchor="start"
            aria-hidden="true"
          />
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-start gap-[clamp(8px,1vw,12px)]">
              <span
                className="ui-line-h block h-[2.5px] w-[clamp(18px,2.25vw,30px)]"
                data-line-draw="horizontal"
                data-line-anchor="start"
                aria-hidden="true"
              />
              <p className="m-0 whitespace-nowrap text-[clamp(16.5px,2.025vw,36px)] leading-[1] tracking-[0.09em] text-[#111] [font-family:'TypewriterCustom','Courier_New',monospace] max-[720px]:text-[clamp(15px,5.7vw,25.5px)]">
                {fusionA || " "}
              </p>
            </div>

            <div className="flex items-end gap-[clamp(8px,1vw,12px)]">
              <span
                className="ui-line-h block h-[2.5px] w-[clamp(18px,2.25vw,30px)]"
                data-line-draw="horizontal"
                data-line-anchor="start"
                aria-hidden="true"
              />
              <p className="m-0 whitespace-nowrap text-[clamp(16.5px,2.025vw,36px)] leading-[1] tracking-[0.09em] text-[#111] [font-family:'TypewriterCustom','Courier_New',monospace] max-[720px]:text-[clamp(15px,5.7vw,25.5px)]">
                {fusionB || " "}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
