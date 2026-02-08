import { createImageUrlBuilder, type SanityImageSource } from '@sanity/image-url';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { PortableText, type SanityDocument } from 'next-sanity';

import { client } from '@/sanity/client';
import { portableTextComponents } from '@/components/portableTextComponents';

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

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 px-4 py-8">
      <Link href="/projects" className="hover:underline">
        ← Back to projects
      </Link>
      {projectImageUrl && (
        <Image
          src={projectImageUrl}
          alt={project.title}
          className="aspect-video rounded-xl"
          width={550}
          height={310}
        />
      )}
      <h1 className="mb-8 text-4xl font-bold">{project.title}</h1>
      <div className="prose [&>*+*]:mt-24">
        <p>Published: {new Date(project.publishedAt).toLocaleDateString()}</p>
        {Array.isArray(project.body) && (
          <PortableText value={project.body} components={portableTextComponents} />
        )}
      </div>
    </main>
  );
}
