import {createImageUrlBuilder, type SanityImageSource} from "@sanity/image-url";
import Image from "next/image";
import {type PortableTextComponents} from "next-sanity";

import {client} from "@/sanity/client";

type MediaImage = {
  _type: "mediaImage";
  alt?: string;
  caption?: string;
  demoSrc?: string;
  asset?: {
    _ref?: string;
  };
};

type MediaVideo = {
  _type: "mediaVideo";
  caption?: string;
  accessibilityText?: string;
  demoSrc?: string;
  demoPosterSrc?: string;
  mimeType?: string;
  poster?: SanityImageSource;
  asset?: {
    _ref?: string;
  };
};

type MediaItem = MediaImage | MediaVideo;

type MultimediaComponent = {
  _type: "multimediaComponent";
  layout?: "carousel" | "grid";
  title?: string;
  columns?: number;
  items?: MediaItem[];
};

const {projectId, dataset} = client.config();

const imageBuilder = projectId && dataset ? createImageUrlBuilder({projectId, dataset}) : null;

const urlForImage = (source?: SanityImageSource) =>
  imageBuilder && source ? imageBuilder.image(source) : null;

const fileUrlForRef = (assetRef?: string) => {
  if (!assetRef || !projectId || !dataset) return null;

  const parts = assetRef.split("-");
  if (parts.length < 3 || parts[0] !== "file") return null;

  const extension = parts[parts.length - 1];
  const id = parts.slice(1, -1).join("-");

  if (!extension || !id) return null;
  return `https://cdn.sanity.io/files/${projectId}/${dataset}/${id}.${extension}`;
};

const GRID_COLUMNS_CLASS: Record<number, string> = {
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
};

function MediaItemCard({item, index}: {item: MediaItem; index: number}) {
  if (item._type === "mediaVideo") {
    const videoUrl = item.demoSrc ?? fileUrlForRef(item.asset?._ref);
    const posterUrl = item.demoPosterSrc ?? (item.poster ? urlForImage(item.poster)?.width(1400).url() : null);
    const mimeType = item.mimeType ?? "video/webm";

    if (!videoUrl) return null;

    return (
      <figure className="overflow-hidden rounded-xl border border-black/10 bg-neutral-100">
        <video
          className="h-full w-full object-cover"
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          poster={posterUrl ?? undefined}
          aria-label={item.accessibilityText || item.caption || "Video content"}
        >
          <source src={videoUrl} type={mimeType} />
        </video>
        {item.caption && <figcaption className="px-3 py-2 text-sm text-neutral-700">{item.caption}</figcaption>}
      </figure>
    );
  }

  const imageUrl = item.demoSrc ?? (item.asset ? urlForImage(item)?.width(1600).height(900).url() : null);
  if (!imageUrl) return null;

  return (
    <figure className="overflow-hidden rounded-xl border border-black/10 bg-neutral-100">
      <Image
        src={imageUrl}
        alt={item.alt ?? `Media item ${index + 1}`}
        width={1600}
        height={900}
        className="h-full w-full object-cover"
      />
      {item.caption && <figcaption className="px-3 py-2 text-sm text-neutral-700">{item.caption}</figcaption>}
    </figure>
  );
}

function renderCarousel(title: string | undefined, items: MediaItem[]) {
  return (
    <section className="not-prose my-8">
      {title && <h2 className="mb-3 text-xl font-semibold">{title}</h2>}
      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
        {items.map((item, index) => (
          <div
            key={`${item._type}-${index}`}
            className="min-w-[82%] snap-start md:min-w-[64%] lg:min-w-[48%]"
          >
            <MediaItemCard item={item} index={index} />
          </div>
        ))}
      </div>
    </section>
  );
}

function renderGrid(title: string | undefined, items: MediaItem[], columns: number | undefined) {
  const safeColumns = columns && GRID_COLUMNS_CLASS[columns] ? columns : 3;

  return (
    <section className="not-prose my-8">
      {title && <h2 className="mb-3 text-xl font-semibold">{title}</h2>}
      <div className={`grid grid-cols-1 gap-4 ${GRID_COLUMNS_CLASS[safeColumns]}`}>
        {items.map((item, index) => (
          <MediaItemCard key={`${item._type}-${index}`} item={item} index={index} />
        ))}
      </div>
    </section>
  );
}

export const portableTextComponents: PortableTextComponents = {
  types: {
    multimediaComponent: ({value}: {value: MultimediaComponent}) => {
      const items = Array.isArray(value?.items) ? value.items : [];
      if (!items.length) return null;

      if (value.layout === "grid") {
        return renderGrid(value.title, items, value.columns);
      }

      return renderCarousel(value.title, items);
    },
  },
};
