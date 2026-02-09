"use client";

import Image from "next/image";
import { useMemo, useState } from "react";

import { ApothecarySlot } from "@/components/ApothecarySlot";
import { ApothecaryTaggedText } from "@/components/ApothecaryTaggedText";
import { Line } from "@/components/Line";
import { ProjectsList, type ProjectsListItem } from "@/components/projects/ProjectsList";

type ProjectsViewportProps = {
  projects: ProjectsListItem[];
};

const formatPublishedDate = (rawDate: string | null) => {
  if (!rawDate) return "Date TBD";

  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return "Date TBD";

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
};

export function ProjectsViewport({ projects }: ProjectsViewportProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const hoveredProject = useMemo(
    () => projects.find((project) => project._id === hoveredId) ?? null,
    [hoveredId, projects],
  );

  return (
    <main className="h-screen w-screen overflow-hidden">
      <div className="grid h-full w-full grid-rows-[200px_minmax(0,1fr)] px-8">
        <section className="grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(0,min(40vw,400px))] gap-x-0 max-[900px]:grid-cols-1 max-[900px]:gap-4">
          <div className="flex min-h-0 items-end justify-start">
            <div className="w-full">
              <h1 className="m-0 text-[clamp(30px,5.2vw,72px)] leading-[0.92] text-[#34393a] italic [font-family:'EBGaramondItalicCustom','EB_Garamond',serif]">
                Projects
              </h1>
              <Line className={`mt-6 ${hoveredProject ? "opacity-100" : "opacity-0"}`} />
            </div>
          </div>

          <header className="flex min-h-0 items-end">
            <div className="relative w-full pt-6">
              <Line />
              <span className="absolute left-6 top-0 text-[14px] leading-none tracking-[0.04em] text-[#202425] [font-family:var(--font-confusion-sans)]">
                A
              </span>
              <span className="absolute right-6 top-0 text-[14px] leading-none tracking-[0.04em] text-[#202425] [font-family:var(--font-confusion-sans)]">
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
        </section>

        <section className="grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(0,min(40vw,400px))] gap-x-0 max-[900px]:grid-cols-1 max-[900px]:gap-4">
          <div className="min-h-0 overflow-hidden pr-6">
            {hoveredProject ? (
              <ApothecarySlot direction="row" className="h-full w-full overflow-hidden">
                <ApothecarySlot direction="col" width="24%" className="overflow-hidden">
                  <ApothecarySlot direction="row" height="30%" className="overflow-hidden">
                    <ApothecaryTaggedText
                      tag="Kind"
                      body={hoveredProject.kind}
                      className="pt-5"
                      bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                    />
                  </ApothecarySlot>
                  <ApothecarySlot direction="row" height="70%" className="overflow-hidden">
                    <ApothecaryTaggedText
                      tag="Tags"
                      body={hoveredProject.tags}
                      className="pt-5"
                      bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                    />
                  </ApothecarySlot>
                </ApothecarySlot>

                <ApothecarySlot direction="col" width="flex" className="overflow-hidden">
                  <ApothecarySlot direction="row" className="shrink-0 items-center justify-center px-6 py-3">
                    <h2 className="m-0 text-center text-[clamp(30px,4.1vw,64px)] leading-[0.94] tracking-[-0.015em] text-[#111] [font-family:var(--font-confusion-sans)]">
                      {hoveredProject.title}
                    </h2>
                  </ApothecarySlot>

                  <ApothecarySlot direction="row" height="flex" className="min-h-0 overflow-hidden">
                    <ApothecarySlot direction="col" width="56%">
                      <div className="relative h-full w-full overflow-hidden bg-[#d8d1bf]">
                        {hoveredProject.imageUrl ? (
                          <Image
                            src={hoveredProject.imageUrl}
                            alt={hoveredProject.title}
                            fill
                            sizes="(max-width: 900px) 100vw, 45vw"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[13px] uppercase tracking-[0.08em] text-[#5a5d5e] [font-family:var(--font-confusion-sans)]">
                            No Image
                          </div>
                        )}
                      </div>
                    </ApothecarySlot>

                    <ApothecarySlot direction="col" width="44%" className="overflow-hidden">
                      <ApothecarySlot direction="row" height="38%" className="overflow-hidden">
                        <ApothecaryTaggedText
                          tag="Date"
                          body={formatPublishedDate(hoveredProject.publishedAt)}
                          className="pt-5"
                          bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                        />
                      </ApothecarySlot>
                      <ApothecarySlot direction="row" height="62%" className="overflow-hidden">
                        <ApothecaryTaggedText
                          tag="Abstract"
                          body={hoveredProject.notes}
                          className="pt-5"
                          bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                        />
                      </ApothecarySlot>
                    </ApothecarySlot>
                  </ApothecarySlot>

                  <ApothecarySlot direction="row" height="flex" className="min-h-0 overflow-hidden">
                    <ApothecaryTaggedText
                      tag="Guiding Questions"
                      body={hoveredProject.guidingQuestions}
                      className="pt-5"
                      bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                    />
                  </ApothecarySlot>
                </ApothecarySlot>
              </ApothecarySlot>
            ) : (
              <div className="h-full w-full" aria-hidden="true" />
            )}
          </div>

          <section className="relative min-h-0 px-6">
            <span
              className={`ui-line-v pointer-events-none absolute inset-y-0 left-0 w-[2.5px] max-[900px]:hidden ${
                hoveredProject ? "opacity-100" : "opacity-0"
              }`}
              aria-hidden="true"
            />
            <ProjectsList
              projects={projects}
              hoveredId={hoveredId}
              onHoveredIdChange={setHoveredId}
              showHeader={false}
            />
          </section>
        </section>
      </div>
    </main>
  );
}
