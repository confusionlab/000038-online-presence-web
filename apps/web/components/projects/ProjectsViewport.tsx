"use client";

import gsap from "gsap";
import Image from "next/image";
import { stegaClean } from "next-sanity";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { ApothecarySlot } from "@/components/ApothecarySlot";
import { appendLineDraw, primeLineDraw } from "@/components/animations/lineDraw";
import { ApothecaryTaggedText } from "@/components/ApothecaryTaggedText";
import { Line } from "@/components/Line";
import { ProjectsList, type ProjectsListItem } from "@/components/projects/ProjectsList";

type ProjectsViewportProps = {
  projects: ProjectsListItem[];
};
type PreviewPhase = "hidden" | "entering" | "visible" | "exiting";

const FULL_CLIP_PATH = "inset(0% 0% 0% 0%)";
const HIDDEN_HORIZONTAL_LEFT_CLIP_PATH = "inset(0% 0% 0% 100%)";
const HIDDEN_VERTICAL_TOP_CLIP_PATH = "inset(0% 0% 100% 0%)";
const HIDDEN_VERTICAL_BOTTOM_CLIP_PATH = "inset(100% 0% 0% 0%)";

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
  const normalized = stegaClean(value).replace(/\s+/g, " ").trim();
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
  const previewMediaRowHeightPx = 460;
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [previewProject, setPreviewProject] = useState<ProjectsListItem | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const previewProjectRef = useRef<ProjectsListItem | null>(null);
  const previewRootRef = useRef<HTMLDivElement | null>(null);
  const leftLineWrapRef = useRef<HTMLDivElement | null>(null);
  const listDividerLineRef = useRef<HTMLSpanElement | null>(null);
  const previewTimelineRef = useRef<gsap.core.Timeline | null>(null);
  const previewModeRef = useRef<"none" | "enter" | "instant">("none");
  const previewPhaseRef = useRef<PreviewPhase>("hidden");
  const previewTitleContainerRef = useRef<HTMLDivElement | null>(null);
  const previewTitleRef = useRef<HTMLHeadingElement | null>(null);
  const dateMetaMeasureRef = useRef<HTMLDivElement | null>(null);
  const [previewMetaHeight, setPreviewMetaHeight] = useState(0);
  const projectsTitle = "Projects";

  const findProjectById = useCallback(
    (projectId: string) => projects.find((project) => project._id === projectId) ?? null,
    [projects]
  );

  const syncPreviewMetaHeight = useCallback(() => {
    const dateMetaMeasureElement = dateMetaMeasureRef.current;
    if (!dateMetaMeasureElement) return;

    const measuredHeight = dateMetaMeasureElement.getBoundingClientRect().height;
    const nextHeight = Math.ceil(measuredHeight);
    if (nextHeight <= 0) return;

    setPreviewMetaHeight((currentHeight) => (currentHeight === nextHeight ? currentHeight : nextHeight));
  }, []);

  useLayoutEffect(() => {
    if (!previewProject) return;

    syncPreviewMetaHeight();

    const resizeTarget = dateMetaMeasureRef.current;
    if (!resizeTarget) return;

    const resizeObserver = new ResizeObserver(() => {
      syncPreviewMetaHeight();
    });

    resizeObserver.observe(resizeTarget);
    window.addEventListener("resize", syncPreviewMetaHeight);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", syncPreviewMetaHeight);
    };
  }, [previewProject, syncPreviewMetaHeight]);

  const collectPreviewTargets = useCallback(() => {
    const lines: HTMLElement[] = [];

    const leftLine = leftLineWrapRef.current?.querySelector<HTMLElement>("[data-line-draw]");
    if (leftLine) lines.push(leftLine);
    if (listDividerLineRef.current) lines.push(listDividerLineRef.current);
    if (previewRootRef.current) {
      lines.push(...Array.from(previewRootRef.current.querySelectorAll<HTMLElement>("[data-line-draw]")));
    }

    const texts = previewRootRef.current
      ? Array.from(previewRootRef.current.querySelectorAll<HTMLElement>("[data-project-preview-text]"))
      : [];
    const images = previewRootRef.current
      ? Array.from(previewRootRef.current.querySelectorAll<HTMLElement>("[data-project-preview-image]"))
      : [];

    return { lines, texts, images };
  }, []);

  const fitPreviewTitle = useCallback(() => {
    const container = previewTitleContainerRef.current;
    const title = previewTitleRef.current;
    if (!container || !title) return;

    const baseFontSize = Number.parseFloat(title.dataset.baseFontSize ?? "");
    if (!Number.isFinite(baseFontSize)) {
      title.dataset.baseFontSize = window.getComputedStyle(title).fontSize;
      title.style.fontSize = "";
    }

    const measuredBaseFont = Number.parseFloat(title.dataset.baseFontSize ?? "0");
    if (!Number.isFinite(measuredBaseFont) || measuredBaseFont <= 0) return;

    const available = container.clientWidth;
    title.style.fontSize = "";
    const needed = title.scrollWidth;
    if (available <= 0 || needed <= 0) return;

    const scale = Math.min(1, available / needed);
    const clampedScale = Math.max(0.55, scale);
    title.style.fontSize = `${Math.floor(measuredBaseFont * clampedScale)}px`;
  }, []);

  useLayoutEffect(() => {
    if (!previewProject) return;

    fitPreviewTitle();
    const container = previewTitleContainerRef.current;
    if (!container) return;

    const onResize = () => requestAnimationFrame(fitPreviewTitle);
    const resizeObserver = new ResizeObserver(() => onResize());

    resizeObserver.observe(container);
    window.addEventListener("resize", onResize);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [fitPreviewTitle, previewProject]);

  const clearPreviewAnimation = useCallback(() => {
    previewTimelineRef.current?.kill();
    previewTimelineRef.current = null;
  }, []);

  const setPreviewFullyVisible = useCallback(() => {
    const { lines, texts, images } = collectPreviewTargets();
    setLinesToFull(lines);
    gsap.set(texts, { autoAlpha: 1 });
    gsap.set(images, { autoAlpha: 1 });
  }, [collectPreviewTargets]);

  const animatePreviewOut = useCallback(() => {
    const currentPreview = previewProjectRef.current;
    if (!currentPreview) return;
    if (previewPhaseRef.current === "hidden" || previewPhaseRef.current === "exiting") return;

    previewPhaseRef.current = "exiting";

    const { lines, texts, images } = collectPreviewTargets();
    if (lines.length === 0 && texts.length === 0 && images.length === 0) {
      setPreviewProject(null);
      previewPhaseRef.current = "hidden";
      return;
    }

    clearPreviewAnimation();
    previewTimelineRef.current = gsap.timeline({
      defaults: { ease: "sine.inOut" },
      onComplete: () => {
        previewTimelineRef.current = null;
        setPreviewProject(null);
        previewPhaseRef.current = "hidden";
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
      texts,
        {
          autoAlpha: 0,
          duration: 0.2,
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
    previewPhaseRef.current = "hidden";
  }, [collectPreviewTargets, previewProject]);

  useLayoutEffect(() => {
    if (!previewProject) return;

    const mode = previewModeRef.current;
    const { lines, texts, images } = collectPreviewTargets();

    if (mode === "enter") {
      clearPreviewAnimation();
      setLinesToHidden(lines);
      gsap.set(texts, { autoAlpha: 0 });
      gsap.set(images, { autoAlpha: 0 });

      previewTimelineRef.current = gsap.timeline({
        defaults: { ease: "sine.inOut" },
        onComplete: () => {
          previewTimelineRef.current = null;
          setPreviewFullyVisible();
          previewPhaseRef.current = "visible";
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
        texts,
        {
          autoAlpha: 1,
          duration: 0.24,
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
      if (!previewTimelineRef.current) {
        setPreviewFullyVisible();
        previewPhaseRef.current = "visible";
      }
    }

    previewModeRef.current = "none";
  }, [clearPreviewAnimation, collectPreviewTargets, findProjectById, previewProject, setPreviewFullyVisible]);

  useEffect(() => {
    return () => {
      clearPreviewAnimation();
      previewPhaseRef.current = "hidden";
    };
  }, [clearPreviewAnimation]);

  const handleHoveredIdChange = (nextHoveredId: string | null) => {
    setHoveredId(nextHoveredId);

    if (nextHoveredId) {
      const nextProject = findProjectById(nextHoveredId);
      if (!nextProject) return;

      const currentPhase = previewPhaseRef.current;

      if (currentPhase === "hidden") {
        previewModeRef.current = "enter";
        previewPhaseRef.current = "entering";
        setPreviewProject(nextProject);
        return;
      }

      if (currentPhase === "entering") {
        if (previewProjectRef.current?._id === nextHoveredId) return;
        setPreviewProject(nextProject);
        return;
      }

      if (currentPhase === "exiting") {
        clearPreviewAnimation();
        previewModeRef.current = "enter";
        previewPhaseRef.current = "entering";
        setPreviewProject(nextProject);
        return;
      }

      if (previewProjectRef.current?._id === nextHoveredId) return;
      previewModeRef.current = "instant";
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
                  <ApothecarySlot direction="col" width="26%" className="overflow-hidden">
                    <ApothecarySlot
                      direction="row"
                      className="overflow-hidden"
                      style={previewMetaHeight > 0 ? { height: `${previewMetaHeight}px` } : undefined}
                    >
                      <div ref={dateMetaMeasureRef}>
                        <ApothecaryTaggedText
                          tag={<span data-project-preview-text>Date</span>}
                          body={
                            <span data-project-preview-text>
                              {formatPublishedDate(previewProject.publishedAt)}
                            </span>
                          }
                          size="compact"
                          className="pt-5"
                        />
                      </div>
                    </ApothecarySlot>
                    <ApothecarySlot direction="row" className="overflow-hidden h-fit">
                      <ApothecaryTaggedText
                        tag={<span data-project-preview-text>Tags</span>}
                        body={<span data-project-preview-text>{previewProject.tags}</span>}
                        size="compact"
                        className="pt-5"
                      />
                    </ApothecarySlot>
                  </ApothecarySlot>

                    <ApothecarySlot direction="col" width="flex" className="overflow-visible">
                      <ApothecarySlot
                        direction="row"
                        className="shrink-0 items-center justify-center overflow-visible px-6 py-0"
                        style={previewMetaHeight > 0 ? { height: `${previewMetaHeight}px` } : undefined}
                      >
                      <div
                        ref={previewTitleContainerRef}
                        className="flex h-full w-full items-center justify-center overflow-visible"
                      >
                        <h2
                          ref={previewTitleRef}
                          data-project-preview-text
                          className="m-0 whitespace-nowrap text-center text-[clamp(30px,4.1vw,64px)] leading-[0.94] tracking-[-0.015em] text-[#111] [font-family:var(--font-confusion-sans)]"
                        >
                          {previewProject.title}
                        </h2>
                      </div>
                    </ApothecarySlot>

                    <ApothecarySlot
                      direction="row"
                      height={previewMediaRowHeightPx}
                      className="shrink-0 overflow-hidden"
                    >
                      <ApothecarySlot direction="col" className="overflow-hidden shrink-0">
                        <div
                          data-project-preview-image
                          className="relative h-full aspect-[3/4] overflow-hidden bg-[#d8d1bf]"
                        >
                          {previewProject.imageUrl ? (
                            <Image
                              src={previewProject.imageUrl}
                              alt={previewProject.title}
                              fill
                              sizes="(max-width: 900px) 100vw, 45vw"
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[13px] uppercase tracking-[0.08em] text-[#5a5d5e] [font-family:var(--font-confusion-sans)]">
                              No Image
                            </div>
                          )}
                        </div>
                      </ApothecarySlot>

                      <ApothecarySlot direction="col" width="flex" className="min-w-0 overflow-hidden">
                        <ApothecarySlot direction="row" height="flex" className="min-h-0 overflow-hidden">
                          <ApothecaryTaggedText
                            tag={<span data-project-preview-text>Abstract</span>}
                            body={<span data-project-preview-text>{previewProject.abstract}</span>}
                            className="pt-5"
                          />
                        </ApothecarySlot>
                      </ApothecarySlot>
                    </ApothecarySlot>

                    <ApothecarySlot direction="row" height="flex" className="min-h-0 overflow-hidden">
                      <ApothecaryTaggedText
                        tag={<span data-project-preview-text>Guiding Questions</span>}
                        body={
                          <span data-project-preview-text>
                            <QuestionClampedText value={previewProject.guidingQuestions} maxLines={6} />
                          </span>
                        }
                        className="pt-5"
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
