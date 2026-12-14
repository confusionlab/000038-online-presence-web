import {Inter} from "next/font/google";
import type {ReactNode} from "react";

const inter = Inter({subsets: ["latin"], weight: ["500", "800"]});

type ApothecaryTaggedTextProps = {
  tag: ReactNode;
  body: ReactNode;
  tagOverlay?: ReactNode;
  className?: string;
  tagClassName?: string;
  tagOverlayClassName?: string;
  bodyClassName?: string;
};

export function ApothecaryTaggedText({
  tag,
  body,
  tagOverlay,
  className,
  tagClassName,
  tagOverlayClassName,
  bodyClassName,
}: ApothecaryTaggedTextProps) {
  return (
    <div className={`px-5 py-4${className ? ` ${className}` : ""}`}>
      <div className="relative">
        <p
          className={`${inter.className} mb-1.5 text-[0.72rem] leading-none font-[800] uppercase tracking-[0.08em]${
            tagClassName ? ` ${tagClassName}` : ""
          }`}
        >
          {tag}
        </p>
        {tagOverlay ? (
          <p
            className={`${inter.className} pointer-events-none absolute inset-0 mb-1.5 text-[0.72rem] leading-none font-[800] uppercase tracking-[0.08em]${
              tagOverlayClassName ? ` ${tagOverlayClassName}` : ""
            }`}
            aria-hidden="true"
          >
            {tagOverlay}
          </p>
        ) : null}
      </div>
      <div
        className={`text-[clamp(1.125rem,2vw,2.45rem)] leading-[1.18] tracking-[0.015em] whitespace-pre-line [font-family:'TypewriterCustom',var(--font-space-mono),monospace]${
          bodyClassName ? ` ${bodyClassName}` : ""
        }`}
        style={{fontFamily: "TypewriterCustom, var(--font-space-mono), monospace"}}
      >
        {body}
      </div>
    </div>
  );
}

export type {ApothecaryTaggedTextProps};
