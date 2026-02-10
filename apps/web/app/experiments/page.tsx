import { Inter } from 'next/font/google';
import Link from 'next/link';

import { client } from '@/sanity/client';

import { ExperimentsHero } from './ExperimentsHero';

const inter = Inter({
  subsets: ['latin'],
  weight: ['600', '700'],
});

const EXPERIMENTS_QUERY = `*[
  _type == "experiment"
  && defined(name)
  && defined(date)
]|order(date desc){
  _id,
  slug,
  name,
  date,
  tag
}`;

const options = { next: { revalidate: 30 } };

type RawExperiment = {
  _id: string;
  slug?: { current?: string } | null;
  name?: string | null;
  date?: string | null;
  tag?: string | null;
};

const formatDate = (dateValue: string) => {
  const parts = dateValue.split('-');
  if (parts.length !== 3) return dateValue;

  const [year, month, day] = parts;
  if (!year || !month || !day) return dateValue;

  return `${year.slice(-2)}.${month}.${day}`;
};

export default async function ExperimentsPage() {
  const experiments = await client.fetch<RawExperiment[]>(EXPERIMENTS_QUERY, {}, options);

  const listItems = experiments.flatMap((experiment) => {
    const slug = experiment.slug?.current?.trim();
    const name = experiment.name?.trim();
    const date = experiment.date?.trim();
    if (!slug || !name || !date) return [];

    return [
      {
        _id: experiment._id,
        slug,
        name,
        date: formatDate(date),
        tag: experiment.tag?.trim() || '-',
      },
    ];
  });

  return (
    <main className="bg-[#f6f5ef] bg-[url('/images/ui/paper-texture-seamless.jpeg')] bg-[size:680px_680px] bg-repeat pb-16">
      <ExperimentsHero />

      <section className="w-full px-4 pt-8">
        <div className="mx-auto max-w-[1440px] overflow-x-auto">
          <div className="relative min-w-[980px]">
            <div className="pointer-events-none absolute left-[calc(4rem-25px)] right-[calc(4rem-25px)] top-0 h-[2px] ui-line-h" />
            <div className="pointer-events-none absolute left-[calc(4rem-25px)] right-[calc(4rem-25px)] top-[6px] h-[2px] ui-line-h" />
            <div className="pointer-events-none absolute inset-y-0 left-[calc(4rem+(100%-12rem)*0.09202454)] w-[2px] ui-line-v" />
            <div className="pointer-events-none absolute inset-y-0 left-[calc(4rem+(100%-12rem)*0.09202454+0.5%)] w-[2px] ui-line-v" />
            <div className="pointer-events-none absolute inset-y-0 left-[calc(6rem+(100%-12rem)*0.66030675)] w-[2px] ui-line-v" />

            <div className="pt-2 [font-family:'TypewriterCustom',monospace] text-[clamp(14px,1.6vw,35px)] leading-[1.15] text-[#141414]">
              <div
                className={`grid grid-cols-[0.75fr_4.55fr_2.85fr] gap-8 px-16 py-3 text-[clamp(13.5px,1.08vw,26.1px)] font-bold uppercase tracking-[0.04em] ${inter.className}`}
              >
                <p>DATE</p>
                <p>NAME</p>
                <p>TAG</p>
              </div>

              <div className="mx-[calc(4rem-25px)] h-[2px] ui-line-h" />

              {listItems.map((experiment) => (
                <div key={experiment._id}>
                  <Link
                    href={`/experiments/${experiment.slug}`}
                    className="block transition-opacity duration-150 hover:opacity-70 focus-visible:opacity-70"
                  >
                    <div className="grid grid-cols-[0.75fr_4.55fr_2.85fr] gap-8 px-16 py-[0.6rem]">
                      <p>{experiment.date}</p>
                      <p className="truncate">{experiment.name}</p>
                      <p className="truncate">{experiment.tag}</p>
                    </div>
                  </Link>
                  <div className="mx-[calc(4rem-25px)] h-[2px] ui-line-h" />
                </div>
              ))}

              {listItems.length === 0 && (
                <div>
                  <div className="grid grid-cols-[0.75fr_4.55fr_2.85fr] gap-8 px-16 py-[0.6rem]">
                    <p>-</p>
                    <p>No experiments found.</p>
                    <p>-</p>
                  </div>
                  <div className="mx-[calc(4rem-25px)] h-[2px] ui-line-h" />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
