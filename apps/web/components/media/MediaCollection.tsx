"use client";

import {useCallback, useEffect, useRef, useState} from "react";
import Image from "next/image";

import {type MediaItem, urlForImage, fileUrlForRef, GRID_COLUMNS_CLASS} from "./types";
import {MediaItemCard} from "./MediaItemCard";

type MediaCollectionProps = {
  items: MediaItem[];
} & (
  | {layout: "grid"; columns: number}
  | {layout: "carousel"}
);

export function MediaCollection(props: MediaCollectionProps) {
  const {items} = props;
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const open = useCallback((index: number) => {
    setLightboxIndex(index);
    dialogRef.current?.showModal();
  }, []);

  const close = useCallback(() => {
    dialogRef.current?.close();
    setLightboxIndex(null);
  }, []);

  const prev = useCallback(() => {
    setLightboxIndex((i) => (i === null ? null : (i - 1 + items.length) % items.length));
  }, [items.length]);

  const next = useCallback(() => {
    setLightboxIndex((i) => (i === null ? null : (i + 1) % items.length));
  }, [items.length]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      }
    };

    const handleClose = () => setLightboxIndex(null);

    dialog.addEventListener("keydown", handleKeyDown);
    dialog.addEventListener("close", handleClose);
    return () => {
      dialog.removeEventListener("keydown", handleKeyDown);
      dialog.removeEventListener("close", handleClose);
    };
  }, [prev, next]);

  const activeItem = lightboxIndex !== null ? items[lightboxIndex] : null;

  return (
    <>
      {props.layout === "grid" ? (
        <div className={`grid grid-cols-1 gap-4 ${GRID_COLUMNS_CLASS[props.columns]}`}>
          {items.map((item, index) => (
            <MediaItemCard
              key={`${item._type}-${index}`}
              item={item}
              index={index}
              onClick={() => open(index)}
            />
          ))}
        </div>
      ) : (
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
          {items.map((item, index) => (
            <div
              key={`${item._type}-${index}`}
              className="min-w-[82%] snap-start md:min-w-[64%] lg:min-w-[48%]"
            >
              <MediaItemCard item={item} index={index} onClick={() => open(index)} />
            </div>
          ))}
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="fixed inset-0 m-0 h-dvh max-h-dvh w-dvw max-w-dvw select-none border-none bg-black/90 p-0 backdrop:bg-transparent"
        onClick={(e) => {
          if (e.target === dialogRef.current) close();
        }}
      >
        {activeItem && (
          <div className="flex h-full w-full flex-col items-center justify-center">
            {/* Close button */}
            <button
              onClick={close}
              className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
              aria-label="Close lightbox"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>

            {/* Counter */}
            <div className="absolute left-4 top-4 font-mono text-sm text-white/70">
              {lightboxIndex! + 1} / {items.length}
            </div>

            {/* Media content */}
            <div className="flex max-h-[85vh] max-w-[90vw] flex-col items-center justify-center">
              <LightboxMedia item={activeItem} index={lightboxIndex!} />
              {activeItem.caption && (
                <p className="mt-3 max-w-[90vw] text-center text-sm text-white/70">{activeItem.caption}</p>
              )}
            </div>

            {/* Navigation arrows */}
            {items.length > 1 && (
              <>
                <button
                  onClick={prev}
                  className="absolute left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
                  aria-label="Previous item"
                >
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
                <button
                  onClick={next}
                  className="absolute right-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
                  aria-label="Next item"
                >
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  );
}

function LightboxMedia({item, index}: {item: MediaItem; index: number}) {
  if (item._type === "mediaVideo") {
    const videoUrl = item.demoSrc ?? fileUrlForRef(item.asset?._ref);
    const posterUrl = item.demoPosterSrc ?? (item.poster ? urlForImage(item.poster)?.width(2400).url() : null);
    const mimeType = item.mimeType ?? "video/webm";

    if (!videoUrl) return null;

    return (
      <video
        className="max-h-[85vh] max-w-[90vw] object-contain"
        controls
        autoPlay
        playsInline
        poster={posterUrl ?? undefined}
        aria-label={item.accessibilityText || item.caption || "Video content"}
      >
        <source src={videoUrl} type={mimeType} />
      </video>
    );
  }

  const imageUrl = item.demoSrc ?? (item.asset ? urlForImage(item)?.width(2400).height(1350).url() : null);
  if (!imageUrl) return null;

  return (
    <Image
      src={imageUrl}
      alt={item.alt ?? `Media item ${index + 1}`}
      width={2400}
      height={1350}
      className="max-h-[85vh] max-w-[90vw] object-contain"
      draggable={false}
    />
  );
}
