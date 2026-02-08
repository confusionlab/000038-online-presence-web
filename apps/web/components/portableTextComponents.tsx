import {type PortableTextComponents} from "next-sanity";

import {SectionInfo} from "@/components/SectionInfo";
import {type MultimediaComponent, type MediaItem, GRID_COLUMNS_CLASS} from "@/components/media/types";
import {MediaCollection} from "@/components/media/MediaCollection";

function renderCarousel(items: MediaItem[]) {
  return (
    <section className="not-prose my-8">
      <MediaCollection items={items} layout="carousel" />
    </section>
  );
}

function renderGrid(items: MediaItem[], columns: number | undefined) {
  const safeColumns = columns && GRID_COLUMNS_CLASS[columns] ? columns : 3;

  return (
    <section className="not-prose my-8">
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
    <section className="not-prose my-8">
      <div className="flex flex-col lg:flex-row items-stretch gap-8">
        <SectionInfo heading={sectionInfo.heading ?? ""} tag={sectionInfo.tag ?? ""} body={sectionInfo.body ?? ""} className={isRight ? "lg:order-2" : "lg:order-1"} />
        <div className={`grow min-w-0 ${isRight ? "lg:order-1" : "lg:order-2"}`}>
          <MediaCollection items={items} layout="grid" columns={safeColumns} />
        </div>
      </div>
    </section>
  );
}

export const portableTextComponents: PortableTextComponents = {
  types: {
    multimediaComponent: ({value}: {value: MultimediaComponent}) => {
      const items = Array.isArray(value?.items) ? value.items : [];
      if (!items.length) return null;
      const sectionInfo = value.sectionInfo;
      const hasSectionInfo =
        value.layout === "grid"
        && typeof sectionInfo?.heading === "string"
        && sectionInfo.heading.trim().length > 0
        && typeof sectionInfo?.tag === "string"
        && sectionInfo.tag.trim().length > 0
        && typeof sectionInfo?.body === "string"
        && sectionInfo.body.trim().length > 0;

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
