import { notFound } from 'next/navigation';
import { PortableText, type PortableTextBlock } from 'next-sanity';

import { Footer } from '@/components/Footer';
import { portableTextComponents } from '@/components/portableTextComponents';
import { sanityFetch } from '@/sanity/live';

import {
  ExperimentDetailViewport,
  type ExperimentDetailPanelItem,
} from './ExperimentDetailViewport';

const EXPERIMENTS_QUERY = `*[
  _type == "experiment"
  && defined(slug.current)
  && defined(name)
  && defined(date)
]|order(date desc){
  _id,
  slug,
  name,
  date,
  tags,
  tag,
  "imageUrl": select(
    image.asset->mimeType match "image/*" => image.asset->url,
    null
  ),
  attempt,
  lessons,
  lesson
}`;

const EXPERIMENT_BODY_QUERY = `*[
  _type == "experiment"
  && slug.current == $slug
][0]{
  body[]{
    ...,
    _type == "filmVideo" => {
      ...,
      video{
        ...,
        asset->{
          _id,
          status,
          playbackId,
          thumbTime,
          data{
            duration,
            aspect_ratio,
            static_renditions
          }
        }
      }
    },
    _type == "multimediaComponent" => {
      ...,
      items[]{
        ...,
        _type == "mediaVideo" => {
          ...,
          video{
            ...,
            asset->{
              _id,
              status,
              playbackId,
              thumbTime,
              data{
                duration,
                aspect_ratio,
                static_renditions
              }
            }
          }
        }
      }
    }
  }
}`;

type RawExperiment = {
  _id: string;
  slug?: { current?: string } | null;
  name?: string | null;
  date?: string | null;
  tags?: string[] | null;
  tag?: string | null;
  imageUrl?: string | null;
  attempt?: string | null;
  lessons?: string | null;
  lesson?: string | null;
};

type ExperimentListItem = {
  _id: string;
  slug: string;
  name: string;
  date: string;
  tag: string;
  imageUrl: string | null;
  attempt: string;
  lessons: string;
};

type ExperimentBodyData = {
  body?: PortableTextBlock[];
} | null;

const cleanText = (value?: string | null, fallback = '') => {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
};

const normalizeTags = (tags: unknown, legacyTag: unknown) => {
  if (Array.isArray(tags)) {
    const values = tags
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.trim())
      .filter((value) => value.length > 0);

    if (values.length > 0) return values.join(', ');
  }

  return cleanText(typeof legacyTag === 'string' ? legacyTag : null, '-');
};

const formatDate = (dateValue: string) => {
  const parts = dateValue.split('-');
  if (parts.length !== 3) return cleanText(dateValue, '-');

  const [year, month, day] = parts;
  if (!year || !month || !day) return cleanText(dateValue, '-');

  return `${year.slice(-2)}.${month}.${day}`;
};

const optimizeSanityAssetImageUrl = (rawUrl?: string | null) => {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.set('auto', 'format');
    parsed.searchParams.set('fit', 'max');
    parsed.searchParams.set('w', '64');
    parsed.searchParams.set('q', '10');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
};

const toViewModel = (item: ExperimentListItem, index: number): ExperimentDetailPanelItem => ({
  slug: item.slug,
  name: item.name,
  no: String(index + 1).padStart(5, '0'),
  date: formatDate(item.date),
  tag: item.tag,
  imageUrl: item.imageUrl,
  attempt: item.attempt,
  lessons: item.lessons,
});

const fetchExperimentBodyBySlug = async (slug: string) => {
  const { data } = await sanityFetch({
    query: EXPERIMENT_BODY_QUERY,
    params: { slug },
  });
  return (data as ExperimentBodyData)?.body;
};

const renderExperimentBodyContent = (name: string, body: PortableTextBlock[] | undefined) => {
  if (!Array.isArray(body) || body.length === 0) return null;

  return (
    <section className="flex flex-col gap-[clamp(1rem,1.8vw,1.8rem)] px-4 pb-8">
      <h1 className="mx-auto w-full max-w-[43rem] text-balance text-left text-[clamp(2.2rem,1.8vw+1.6rem,3.6rem)] leading-[1.05] tracking-[-0.01em] text-[#141413] [font-family:'EBGaramondCustom','EB_Garamond',serif]">
        {name}
      </h1>
      <PortableText value={body} components={portableTextComponents} />
    </section>
  );
};

export default async function ExperimentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { data } = await sanityFetch({
    query: EXPERIMENTS_QUERY,
  });
  const rawExperiments = data as RawExperiment[];

  const experiments = rawExperiments.flatMap((experiment) => {
    const nextSlug = cleanText(experiment.slug?.current);
    const nextName = cleanText(experiment.name);
    const nextDate = cleanText(experiment.date);

    if (!nextSlug || !nextName || !nextDate) {
      return [];
    }

    return [
      {
        _id: experiment._id,
        slug: nextSlug,
        name: nextName,
        date: nextDate,
        tag: normalizeTags(experiment.tags, experiment.tag),
        imageUrl: optimizeSanityAssetImageUrl(experiment.imageUrl?.trim()),
        attempt: cleanText(experiment.attempt, '-'),
        lessons: cleanText(experiment.lessons ?? experiment.lesson, '-'),
      },
    ];
  });

  if (experiments.length === 0) {
    notFound();
  }

  const currentIndex = experiments.findIndex((experiment) => experiment.slug === slug);

  if (currentIndex === -1) {
    notFound();
  }

  const previousIndex = (currentIndex - 1 + experiments.length) % experiments.length;
  const nextIndex = (currentIndex + 1) % experiments.length;
  const previousTwoIndex = (currentIndex - 2 + experiments.length * 2) % experiments.length;
  const nextTwoIndex = (currentIndex + 2) % experiments.length;

  const current = toViewModel(experiments[currentIndex]!, currentIndex);
  const previous2 = toViewModel(experiments[previousTwoIndex]!, previousTwoIndex);
  const prev = toViewModel(experiments[previousIndex]!, previousIndex);
  const next = toViewModel(experiments[nextIndex]!, nextIndex);
  const next2 = toViewModel(experiments[nextTwoIndex]!, nextTwoIndex);
  const [experimentBody, prevExperimentBody, nextExperimentBody] = await Promise.all([
    fetchExperimentBodyBySlug(slug),
    fetchExperimentBodyBySlug(prev.slug),
    fetchExperimentBodyBySlug(next.slug),
  ]);

  return (
    <>
      <ExperimentDetailViewport
        previous2={previous2}
        prev={prev}
        current={current}
        next={next}
        next2={next2}
        bodyContent={renderExperimentBodyContent(current.name, experimentBody)}
        prevBodyContent={renderExperimentBodyContent(prev.name, prevExperimentBody)}
        nextBodyContent={renderExperimentBodyContent(next.name, nextExperimentBody)}
      />
      <Footer />
    </>
  );
}
