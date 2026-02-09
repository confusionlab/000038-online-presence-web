"use client";

import { useState } from "react";

import { Line } from "@/components/Line";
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
    <section className="flex h-full w-[40vw] min-w-[460px] max-w-full flex-col max-[900px]:w-full max-[900px]:min-w-0">
      <header className="pb-6">
        <div className="relative pt-6">
          <Line />
          <span className="absolute left-0 top-0 text-[14px] leading-none tracking-[0.04em] text-[#202425] [font-family:var(--font-confusion-sans)]">
            A
          </span>
          <span className="absolute right-0 top-0 text-[14px] leading-none tracking-[0.04em] text-[#202425] [font-family:var(--font-confusion-sans)]">
            B
          </span>
          <span className="absolute left-1/2 top-0 -translate-x-1/2" aria-hidden="true">
            <svg
              width="12.8"
              height="12.8"
              viewBox="0 0 16 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M1.07422 14.6777L14.0137 1.73828" stroke="#000000" strokeWidth="1.5" />
              <path d="M1.07422 1.73828L14.0137 14.6777" stroke="#000000" strokeWidth="1.5" />
            </svg>
          </span>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        <ul className="flex w-full flex-col gap-y-1.5 pb-2">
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
      </div>
    </section>
  );
}
