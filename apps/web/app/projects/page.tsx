import { ProjectsViewport } from "@/components/projects/ProjectsViewport";

import { sanityFetch } from "@/sanity/live";
import { buildSanityImageUrl } from "@/sanity/image";

const PROJECTS_QUERY = `*[
  _type == "project"
  && defined(slug.current)
]|order(publishedAt desc)[0...12]{
  _id,
  slug,
  title,
  fusionA,
  fusionB,
  publishedAt,
  guidingQuestions,
  kind,
  tags,
  "tagTitles": tags[]->title,
  "abstract": coalesce(abstract, notes),
  image
}`;

type RawProject = {
  _id: string;
  slug?: { current?: string };
  title?: string | null;
  fusionA?: string | null;
  fusionB?: string | null;
  publishedAt?: string | null;
  guidingQuestions?: string | null;
  kind?: string | null;
  tags?: string | string[] | null;
  tagTitles?: string[] | null;
  abstract?: string | null;
  image?: {
    asset?: {
      _ref?: string;
    };
  } | null;
};

const normalizeText = (value: unknown, fallback = "") => {
  if (typeof value !== "string") return fallback;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
};

const normalizeTags = (value: unknown, tagTitles: unknown, fallback: string) => {
  if (Array.isArray(tagTitles)) {
    const resolvedTagValues = tagTitles
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    if (resolvedTagValues.length > 0) return resolvedTagValues.join(",\n");
  }

  if (Array.isArray(value)) {
    const tagValues = value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    if (tagValues.length > 0) return tagValues.join(",\n");
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length > 0) return trimmed;
  }

  return fallback;
};

export default async function ProjectsPage() {
  const { data } = await sanityFetch({
    query: PROJECTS_QUERY,
  });
  const projects = data as RawProject[];

  const listItems = projects.flatMap((project) => {
    const slug = project.slug?.current;
    if (typeof slug !== "string" || slug.length === 0) return [];

    const fusionA = normalizeText(project.fusionA, "FusionA");
    const fusionB = normalizeText(project.fusionB, "FusionB");
    const title = normalizeText(project.title, slug);
    const kind = normalizeText(project.kind, fusionA);
    const tags = normalizeTags(project.tags, project.tagTitles, `${fusionA},\n${fusionB}`);

    return [
      {
        _id: project._id,
        slug,
        fusionA,
        fusionB,
        title,
        kind,
        tags,
        publishedAt: typeof project.publishedAt === "string" ? project.publishedAt : null,
        guidingQuestions: normalizeText(project.guidingQuestions, "No guiding questions yet."),
        abstract: normalizeText(project.abstract, "No abstract yet."),
        imageUrl: buildSanityImageUrl(project.image, {width: 1200, height: 2100}),
      },
    ];
  });

  return <ProjectsViewport projects={listItems} />;
}
