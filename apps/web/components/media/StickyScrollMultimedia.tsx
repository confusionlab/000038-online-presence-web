"use client";

import {type CSSProperties, useEffect, useMemo, useRef, useState} from "react";
import Image from "next/image";

import {Line} from "@/components/Line";
import {TaggedBody} from "@/components/TaggedBody";

import {AdaptiveVideo} from "./AdaptiveVideo";
import {
  type MediaItem,
  buildMediaImageUrl,
  resolveLegacyVideoUrl,
  resolveMuxPlaybackId,
  resolveMuxStaticMp4Url,
  resolveVideoDurationSeconds,
  resolveVideoPosterUrl,
} from "./types";

type StickyScrollMultimediaProps = {
  title?: string;
  items: MediaItem[];
  tocItems?: string[];
  tag?: string;
  body?: string;
};

const BASE_SEGMENT_VH = 70;
const STICKY_OFFSET_VH = 50;
const EDGE_SEGMENT_MULTIPLIER = 1.5;

function getTocLabels(items: MediaItem[], tocItems: string[] | undefined): string[] {
  const cleanToc = Array.isArray(tocItems)
    ? tocItems.filter((item) => typeof item === "string" && item.trim().length > 0)
    : [];

  return items.map((item, index) => {
    const explicit = cleanToc[index];
    if (explicit) return explicit;
    if (typeof item.caption === "string" && item.caption.trim().length > 0) return item.caption.trim();
    return `Item ${index + 1}`;
  });
}

