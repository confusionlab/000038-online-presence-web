import {createImageUrlBuilder, type SanityImageSource} from "@sanity/image-url";

import {client} from "@/sanity/client";

export type MediaImage = {
  _type: "mediaImage";
  alt?: string;
  caption?: string;
  demoSrc?: string;
  asset?: {
    _ref?: string;
  };
};

export type MediaVideo = {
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

export type MediaItem = MediaImage | MediaVideo;

export type MultimediaComponent = {
  _type: "multimediaComponent";
  layout?: "carousel" | "grid" | "stickyScroll";
  title?: string;
  columns?: number;
  sectionInfo?: {
    heading?: string;
    tag?: string;
    body?: string;
    position?: "left" | "right";
  };
  stickyInfo?: {
    title?: string;
    tocItems?: string[];
    tag?: string;
    body?: string;
  };
  items?: MediaItem[];
};

const {projectId, dataset} = client.config();

const imageBuilder = projectId && dataset ? createImageUrlBuilder({projectId, dataset}) : null;

export const urlForImage = (source?: SanityImageSource) =>
  imageBuilder && source ? imageBuilder.image(source) : null;

export const fileUrlForRef = (assetRef?: string) => {
  if (!assetRef || !projectId || !dataset) return null;

  const parts = assetRef.split("-");
  if (parts.length < 3 || parts[0] !== "file") return null;

  const extension = parts[parts.length - 1];
  const id = parts.slice(1, -1).join("-");

  if (!extension || !id) return null;
  return `https://cdn.sanity.io/files/${projectId}/${dataset}/${id}.${extension}`;
};

export const GRID_COLUMNS_CLASS: Record<number, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
};
