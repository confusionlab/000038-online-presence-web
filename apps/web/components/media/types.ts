import type {SanityImageSource} from "@sanity/image-url";

import {client} from "@/sanity/client";
import {buildSanityImageUrl, urlForImage} from "@/sanity/image";

type MuxStaticRenditionFile = {
  name?: string;
  status?: string;
};

type MuxVideoAssetData = {
  duration?: number;
  aspect_ratio?: string;
  static_renditions?: {
    status?: string;
    files?: MuxStaticRenditionFile[];
  };
};

type MuxVideoAsset = {
  _id?: string;
  _ref?: string;
  status?: string;
  assetId?: string;
  playbackId?: string;
  filename?: string;
  thumbTime?: number;
  data?: MuxVideoAssetData;
};

type MuxVideoField = {
  _type?: "mux.video";
  asset?: MuxVideoAsset;
};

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
  needsAccessibilityReview?: boolean;
  posterTime?: number;
  demoSrc?: string;
  demoPosterSrc?: string;
  mimeType?: string;
  poster?: SanityImageSource;
  video?: MuxVideoField;
  // Legacy file-backed fallback for older entries.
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

export const fileUrlForRef = (assetRef?: string) => {
  if (!assetRef || !projectId || !dataset) return null;

  const parts = assetRef.split("-");
  if (parts.length < 3 || parts[0] !== "file") return null;

  const extension = parts[parts.length - 1];
  const id = parts.slice(1, -1).join("-");

  if (!extension || !id) return null;
  return `https://cdn.sanity.io/files/${projectId}/${dataset}/${id}.${extension}`;
};

export const resolveMuxPlaybackId = (item: MediaVideo) => {
  const playbackId = item.video?.asset?.playbackId;
  return typeof playbackId === "string" && playbackId.length > 0 ? playbackId : null;
};

export const resolveLegacyVideoUrl = (item: MediaVideo) => item.demoSrc ?? fileUrlForRef(item.asset?._ref);

export const muxStreamUrlForPlaybackId = (playbackId: string) =>
  `https://stream.mux.com/${encodeURIComponent(playbackId)}.m3u8`;

export const muxPosterUrlForPlaybackId = (
  playbackId: string,
  {time = 0, width = 1800}: {time?: number; width?: number} = {},
) =>
  `https://image.mux.com/${encodeURIComponent(playbackId)}/thumbnail.webp?time=${time}&width=${width}&fit_mode=preserve`;

export const resolveVideoPosterUrl = (
  item: MediaVideo,
  {width = 1800}: {width?: number} = {},
) => {
  if (item.demoPosterSrc) return item.demoPosterSrc;

  if (item.poster) {
    const customPoster = buildSanityImageUrl(item.poster, {width});
    if (customPoster) return customPoster;
  }

  const playbackId = resolveMuxPlaybackId(item);
  if (!playbackId) return null;
  return muxPosterUrlForPlaybackId(playbackId, {time: item.posterTime ?? item.video?.asset?.thumbTime ?? 0, width});
};

export const getMediaVideoAspectRatio = (item: MediaVideo) => {
  const ratio = item.video?.asset?.data?.aspect_ratio;
  if (typeof ratio !== "string") return null;

  const [rawWidth, rawHeight] = ratio.split(":");
  const width = Number.parseFloat(rawWidth ?? "");
  const height = Number.parseFloat(rawHeight ?? "");
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  return width / height;
};

export const buildMediaImageUrl = (
  source: SanityImageSource | undefined,
  options: {width?: number; height?: number; quality?: number} = {},
) => buildSanityImageUrl(source, options);

export {urlForImage};

export const GRID_COLUMNS_CLASS: Record<number, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
};
