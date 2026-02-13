import { Inter } from 'next/font/google';

import { Footer } from '@/components/Footer';
import { sanityFetch } from '@/sanity/live';

import { ExperimentsHero } from './ExperimentsHero';
import { ExperimentsRows } from './ExperimentsRows';

const inter = Inter({
  subsets: ['latin'],
  weight: ['600', '700'],
});

const MOCK_EXPERIMENT_IMAGES = [
  '/images/mock/mirror-theseus-paradox-making-of-00009.webp',
  '/images/mock/pastel-slough-making-of-00029.webp',
  '/images/mock/pastel-slough-making-of-00012.webp',
  '/images/mock/pastel-slough-making-of-00004.webp',
  '/images/mock/unspoken-wave-making-of-00016.webp',
  '/images/mock/unspoken-wave-making-of-00020.webp',
  '/images/mock/pastel-slough-making-of-00003.webp',
  '/images/mock/pastel-slough-making-of-00002.webp',
  '/images/mock/unspoken-wave-making-of-00002.webp',
  '/images/mock/mirror-theseus-paradox-making-of-00001.webp',
  '/images/mock/unspoken-wave-making-of-00038.webp',
  '/images/mock/pastel-slough-making-of-00001.webp',
  '/images/mock/unspoken-wave-making-of-00003.webp',
  '/images/mock/mirror-theseus-paradox-making-of-00006.webp',
];

const EXPERIMENTS_QUERY = `*[
  _type == "experiment"
  && defined(name)
  && defined(date)
]|order(date desc){
  _id,
  slug,
  name,
  date,
  "tagTitles": tags[]->title,
  tag,
  "imageUrl": select(
    image.asset->mimeType match "image/*" => image.asset->url,
    null
  )
}`;

type RawExperiment = {
  _id: string;
  slug?: { current?: string } | null;
  name?: string | null;
  date?: string | null;
  tagTitles?: string[] | null;
  tag?: string | null;
  imageUrl?: string | null;
};

const normalizeTags = (tagTitles: unknown, legacyTag: unknown) => {
  if (Array.isArray(tagTitles)) {
    const values = tagTitles
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.trim())
      .filter((value) => value.length > 0);

    if (values.length > 0) return values.join(', ');
  }

  if (typeof legacyTag === 'string') {
    const trimmed = legacyTag.trim();
    if (trimmed.length > 0) return trimmed;
  }

  return '-';
};

const formatDate = (dateValue: string) => {
  const parts = dateValue.split('-');
  if (parts.length !== 3) return dateValue;

  const [year, month, day] = parts;
  if (!year || !month || !day) return dateValue;

  return `${year.slice(-2)}.${month}.${day}`;
};

const pickStableMockImage = (seed: string) => {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }

  return MOCK_EXPERIMENT_IMAGES[hash % MOCK_EXPERIMENT_IMAGES.length] ?? null;
};

const optimizeSanityAssetImageUrl = (rawUrl?: string | null) => {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.set("auto", "format");
    parsed.searchParams.set("fit", "max");
    parsed.searchParams.set("w", "960");
    parsed.searchParams.set("q", "75");
    return parsed.toString();
  } catch {
    return rawUrl;
  }
};

export default async function ExperimentsPage() {
  const { data } = await sanityFetch({
    query: EXPERIMENTS_QUERY,
  });
  const experiments = data as RawExperiment[];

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
        tag: normalizeTags(experiment.tagTitles, experiment.tag),
        imageUrl: optimizeSanityAssetImageUrl(experiment.imageUrl?.trim()) || pickStableMockImage(experiment._id),
      },
    ];
  });

  return (
    <>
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

                <ExperimentsRows items={listItems} />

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
      <Footer />
    </>
  );
}
