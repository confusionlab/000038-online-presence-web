import Image from "next/image";

import {type MediaItem, urlForImage, fileUrlForRef} from "./types";

type MediaItemCardProps = {
  item: MediaItem;
  index: number;
  onClick?: (sourceEl: HTMLElement) => void;
};

export function MediaItemCard({item, index, onClick}: MediaItemCardProps) {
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
    const videoUrl = item.demoSrc ?? fileUrlForRef(item.asset?._ref);
    const posterUrl = item.demoPosterSrc ?? (item.poster ? urlForImage(item.poster)?.width(1400).url() : null);
    const mimeType = item.mimeType ?? "video/webm";

    if (!videoUrl) return null;

    return (
      <figure
        className={`overflow-hidden bg-neutral-100 outline-none transition-transform duration-200${interactive ? " cursor-pointer hover:scale-[0.97]" : ""}`}
        {...interactiveProps}
      >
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
      </figure>
    );
  }

  const imageUrl = item.demoSrc ?? (item.asset ? urlForImage(item)?.width(1600).height(900).url() : null);
  if (!imageUrl) return null;

  return (
    <figure
      className={`overflow-hidden bg-neutral-100 outline-none transition-transform duration-200${interactive ? " cursor-pointer hover:scale-[0.985]" : ""}`}
      {...interactiveProps}
    >
      <Image
        src={imageUrl}
        alt={item.alt ?? `Media item ${index + 1}`}
        width={1600}
        height={900}
        className="h-full w-full object-cover"
      />
    </figure>
  );
}
