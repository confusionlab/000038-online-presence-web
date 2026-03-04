'use client';
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from 'react';

import Link from 'next/link';

type ExperimentListItem = {
  _id: string;
  slug: string;
  name: string;
  date: string;
  tag: string;
  imageUrl: string | null;
};

type ExperimentsRowsProps = {
  items: ExperimentListItem[];
};

export function ExperimentsRows({ items }: ExperimentsRowsProps) {
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const preloaders = items
      .map((item) => item.imageUrl)
      .filter((url): url is string => typeof url === 'string' && url.length > 0)
      .map((url) => {
        const img = new window.Image();
        img.decoding = 'async';
        img.src = url;
        return img;
      });

    return () => {
      for (const img of preloaders) {
        img.src = '';
      }
    };
  }, [items]);

  const hoveredImageUrl = useMemo(() => {
    if (!hoveredId) return null;
    return items.find((item) => item._id === hoveredId)?.imageUrl ?? null;
  }, [hoveredId, items]);

  return (
    <div
      onMouseMove={(event) => {
        setCursor({ x: event.clientX, y: event.clientY });
      }}
      onMouseLeave={() => {
        setHoveredId(null);
      }}
    >
      {items.map((experiment) => (
        <Link
          key={experiment._id}
          href={`/experiments/${experiment.slug}`}
          className="block"
          onMouseEnter={() => {
            setHoveredId(experiment._id);
          }}
          onFocus={() => {
            setHoveredId(experiment._id);
          }}
          onBlur={() => {
            setHoveredId(null);
          }}
        >
          <div className="grid grid-cols-[0.75fr_4.55fr_2.85fr] gap-[var(--table-gap)] px-[var(--table-pad-x)] py-[0.6rem]">
            <p>{experiment.date}</p>
            <p className="truncate">{experiment.name}</p>
            <p className="truncate">{experiment.tag}</p>
          </div>
          <div className="mx-[calc(var(--table-pad-x)-25px)] h-[2px] ui-line-h" />
        </Link>
      ))}

      <div
        className={`pointer-events-none fixed left-0 top-0 z-50 ${hoveredImageUrl ? 'opacity-100' : 'opacity-0'}`}
        style={{
          transform: `translate3d(${cursor.x}px, ${cursor.y + 14}px, 0)`,
          transition: 'opacity 150ms ease',
        }}
      >
        {hoveredImageUrl && (
          <div className="relative h-[200px] w-[140px] overflow-visible rounded-[1px]">
            <div className="pointer-events-none absolute inset-[10px] z-0 rounded-[2px] shadow-[0_10px_22px_rgba(0,0,0,0.34)]" />
            <img
              src={hoveredImageUrl}
              alt=""
              aria-hidden="true"
              className="relative z-10 h-full w-full object-cover"
            />
          </div>
        )}
      </div>
    </div>
  );
}
