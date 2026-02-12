import {type PortableTextComponents} from "next-sanity";

import {HorizontalLineSectionInfo} from "@/components/HorizontalLineSectionInfo";
import {SectionInfo} from "@/components/SectionInfo";
import {type MultimediaComponent, type MediaItem, GRID_COLUMNS_CLASS} from "@/components/media/types";
import {MediaCollection} from "@/components/media/MediaCollection";
import {StickyScrollMultimedia} from "@/components/media/StickyScrollMultimedia";

function renderCarousel(items: MediaItem[]) {
  return (
    <section className="not-prose relative left-1/2 my-[clamp(4.5rem,7.2vw,7.875rem)] w-screen -translate-x-1/2">
      <MediaCollection items={items} layout="carousel" />
    </section>
  );
}

function renderGrid(items: MediaItem[], columns: number | undefined) {
  const safeColumns = columns && GRID_COLUMNS_CLASS[columns] ? columns : 3;

  return (
    <section className="not-prose my-[clamp(4.5rem,7.2vw,7.875rem)]">
      <MediaCollection items={items} layout="grid" columns={safeColumns} />
    </section>
  );
}

function renderGridWithSectionInfo(
  items: MediaItem[],
  columns: number | undefined,
  sectionInfo: NonNullable<MultimediaComponent["sectionInfo"]>,
) {
  const safeColumns = columns && GRID_COLUMNS_CLASS[columns] ? columns : 3;
  const isRight = sectionInfo.position === "right";

  return (
    <section className="not-prose my-[clamp(4.5rem,7.2vw,7.875rem)]">
      <div className="flex flex-col lg:flex-row items-start gap-8">
        <SectionInfo heading={sectionInfo.heading ?? ""} tag={sectionInfo.tag ?? ""} body={sectionInfo.body ?? ""} className={isRight ? "lg:order-2" : "lg:order-1"} />
        <div className={`grow min-w-0 ${isRight ? "lg:order-1" : "lg:order-2"}`}>
          <MediaCollection items={items} layout="grid" columns={safeColumns} />
        </div>
      </div>
    </section>
  );
}

function renderStickyScroll(
  items: MediaItem[],
  stickyInfo: MultimediaComponent["stickyInfo"],
) {
  return (
    <section className="not-prose my-0">
      <StickyScrollMultimedia
        title={stickyInfo?.title}
        items={items}
        tocItems={stickyInfo?.tocItems}
        tag={stickyInfo?.tag}
        body={stickyInfo?.body}
      />
    </section>
  );
}

type SectionTextBlock = {
  headingLines?: unknown;
  body?: unknown;
};

type VideoEmbedBlock = {
  url?: unknown;
  caption?: unknown;
};

function parseVideoEmbedUrl(rawUrl: unknown) {
  if (typeof rawUrl !== "string" || rawUrl.trim().length === 0) return null;

  try {
    const url = new URL(rawUrl);
    const hostname = url.hostname.toLowerCase();

    if (hostname.includes("youtu.be")) {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }

    if (hostname.includes("youtube.com")) {
      if (url.pathname.startsWith("/embed/")) {
        const id = url.pathname.split("/").filter(Boolean)[1];
        return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
      }

      if (url.pathname.startsWith("/shorts/")) {
        const id = url.pathname.split("/").filter(Boolean)[1];
        return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
      }

      const id = url.searchParams.get("v");
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }

    if (hostname.includes("vimeo.com")) {
      if (hostname.includes("player.vimeo.com") && url.pathname.startsWith("/video/")) {
        const id = url.pathname.split("/").filter(Boolean)[1];
        return id ? `https://player.vimeo.com/video/${id}` : null;
      }

      const id = url.pathname.split("/").filter(Boolean)[0];
      return id ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }

  return null;
}

export const portableTextComponents: PortableTextComponents = {
  block: {
    normal: ({children}) => (
      <p className="mx-auto m-0 max-w-[68ch] text-left text-[clamp(1.12rem,0.4vw+1rem,1.33rem)] leading-[1.46] tracking-[0.004em] text-[#1b1b1a] [font-family:'EBGaramondCustom','EB_Garamond',serif]">
        {children}
      </p>
    ),
  },
  types: {
    videoEmbed: ({value}: {value: VideoEmbedBlock}) => {
      const embedUrl = parseVideoEmbedUrl(value?.url);
      const caption = typeof value?.caption === "string" ? value.caption.trim() : "";
      if (!embedUrl) return null;

      return (
        <section className="not-prose my-[clamp(4.5rem,7.2vw,7.875rem)]">
          <div className="mx-auto w-full max-w-[1100px]">
            <div className="relative aspect-video w-full overflow-hidden bg-neutral-100">
              <iframe
                src={embedUrl}
                title={caption || "Embedded video"}
                className="h-full w-full border-0"
                loading="lazy"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
              />
            </div>
            {caption && (
              <p className="mx-auto mt-3 max-w-[68ch] text-left text-[clamp(1rem,0.3vw+0.9rem,1.1rem)] leading-[1.35] text-[#3a3a39] [font-family:'EBGaramondCustom','EB_Garamond',serif]">
                {caption}
              </p>
            )}
          </div>
        </section>
      );
    },
    sectionText: ({value}: {value: SectionTextBlock}) => {
      const headingLines = Array.isArray(value?.headingLines)
        ? value.headingLines.filter((line): line is string => typeof line === "string" && line.trim().length > 0).slice(0, 3)
        : [];
      const body = typeof value?.body === "string" ? value.body : "";

      if (!headingLines.length || !body.trim().length) return null;

      return (
        <section className="not-prose my-[clamp(4.5rem,7.2vw,7.875rem)]">
          <HorizontalLineSectionInfo headingLines={headingLines} body={body} />
        </section>
      );
    },
    multimediaComponent: ({value}: {value: MultimediaComponent}) => {
      const items = Array.isArray(value?.items) ? value.items : [];
      if (!items.length) return null;
      const sectionInfo = value.sectionInfo;
      const stickyInfo = value.stickyInfo;
      const hasSectionInfo =
        value.layout === "grid"
        && typeof sectionInfo?.heading === "string"
        && sectionInfo.heading.trim().length > 0
        && typeof sectionInfo?.body === "string"
        && sectionInfo.body.trim().length > 0;

      if (value.layout === "stickyScroll") {
        return renderStickyScroll(items, stickyInfo);
      }

      if (value.layout === "grid") {
        if (hasSectionInfo) {
          return renderGridWithSectionInfo(items, value.columns, {
            heading: sectionInfo?.heading,
            tag: sectionInfo?.tag,
            body: sectionInfo?.body,
            position: sectionInfo?.position,
          });
        }

        return renderGrid(items, value.columns);
      }

      return renderCarousel(items);
    },
  },
};
