"use client";

import gsap from "gsap";
import { useLayoutEffect, useRef, type CSSProperties } from "react";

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
      const lineTargets = Array.from(root.querySelectorAll<HTMLElement>("[data-line-draw]"));
      const timeline = gsap.timeline({ defaults: { ease: "power2.out" } });

      lineTargets.forEach((target, index) => {
        const axis = target.getAttribute("data-line-draw") === "vertical" ? "vertical" : "horizontal";
        const anchor = target.getAttribute("data-line-anchor") === "end" ? "end" : "start";
        const isHorizontal = axis === "horizontal";

        const transformOrigin = isHorizontal
          ? anchor === "end"
            ? "100% 50%"
            : "0% 50%"
          : anchor === "end"
            ? "50% 100%"
            : "50% 0%";

        gsap.set(target, {
          clipPath: "inset(0% 0% 0% 0%)",
          WebkitClipPath: "inset(0% 0% 0% 0%)",
          transformOrigin,
          scaleX: isHorizontal ? 0 : 1,
          scaleY: isHorizontal ? 1 : 0,
        });

        timeline.to(
          target,
          {
            scaleX: 1,
            scaleY: 1,
            duration: 0.68,
          },
          index * 0.08
        );
      });
    }, root);

    return () => context.revert();
  }, []);

  const hiddenLineStyle = (axis: "horizontal" | "vertical", anchor: "start" | "end"): CSSProperties => {
    if (axis === "horizontal") {
      const clipPath = anchor === "end" ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)";
      return { clipPath, WebkitClipPath: clipPath };
    }

    const clipPath = anchor === "end" ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)";
    return { clipPath, WebkitClipPath: clipPath };
  };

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
            style={hiddenLineStyle("horizontal", "end")}
            aria-hidden="true"
          />
          <span
            className="ui-line-v absolute left-0 top-1/2 block h-[clamp(9px,1.15vw,14px)] w-[2.5px] -translate-y-full origin-bottom rotate-[45deg]"
            data-line-draw="vertical"
            data-line-anchor="end"
            style={hiddenLineStyle("vertical", "end")}
            aria-hidden="true"
          />
          <span
            className="ui-line-v absolute left-0 top-1/2 block h-[clamp(9px,1.15vw,14px)] w-[2.5px] origin-top -rotate-[45deg]"
            data-line-draw="vertical"
            data-line-anchor="start"
            style={hiddenLineStyle("vertical", "start")}
            aria-hidden="true"
          />
        </div>

        <div className="flex h-full items-stretch">
          <div className="relative w-[2.5px]" aria-hidden="true">
            <span
              className="ui-line-v absolute left-0 top-0 block h-1/2 w-[2.5px]"
              data-line-draw="vertical"
              data-line-anchor="start"
              style={hiddenLineStyle("vertical", "start")}
            />
            <span
              className="ui-line-v absolute bottom-0 left-0 block h-1/2 w-[2.5px]"
              data-line-draw="vertical"
              data-line-anchor="end"
              style={hiddenLineStyle("vertical", "end")}
            />
          </div>
          <div className="flex h-full flex-col justify-between">
            <div className="flex items-start gap-[clamp(8px,1vw,12px)]">
              <span
                className="ui-line-h block h-[2.5px] w-[clamp(18px,2.25vw,30px)]"
                data-line-draw="horizontal"
                data-line-anchor="end"
                style={hiddenLineStyle("horizontal", "end")}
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
                data-line-anchor="end"
                style={hiddenLineStyle("horizontal", "end")}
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
