"use client";

import gsap from "gsap";
import Image from "next/image";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { ApothecarySlot } from "@/components/ApothecarySlot";
import { appendLineDraw, primeLineDraw } from "@/components/animations/lineDraw";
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

const QUESTION_SENTENCE_SEPARATOR = "?";

const toQuestionSentences = (value: string) => {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length === 0) return [];

  if (!normalized.includes(QUESTION_SENTENCE_SEPARATOR)) {
    return [normalized];
  }

  return normalized
    .split(QUESTION_SENTENCE_SEPARATOR)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0)
    .map((segment) => `${segment}${QUESTION_SENTENCE_SEPARATOR}`);
};

type QuestionClampedTextProps = {
  value: string;
  maxLines: number;
};

function QuestionClampedText({ value, maxLines }: QuestionClampedTextProps) {
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const measureRef = useRef<HTMLSpanElement | null>(null);
  const [displayValue, setDisplayValue] = useState(value);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const measure = measureRef.current;
    if (!root || !measure) return;

    const sentences = toQuestionSentences(value);
    let rafId: number | null = null;

    const calculate = () => {
      if (sentences.length === 0) {
        setDisplayValue("");
        return;
      }

      const computedStyles = window.getComputedStyle(root);
      const lineHeight = Number.parseFloat(computedStyles.lineHeight);
      if (!Number.isFinite(lineHeight) || lineHeight <= 0) {
        setDisplayValue(value);
        return;
      }

      const maxHeight = lineHeight * maxLines + 0.5;
      const renderSentences = (count: number) => sentences.slice(0, count).join(" ");
      const fits = (count: number) => {
        measure.textContent = renderSentences(count);
        return measure.scrollHeight <= maxHeight;
      };

      if (fits(sentences.length)) {
        setDisplayValue(renderSentences(sentences.length));
        return;
      }

      let low = 1;
      let high = sentences.length;
      let best = 0;

      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        if (fits(mid)) {
          best = mid;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }

      setDisplayValue(best > 0 ? renderSentences(best) : sentences[0] ?? value);
    };

    const resizeObserver = new ResizeObserver(() => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(calculate);
    });

    resizeObserver.observe(root);
    rafId = window.requestAnimationFrame(calculate);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
  }, [maxLines, value]);

  return (
    <span ref={rootRef} className="relative block w-full">
      <span>{displayValue}</span>
      <span
        ref={measureRef}
        className="pointer-events-none absolute inset-0 -z-10 block overflow-visible whitespace-pre-line opacity-0"
        aria-hidden="true"
      />
    </span>
  );
}