export function StickyScrollMultimedia({
  title,
  items,
  tocItems,
  tag,
  body,
}: StickyScrollMultimediaProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const tocLabels = useMemo(() => getTocLabels(items, tocItems), [items, tocItems]);
  const sectionWeights = useMemo(
    () =>
      items.map((_, index) => {
        const isEdge = index === 0 || index === items.length - 1;
        return isEdge ? EDGE_SEGMENT_MULTIPLIER : 1;
      }),
    [items]
  );
  const totalSectionWeight = useMemo(
    () => sectionWeights.reduce((sum, weight) => sum + weight, 0),
    [sectionWeights]
  );
  const normalizedBoundaries = useMemo(() => {
    const safeTotalWeight = Math.max(totalSectionWeight, 1);
    return sectionWeights.reduce<number[]>((boundaries, weight, index) => {
      const previousBoundary = index > 0 ? boundaries[index - 1] : 0;
      const cumulativeWeight = previousBoundary * safeTotalWeight + weight;
      return [...boundaries, cumulativeWeight / safeTotalWeight];
    }, []);
  }, [sectionWeights, totalSectionWeight]);
  const safeActiveIndex = Math.min(activeIndex, Math.max(items.length - 1, 0));
  const activeItem = items[safeActiveIndex] ?? items[0];
  const rangeVh = STICKY_OFFSET_VH + totalSectionWeight * BASE_SEGMENT_VH;

  useEffect(() => {
    if (!sectionRef.current || items.length <= 1) return;

    let rafId = 0;
    const sectionEl = sectionRef.current;

    const updateActiveIndex = () => {
      rafId = 0;
      const rect = sectionEl.getBoundingClientRect();
      const scrollRange = Math.max(rect.height - window.innerHeight, 1);
      const rawProgress = (-rect.top) / scrollRange;
      const progress = Math.min(1, Math.max(0, rawProgress));
      const thresholdIndex = normalizedBoundaries.findIndex((boundary) => progress < boundary);
      const nextIndex = thresholdIndex === -1 ? items.length - 1 : thresholdIndex;

      setActiveIndex((prev) => (prev === nextIndex ? prev : nextIndex));
    };

    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateActiveIndex);
    };

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, {passive: true});
    window.addEventListener("resize", scheduleUpdate);

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [items.length, normalizedBoundaries]);

  if (!items.length || !activeItem) return null;

  const videoUrl = activeItem._type === "mediaVideo"
    ? resolveLegacyVideoUrl(activeItem)
    : null;
  const playbackId = activeItem._type === "mediaVideo"
    ? resolveMuxPlaybackId(activeItem)
    : null;
  const staticMp4Url = activeItem._type === "mediaVideo"
    ? resolveMuxStaticMp4Url(activeItem)
    : null;
  const videoPosterUrl = activeItem._type === "mediaVideo"
    ? resolveVideoPosterUrl(activeItem, {width: 1800})
    : null;
  const videoMimeType = activeItem._type === "mediaVideo" ? activeItem.mimeType ?? "video/webm" : null;
  const preferMp4 = activeItem._type === "mediaVideo"
    ? (resolveVideoDurationSeconds(activeItem) ?? 0) <= 15
    : false;

  const imageUrl = activeItem._type === "mediaImage"
    ? activeItem.demoSrc ?? (activeItem.asset ? buildMediaImageUrl(activeItem, {width: 2200, height: 1400}) : null)
    : null;
  const stickyTextureStyle: CSSProperties = {
    backgroundImage: "url('/images/ui/paper-texture-seamless.jpeg')",
    backgroundRepeat: "repeat",
    backgroundSize: "680px 680px",
    backgroundAttachment: "fixed",
    WebkitMaskImage: "linear-gradient(to bottom, transparent 0, black 10vh, black calc(100% - 10vh), transparent 100%)",
    maskImage: "linear-gradient(to bottom, transparent 0, black 10vh, black calc(100% - 10vh), transparent 100%)",
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskSize: "100% 100%",
    maskSize: "100% 100%",
  };

  return (
    <section
      ref={sectionRef}
      className="not-prose relative isolate w-full"
      style={{height: `${rangeVh}vh`}}
      aria-label="Sticky scroll multimedia"
    >
      <div className="sticky top-0 relative z-0 flex min-h-screen items-center">
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 -z-20 h-[120vh] w-screen -translate-x-1/2 -translate-y-1/2"
          style={stickyTextureStyle}
        />
        <div className="relative z-10 grid w-full items-end gap-8 lg:grid-cols-[minmax(0,1fr)_320px] xl:gap-10">
          <div className="min-w-0">
            {title && (
              <h3 className="mb-3 text-[clamp(26px,4vw,68px)] leading-[0.9] tracking-[-0.02em] text-[#2f3334] [font-family:var(--font-confusion-sans)]">
                {title}
              </h3>
            )}

            <div className="relative aspect-[7/5] w-full overflow-hidden bg-neutral-100">
              {activeItem._type === "mediaVideo" && (playbackId || videoUrl) ? (
                <AdaptiveVideo
                  key={`video-${safeActiveIndex}`}
                  playbackId={playbackId}
                  mp4Src={staticMp4Url}
                  preferMp4={preferMp4}
                  src={videoUrl}
                  mimeType={videoMimeType ?? "video/webm"}
                  className="h-full w-full object-cover"
                  autoPlay
                  loop
                  muted
                  playsInline
                  preload="metadata"
                  poster={videoPosterUrl ?? undefined}
                  ariaLabel={activeItem.accessibilityText || activeItem.caption || "Sticky media video"}
                />
              ) : activeItem._type === "mediaImage" && imageUrl ? (
                <Image
                  key={`image-${safeActiveIndex}`}
                  src={imageUrl}
                  alt={activeItem.alt ?? `Sticky media item ${safeActiveIndex + 1}`}
                  width={2200}
                  height={1400}
                  sizes="(min-width: 1280px) 70vw, (min-width: 1024px) 66vw, 100vw"
                  className="h-full w-full object-cover"
                  priority={safeActiveIndex === 0}
                />
              ) : null}
            </div>
          </div>

          <aside className="w-full max-w-[320px] justify-self-end">
            <Line className="mb-4" />
            <ol className="mb-4 grid w-full gap-y-2">
              {tocLabels.map((label, index) => {
                const isActive = index === safeActiveIndex;
                return (
                  <li
                    key={`${label}-${index}`}
                    className={`w-full text-[clamp(18px,1.2vw,22px)] leading-none tracking-[0.01em] [font-family:'TypewriterCustom','Courier_New',monospace] ${isActive ? "text-[#111]" : "text-[#8a8a8a]"}`}
                  >
                    <div className="grid w-full grid-cols-[32px_minmax(0,1fr)] items-center">
                      <span className="block w-full">{String(index + 1).padStart(2, "0")}</span>
                      <span className="block w-full">{label}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
            <Line className="mb-4" />
            <TaggedBody
              tag={tag ?? ""}
              body={body ?? ""}
              className="[&>p:first-child]:text-[11px] [&>p:last-child]:text-[11px] [&>p:last-child]:leading-[1.06]"
            />
            <Line className="mt-4" />
          </aside>
        </div>
      </div>
    </section>
  );
}
