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
    <main className="h-screen w-screen overflow-hidden">
      <div className="grid h-full w-full grid-cols-[minmax(0,1fr)_minmax(0,min(40vw,400px))] gap-8 px-8 py-8 max-[900px]:grid-cols-1 max-[900px]:gap-4 max-[900px]:px-4 max-[900px]:py-4">
        <section className="flex min-h-0 flex-col">
          <div className="flex h-[200px] shrink-0 items-end justify-start pb-6">
            <h1 className="m-0 text-[clamp(40px,7vw,112px)] leading-[0.92] text-[#34393a] italic [font-family:'EBGaramondItalicCustom','EB_Garamond',serif]">
              Projects
            </h1>
          </div>
          <div className="min-h-0 flex-1" />
        </section>
        <section className="min-h-0">
          <ProjectsList projects={listItems} />
        </section>
      </div>
    </main>
  );
}
