"use client";

import Link from "next/link";
import gsap from "gsap";
import { useEffect, useRef } from "react";

type ProjectItemProps = {
  href: string;
  leftText: string;
  rightText: string;
  className?: string;
  isDimmed?: boolean;
  onHoverChange?: (hovered: boolean) => void;
};

export function ProjectItem({
  href,
  leftText,
  rightText,
  className,
  isDimmed = false,
  onHoverChange,
}: ProjectItemProps) {
  const rowRef = useRef<HTMLAnchorElement>(null);
  const leftTextRef = useRef<HTMLParagraphElement>(null);
  const rightTextRef = useRef<HTMLParagraphElement>(null);
  const crossRef = useRef<HTMLSpanElement>(null);
  const line1Ref = useRef<HTMLSpanElement>(null);
  const line2Ref = useRef<HTMLSpanElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const expandedWidthRef = useRef(20);
  const isHoveredRef = useRef(false);

  useEffect(() => {
    const row = rowRef.current;
    const left = leftTextRef.current;
    const right = rightTextRef.current;
    const cross = crossRef.current;
    const line1 = line1Ref.current;
    const line2 = line2Ref.current;
    if (!row || !left || !right || !cross || !line1 || !line2) return;

    const measureExpandedWidth = () => {
      const styles = getComputedStyle(row);
      const gap = Number.parseFloat(styles.columnGap || styles.gap || "0") || 0;
      const rowWidth = row.clientWidth;
      const leftWidth = left.offsetWidth;
      const rightWidth = right.offsetWidth;
      const measured = Math.max(20, rowWidth - leftWidth - rightWidth - gap * 2);
      expandedWidthRef.current = measured;

      if (!isHoveredRef.current) {
        gsap.set([cross, line1], { width: measured });
      }
    };

    measureExpandedWidth();

    gsap.set([line1, line2], { transformOrigin: "50% 50%" });

    const tl = gsap.timeline({ paused: true });
    tl.to(cross, { width: 20, duration: 0.5, ease: "power2.inOut" }, 0)
      .to(line1, { width: 20, duration: 0.5, ease: "power2.inOut" }, 0)
      .to(line1, { rotate: 45, duration: 0.4, ease: "power2.inOut" }, 0.3)
      .to(line2, { rotate: -45, duration: 0.4, ease: "power2.inOut" }, 0.3);

    timelineRef.current = tl;

    const observer = new ResizeObserver(() => {
      measureExpandedWidth();
    });
    observer.observe(row);
    observer.observe(left);
    observer.observe(right);

    return () => {
      observer.disconnect();
      tl.kill();
      timelineRef.current = null;
    };
  }, []);

  const handleMouseEnter = () => {
    isHoveredRef.current = true;
    timelineRef.current?.play();
    onHoverChange?.(true);
  };

  const handleMouseLeave = () => {
    isHoveredRef.current = false;
    timelineRef.current?.reverse();
    onHoverChange?.(false);
  };

  return (
    <li
      data-project-item
      className={[
        "w-full transition-opacity duration-500 ease-in-out",
        isDimmed ? "opacity-40" : "opacity-100",
        className ?? "",
      ].join(" ")}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Link
        ref={rowRef}
        href={href}
        className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-[6px] py-[0.62rem] min-[1280px]:gap-2 min-[1280px]:py-3 max-[640px]:gap-1"
        aria-label={`${leftText} ${rightText}`}
      >
        <p
          ref={leftTextRef}
          className="m-0 justify-self-end whitespace-nowrap text-[17px] leading-[0.92] tracking-[-0.015em] text-foreground [font-family:var(--font-confusion-sans)] min-[1400px]:text-[20px]"
        >
          {leftText}
        </p>
        <span ref={crossRef} className="relative h-5 min-w-[20px] w-[20px] overflow-visible">
          <span
            ref={line1Ref}
            className="absolute inset-y-0 left-0 right-0 m-auto block h-[1.5px] w-[20px] bg-foreground"
          />
          <span
            ref={line2Ref}
            className="absolute inset-0 m-auto block h-[1.5px] w-[20px] bg-foreground"
          />
        </span>
        <p
          ref={rightTextRef}
          className="m-0 justify-self-start whitespace-nowrap text-right text-[17px] leading-[0.92] tracking-[-0.015em] text-foreground [font-family:var(--font-confusion-sans)] min-[1400px]:text-[20px]"
        >
          {rightText}
        </p>
      </Link>
    </li>
  );
}
