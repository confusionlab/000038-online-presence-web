"use client";

import {Children, createContext, useContext} from "react";
import type {CSSProperties, ReactNode} from "react";

type ApothecaryDirection = "row" | "col";
type ApothecarySize = number | `${number}px` | `${number}%` | "flex" | `flex-${number}`;
type ApothecaryLineVisibility = {
  top?: boolean;
  right?: boolean;
  bottom?: boolean;
  left?: boolean;
};

type ApothecarySlotProps = {
  direction: ApothecaryDirection;
  width?: ApothecarySize;
  height?: ApothecarySize;
  lineVisibility?: ApothecaryLineVisibility;
  disableAutoCollapse?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

type ApothecaryParentContext = {
  direction: ApothecaryDirection;
  index: number;
};

const ParentContext = createContext<ApothecaryParentContext | null>(null);

const applySizeValue = (style: CSSProperties, dimension: "width" | "height", value?: ApothecarySize) => {
  if (value === undefined) return;

  if (typeof value === "number") {
    style[dimension] = `${value}px`;
    return;
  }

  if (value === "flex" || value.startsWith("flex-")) {
    const growValue = value === "flex" ? 1 : Number(value.slice(5));
    style.flexGrow = Number.isFinite(growValue) ? growValue : 1;
    style.flexBasis = 0;
    style.minWidth = 0;
    style.minHeight = 0;
    return;
  }

  style[dimension] = value;
};

export function ApothecarySlot({
  direction,
  width,
  height,
  lineVisibility,
  disableAutoCollapse = false,
  className,
  style,
  children,
}: ApothecarySlotProps) {
  const parent = useContext(ParentContext);
  const slotStyle: CSSProperties = {
    position: "relative",
    display: "flex",
    flexDirection: direction === "row" ? "row" : "column",
    minWidth: 0,
    ...style,
  };

  applySizeValue(slotStyle, "width", width);
  applySizeValue(slotStyle, "height", height);

  const lines = {
    top: false,
    right: false,
    bottom: false,
    left: false,
  };

  // New default: draw only shared dividers between siblings, not outer edges.
  if (!disableAutoCollapse && parent) {
    if (direction === "col" && parent.direction === "row" && parent.index > 0) {
      lines.left = true;
    }
    if (direction === "row" && parent.direction === "col" && parent.index > 0) {
      lines.top = true;
    }
  }

  // Optional legacy behavior when auto-collapse is disabled.
  if (disableAutoCollapse) {
    lines.top = direction === "row";
    lines.bottom = direction === "row";
    lines.left = direction === "col";
    lines.right = direction === "col";
  }

  if (lineVisibility) {
    if (lineVisibility.top !== undefined) lines.top = lineVisibility.top;
    if (lineVisibility.right !== undefined) lines.right = lineVisibility.right;
    if (lineVisibility.bottom !== undefined) lines.bottom = lineVisibility.bottom;
    if (lineVisibility.left !== undefined) lines.left = lineVisibility.left;
  }

  const childArray = Children.toArray(children);

  return (
    <div className={className} style={slotStyle}>
      {lines.top ? (
        <span
          className="ui-line-h pointer-events-none absolute inset-x-0 top-0 z-20 h-[2.5px]"
          data-line-draw="horizontal"
          data-line-anchor="start"
          aria-hidden="true"
        />
      ) : null}
      {lines.bottom ? (
        <span
          className="ui-line-h pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2.5px]"
          data-line-draw="horizontal"
          data-line-anchor="start"
          aria-hidden="true"
        />
      ) : null}
      {lines.left ? (
        <span
          className="ui-line-v pointer-events-none absolute inset-y-0 left-0 z-20 w-[2.5px]"
          data-line-draw="vertical"
          data-line-anchor="start"
          aria-hidden="true"
        />
      ) : null}
      {lines.right ? (
        <span
          className="ui-line-v pointer-events-none absolute inset-y-0 right-0 z-20 w-[2.5px]"
          data-line-draw="vertical"
          data-line-anchor="start"
          aria-hidden="true"
        />
      ) : null}
      {childArray.map((child, index) => (
        <ParentContext.Provider key={index} value={{direction, index}}>
          {child}
        </ParentContext.Provider>
      ))}
    </div>
  );
}

export type {ApothecaryDirection, ApothecaryLineVisibility, ApothecarySize, ApothecarySlotProps};