export function ProjectsViewport({ projects }: ProjectsViewportProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [previewProject, setPreviewProject] = useState<ProjectsListItem | null>(null);
  const [isPreviewVisible, setIsPreviewVisible] = useState(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const previewClearTimeoutRef = useRef<number | null>(null);
  const previewFadeRaf1Ref = useRef<number | null>(null);
  const previewFadeRaf2Ref = useRef<number | null>(null);

  const hoveredProject = useMemo(
    () => projects.find((project) => project._id === hoveredId) ?? null,
    [hoveredId, projects],
  );
  const projectsTitle = "Projects";

  useLayoutEffect(() => {
    const root = viewportRef.current;
    if (!root) return;

    const context = gsap.context(() => {
      const titleChars = gsap.utils.toArray<HTMLElement>("[data-projects-title-char]");
      const axbTargets = gsap.utils.toArray<HTMLElement>("[data-projects-axb]");
      const itemTargets = gsap.utils.toArray<HTMLElement>("[data-project-item]");
      const introLines = Array.from(
        root.querySelectorAll<HTMLElement>('[data-line-group="projects-intro"]')
      );

      gsap.set(titleChars, { autoAlpha: 0, yPercent: 24 });
      gsap.set(axbTargets, { autoAlpha: 0, y: 10 });
      gsap.set(itemTargets, { autoAlpha: 0, y: 18 });
      primeLineDraw(introLines);

      const timeline = gsap.timeline({ defaults: { ease: "power2.out" } });

      timeline.to(titleChars, {
        autoAlpha: 1,
        yPercent: 0,
        duration: 0.72,
        stagger: 0.045,
      });

      timeline.addLabel("axb", 0.3);
      timeline.to(
        axbTargets,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.42,
          stagger: 0.04,
        },
        "axb"
      );
      appendLineDraw(timeline, introLines, { duration: 0.68, stagger: 0 }, "axb");

      timeline.to(
        itemTargets,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.44,
          stagger: 0.04,
        },
        "axb+=0.12"
      );

      timeline.eventCallback("onComplete", () => {
        root.classList.remove("projects-intro-pending");
        gsap.set(itemTargets, { clearProps: "opacity,visibility,transform" });
      });
    }, root);

    return () => {
      context.revert();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewClearTimeoutRef.current !== null) {
        window.clearTimeout(previewClearTimeoutRef.current);
      }
      if (previewFadeRaf1Ref.current !== null) {
        window.cancelAnimationFrame(previewFadeRaf1Ref.current);
      }
      if (previewFadeRaf2Ref.current !== null) {
        window.cancelAnimationFrame(previewFadeRaf2Ref.current);
      }
    };
  }, []);

  const handleHoveredIdChange = (nextHoveredId: string | null) => {
    setHoveredId(nextHoveredId);

    if (previewClearTimeoutRef.current !== null) {
      window.clearTimeout(previewClearTimeoutRef.current);
      previewClearTimeoutRef.current = null;
    }
    if (previewFadeRaf1Ref.current !== null) {
      window.cancelAnimationFrame(previewFadeRaf1Ref.current);
      previewFadeRaf1Ref.current = null;
    }
    if (previewFadeRaf2Ref.current !== null) {
      window.cancelAnimationFrame(previewFadeRaf2Ref.current);
      previewFadeRaf2Ref.current = null;
    }

    if (nextHoveredId) {
      const nextProject = projects.find((project) => project._id === nextHoveredId) ?? null;
      if (!nextProject) return;

      setPreviewProject(nextProject);
      if (isPreviewVisible) {
        setIsPreviewVisible(true);
        return;
      }

      setIsPreviewVisible(false);
      previewFadeRaf1Ref.current = window.requestAnimationFrame(() => {
        previewFadeRaf2Ref.current = window.requestAnimationFrame(() => {
          setIsPreviewVisible(true);
          previewFadeRaf1Ref.current = null;
          previewFadeRaf2Ref.current = null;
        });
      });
      return;
    }

    setIsPreviewVisible(false);
    previewClearTimeoutRef.current = window.setTimeout(() => {
      setPreviewProject(null);
      previewClearTimeoutRef.current = null;
    }, 300);
  };

  return (
    <main className="h-screen w-screen overflow-hidden">
      <div
        ref={viewportRef}
        className="projects-intro-pending grid h-full w-full grid-rows-[200px_minmax(0,1fr)] px-8"
      >
        <section className="grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(0,min(40vw,400px))] gap-x-0 max-[900px]:grid-cols-1 max-[900px]:gap-4">
          <div className="flex min-h-0 items-end justify-start">
            <div className="w-full">
              <h1
                aria-label={projectsTitle}
                className="m-0 text-[clamp(30px,5.2vw,72px)] leading-[0.92] text-[#34393a] italic [font-family:'EBGaramondItalicCustom','EB_Garamond',serif]"
              >
                {Array.from(projectsTitle).map((character, index) => (
                  <span key={`${character}-${index}`} data-projects-title-char className="inline-block">
                    {character}
                  </span>
                ))}
              </h1>
              <Line
                className={`mt-6 transition-opacity duration-300 ${hoveredProject ? "opacity-100" : "opacity-0"}`}
              />
            </div>
          </div>

          <header className="flex min-h-0 items-end">
            <div className="relative w-full pt-6">
              <Line drawGroup="projects-intro" />
              <span
                data-projects-axb
                className="absolute left-6 top-0 text-[14px] leading-none tracking-[0.04em] text-[#202425] [font-family:var(--font-confusion-sans)]"
              >
                A
              </span>
              <span
                data-projects-axb
                className="absolute right-6 top-0 text-[14px] leading-none tracking-[0.04em] text-[#202425] [font-family:var(--font-confusion-sans)]"
              >
                B
              </span>
              <span
                data-projects-axb
                className="absolute left-1/2 top-0 -translate-x-1/2"
                aria-hidden="true"
              >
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
            {previewProject ? (
              <ApothecarySlot
                direction="row"
                className={`h-full w-full overflow-hidden transition-opacity duration-300 ${
                  isPreviewVisible ? "opacity-100" : "opacity-0"
                }`}
              >
                <ApothecarySlot direction="col" width="24%" className="overflow-hidden">
                  <ApothecarySlot direction="row" height="30%" className="overflow-hidden">
                    <ApothecaryTaggedText
                      tag="Kind"
                      body={previewProject.kind}
                      className="pt-5"
                      bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                    />
                  </ApothecarySlot>
                  <ApothecarySlot direction="row" height="70%" className="overflow-hidden">
                    <ApothecaryTaggedText
                      tag="Tags"
                      body={previewProject.tags}
                      className="pt-5"
                      bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                    />
                  </ApothecarySlot>
                </ApothecarySlot>

                <ApothecarySlot direction="col" width="flex" className="overflow-hidden">
                  <ApothecarySlot direction="row" className="shrink-0 items-center justify-center px-6 py-3">
                    <h2 className="m-0 text-center text-[clamp(30px,4.1vw,64px)] leading-[0.94] tracking-[-0.015em] text-[#111] [font-family:var(--font-confusion-sans)]">
                      {previewProject.title}
                    </h2>
                  </ApothecarySlot>

                  <ApothecarySlot direction="row" height="flex" className="min-h-0 overflow-hidden">
                    <ApothecarySlot direction="col" width="56%">
                      <div className="relative h-full w-full overflow-hidden bg-[#d8d1bf]">
                        {previewProject.imageUrl ? (
                          <Image
                            src={previewProject.imageUrl}
                            alt={previewProject.title}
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
                          body={formatPublishedDate(previewProject.publishedAt)}
                          className="pt-5"
                          bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                        />
                      </ApothecarySlot>
                      <ApothecarySlot direction="row" height="62%" className="overflow-hidden">
                        <ApothecaryTaggedText
                          tag="Abstract"
                          body={previewProject.notes}
                          className="pt-5"
                          bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                        />
                      </ApothecarySlot>
                    </ApothecarySlot>
                  </ApothecarySlot>

                  <ApothecarySlot direction="row" height="flex" className="min-h-0 overflow-hidden">
                    <ApothecaryTaggedText
                      tag="Guiding Questions"
                      body={<QuestionClampedText value={previewProject.guidingQuestions} maxLines={6} />}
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
              className={`ui-line-v pointer-events-none absolute inset-y-0 left-0 w-[2.5px] transition-opacity duration-300 max-[900px]:hidden ${
                hoveredProject ? "opacity-100" : "opacity-0"
              }`}
              data-line-draw="vertical"
              data-line-anchor="start"
              aria-hidden="true"
            />
            <ProjectsList
              projects={projects}
              hoveredId={hoveredId}
              onHoveredIdChange={handleHoveredIdChange}
              showHeader={false}
            />
          </section>
        </section>
      </div>
    </main>
  );
}
