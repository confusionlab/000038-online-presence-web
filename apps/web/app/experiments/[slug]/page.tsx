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
  "tagTitles": tags[]->title,
  tag,
  attempt,
  challenges,
  failure,
  lessons,
  lesson
}`;

const EXPERIMENT_BODY_QUERY = `*[
  _type == "experiment"
  && slug.current == $slug
][0]{
  body[]{
    ...,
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
  tagTitles?: string[] | null;
  tag?: string | null;
  attempt?: string | null;
  challenges?: string | null;
  failure?: string | null;
  lessons?: string | null;
  lesson?: string | null;
};

type ExperimentListItem = {
  _id: string;
  slug: string;
  name: string;
  date: string;
  tag: string;
  attempt: string;
  challenges: string;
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

const normalizeTags = (tagTitles: unknown, legacyTag: unknown) => {
  if (Array.isArray(tagTitles)) {
    const values = tagTitles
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

const toViewModel = (item: ExperimentListItem, index: number): ExperimentDetailPanelItem => ({
  slug: item.slug,
  name: item.name,
  no: String(index + 1).padStart(5, '0'),
  date: formatDate(item.date),
  tag: item.tag,
  attempt: item.attempt,
  challenges: item.challenges,
  lessons: item.lessons,
});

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
        tag: normalizeTags(experiment.tagTitles, experiment.tag),
        attempt: cleanText(experiment.attempt, '-'),
        challenges: cleanText(experiment.challenges ?? experiment.failure, '-'),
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
  const { data: experimentBodyData } = await sanityFetch({
    query: EXPERIMENT_BODY_QUERY,
    params: { slug },
  });
  const experimentBody = (experimentBodyData as ExperimentBodyData)?.body;

  return (
    <>
      <ExperimentDetailViewport
        previous2={previous2}
        prev={prev}
        current={current}
        next={next}
        next2={next2}
        bodyContent={
          Array.isArray(experimentBody) && experimentBody.length > 0 ? (
            <section className="flex flex-col gap-[clamp(1rem,1.8vw,1.8rem)] px-4 pb-8">
              <h1 className="mx-auto w-full max-w-[43rem] text-left text-[clamp(2.2rem,1.8vw+1.6rem,3.6rem)] leading-[1.05] tracking-[-0.01em] text-[#141413] [font-family:'EBGaramondCustom','EB_Garamond',serif]">
                {current.name}
              </h1>
              <PortableText value={experimentBody} components={portableTextComponents} />
            </section>
          ) : null
        }
      />
      <Footer />
    </>
  );
}
