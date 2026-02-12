import { notFound } from 'next/navigation';
import { PortableText, type SanityDocument } from 'next-sanity';

import { sanityFetch } from '@/sanity/live';
import { portableTextComponents } from '@/components/portableTextComponents';
import { ProjectTitle } from '@/components/projects/ProjectTitle';
import { HorizontalLineSectionInfo } from '@/components/HorizontalLineSectionInfo';

const PROJECT_QUERY = `*[_type == "project" && slug.current == $slug][0]`;

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { data } = await sanityFetch({
    query: PROJECT_QUERY,
    params: await params,
  });
  const project = data as SanityDocument | null;

  if (!project) {
    notFound();
  }

  const guidingQuestions =
    typeof project.guidingQuestions === 'string' ? project.guidingQuestions.trim() : '';

  return (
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
    </main>
  );
}
