"use client";

import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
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

gsap.registerPlugin(Draggable);

export default function ManifestoPage() {
  const rootRef = useRef<HTMLElement | null>(null);
  const revealedRef = useRef(false);
  const draggableInstancesRef = useRef<Draggable[]>([]);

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
      const hereButton = root.querySelector<HTMLButtonElement>("[data-manifesto-here]");
      const introText = root.querySelector<HTMLElement>("[data-manifesto-intro]");
      const cardsLayer = root.querySelector<HTMLElement>("[data-manifesto-cards-layer]");
      const cardTargets = gsap.utils.toArray<HTMLElement>("[data-manifesto-card]");

      gsap.set(wordTargets, { autoAlpha: 0, y: 10 });
      if (crossLine) {
        gsap.set(crossLine, { scaleX: 0, transformOrigin: "left center" });
      }

      gsap.set(cardsLayer, { autoAlpha: 0 });
      gsap.set(cardTargets, {
        autoAlpha: 0,
        xPercent: -50,
        yPercent: -50,
        x: 0,
        y: 0,
        scale: 0.9,
        rotation: 0,
      });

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

      const handleReveal = () => {
        if (revealedRef.current) return;
        revealedRef.current = true;

        const spread = [
          { x: -220, y: -90, rotation: -14 },
          { x: 10, y: -125, rotation: 3 },
          { x: 210, y: 85, rotation: 11 },
        ];

        const spreadScale =
          typeof window === "undefined"
            ? 1
            : window.innerWidth < 768
              ? 0.62
              : window.innerWidth < 1024
                ? 0.82
                : 1;

        const revealTimeline = gsap.timeline({ defaults: { ease: "power2.out" } });

        if (introText) {
          revealTimeline.to(introText, {
            autoAlpha: 0,
            duration: 0.45,
            pointerEvents: "none",
          });
        }

        revealTimeline.to(
          cardsLayer,
          {
            autoAlpha: 1,
            duration: 0.25,
          },
          "<+=0.08",
        );

        revealTimeline.to(cardTargets, {
          x: (index) => spread[index]?.x * spreadScale,
          y: (index) => spread[index]?.y * spreadScale,
          rotation: (index) => spread[index]?.rotation,
          autoAlpha: 1,
          scale: 1,
          duration: 0.78,
          stagger: 0.04,
          ease: "power3.out",
          onComplete: () => {
            draggableInstancesRef.current.forEach((instance) => instance.kill());
            draggableInstancesRef.current = Draggable.create(cardTargets, {
              type: "x,y",
              edgeResistance: 0.75,
              dragClickables: true,
              minimumMovement: 2,
            });
          },
        });
      };

      hereButton?.addEventListener("click", handleReveal);

      return () => {
        hereButton?.removeEventListener("click", handleReveal);
        draggableInstancesRef.current.forEach((instance) => instance.kill());
        draggableInstancesRef.current = [];
      };
    }, root);

    return () => context.revert();
  }, []);

  return (
    <main
      ref={rootRef}
      className="manifesto-page relative grid min-h-svh place-items-center overflow-hidden px-6 py-[clamp(3rem,10vw,8rem)]"
    >
      <article
        data-manifesto-intro
        className="grid w-full max-w-[640px] gap-[clamp(0.75rem,2vw,1.1rem)] text-left font-['EBGaramondCustom',Georgia,serif] text-[clamp(1rem,1vw+0.8rem,1.25rem)] leading-[1.2] tracking-[0.008em]"
      >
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
          {splitSegment({ text: "P.S. If you are curious,", part: "body" }, "line-10-a")}
          {"\u00A0"}
          <button
            type="button"
            data-manifesto-here
            data-manifesto-word
            data-manifesto-part="body"
            className="inline-block appearance-none border-0 bg-transparent p-0 align-baseline font-inherit text-inherit underline decoration-[1.5px] underline-offset-[2px] hover:opacity-70"
          >
            here
          </button>
          {"\u00A0"}
          {splitSegment({ text: "are some of the attempts.", part: "body" }, "line-10-b")}
        </p>
      </article>

      <section
        data-manifesto-cards-layer
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 opacity-0 invisible"
      >
        <div
          data-manifesto-card
          className="pointer-events-auto absolute left-1/2 top-1/2 w-[min(34vw,260px)] min-w-[180px] select-none rounded-sm border border-black/30 bg-[#f6f1e8] p-4 shadow-[0_14px_28px_rgba(0,0,0,0.14)] will-change-transform touch-none"
        >
          <p className="font-['ConfusionSansCustom',sans-serif] text-[0.7rem] uppercase tracking-[0.08em] text-black/70">
            Attempt 01
          </p>
          <p className="mt-2 text-[clamp(0.9rem,0.65vw+0.7rem,1.05rem)] leading-[1.2]">
            Build a single principle and ignore everything else.
          </p>
        </div>

        <div
          data-manifesto-card
          className="pointer-events-auto absolute left-1/2 top-1/2 w-[min(34vw,260px)] min-w-[180px] select-none rounded-sm border border-black/30 bg-[#efe8dc] p-4 shadow-[0_14px_28px_rgba(0,0,0,0.14)] will-change-transform touch-none"
        >
          <p className="font-['ConfusionSansCustom',sans-serif] text-[0.7rem] uppercase tracking-[0.08em] text-black/70">
            Attempt 02
          </p>
          <p className="mt-2 text-[clamp(0.9rem,0.65vw+0.7rem,1.05rem)] leading-[1.2]">
            Draft a map, then redraw it every morning.
          </p>
        </div>

        <div
          data-manifesto-card
          className="pointer-events-auto absolute left-1/2 top-1/2 w-[min(34vw,260px)] min-w-[180px] select-none rounded-sm border border-black/30 bg-[#f3ebde] p-4 shadow-[0_14px_28px_rgba(0,0,0,0.14)] will-change-transform touch-none"
        >
          <p className="font-['ConfusionSansCustom',sans-serif] text-[0.7rem] uppercase tracking-[0.08em] text-black/70">
            Attempt 03
          </p>
          <p className="mt-2 text-[clamp(0.9rem,0.65vw+0.7rem,1.05rem)] leading-[1.2]">
            Keep contradiction visible and keep moving anyway.
          </p>
        </div>
      </section>
    </main>
  );
}
