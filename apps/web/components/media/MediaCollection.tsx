"use client";

import {useCallback, useEffect, useLayoutEffect, useRef, useState} from "react";
import Image from "next/image";
import gsap from "gsap";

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
  const contentRef = useRef<HTMLDivElement>(null);
  const uiRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<number, HTMLElement>>(new Map());
  const isAnimating = useRef(false);
  const shouldAnimateOpen = useRef(false);
  const lightboxIndexRef = useRef<number | null>(null);

  lightboxIndexRef.current = lightboxIndex;

  const setCardRef = useCallback((index: number, el: HTMLElement | null) => {
    if (el) cardRefs.current.set(index, el);
    else cardRefs.current.delete(index);
  }, []);

  const open = useCallback((index: number) => {
    if (isAnimating.current) return;
    shouldAnimateOpen.current = true;
    setLightboxIndex(index);
    dialogRef.current?.showModal();
  }, []);

  const close = useCallback(() => {
    if (isAnimating.current) return;
    const dialog = dialogRef.current;
    const content = contentRef.current;
    const ui = uiRef.current;
    const currentIndex = lightboxIndexRef.current;
    const card = currentIndex !== null ? cardRefs.current.get(currentIndex) : null;

    if (!dialog || !content || !card) {
      dialog?.close();
      setLightboxIndex(null);
      return;
    }

    isAnimating.current = true;
    const cardRect = card.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();

    const deltaX = cardRect.left + cardRect.width / 2 - (contentRect.left + contentRect.width / 2);
    const deltaY = cardRect.top + cardRect.height / 2 - (contentRect.top + contentRect.height / 2);
    const scaleX = cardRect.width / contentRect.width;
    const scaleY = cardRect.height / contentRect.height;

    const tl = gsap.timeline({
      onComplete: () => {
        dialog.close();
        setLightboxIndex(null);
        gsap.set([content, dialog], {clearProps: "all"});
        if (ui) gsap.set(ui, {clearProps: "all"});
        isAnimating.current = false;
      },
    });

    if (ui) tl.to(ui, {opacity: 0, duration: 0.1}, 0);
    tl.to(dialog, {backgroundColor: "rgba(0,0,0,0)", duration: 0.2}, 0);
    tl.to(content, {
      x: deltaX, y: deltaY, scaleX, scaleY,
      duration: 0.2, ease: "power2.inOut",
    }, 0);
  }, []);

  const prev = useCallback(() => {
    setLightboxIndex((i) => (i === null ? null : (i - 1 + items.length) % items.length));
  }, [items.length]);

  const next = useCallback(() => {
    setLightboxIndex((i) => (i === null ? null : (i + 1) % items.length));
  }, [items.length]);

  // Open animation (useLayoutEffect to set initial state before paint)
  useLayoutEffect(() => {
    if (!shouldAnimateOpen.current || lightboxIndex === null) return;
    shouldAnimateOpen.current = false;

    const content = contentRef.current;
    const dialog = dialogRef.current;
    const ui = uiRef.current;
    const card = cardRefs.current.get(lightboxIndex);

    if (!content || !dialog || !card) return;

    isAnimating.current = true;
    const cardRect = card.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();

    const deltaX = cardRect.left + cardRect.width / 2 - (contentRect.left + contentRect.width / 2);
    const deltaY = cardRect.top + cardRect.height / 2 - (contentRect.top + contentRect.height / 2);
    const scaleX = cardRect.width / contentRect.width;
    const scaleY = cardRect.height / contentRect.height;

    gsap.set(dialog, {backgroundColor: "rgba(0,0,0,0)"});
    gsap.set(content, {x: deltaX, y: deltaY, scaleX, scaleY});
    if (ui) gsap.set(ui, {opacity: 0});

    const tl = gsap.timeline({
      onComplete: () => { isAnimating.current = false; },
    });

    tl.to(content, {
      x: 0, y: 0, scaleX: 1, scaleY: 1,
      duration: 0.2, ease: "power2.inOut",
    }, 0);
    tl.to(dialog, {backgroundColor: "rgba(0,0,0,0.9)", duration: 0.2}, 0);
    if (ui) tl.to(ui, {opacity: 1, duration: 0.15}, 0.05);
  }, [lightboxIndex]);

  // Keyboard, cancel, and close event handlers
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isAnimating.current) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      }
    };

    const handleCancel = (e: Event) => {
      e.preventDefault();
      if (!isAnimating.current) close();
    };

    const handleClose = () => setLightboxIndex(null);

    dialog.addEventListener("keydown", handleKeyDown);
    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);
    return () => {
      dialog.removeEventListener("keydown", handleKeyDown);
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
    };
  }, [prev, next, close]);

  const activeItem = lightboxIndex !== null ? items[lightboxIndex] : null;

  return (
    <>
      {props.layout === "grid" ? (
        <div className={`grid grid-cols-1 gap-4 ${GRID_COLUMNS_CLASS[props.columns]}`}>
          {items.map((item, index) => (
            <div key={`${item._type}-${index}`} ref={(el) => setCardRef(index, el)}>
              <MediaItemCard item={item} index={index} onClick={() => open(index)} />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {items.map((item, index) => (
            <div
              key={`${item._type}-${index}`}
              ref={(el) => setCardRef(index, el)}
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
          if (e.target === dialogRef.current && !isAnimating.current) close();
        }}
      >
        {activeItem && (
          <>
            {/* Media content — animated via GSAP */}
            <div className="pointer-events-none flex h-full w-full items-center justify-center">
              <div ref={contentRef} className="pointer-events-auto flex max-h-[85vh] max-w-[90vw] flex-col items-center justify-center">
                <LightboxMedia item={activeItem} index={lightboxIndex!} />
                {activeItem.caption && (
                  <p className="mt-3 max-w-[90vw] text-center text-sm text-white/70">{activeItem.caption}</p>
                )}
              </div>
            </div>

            {/* UI controls — fade separately */}
            <div ref={uiRef} className="pointer-events-none absolute inset-0">
              <button
                onClick={close}
                className="pointer-events-auto absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
                aria-label="Close lightbox"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>

              <div className="absolute left-4 top-4 font-mono text-sm text-white/70">
                {lightboxIndex! + 1} / {items.length}
              </div>

              {items.length > 1 && (
                <>
                  <button
                    onClick={prev}
                    className="pointer-events-auto absolute left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
                    aria-label="Previous item"
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>
                  <button
                    onClick={next}
                    className="pointer-events-auto absolute right-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
                    aria-label="Next item"
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </>
              )}
            </div>
          </>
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
