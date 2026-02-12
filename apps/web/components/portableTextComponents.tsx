import {type PortableTextComponents} from "next-sanity";

import {HorizontalLineSectionInfo} from "@/components/HorizontalLineSectionInfo";
import {SectionInfo} from "@/components/SectionInfo";
import {type MultimediaComponent, type MediaItem, GRID_COLUMNS_CLASS} from "@/components/media/types";
import {MediaCollection} from "@/components/media/MediaCollection";
import {StickyScrollMultimedia} from "@/components/media/StickyScrollMultimedia";

function renderCarousel(items: MediaItem[]) {
  return (
    <section className="not-prose relative left-1/2 py-[clamp(4.5rem,7.2vw,7.875rem)] w-screen -translate-x-1/2">
      <MediaCollection items={items} layout="carousel" />
    </section>
  );
}

function renderGrid(items: MediaItem[], columns: number | undefined) {
  const safeColumns = columns && GRID_COLUMNS_CLASS[columns] ? columns : 3;

  return (
    <section className="not-prose py-[clamp(4.5rem,7.2vw,7.875rem)]">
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
    <section className="not-prose py-[clamp(4.5rem,7.2vw,7.875rem)]">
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
    <section className="not-prose py-[clamp(4.5rem,7.2vw,7.875rem)]">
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

export const portableTextComponents: PortableTextComponents = {
  block: {
    normal: ({children}) => (
      <p className="mx-auto m-0 max-w-[68ch] text-left text-[clamp(1.12rem,0.4vw+1rem,1.33rem)] leading-[1.46] tracking-[0.004em] text-[#1b1b1a] [font-family:'EBGaramondCustom','EB_Garamond',serif]">
        {children}
      </p>
    ),
  },
  types: {
    sectionText: ({value}: {value: SectionTextBlock}) => {
      const headingLines = Array.isArray(value?.headingLines)
        ? value.headingLines.filter((line): line is string => typeof line === "string" && line.trim().length > 0).slice(0, 3)
        : [];
      const body = typeof value?.body === "string" ? value.body : "";

      if (!headingLines.length || !body.trim().length) return null;

      return (
        <section className="not-prose py-[clamp(4.5rem,7.2vw,7.875rem)]">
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
        && typeof sectionInfo?.tag === "string"
        && sectionInfo.tag.trim().length > 0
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
