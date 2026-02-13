"use client";

import {useEffect, useRef, useState} from "react";

import {Line} from "./Line";
import {TaggedBody} from "./TaggedBody";

type SectionInfoProps = {
  heading: string;
  tag?: string;
  body: string;
  className?: string;
};

export function SectionInfo({heading, tag, body, className}: SectionInfoProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [fittedFontSize, setFittedFontSize] = useState<number | null>(null);

  useEffect(() => {
    const headingEl = headingRef.current;
    if (!headingEl) return;

    const trimmedHeading = heading.trim();
    const isSingleWord = trimmedHeading.length > 0 && !/\s/.test(trimmedHeading);

    const fitToWidth = () => {
      const el = headingRef.current;
      if (!el) return;

      if (!isSingleWord) {
        setFittedFontSize(null);
        return;
      }

      // Measure using the default responsive size before applying a fitted override.
      el.style.fontSize = "";
      const baseFontSize = Number.parseFloat(window.getComputedStyle(el).fontSize);
      const availableWidth = el.clientWidth;
      const contentWidth = el.scrollWidth;

      if (!Number.isFinite(baseFontSize) || baseFontSize <= 0 || availableWidth <= 0 || contentWidth <= 0) {
        setFittedFontSize(null);
        return;
      }

      if (contentWidth <= availableWidth) {
        setFittedFontSize(null);
        return;
      }

      const ratio = availableWidth / contentWidth;
      const nextFontSize = Math.max(14, Math.floor(baseFontSize * ratio * 100) / 100);
      setFittedFontSize(nextFontSize);
    };

    fitToWidth();

    const resizeObserver = new ResizeObserver(() => fitToWidth());
    resizeObserver.observe(headingEl);
    if (headingEl.parentElement) resizeObserver.observe(headingEl.parentElement);

    window.addEventListener("resize", fitToWidth);
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", fitToWidth);
    };
  }, [heading]);

  return (
    <section className={`flex flex-col max-w-[400px] min-w-[400px] text-[#2f3334]${className ? ` ${className}` : ''}`}>
      <Line rectangle className="mb-4" />

      <div className="px-4 pb-4">
        <h2
          ref={headingRef}
          className="m-0 whitespace-pre-line text-[64px] leading-[0.88] tracking-[-0.025em] font-medium [font-family:var(--font-confusion-sans)]"
          style={fittedFontSize ? {fontSize: `${fittedFontSize}px`} : undefined}
        >
          {heading}
        </h2>
      </div>

      <Line className="mb-4" />

      <TaggedBody tag={tag} body={body} className="grow px-4 pb-4 max-[560px]:px-0 max-[560px]:pb-3.5" />

      <Line className="mt-auto" />
    </section>
  );
}

export type {SectionInfoProps};
