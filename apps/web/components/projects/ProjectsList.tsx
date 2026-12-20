"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Line } from "@/components/Line";
import { ProjectItem } from "@/components/projects/ProjectItem";

export type ProjectsListItem = {
  _id: string;
  slug: string;
  fusionA: string;
  fusionB: string;
  title: string;
  kind: string;
  tags: string;
  publishedAt: string | null;
  guidingQuestions: string;
  abstract: string;
  imageAspectRatio: number;
  imageUrl: string | null;
};

type ProjectsListProps = {
  projects: ProjectsListItem[];
  hoveredId?: string | null;
  onHoveredIdChange?: (id: string | null) => void;
  showHeader?: boolean;
};

export function ProjectsList({
  projects,
  hoveredId,
  onHoveredIdChange,
  showHeader = true,
}: ProjectsListProps) {
  const [internalHoveredId, setInternalHoveredId] = useState<string | null>(null);
  const clearHoverTimeoutRef = useRef<number | null>(null);

  const activeHoveredId = useMemo(
    () => (hoveredId === undefined ? internalHoveredId : hoveredId),
    [hoveredId, internalHoveredId],
  );

  const setHoveredId = onHoveredIdChange ?? setInternalHoveredId;

  useEffect(() => {
    return () => {
      if (clearHoverTimeoutRef.current !== null) {
        window.clearTimeout(clearHoverTimeoutRef.current);
      }
    };
  }, []);

  const setHoveredIdSmoothly = (id: string | null) => {
    if (id !== null) {
      if (clearHoverTimeoutRef.current !== null) {
        window.clearTimeout(clearHoverTimeoutRef.current);
        clearHoverTimeoutRef.current = null;
      }
      setHoveredId(id);
      return;
    }

    if (clearHoverTimeoutRef.current !== null) {
      window.clearTimeout(clearHoverTimeoutRef.current);
    }

    clearHoverTimeoutRef.current = window.setTimeout(() => {
      setHoveredId(null);
      clearHoverTimeoutRef.current = null;
    }, 70);
  };

  return (
    <section className="flex h-full w-full min-h-0 flex-col overflow-hidden">
      {showHeader ? (
        <header className="flex h-[160px] shrink-0 items-end pb-4 min-[1200px]:h-[190px] min-[1200px]:pb-6 min-[1700px]:h-[210px]">
          <div className="relative w-full pt-6">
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
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto pt-4 pr-1">
        <ul className="flex w-full flex-col pb-2">
          {projects.map((project) => (
            <ProjectItem
              key={project._id}
              href={`/projects/${project.slug}`}
              leftText={project.fusionA}
              rightText={project.fusionB}
              isDimmed={activeHoveredId !== null && activeHoveredId !== project._id}
              onHoverChange={(hovered) => setHoveredIdSmoothly(hovered ? project._id : null)}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}
