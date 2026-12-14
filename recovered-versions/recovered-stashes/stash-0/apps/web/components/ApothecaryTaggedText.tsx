import {Inter} from "next/font/google";
import type {ReactNode} from "react";

const inter = Inter({subsets: ["latin"], weight: ["500", "800"]});

type ApothecaryTaggedTextProps = {
  tag: ReactNode;
  body: ReactNode;
  className?: string;
  tagClassName?: string;
  bodyClassName?: string;
  size?: 'default' | 'compact';
};

export function ApothecaryTaggedText({
  tag,
  body,
  className,
  tagClassName,
  bodyClassName,
  size = 'default',
}: ApothecaryTaggedTextProps) {
  const isCompact = size === 'compact';
  const tagSizeClass = isCompact ? 'text-[0.625rem]' : 'text-[0.72rem]';
  const bodySizeClass = isCompact
    ? 'text-[0.95rem] min-[1180px]:text-[1.25rem] min-[1500px]:text-[1.6rem] min-[1800px]:text-[1.82rem]'
    : 'text-[1.12rem] min-[1180px]:text-[1.55rem] min-[1500px]:text-[2rem] min-[1800px]:text-[2.45rem]';

  return (
    <div className={`min-w-0 px-5 py-4${className ? ` ${className}` : ""}`}>
      <p
        className={`${inter.className} mb-1.5 ${tagSizeClass} leading-none font-[800] uppercase tracking-[0.08em]${
          tagClassName ? ` ${tagClassName}` : ""
        }`}
      >
        {tag}
      </p>
      <div
        className={`${bodySizeClass} break-words leading-[1.18] tracking-[0.015em] whitespace-pre-line [font-family:'TypewriterCustom',var(--font-space-mono),monospace]${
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
