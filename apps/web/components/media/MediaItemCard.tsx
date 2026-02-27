import Image from "next/image";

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

function getImageDimensionsFromAssetRef(assetRef?: string) {
  if (!assetRef) return {width: 1600, height: 900};

  const dims = assetRef.match(/-(\d+)x(\d+)-/);
  if (!dims) return {width: 1600, height: 900};

  const width = Number.parseInt(dims[1], 10);
  const height = Number.parseInt(dims[2], 10);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return {width: 1600, height: 900};
  }

  return {width, height};
}

type MediaItemCardProps = {
  item: MediaItem;
  index: number;
  onClick?: (sourceEl: HTMLElement) => void;
  preserveAspectRatio?: boolean;
  useIntrinsicHeight?: boolean;
  fillContainer?: boolean;
  containInFill?: boolean;
  imageSizes?: string;
  imageSourceWidth?: number;
};

export function MediaItemCard({
  item,
  index,
  onClick,
  preserveAspectRatio = false,
  useIntrinsicHeight = false,
  fillContainer = false,
  containInFill = false,
  imageSizes,
  imageSourceWidth,
}: MediaItemCardProps) {
  const interactive = !!onClick;
  const interactiveProps = interactive
    ? {
        onClick: (e: React.MouseEvent<HTMLElement>) => {
          onClick?.(e.currentTarget as HTMLElement);
        },
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick?.(e.currentTarget as HTMLElement);
          }
        },
        role: "button" as const,
        tabIndex: 0,
      }
    : {};

  if (item._type === "mediaVideo") {
    const playbackId = resolveMuxPlaybackId(item);
    const mp4Src = resolveMuxStaticMp4Url(item);
    const videoUrl = resolveLegacyVideoUrl(item);
    const posterUrl = resolveVideoPosterUrl(item, {width: 1400});
    const mimeType = item.mimeType ?? "video/webm";
    const durationSeconds = resolveVideoDurationSeconds(item);
    const preferMp4 = durationSeconds === null || durationSeconds <= 15;

    if (!playbackId && !videoUrl) return null;

    return (
      <figure
        className={`overflow-hidden outline-none transition-transform duration-200${fillContainer ? " bg-transparent" : " bg-neutral-100"}${interactive ? " cursor-pointer hover:scale-[0.97]" : ""}${preserveAspectRatio ? " inline-flex w-fit items-start" : ""}${fillContainer ? " h-full w-full" : ""}${useIntrinsicHeight ? " w-full" : ""}`}
        {...interactiveProps}
      >
        <AdaptiveVideo
          playbackId={playbackId}
          mp4Src={mp4Src}
          preferMp4={preferMp4}
          src={videoUrl}
          mimeType={mimeType}
          className={useIntrinsicHeight
            ? "block h-auto max-h-[80vh] w-full"
            : preserveAspectRatio
            ? "block h-[40vh] max-h-[80vh] w-auto object-contain object-top"
            : containInFill
              ? "h-full max-h-[80vh] w-full object-contain object-top"
              : "h-full max-h-[80vh] w-full object-cover"}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          poster={posterUrl ?? undefined}
          ariaLabel={item.accessibilityText || item.caption || "Video content"}
        />
      </figure>
    );
  }

  const sourceWidth =
    imageSourceWidth
      ? imageSourceWidth
      : preserveAspectRatio
      ? 1600
      : containInFill
        ? 1600
        : fillContainer
          ? 1200
          : 1400;
  const imageUrl = item.demoSrc ?? (item.asset ? buildMediaImageUrl(item, {width: sourceWidth}) : null);
  if (!imageUrl) return null;
  const {width: imageWidth, height: imageHeight} = getImageDimensionsFromAssetRef(item.asset?._ref);

  return (
    <figure
      className={`overflow-hidden outline-none transition-transform duration-200${fillContainer ? " bg-transparent" : " bg-neutral-100"}${interactive ? " cursor-pointer hover:scale-[0.985]" : ""}${preserveAspectRatio ? " inline-flex w-fit items-start" : ""}${fillContainer ? " h-full w-full" : ""}${useIntrinsicHeight ? " w-full" : ""}`}
      {...interactiveProps}
    >
      <Image
        src={imageUrl}
        alt={item.alt ?? `Media item ${index + 1}`}
        width={imageWidth}
        height={imageHeight}
        sizes={imageSizes}
        className={useIntrinsicHeight
          ? "block h-auto max-h-[80vh] w-full"
          : preserveAspectRatio
          ? "block h-[40vh] max-h-[80vh] w-auto object-contain object-top"
          : containInFill
            ? "h-full max-h-[80vh] w-full object-contain object-top"
            : "h-full max-h-[80vh] w-full object-cover"}
      />
    </figure>
  );
}
