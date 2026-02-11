"use client";

import gsap from "gsap";
import Image from "next/image";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { ApothecarySlot } from "@/components/ApothecarySlot";
import { appendLineDraw, primeLineDraw } from "@/components/animations/lineDraw";
import { ApothecaryTaggedText } from "@/components/ApothecaryTaggedText";
import { Line } from "@/components/Line";
import { ProjectsList, type ProjectsListItem } from "@/components/projects/ProjectsList";

type ProjectsViewportProps = {
  projects: ProjectsListItem[];
};

const FULL_CLIP_PATH = "inset(0% 0% 0% 0%)";
const HIDDEN_HORIZONTAL_LEFT_CLIP_PATH = "inset(0% 0% 0% 100%)";
const HIDDEN_VERTICAL_TOP_CLIP_PATH = "inset(0% 0% 100% 0%)";
const HIDDEN_VERTICAL_BOTTOM_CLIP_PATH = "inset(100% 0% 0% 0%)";

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const getNormalizedStaggerEach = (
  charCount: number,
  totalWindow: number,
  minEach: number,
  maxEach: number
) => {
  if (charCount <= 1) return 0;
  return clamp(totalWindow / (charCount - 1), minEach, maxEach);
};

const getHiddenLineClipPath = (line: HTMLElement) => {
  const axis = line.getAttribute("data-line-draw") === "vertical" ? "vertical" : "horizontal";

  if (axis === "horizontal") {
    return HIDDEN_HORIZONTAL_LEFT_CLIP_PATH;
  }

  const anchor = line.getAttribute("data-line-anchor") === "end" ? "end" : "start";
  return anchor === "end" ? HIDDEN_VERTICAL_BOTTOM_CLIP_PATH : HIDDEN_VERTICAL_TOP_CLIP_PATH;
};

const setLinesToHidden = (lines: HTMLElement[]) => {
  gsap.set(lines, {
    willChange: "clip-path",
    clipPath: (_index: number, target: Element) => getHiddenLineClipPath(target as HTMLElement),
    WebkitClipPath: (_index: number, target: Element) => getHiddenLineClipPath(target as HTMLElement),
  });
};

const setLinesToFull = (lines: HTMLElement[]) => {
  gsap.set(lines, {
    autoAlpha: 1,
    willChange: "clip-path",
    clipPath: FULL_CLIP_PATH,
    WebkitClipPath: FULL_CLIP_PATH,
  });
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
  id: string;
  value: string;
  maxLines: number;
};

function SplitText({ value, id }: { value: string; id: string }) {
  const lines = value.split("\n").map((line) => line.match(/\S+|\s+/g) ?? []);

  return (
    <span>
      {lines.map((tokens, lineIndex) => (
        <Fragment key={`${id}-line-${lineIndex}`}>
          {tokens.map((token, tokenIndex) => {
            if (/^\s+$/.test(token)) {
              return <span key={`${id}-space-${lineIndex}-${tokenIndex}`}>{token}</span>;
            }

            return (
              <span
                key={`${id}-word-${lineIndex}-${tokenIndex}`}
                className="inline-block whitespace-nowrap"
              >
                {Array.from(token).map((character, characterIndex) => (
                  <span
                    key={`${id}-char-${lineIndex}-${tokenIndex}-${characterIndex}`}
                    data-project-preview-char
                    className="inline-block"
                  >
                    {character}
                  </span>
                ))}
              </span>
            );
          })}
          {lineIndex < lines.length - 1 ? <br /> : null}
        </Fragment>
      ))}
    </span>
  );
}

