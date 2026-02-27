'use client';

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
  return (
    <>
      {items.map((experiment) => (
        <Link
          key={experiment._id}
          href={`/experiments/${experiment.slug}`}
          className="block"
        >
          <div className="grid grid-cols-[0.75fr_4.55fr_2.85fr] gap-[var(--table-gap)] px-[var(--table-pad-x)] py-[0.6rem]">
            <p>{experiment.date}</p>
            <p className="truncate">{experiment.name}</p>
            <p className="truncate">{experiment.tag}</p>
          </div>
          <div className="mx-[calc(var(--table-pad-x)-25px)] h-[2px] ui-line-h" />
        </Link>
      ))}
    </>
  );
}
