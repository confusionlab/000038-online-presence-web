import {type PortableTextComponents} from "next-sanity";

import {GridBlock} from "@/components/GridBlock";
import {HorizontalLineSectionInfo} from "@/components/HorizontalLineSectionInfo";
import {SectionInfo} from "@/components/SectionInfo";
import {type FilmVideo, type MultimediaComponent, type MediaItem, GRID_COLUMNS_CLASS} from "@/components/media/types";
import {FilmVideoSection} from "@/components/media/FilmVideoSection";
import {MediaCollection} from "@/components/media/MediaCollection";
import {StickyScrollMultimedia} from "@/components/media/StickyScrollMultimedia";

const BODY_TEXT_WIDTH_CLASS = "relative z-20 mx-auto m-0 w-full max-w-[43rem]";

function renderCarousel(
  items: MediaItem[],
  sectionInfo: MultimediaComponent["sectionInfo"],
) {
  const hasSectionInfo =
    typeof sectionInfo?.heading === "string"
    && sectionInfo.heading.trim().length > 0
    && typeof sectionInfo?.body === "string"
    && sectionInfo.body.trim().length > 0;
  const position = sectionInfo?.position ?? "left";
  const isRight = position === "right";

  return (
    <section className="not-prose relative left-1/2 my-[clamp(4.5rem,7.2vw,7.875rem)] w-screen -translate-x-1/2">
      {hasSectionInfo && (
        <div className={`mb-4 flex w-full px-[clamp(1.5rem,3vw,3.5rem)] ${isRight ? "justify-end" : "justify-start"}`}>
          <SectionInfo
            heading={sectionInfo?.heading ?? ""}
            tag={sectionInfo?.tag ?? ""}
            body={sectionInfo?.body ?? ""}
          />
        </div>
      )}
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
        <SectionInfo
          heading={sectionInfo.heading ?? ""}
          tag={sectionInfo.tag ?? ""}
          body={sectionInfo.body ?? ""}
          className={isRight ? "lg:order-2" : "lg:order-1"}
        />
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

type ParsedVideoEmbed = {
  embedUrl: string;
  provider: "youtube" | "vimeo";
  sourceUrl: string;
};

function parseVideoEmbedUrl(rawUrl: unknown): ParsedVideoEmbed | null {
  if (typeof rawUrl !== "string" || rawUrl.trim().length === 0) return null;
  const sourceUrl = rawUrl.trim();

  try {
    const url = new URL(sourceUrl);
    const hostname = url.hostname.toLowerCase();

    if (hostname.includes("youtu.be")) {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id
        ? {embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, provider: "youtube", sourceUrl}
        : null;
    }

    if (hostname.includes("youtube.com")) {
      if (url.pathname.startsWith("/embed/")) {
        const id = url.pathname.split("/").filter(Boolean)[1];
        return id
          ? {embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, provider: "youtube", sourceUrl}
          : null;
      }

      if (url.pathname.startsWith("/shorts/")) {
        const id = url.pathname.split("/").filter(Boolean)[1];
        return id
          ? {embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, provider: "youtube", sourceUrl}
          : null;
      }

      const id = url.searchParams.get("v");
      return id
        ? {embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, provider: "youtube", sourceUrl}
        : null;
    }

    if (hostname.includes("vimeo.com")) {
      if (hostname.includes("player.vimeo.com") && url.pathname.startsWith("/video/")) {
        const id = url.pathname.split("/").filter(Boolean)[1];
        return id
          ? {embedUrl: `https://player.vimeo.com/video/${id}`, provider: "vimeo", sourceUrl}
          : null;
      }

      const id = url.pathname.split("/").filter(Boolean)[0];
      return id
        ? {embedUrl: `https://player.vimeo.com/video/${id}`, provider: "vimeo", sourceUrl}
        : null;
    }
  } catch {
    return null;
  }

  return null;
}

async function getVideoAspectRatio(parsed: ParsedVideoEmbed): Promise<number> {
  const fallbackRatio = 16 / 9;
  const oembedUrl = parsed.provider === "youtube"
    ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(parsed.sourceUrl)}`
    : `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(parsed.sourceUrl)}`;

  try {
    const response = await fetch(oembedUrl, {next: {revalidate: 3600}});
    if (!response.ok) return fallbackRatio;
    const payload = await response.json() as {width?: unknown; height?: unknown};
    const width = typeof payload.width === "number" ? payload.width : Number(payload.width);
    const height = typeof payload.height === "number" ? payload.height : Number(payload.height);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return fallbackRatio;
    const ratio = width / height;
    return ratio > 0.2 && ratio < 5 ? ratio : fallbackRatio;
  } catch {
    return fallbackRatio;
  }
}

async function VideoEmbedSection({value}: {value: VideoEmbedBlock}) {
  const parsed = parseVideoEmbedUrl(value?.url);
  const caption = typeof value?.caption === "string" ? value.caption.trim() : "";
  if (!parsed) return null;

  const ratio = await getVideoAspectRatio(parsed);

  return (
    <section className="not-prose my-[clamp(4.5rem,7.2vw,7.875rem)]">
      <div className="w-full">
        <div
          className="relative mx-auto w-full overflow-hidden bg-black"
          style={{
            aspectRatio: `${ratio}`,
            maxWidth: `min(100%, calc(90vh * ${ratio}))`,
          }}
        >
          <iframe
            src={parsed.embedUrl}
            title={caption || "Embedded video"}
            className="absolute inset-0 block h-full w-full border-0 bg-black"
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
          />
        </div>
        {caption && (
          <p className="mx-auto mt-3 w-full max-w-[43rem] text-left text-[clamp(1rem,0.3vw+0.9rem,1.1rem)] leading-[1.35] text-[#3a3a39] [font-family:'EBGaramondCustom','EB_Garamond',serif]">
            {caption}
          </p>
        )}
      </div>
    </section>
  );
}

export const portableTextComponents: PortableTextComponents = {
  block: {
    normal: ({children}) => (
      <p className={`${BODY_TEXT_WIDTH_CLASS} text-left text-[clamp(1.12rem,0.4vw+1rem,1.5rem)] leading-[1.46] tracking-[0.004em] text-[#1b1b1a] [font-family:'EBGaramondCustom','EB_Garamond',serif]`}>
        {children}
      </p>
    ),
    h1: ({children}) => (
      <h1 className={`${BODY_TEXT_WIDTH_CLASS} pt-32 text-balance text-left text-[clamp(2.2rem,1.8vw+1.6rem,3.6rem)] leading-[1.05] tracking-[-0.01em] text-[#141413] [font-family:'EBGaramondCustom','EB_Garamond',serif]`}>
        {children}
      </h1>
    ),
    h2: ({children}) => (
      <h2 className={`${BODY_TEXT_WIDTH_CLASS} text-left text-[clamp(1.9rem,1.2vw+1.45rem,2.9rem)] leading-[1.1] tracking-[-0.008em] text-[#161615] [font-family:'EBGaramondCustom','EB_Garamond',serif]`}>
        {children}
      </h2>
    ),
    h3: ({children}) => (
      <h3 className={`${BODY_TEXT_WIDTH_CLASS} text-left text-[clamp(1.62rem,0.9vw+1.25rem,2.35rem)] leading-[1.14] tracking-[-0.006em] text-[#181817] [font-family:'EBGaramondCustom','EB_Garamond',serif]`}>
        {children}
      </h3>
    ),
    h4: ({children}) => (
      <h4 className={`${BODY_TEXT_WIDTH_CLASS} text-left text-[clamp(1.4rem,0.65vw+1.12rem,1.95rem)] leading-[1.18] tracking-[-0.004em] text-[#1a1a19] [font-family:'EBGaramondCustom','EB_Garamond',serif]`}>
        {children}
      </h4>
    ),
    h5: ({children}) => (
      <h5 className={`${BODY_TEXT_WIDTH_CLASS} text-left text-[clamp(1.24rem,0.42vw+1.06rem,1.58rem)] leading-[1.25] tracking-[0.001em] text-[#1a1a19] [font-family:'EBGaramondCustom','EB_Garamond',serif]`}>
        {children}
      </h5>
    ),
    h6: ({children}) => (
      <h6 className={`${BODY_TEXT_WIDTH_CLASS} text-left text-[clamp(1.16rem,0.32vw+1.02rem,1.42rem)] leading-[1.3] tracking-[0.004em] text-[#1b1b1a] [font-family:'EBGaramondCustom','EB_Garamond',serif]`}>
        {children}
      </h6>
    ),
    blockquote: ({children}) => (
      <blockquote className={`${BODY_TEXT_WIDTH_CLASS} relative text-left text-[clamp(1.18rem,0.5vw+1.02rem,1.42rem)] italic leading-[1.44] tracking-[0.003em] text-[#232322] [font-family:'EBGaramondCustom','EB_Garamond',serif] before:absolute before:bottom-[0.08em] before:left-[-0.9rem] before:top-[0.08em] before:w-[2.5px] before:bg-[#2f3334]/55`}>
        {children}
      </blockquote>
    ),
  },
  types: {
    videoEmbed: ({value}: {value: VideoEmbedBlock}) => <VideoEmbedSection value={value} />,
    filmVideo: ({value}: {value: FilmVideo}) => <FilmVideoSection value={value} />,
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
      if (value.layout === "gridFrame") {
        const first = items[0];
        const centerImage = first && first._type === "mediaImage" ? first : null;
        return (
          <GridBlock
            heading={value?.gridSlots?.heading ?? value?.title}
            topLeftText={value?.gridSlots?.topLeftText}
            topRightText={value?.gridSlots?.topRightText}
            bottomText={
              value?.gridSlots?.bottomText
              ?? [value?.gridSlots?.bottomLeftText, value?.gridSlots?.bottomRightText]
                .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
                .join(" ")
            }
            backgroundStyle={value?.backgroundStyle ?? "grid"}
            centerImage={centerImage}
            centerImageUrl={centerImage?.demoSrc ?? null}
            centerImageAlt={centerImage?.alt}
          />
        );
      }

      if (!items.length) return null;
      const sectionInfo = value.sectionInfo;
      const stickyInfo = value.stickyInfo;
      const hasSectionInfo =
        (value.layout === "grid" || value.layout === "carousel")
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

      return renderCarousel(items, sectionInfo);
    },
  },
};