function QuestionClampedText({ id, value, maxLines }: QuestionClampedTextProps) {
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
      <SplitText value={displayValue} id={`${id}-clamped`} />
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
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const previewProjectRef = useRef<ProjectsListItem | null>(null);
  const previewRootRef = useRef<HTMLDivElement | null>(null);
  const leftLineWrapRef = useRef<HTMLDivElement | null>(null);
  const listDividerLineRef = useRef<HTMLSpanElement | null>(null);
  const previewTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const previewModeRef = useRef<"none" | "enter" | "instant">("none");
  const projectsTitle = "Projects";

  const collectPreviewTargets = useCallback(() => {
    const lines: HTMLElement[] = [];

    const leftLine = leftLineWrapRef.current?.querySelector<HTMLElement>("[data-line-draw]");
    if (leftLine) lines.push(leftLine);
    if (listDividerLineRef.current) lines.push(listDividerLineRef.current);
    if (previewRootRef.current) {
      lines.push(...Array.from(previewRootRef.current.querySelectorAll<HTMLElement>("[data-line-draw]")));
    }

    const chars = previewRootRef.current
      ? Array.from(previewRootRef.current.querySelectorAll<HTMLElement>("[data-project-preview-char]"))
      : [];
    const images = previewRootRef.current
      ? Array.from(previewRootRef.current.querySelectorAll<HTMLElement>("[data-project-preview-image]"))
      : [];

    return { lines, chars, images };
  }, []);

  const clearPreviewAnimation = useCallback(() => {
    previewTimelineRef.current?.kill();
    previewTimelineRef.current = null;
  }, []);

  const setPreviewFullyVisible = useCallback(() => {
    const { lines, chars, images } = collectPreviewTargets();
    setLinesToFull(lines);
    gsap.set(chars, { autoAlpha: 1, y: 0 });
    gsap.set(images, { autoAlpha: 1 });
  }, [collectPreviewTargets]);

  const animatePreviewOut = useCallback(() => {
    const currentPreview = previewProjectRef.current;
    if (!currentPreview) return;

    const { lines, chars, images } = collectPreviewTargets();
    if (lines.length === 0 && chars.length === 0 && images.length === 0) {
      setPreviewProject(null);
      return;
    }

    const charExitEach = getNormalizedStaggerEach(chars.length, 0.22, 0.0007, 0.008);

    clearPreviewAnimation();
    previewTimelineRef.current = gsap.timeline({
      defaults: { ease: "sine.inOut" },
      onComplete: () => {
        previewTimelineRef.current = null;
        setPreviewProject(null);
      },
    });

    previewTimelineRef.current.to(
      lines,
        {
          clipPath: (_index: number, target: Element) => getHiddenLineClipPath(target as HTMLElement),
          WebkitClipPath: (_index: number, target: Element) => getHiddenLineClipPath(target as HTMLElement),
          duration: 0.36,
        },
        0
      );
    previewTimelineRef.current.to(
      chars,
        {
          autoAlpha: 0,
          y: 0,
          duration: 0.08,
          stagger: { each: charExitEach, from: "end" },
          ease: "sine.inOut",
        },
        0
      );
    previewTimelineRef.current.to(
      images,
      {
        autoAlpha: 0,
        duration: 0.24,
        ease: "sine.inOut",
      },
      0
    );
  }, [clearPreviewAnimation, collectPreviewTargets]);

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
    previewProjectRef.current = previewProject;
  }, [previewProject]);

  useLayoutEffect(() => {
    if (previewProject) return;

    const { lines } = collectPreviewTargets();
    setLinesToHidden(lines);
  }, [collectPreviewTargets, previewProject]);

  useLayoutEffect(() => {
    if (!previewProject) return;

    const mode = previewModeRef.current;
    const { lines, chars, images } = collectPreviewTargets();
    const charEnterEach = getNormalizedStaggerEach(chars.length, 0.24, 0.0008, 0.009);

    if (mode === "enter") {
      clearPreviewAnimation();
      setLinesToHidden(lines);
      gsap.set(chars, { autoAlpha: 0, y: 8 });
      gsap.set(images, { autoAlpha: 0 });

      previewTimelineRef.current = gsap.timeline({
        defaults: { ease: "sine.inOut" },
        onComplete: () => {
          previewTimelineRef.current = null;
          setPreviewFullyVisible();
        },
      });

      previewTimelineRef.current.to(
        lines,
        {
          clipPath: FULL_CLIP_PATH,
          WebkitClipPath: FULL_CLIP_PATH,
          duration: 0.56,
          stagger: 0.018,
          ease: "sine.inOut",
        },
        0
      );
      previewTimelineRef.current.to(
        chars,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.08,
          stagger: charEnterEach,
          ease: "sine.inOut",
        },
        0.08
      );
      previewTimelineRef.current.to(
        images,
        {
          autoAlpha: 1,
          duration: 0.28,
          ease: "sine.inOut",
        },
        0.12
      );
    } else {
      clearPreviewAnimation();
      setPreviewFullyVisible();
    }

    previewModeRef.current = "none";
  }, [clearPreviewAnimation, collectPreviewTargets, previewProject, setPreviewFullyVisible]);

  useEffect(() => {
    return () => {
      clearPreviewAnimation();
    };
  }, [clearPreviewAnimation]);

  const handleHoveredIdChange = (nextHoveredId: string | null) => {
    setHoveredId(nextHoveredId);

    if (nextHoveredId) {
      const nextProject = projects.find((project) => project._id === nextHoveredId) ?? null;
      if (!nextProject) return;

      clearPreviewAnimation();
      previewModeRef.current = previewProjectRef.current ? "instant" : "enter";
      setPreviewProject(nextProject);
      return;
    }

    animatePreviewOut();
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
              <div ref={leftLineWrapRef} className="mt-6">
                <Line />
              </div>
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
              <div ref={previewRootRef} className="h-full w-full overflow-hidden">
                <ApothecarySlot direction="row" className="h-full w-full overflow-hidden">
                  <ApothecarySlot direction="col" width="24%" className="overflow-hidden">
                    <ApothecarySlot direction="row" height="30%" className="overflow-hidden">
                      <ApothecaryTaggedText
                        tag={<SplitText value="Kind" id={`${previewProject._id}-kind-tag`} />}
                        body={<SplitText value={previewProject.kind} id={`${previewProject._id}-kind`} />}
                        className="pt-5"
                        bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                      />
                    </ApothecarySlot>
                    <ApothecarySlot direction="row" height="70%" className="overflow-hidden">
                      <ApothecaryTaggedText
                        tag={<SplitText value="Tags" id={`${previewProject._id}-tags-tag`} />}
                        body={<SplitText value={previewProject.tags} id={`${previewProject._id}-tags`} />}
                        className="pt-5"
                        bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                      />
                    </ApothecarySlot>
                  </ApothecarySlot>

                  <ApothecarySlot direction="col" width="flex" className="overflow-hidden">
                    <ApothecarySlot direction="row" className="shrink-0 items-center justify-center px-6 py-3">
                      <h2 className="m-0 text-center text-[clamp(30px,4.1vw,64px)] leading-[0.94] tracking-[-0.015em] text-[#111] [font-family:var(--font-confusion-sans)]">
                        <SplitText value={previewProject.title} id={`${previewProject._id}-title`} />
                      </h2>
                    </ApothecarySlot>

                    <ApothecarySlot direction="row" height="flex" className="min-h-0 overflow-hidden">
                      <ApothecarySlot direction="col" width="56%">
                        <div
                          data-project-preview-image
                          className="relative h-full w-full overflow-hidden bg-[#d8d1bf]"
                        >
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
                            tag={<SplitText value="Date" id={`${previewProject._id}-date-tag`} />}
                            body={
                              <SplitText
                                value={formatPublishedDate(previewProject.publishedAt)}
                                id={`${previewProject._id}-date`}
                              />
                            }
                            className="pt-5"
                            bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                          />
                        </ApothecarySlot>
                        <ApothecarySlot direction="row" height="62%" className="overflow-hidden">
                          <ApothecaryTaggedText
                            tag={<SplitText value="Abstract" id={`${previewProject._id}-abstract-tag`} />}
                            body={<SplitText value={previewProject.notes} id={`${previewProject._id}-abstract`} />}
                            className="pt-5"
                            bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                          />
                        </ApothecarySlot>
                      </ApothecarySlot>
                    </ApothecarySlot>

                    <ApothecarySlot direction="row" height="flex" className="min-h-0 overflow-hidden">
                      <ApothecaryTaggedText
                        tag={<SplitText value="Guiding Questions" id={`${previewProject._id}-questions-tag`} />}
                        body={
                          <QuestionClampedText
                            id={`${previewProject._id}-questions`}
                            value={previewProject.guidingQuestions}
                            maxLines={6}
                          />
                        }
                        className="pt-5"
                        bodyClassName="text-[clamp(1.1rem,1.35vw,1.7rem)] leading-[1.22]"
                      />
                    </ApothecarySlot>
                  </ApothecarySlot>
                </ApothecarySlot>
              </div>
            ) : (
              <div className="h-full w-full" aria-hidden="true" />
            )}
          </div>

          <section className="relative min-h-0 px-6">
            <span
              ref={listDividerLineRef}
              className="ui-line-v pointer-events-none absolute inset-y-0 left-0 w-[2.5px] max-[900px]:hidden"
              data-line-draw="vertical"
              data-line-anchor="start"
              style={{ clipPath: HIDDEN_VERTICAL_TOP_CLIP_PATH, WebkitClipPath: HIDDEN_VERTICAL_TOP_CLIP_PATH }}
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
