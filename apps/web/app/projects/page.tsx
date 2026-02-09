import { ProjectsList } from "@/components/projects/ProjectsList";

import { client } from "@/sanity/client";

const PROJECTS_QUERY = `*[
  _type == "project"
  && defined(slug.current)
]|order(publishedAt desc)[0...12]{_id, slug, fusionA, fusionB}`;

const options = { next: { revalidate: 30 } };

export default async function ProjectsPage() {
  const projects = await client.fetch<
    Array<{
      _id: string;
      slug?: { current?: string };
      fusionA?: string | null;
      fusionB?: string | null;
    }>
  >(PROJECTS_QUERY, {}, options);

  const listItems = projects.flatMap((project) => {
    const slug = project.slug?.current;
    if (typeof slug !== "string" || slug.length === 0) return [];

    return [
      {
        _id: project._id,
        slug,
        fusionA:
          typeof project.fusionA === "string" && project.fusionA.length > 0
            ? project.fusionA
            : "FusionA",
        fusionB:
          typeof project.fusionB === "string" && project.fusionB.length > 0
            ? project.fusionB
            : "FusionB",
      },
    ];
  });

  return (
    <main className="flex h-screen w-screen justify-end overflow-hidden px-8 py-8 max-[900px]:px-4 max-[900px]:py-4">
      <ProjectsList projects={listItems} />
    </main>
  );
}
