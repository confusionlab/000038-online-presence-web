'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMemo, useState, type MouseEvent } from 'react';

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

type CursorPosition = {
  x: number;
  y: number;
};

export function ExperimentsRows({ items }: ExperimentsRowsProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<CursorPosition | null>(null);

  const hoveredExperiment = useMemo(
    () => items.find((item) => item._id === hoveredId) ?? null,
    [hoveredId, items],
  );

  const handleMouseMove = (event: MouseEvent<HTMLAnchorElement>) => {
    setCursor({
      x: event.clientX,
      y: event.clientY,
    });
  };

  return (
    <>
      {items.map((experiment) => (
        <Link
          key={experiment._id}
          href={`/experiments/${experiment.slug}`}
          className="block"
          onMouseEnter={() => setHoveredId(experiment._id)}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => {
            setHoveredId((current) => (current === experiment._id ? null : current));
            setCursor(null);
          }}
        >
          <div className="grid grid-cols-[0.75fr_4.55fr_2.85fr] gap-8 px-16 py-[0.6rem]">
            <p>{experiment.date}</p>
            <p className="truncate">{experiment.name}</p>
            <p className="truncate">{experiment.tag}</p>
          </div>
          <div className="mx-[calc(4rem-25px)] h-[2px] ui-line-h" />
        </Link>
      ))}

      {hoveredExperiment?.imageUrl && cursor && (
        <div
          className="pointer-events-none fixed left-0 top-0 z-50 h-48 w-72 overflow-hidden border border-[#141414]/25 bg-[#f6f5ef]"
          style={{
            transform: `translate3d(${cursor.x}px, ${cursor.y + 25}px, 0)`,
          }}
          aria-hidden="true"
        >
          <Image
            src={hoveredExperiment.imageUrl}
            alt=""
            fill
            sizes="288px"
            className="object-cover"
            priority
          />
        </div>
      )}
    </>
  );
}
