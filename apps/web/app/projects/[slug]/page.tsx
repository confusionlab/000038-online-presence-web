import { createImageUrlBuilder, type SanityImageSource } from '@sanity/image-url';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { PortableText, type SanityDocument } from 'next-sanity';

import { client } from '@/sanity/client';
import { portableTextComponents } from '@/components/portableTextComponents';
import { ProjectTitle } from '@/components/projects/ProjectTitle';
import { HorizontalLineSectionInfo } from '@/components/HorizontalLineSectionInfo';

const PROJECT_QUERY = `*[_type == "project" && slug.current == $slug][0]`;

const { projectId, dataset } = client.config();
const urlFor = (source: SanityImageSource) =>
  projectId && dataset ? createImageUrlBuilder({ projectId, dataset }).image(source) : null;

const options = { next: { revalidate: 30 } };

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const project = await client.fetch<SanityDocument | null>(PROJECT_QUERY, await params, options);

  if (!project) {
    notFound();
  }

  const projectImageUrl = project.image
    ? urlFor(project.image)?.width(550).height(310).url()
    : null;
  const guidingQuestions =
    typeof project.guidingQuestions === 'string' ? project.guidingQuestions.trim() : '';

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 px-4 py-8">
      {projectImageUrl && (
        <Image
          src={projectImageUrl}
          alt={project.title}
          className="aspect-video rounded-xl"
          width={550}
          height={310}
        />
      )}
      <div className="relative left-1/2 min-h-screen w-screen -translate-x-1/2 px-4">
        <div className="mx-auto flex min-h-screen w-full max-w-7xl items-center justify-center">
          <ProjectTitle
            title={String(project.title ?? '')}
            fusionA={typeof project.fusionA === 'string' ? project.fusionA : null}
            fusionB={typeof project.fusionB === 'string' ? project.fusionB : null}
          />
        </div>
      </div>
      {guidingQuestions && (
        <HorizontalLineSectionInfo
          headingLines={['Guiding Questions']}
          body={guidingQuestions}
        />
      )}
      <div className="prose [&>*+*]:mt-40 md:[&>*+*]:mt-52">
        {Array.isArray(project.body) && (
          <PortableText value={project.body} components={portableTextComponents} />
        )}
      </div>
    </main>
  );
}
