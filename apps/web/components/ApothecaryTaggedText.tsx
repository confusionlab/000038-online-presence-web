import {Inter} from "next/font/google";
import type {ReactNode} from "react";

const inter = Inter({subsets: ["latin"], weight: ["500", "600"]});

type ApothecaryTaggedTextProps = {
  tag: string;
  body: ReactNode;
  className?: string;
  tagClassName?: string;
  bodyClassName?: string;
};

export function ApothecaryTaggedText({
  tag,
  body,
  className,
  tagClassName,
  bodyClassName,
}: ApothecaryTaggedTextProps) {
  return (
    <div className={`px-6 py-5${className ? ` ${className}` : ""}`}>
      <p
        className={`${inter.className} mb-3 text-[0.72rem] leading-none font-semibold uppercase tracking-[0.08em]${
          tagClassName ? ` ${tagClassName}` : ""
        }`}
      >
        {tag}
      </p>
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
