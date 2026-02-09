"use client";

import { useState } from "react";

import { ProjectItem } from "@/components/projects/ProjectItem";

type ProjectsListItem = {
  _id: string;
  slug: string;
  fusionA: string;
  fusionB: string;
};

type ProjectsListProps = {
  projects: ProjectsListItem[];
};

export function ProjectsList({ projects }: ProjectsListProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <ul className="flex w-full flex-col gap-y-3">
      {projects.map((project) => (
        <ProjectItem
          key={project._id}
          href={`/projects/${project.slug}`}
          leftText={project.fusionA}
          rightText={project.fusionB}
          isDimmed={hoveredId !== null && hoveredId !== project._id}
          onHoverChange={(hovered) => setHoveredId(hovered ? project._id : null)}
        />
      ))}
    </ul>
  );
}
