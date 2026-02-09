"use client";

import gsap from "gsap";
import { Fragment, useLayoutEffect, useRef } from "react";

type TextSegment = {
  text: string;
  className?: string;
  part?: "heading" | "body";
};

const splitSegment = (segment: TextSegment, keyPrefix: string) => {
  const words = segment.text.trim().split(/\s+/);

  return words.map((word, index) => (
    <Fragment key={`${keyPrefix}-${word}-${index}`}>
      <span
        data-manifesto-word
        data-manifesto-part={segment.part ?? "body"}
        className={`inline-block align-baseline will-change-transform ${segment.className ?? ""}`.trim()}
      >
        {word}
      </span>
      {index < words.length - 1 ? "\u00A0" : null}
    </Fragment>
  ));
};

const splitSentence = (sentence: string, keyPrefix: string) =>
  splitSegment({ text: sentence, part: "body" }, keyPrefix);

export default function ManifestoPage() {
  const rootRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const context = gsap.context(() => {
      const headingTargets = gsap.utils.toArray<HTMLElement>(
        '[data-manifesto-word][data-manifesto-part="heading"]',
      );
      const bodyTargets = gsap.utils.toArray<HTMLElement>(
        '[data-manifesto-word][data-manifesto-part="body"]',
      );
      const wordTargets = [...headingTargets, ...bodyTargets];
      const crossLine = root.querySelector<HTMLElement>("[data-manifesto-cross-line]");

      gsap.set(wordTargets, { autoAlpha: 0, y: 10 });
      if (crossLine) {
        gsap.set(crossLine, { scaleX: 0, transformOrigin: "left center" });
      }

      const timeline = gsap.timeline({ defaults: { ease: "power2.out" } });

      timeline.to(headingTargets, {
        autoAlpha: 1,
        y: 0,
        duration: 0.52,
        stagger: 0.011,
        delay: 0.3,
      });

      timeline.to(bodyTargets, {
        autoAlpha: 1,
        y: 0,
        duration: 1.04,
        stagger: 0.011,
      });

      if (crossLine) {
        timeline.to(crossLine, { scaleX: 1, duration: 0.42, ease: "power2.inOut" }, ">+=0.3");
      }
    }, root);

    return () => context.revert();
  }, []);

  return (
    <main
      ref={rootRef}
      className="manifesto-page grid min-h-svh place-items-center px-6 py-[clamp(3rem,10vw,8rem)]"
    >
      <article className="grid w-full max-w-[640px] gap-[clamp(0.75rem,2vw,1.1rem)] text-left font-['EBGaramondCustom',Georgia,serif] text-[clamp(1rem,1vw+0.8rem,1.25rem)] leading-[1.2] tracking-[0.008em]">
        <h1 className="mb-[clamp(1rem,2.2vw,1.75rem)] font-['ConfusionSansCustom',sans-serif] text-[clamp(1.2rem,1vw+1rem,1.6rem)] font-medium tracking-[0.012em]">
          <span className="relative inline-block">
            {splitSegment({ text: "ConFusion Lab Manifesto", part: "heading" }, "heading")}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-[-0.25em] right-[-0.25em] top-1/2 translate-y-[calc(-50%+2.5px)]"
            >
              <span
                data-manifesto-cross-line
                className="ui-line-h relative block h-[2.8px] w-full"
              />
            </span>
          </span>
        </h1>

        <p>{splitSentence("This is not our manifesto.", "line-1")}</p>
        <p>{splitSentence("We don't have a manifesto.", "line-2")}</p>
        <p>{splitSentence("Actually, we do. We just have too many.", "line-3")}</p>
        <p>{splitSentence("We tried to pick one,", "line-4")}</p>
        <p>{splitSentence("But every day we found ourselves writing a completely new one.", "line-5")}</p>
        <p>{splitSentence("Then we realized...", "line-6")}</p>
        <p>{splitSentence("This is exactly what we're about.", "line-7")}</p>
        <p>{splitSentence("So we do not have a manifesto.", "line-8")}</p>
        <p>
          {splitSegment({ text: "That", className: "italic" }, "line-9-a")}
          {"\u00A0"}
          {splitSentence("is our manifesto.", "line-9-b")}
        </p>

        <p className="mt-[clamp(1.1rem,3vw,2rem)] text-[clamp(0.95rem,0.7vw+0.8rem,1.1rem)]">
          {splitSentence("P.S. If you are curious, here are some of the attempts.", "line-10")}
        </p>
      </article>
    </main>
  );
}
