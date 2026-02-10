import { notFound } from 'next/navigation';
import { PortableText } from 'next-sanity';

import { HorizontalLineSectionInfo } from '@/components/HorizontalLineSectionInfo';
import { portableTextComponents } from '@/components/portableTextComponents';
import { client } from '@/sanity/client';

const EXPERIMENT_QUERY = `*[
  _type == "experiment"
  && slug.current == $slug
][0]{
  _id,
  name,
  date,
  tag,
  attempt,
  failure,
  lesson,
  body
}`;

const options = { next: { revalidate: 30 } };

type ExperimentDocument = {
  name?: string | null;
  date?: string | null;
  tag?: string | null;
  attempt?: string | null;
  failure?: string | null;
  lesson?: string | null;
  body?: unknown;
};

const formatDate = (dateValue?: string | null) => {
  if (typeof dateValue !== 'string') return '';

  const parts = dateValue.split('-');
  if (parts.length !== 3) return dateValue;

  const [year, month, day] = parts;
  if (!year || !month || !day) return dateValue;

  return `${year.slice(-2)}.${month}.${day}`;
};

const cleanText = (value?: string | null) => {
  if (typeof value !== 'string') return '';
  return value.trim();
};

export default async function ExperimentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const experiment = await client.fetch<ExperimentDocument | null>(
    EXPERIMENT_QUERY,
    { slug },
    options,
  );

  if (!experiment) {
    notFound();
  }

  const title = cleanText(experiment.name) || slug;
  const date = formatDate(experiment.date);
  const tag = cleanText(experiment.tag);
  const attempt = cleanText(experiment.attempt);
  const failure = cleanText(experiment.failure);
  const lesson = cleanText(experiment.lesson);

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-10 px-4 py-8">
      <section>
        <p className="text-sm uppercase tracking-[0.08em] text-[#5b5b5b]">{date}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-[#141414]">{title}</h1>
        {tag && <p className="mt-3 text-base text-[#3f3f3f]">{tag}</p>}
      </section>

      {attempt && <HorizontalLineSectionInfo headingLines={['Attempt']} body={attempt} />}
      {failure && <HorizontalLineSectionInfo headingLines={['Failure']} body={failure} />}
      {lesson && <HorizontalLineSectionInfo headingLines={['Lesson']} body={lesson} />}

      {Array.isArray(experiment.body) && experiment.body.length > 0 && (
        <section className="prose max-w-none [&>*+*]:mt-10">
          <PortableText value={experiment.body} components={portableTextComponents} />
        </section>
      )}
    </main>
  );
}
