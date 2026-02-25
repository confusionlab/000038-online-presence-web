import { notFound } from 'next/navigation';
import { PortableText, type PortableTextBlock } from 'next-sanity';

import { sanityFetch } from '@/sanity/live';
import { Footer } from '@/components/Footer';
import { Line } from '@/components/Line';
import { portableTextComponents } from '@/components/portableTextComponents';
import { ProjectTitle } from '@/components/projects/ProjectTitle';
import { RelatedProjectCard } from '@/components/projects/RelatedProjectCard';
import { HorizontalLineSectionInfo } from '@/components/HorizontalLineSectionInfo';
import { buildSanityImageUrl } from '@/sanity/image';

const PROJECT_QUERY = `*[_type == "project" && slug.current == $slug][0]{
  _id,
  title,
  fusionA,
  fusionB,
  guidingQuestions,
  "abstract": coalesce(abstract, notes),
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
  },
  "relatedProjects": relatedProjects[]->{
    _id,
    title,
    fusionA,
    fusionB,
    slug,
    image
  },
  "fallbackProjects": *[
    _type == "project"
    && defined(slug.current)
    && _id != ^._id
  ]|order(publishedAt desc)[0...5]{
    _id,
    title,
    fusionA,
    fusionB,
    slug,
    image
  }
}`;

type RelatedProject = {
  _id: string;
  title?: string | null;
  fusionA?: string | null;
  fusionB?: string | null;
  slug?: { current?: string } | null;
  image?: {
    asset?: {
      _ref?: string;
    };
  } | null;
};

type ProjectPageData = {
  _id: string;
  title?: string | null;
  fusionA?: string | null;
  fusionB?: string | null;
  guidingQuestions?: string | null;
  abstract?: string | null;
  body?: PortableTextBlock[];
  relatedProjects?: RelatedProject[] | null;
  fallbackProjects?: RelatedProject[] | null;
};

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { data } = await sanityFetch({
    query: PROJECT_QUERY,
    params: await params,
  });
  const project = data as ProjectPageData | null;

  if (!project) {
    notFound();
  }

  const guidingQuestions =
    typeof project.guidingQuestions === 'string' ? project.guidingQuestions.trim() : '';
  const abstract =
    typeof project.abstract === 'string' ? project.abstract.trim() : '';
  const curatedRelatedProjects = Array.isArray(project.relatedProjects)
    ? project.relatedProjects
    : [];
  const fallbackRelatedProjects = Array.isArray(project.fallbackProjects)
    ? project.fallbackProjects
    : [];
  const hasCuratedRelatedProjects = curatedRelatedProjects.length > 0;
  const selectedRelated = hasCuratedRelatedProjects
    ? curatedRelatedProjects
    : fallbackRelatedProjects;
  const relatedSectionTitle = hasCuratedRelatedProjects ? 'Related Projects' : 'Other Projects';
  const relatedProjects = selectedRelated.flatMap((entry) => {
    const slug = entry.slug?.current;
    if (typeof slug !== 'string' || slug.trim().length === 0) return [];

    return [
      {
        _id: entry._id,
        slug,
        title: typeof entry.title === 'string' ? entry.title : 'Untitled Project',
        fusionA: typeof entry.fusionA === 'string' ? entry.fusionA : null,
        fusionB: typeof entry.fusionB === 'string' ? entry.fusionB : null,
        imageUrl: buildSanityImageUrl(entry.image, { width: 1200, height: 2100 }),
      },
    ];
  });

  return (
    <>
      <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 px-4 pt-0 pb-8">
        <div className="relative left-1/2 min-h-screen w-screen -translate-x-1/2 px-4">
          <div className="mx-auto flex min-h-screen w-full max-w-7xl items-center justify-center">
            <ProjectTitle
              title={String(project.title ?? '')}
              fusionA={typeof project.fusionA === 'string' ? project.fusionA : null}
              fusionB={typeof project.fusionB === 'string' ? project.fusionB : null}
            />
          </div>
        </div>
        {abstract && (
          <HorizontalLineSectionInfo
            headingLines={['Abstract']}
            body={abstract}
          />
        )}
        {guidingQuestions && (
          <HorizontalLineSectionInfo
            headingLines={['Guiding Questions']}
            body={guidingQuestions}
          />
        )}
        <div className="flex flex-col gap-[clamp(1rem,1.8vw,1.8rem)]">
          {Array.isArray(project.body) && (
            <PortableText value={project.body} components={portableTextComponents} />
          )}
        </div>
      {relatedProjects.length > 0 && (
        <section className="mt-10 pt-8">
          <Line className="mb-8" />
          <h2 className="text-[clamp(1.4rem,2.2vw,2.2rem)] leading-[1.1] tracking-[-0.01em] [font-family:var(--font-confusion-sans)]">
            {relatedSectionTitle}
          </h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {relatedProjects.map((relatedProject) => (
              <li key={relatedProject._id} className="h-full">
                <RelatedProjectCard
                  href={`/projects/${relatedProject.slug}`}
                  title={relatedProject.title}
                  fusionA={relatedProject.fusionA}
                  fusionB={relatedProject.fusionB}
                  imageUrl={relatedProject.imageUrl}
                />
              </li>
            ))}
          </ul>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
