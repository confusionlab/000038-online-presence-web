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
      const spread = [
        { x: -128, y: 59, rotation: -4.6 },
        { x: 18, y: -114, rotation: 1.8 },
        { x: 188, y: 82, rotation: 5.3 },
      ];

      const getSpreadScale = () =>
        typeof window === "undefined"
          ? 1
          : window.innerWidth < 768
            ? 0.62
            : window.innerWidth < 1024
              ? 0.82
              : 1;

      const getPeekY = () => {
        if (typeof window === "undefined") return 280;
        return window.innerHeight * (window.innerWidth < 768 ? 0.42 : 0.5);
      };
      const getHiddenY = () => getPeekY() + (typeof window === "undefined" ? 180 : window.innerHeight * 0.3);

      gsap.set(wordTargets, { autoAlpha: 0, y: 10 });
      if (crossLine) {
        gsap.set(crossLine, { scaleX: 0, transformOrigin: "left center" });
      }

      gsap.set(cardsLayer, { autoAlpha: 1 });
      gsap.set(cardTargets, {
        xPercent: -50,
        yPercent: -50,
        x: 0,
        y: getHiddenY(),
        scale: 0.96,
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
        timeline.to(crossLine, { scaleX: 1, duration: 0.42, ease: "power2.inOut" }, ">-=0.2");
      }

      const handlePeekIn = () => {
        if (revealedRef.current) return;
        const spreadScale = getSpreadScale();
        const peekY = getPeekY();

        gsap.to(cardTargets, {
          x: (index) => (spread[index]?.x ?? 0) * spreadScale * 0.55,
          y: (index) => peekY + (spread[index]?.y ?? 0) * 0.06,
          rotation: (index) => (spread[index]?.rotation ?? 0) * 1.05,
          scale: 0.98,
          duration: 0.42,
          stagger: 0.03,
          ease: "power3.out",
          overwrite: true,
        });
      };

      const handlePeekOut = () => {
        if (revealedRef.current) return;
        const hiddenY = getHiddenY();

        gsap.to(cardTargets, {
          x: 0,
          y: hiddenY,
          rotation: 0,
          scale: 0.96,
          duration: 0.28,
          stagger: 0.02,
          ease: "power2.in",
          overwrite: true,
        });
      };

      const handleReveal = () => {
        if (revealedRef.current) return;
        revealedRef.current = true;

        const spreadScale = getSpreadScale();

        const revealTimeline = gsap.timeline({ defaults: { ease: "power2.out" } });

        if (introText) {
          revealTimeline.to(introText, {
            autoAlpha: 0,
            duration: 0.45,
            pointerEvents: "none",
          });
        }

        revealTimeline.to(
          cardTargets,
          {
            x: (index) => spread[index]?.x * spreadScale,
            y: (index) => spread[index]?.y * spreadScale,
            rotation: (index) => spread[index]?.rotation,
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
          },
          introText ? "<" : 0,
        );
      };

      hereButton?.addEventListener("click", handleReveal);
      hereButton?.addEventListener("mouseenter", handlePeekIn);
      hereButton?.addEventListener("mouseleave", handlePeekOut);
      hereButton?.addEventListener("focus", handlePeekIn);
      hereButton?.addEventListener("blur", handlePeekOut);

      return () => {
        hereButton?.removeEventListener("click", handleReveal);
        hereButton?.removeEventListener("mouseenter", handlePeekIn);
        hereButton?.removeEventListener("mouseleave", handlePeekOut);
        hereButton?.removeEventListener("focus", handlePeekIn);
        hereButton?.removeEventListener("blur", handlePeekOut);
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
            className="inline-block cursor-pointer appearance-none border-0 bg-transparent p-0 align-baseline font-inherit text-inherit underline decoration-[1.5px] underline-offset-[2px] hover:opacity-70"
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
        className="pointer-events-none absolute inset-0 z-10"
      >
        <div
          data-manifesto-card
          className="pointer-events-auto absolute left-1/2 top-1/2 w-[min(52vw,360px)] min-w-[220px] max-w-[360px] select-none bg-[#f3c8be] p-[clamp(0.9rem,1.8vw,1.35rem)] shadow-[0_7px_16px_rgba(0,0,0,0.12)] will-change-transform touch-none"
        >
          <p className="[font-family:'TypewriterCustom','Courier_New',monospace] text-[0.63rem] tracking-[0.045em] text-black/75">
            CFL-manifesto #01
          </p>
          <p className="mt-[clamp(0.5rem,0.9vw,0.75rem)] [font-family:'TypewriterCustom','Courier_New',monospace] text-[clamp(0.82rem,0.62vw+0.62rem,1.12rem)] leading-[1.18] tracking-[0.006em] text-black/90">
            <span className="block font-semibold">Methodical confusion.</span>
            <span className="mt-2 block">
              Confusion + Lab is a paradox. Disciplined chaos. Precise unknown. Engineered serendipity.
              Creativity cannot be manufactured, nor is it a roll of the dice. We innovate by rigorously
              prototyping our confusion.
            </span>
          </p>
        </div>

        <div
          data-manifesto-card
          className="pointer-events-auto absolute left-1/2 top-1/2 w-[min(52vw,360px)] min-w-[220px] max-w-[360px] select-none bg-[#f2de86] p-[clamp(0.9rem,1.8vw,1.35rem)] shadow-[0_7px_16px_rgba(0,0,0,0.12)] will-change-transform touch-none"
        >
          <p className="[font-family:'TypewriterCustom','Courier_New',monospace] text-[0.63rem] tracking-[0.045em] text-black/75">
            CFL-manifesto #02
          </p>
          <p className="mt-[clamp(0.5rem,0.9vw,0.75rem)] [font-family:'TypewriterCustom','Courier_New',monospace] text-[clamp(0.82rem,0.62vw+0.62rem,1.12rem)] leading-[1.18] tracking-[0.006em] text-black/90">
            <span className="block font-semibold">Interdisciplinary fusion.</span>
            <span className="mt-2 block">
              We fuse what the status quo deems incompatible. In that collision, we find uncanny
              opportunities. We collaborate with poets and engineers, executives and pirates.
            </span>
          </p>
        </div>

        <div
          data-manifesto-card
          className="pointer-events-auto absolute left-1/2 top-1/2 w-[min(52vw,360px)] min-w-[220px] max-w-[360px] select-none bg-[#f1a648] p-[clamp(0.9rem,1.8vw,1.35rem)] shadow-[0_7px_16px_rgba(0,0,0,0.12)] will-change-transform touch-none"
        >
          <p className="[font-family:'TypewriterCustom','Courier_New',monospace] text-[0.63rem] tracking-[0.045em] text-black/75">
            CFL-manifesto #03
          </p>
          <p className="mt-[clamp(0.5rem,0.9vw,0.75rem)] [font-family:'TypewriterCustom','Courier_New',monospace] text-[clamp(0.82rem,0.62vw+0.62rem,1.12rem)] leading-[1.18] tracking-[0.006em] text-black/90">
            <span className="block font-semibold">Emotional technology.</span>
            <span className="mt-2 block">
              We make technology like a homemade apple pie. We craft each interaction as a love letter.
              We embody it with such palpable humanity you&apos;d want to dance with it.
            </span>
          </p>
        </div>
      </section>
    </main>
  );
}
