"use client";

import {useCallback, useEffect, useLayoutEffect, useRef, useState} from "react";
import gsap from "gsap";

import {AdaptiveVideo} from "./AdaptiveVideo";
import {
  type MediaItem,
  buildMediaImageUrl,
  getMediaVideoAspectRatio,
  GRID_COLUMNS_CLASS,
  resolveLegacyVideoUrl,
  resolveMuxPlaybackId,
  resolveMuxStaticMp4Url,
  resolveVideoPosterUrl,
} from "./types";
import {MediaItemCard} from "./MediaItemCard";

type MediaCollectionProps = {
  items: MediaItem[];
} & (
  | {layout: "grid"; columns: number}
  | {layout: "carousel"}
);

const GRID_SIZES_BY_COLUMNS: Record<number, string> = {
  1: "(min-width: 768px) 80vw, 100vw",
  2: "(min-width: 1024px) 45vw, (min-width: 768px) 50vw, 100vw",
  3: "(min-width: 1280px) 32vw, (min-width: 768px) 33vw, 100vw",
  4: "(min-width: 1280px) 24vw, (min-width: 768px) 25vw, 100vw",
};
const GRID_SOURCE_WIDTH_BY_COLUMNS: Record<number, number> = {
  1: 1400,
  2: 800,
  3: 560,
  4: 420,
};

const CAROUSEL_SIZES = "(min-width: 1536px) 36vw, (min-width: 1024px) 46vw, (min-width: 768px) 60vw, 78vw";
const MIN_CAROUSEL_LOOP_COPIES = 2;
const MAX_CAROUSEL_LOOP_COPIES = 8;

export function MediaCollection(props: MediaCollectionProps) {
  const {items} = props;
  const gridColumns = props.layout === "grid" ? props.columns : undefined;
  const [gridAspectRatio, setGridAspectRatio] = useState(16 / 9);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxPreviewSrc, setLightboxPreviewSrc] = useState<string | null>(null);
  const [lightboxPreviewAspectRatio, setLightboxPreviewAspectRatio] = useState<number | null>(null);
  const [carouselImageSourceWidth, setCarouselImageSourceWidth] = useState(1200);
  const [carouselLoopCopies, setCarouselLoopCopies] = useState(MIN_CAROUSEL_LOOP_COPIES);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const uiRef = useRef<HTMLDivElement>(null);
  const marqueeScrollerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<number, HTMLElement>>(new Map());
  const activeCardRef = useRef<HTMLElement | null>(null);
  const isAnimating = useRef(false);
  const shouldAnimateOpen = useRef(false);

  const setCardRef = useCallback((index: number, el: HTMLElement | null) => {
    if (el) cardRefs.current.set(index, el);
    else cardRefs.current.delete(index);
  }, []);

  const getLoadedMediaState = useCallback((sourceEl?: HTMLElement) => {
    const normalizePreviewSrc = (rawSrc?: string | null) => {
      if (!rawSrc) return null;

      try {
        const parsed = new URL(rawSrc, window.location.origin);
        return parsed.toString();
      } catch {
        return rawSrc;
      }
    };

    if (!sourceEl) return {src: null, aspectRatio: null};

    const imageEl = sourceEl.querySelector("img");
    if (imageEl) {
      const ratioFromNatural =
        imageEl.naturalWidth > 0 && imageEl.naturalHeight > 0
          ? imageEl.naturalWidth / imageEl.naturalHeight
          : null;
      const rect = imageEl.getBoundingClientRect();
      const ratioFromRect = rect.width > 0 && rect.height > 0 ? rect.width / rect.height : null;

      return {
        src: normalizePreviewSrc(imageEl.currentSrc || imageEl.getAttribute("src")),
        aspectRatio: ratioFromNatural ?? ratioFromRect ?? null,
      };
    }

    const videoEl = sourceEl.querySelector("video");
    if (videoEl) {
      const ratioFromMedia =
        videoEl.videoWidth > 0 && videoEl.videoHeight > 0
          ? videoEl.videoWidth / videoEl.videoHeight
          : null;
      const rect = videoEl.getBoundingClientRect();
      const ratioFromRect = rect.width > 0 && rect.height > 0 ? rect.width / rect.height : null;

      return {
        src: normalizePreviewSrc(videoEl.poster || videoEl.currentSrc || null),
        aspectRatio: ratioFromMedia ?? ratioFromRect ?? null,
      };
    }

    return {src: null, aspectRatio: null};
  }, []);

  const getTransitionSourceRect = useCallback((sourceEl?: HTMLElement | null) => {
    if (!sourceEl) return null;

    const mediaEl = sourceEl.querySelector("img, video");
    if (mediaEl instanceof HTMLElement) {
      const mediaRect = mediaEl.getBoundingClientRect();
      if (mediaRect.width > 0 && mediaRect.height > 0) return mediaRect;
    }

    const rect = sourceEl.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 ? rect : null;
  }, []);

  const isPointInsideVisibleMedia = useCallback((x: number, y: number) => {
    const mediaRoot = mediaRef.current;
    if (!mediaRoot) return false;

    const mediaElements = mediaRoot.querySelectorAll("img, video");
    for (const node of mediaElements) {
      if (!(node instanceof HTMLElement)) continue;

      const style = window.getComputedStyle(node);
      if (style.display === "none" || Number.parseFloat(style.opacity || "1") <= 0.01) continue;

      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;

      let visibleLeft = rect.left;
      let visibleTop = rect.top;
      let visibleWidth = rect.width;
      let visibleHeight = rect.height;

      const isContainFit = style.objectFit === "contain" || style.objectFit === "scale-down";
      if (isContainFit) {
        let mediaWidth = 0;
        let mediaHeight = 0;

        if (node instanceof HTMLImageElement) {
          mediaWidth = node.naturalWidth;
          mediaHeight = node.naturalHeight;
        } else if (node instanceof HTMLVideoElement) {
          mediaWidth = node.videoWidth;
          mediaHeight = node.videoHeight;
        }

        if (mediaWidth > 0 && mediaHeight > 0) {
          const mediaRatio = mediaWidth / mediaHeight;
          const rectRatio = rect.width / rect.height;

          if (rectRatio > mediaRatio) {
            visibleHeight = rect.height;
            visibleWidth = visibleHeight * mediaRatio;
            visibleLeft = rect.left + (rect.width - visibleWidth) / 2;
          } else {
            visibleWidth = rect.width;
            visibleHeight = visibleWidth / mediaRatio;
            visibleTop = rect.top + (rect.height - visibleHeight) / 2;
          }
        }
      }

      const insideVisibleRect =
        x >= visibleLeft
        && x <= visibleLeft + visibleWidth
        && y >= visibleTop
        && y <= visibleTop + visibleHeight;
      if (insideVisibleRect) return true;
    }

    return false;
  }, []);

  const open = useCallback((index: number, sourceEl?: HTMLElement) => {
    if (isAnimating.current) return;
    activeCardRef.current = sourceEl ?? cardRefs.current.get(index) ?? null;
    const loadedState = getLoadedMediaState(sourceEl);
    setLightboxPreviewSrc(loadedState.src);
    setLightboxPreviewAspectRatio(loadedState.aspectRatio);
    shouldAnimateOpen.current = true;
    setLightboxIndex(index);
    dialogRef.current?.showModal();
  }, [getLoadedMediaState]);

  const close = useCallback(() => {
    if (isAnimating.current) return;
    const dialog = dialogRef.current;
    const content = contentRef.current;
    const media = mediaRef.current;
    const ui = uiRef.current;
    const currentIndex = lightboxIndex;
    const card = currentIndex !== null ? cardRefs.current.get(currentIndex) ?? activeCardRef.current : activeCardRef.current;

    if (!dialog || !content || !card) {
      dialog?.close();
      setLightboxIndex(null);
      setLightboxPreviewSrc(null);
      setLightboxPreviewAspectRatio(null);
      return;
    }

    isAnimating.current = true;
    const animatedEl = media ?? content;
    const cardRect = getTransitionSourceRect(card);
    const contentRect = animatedEl.getBoundingClientRect();
    if (!cardRect || contentRect.width <= 0 || contentRect.height <= 0) {
      dialog.close();
      setLightboxIndex(null);
      setLightboxPreviewSrc(null);
      setLightboxPreviewAspectRatio(null);
      activeCardRef.current = null;
      isAnimating.current = false;
      return;
    }

    const deltaX = cardRect.left + cardRect.width / 2 - (contentRect.left + contentRect.width / 2);
    const deltaY = cardRect.top + cardRect.height / 2 - (contentRect.top + contentRect.height / 2);
    const scale = Math.max(
      cardRect.width / contentRect.width,
      cardRect.height / contentRect.height,
    );

    const tl = gsap.timeline({
      onComplete: () => {
        dialog.close();
        setLightboxIndex(null);
        setLightboxPreviewSrc(null);
        setLightboxPreviewAspectRatio(null);
        activeCardRef.current = null;
        gsap.set([animatedEl, dialog], {clearProps: "all"});
        if (ui) gsap.set(ui, {clearProps: "all"});
        isAnimating.current = false;
      },
    });

    if (ui) tl.to(ui, {opacity: 0, duration: 0.1}, 0);
    tl.to(dialog, {backgroundColor: "rgba(0,0,0,0)", duration: 0.2}, 0);
    tl.to(animatedEl, {
      x: deltaX, y: deltaY, scale,
      duration: 0.2, ease: "power2.inOut",
    }, 0);
  }, [getTransitionSourceRect, lightboxIndex]);

  const prev = useCallback(() => {
    setLightboxPreviewSrc(null);
    setLightboxPreviewAspectRatio(null);
    setLightboxIndex((i) => (i === null ? null : (i - 1 + items.length) % items.length));
  }, [items.length]);

  const next = useCallback(() => {
    setLightboxPreviewSrc(null);
    setLightboxPreviewAspectRatio(null);
    setLightboxIndex((i) => (i === null ? null : (i + 1) % items.length));
  }, [items.length]);

  // Open animation (useLayoutEffect to set initial state before paint)
  useLayoutEffect(() => {
    if (!shouldAnimateOpen.current || lightboxIndex === null) return;
    shouldAnimateOpen.current = false;

    const content = contentRef.current;
    const media = mediaRef.current;
    const dialog = dialogRef.current;
    const ui = uiRef.current;
    const card = activeCardRef.current ?? cardRefs.current.get(lightboxIndex);

    if (!content || !dialog || !card) return;

    isAnimating.current = true;
    const animatedEl = media ?? content;
    const cardRect = getTransitionSourceRect(card);
    const contentRect = animatedEl.getBoundingClientRect();
    if (!cardRect || contentRect.width <= 0 || contentRect.height <= 0) {
      isAnimating.current = false;
      return;
    }

    const deltaX = cardRect.left + cardRect.width / 2 - (contentRect.left + contentRect.width / 2);
    const deltaY = cardRect.top + cardRect.height / 2 - (contentRect.top + contentRect.height / 2);
    const scale = Math.max(
      cardRect.width / contentRect.width,
      cardRect.height / contentRect.height,
    );

    gsap.set(dialog, {backgroundColor: "rgba(0,0,0,0)"});
    gsap.set(animatedEl, {x: deltaX, y: deltaY, scale, opacity: 1});
    if (ui) gsap.set(ui, {opacity: 0});

    const tl = gsap.timeline({
      onComplete: () => { isAnimating.current = false; },
    });

    tl.to(animatedEl, {
      x: 0, y: 0, scale: 1, opacity: 1,
      duration: 0.2,
      ease: "power2.inOut",
    }, 0);
    tl.to(dialog, {backgroundColor: "rgba(0,0,0,0.9)", duration: 0.2}, 0);
    if (ui) tl.to(ui, {opacity: 1, duration: 0.15}, 0.05);
  }, [getTransitionSourceRect, lightboxIndex]);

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

    const handleClose = () => {
      setLightboxIndex(null);
      setLightboxPreviewSrc(null);
      setLightboxPreviewAspectRatio(null);
      activeCardRef.current = null;
    };

    dialog.addEventListener("keydown", handleKeyDown);
    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);
    return () => {
      dialog.removeEventListener("keydown", handleKeyDown);
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
    };
  }, [prev, next, close]);

  useEffect(() => {
    if (props.layout !== "carousel") return;

    const scroller = marqueeScrollerRef.current;
    if (!scroller || items.length < 2) return;

    const pxPerSecond = 45;
    let period = 0;
    let rafId = 0;
    let lastTs = 0;
    let maxScrollLeft = 0;
    let isHovered = false;
    let isPointerDown = false;
    let pauseUntilTs = 0;
    let ignoreScrollEventUntilTs = 0;
    let targetScrollLeft = 0;
    let resizeObserver: ResizeObserver | null = null;
    let resizeRafId = 0;

    const getGapPx = () => {
      const style = getComputedStyle(scroller);
      return Number.parseFloat(style.columnGap || style.gap || "0") || 0;
    };

    const getBasePeriod = () => {
      const sampleCount = Math.min(items.length, scroller.children.length);
      if (sampleCount <= 0) return 0;

      const gapPx = getGapPx();
      let totalItemWidth = 0;
      for (let index = 0; index < sampleCount; index += 1) {
        const child = scroller.children[index];
        if (!(child instanceof HTMLElement)) continue;
        totalItemWidth += child.offsetWidth;
      }

      return totalItemWidth + (gapPx * sampleCount);
    };

    const recalculatePeriod = () => {
      const basePeriod = getBasePeriod();
      if (basePeriod <= 0) {
        period = 0;
        maxScrollLeft = 0;
        return;
      }

      const requiredCopies = Math.max(
        MIN_CAROUSEL_LOOP_COPIES,
        Math.min(MAX_CAROUSEL_LOOP_COPIES, Math.ceil((scroller.clientWidth + basePeriod) / basePeriod)),
      );
      if (requiredCopies !== carouselLoopCopies) {
        setCarouselLoopCopies(requiredCopies);
        return;
      }

      period = basePeriod;
      maxScrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);

      if (period > 0 && scroller.scrollLeft >= period) {
        scroller.scrollLeft %= period;
      }
      if (scroller.scrollLeft > maxScrollLeft) {
        scroller.scrollLeft = maxScrollLeft;
      }

      targetScrollLeft = scroller.scrollLeft;
    };

    const onMouseEnter = () => {
      isHovered = true;
    };

    const onMouseLeave = () => {
      isHovered = false;
    };

    const onPointerDown = () => {
      isPointerDown = true;
      pauseUntilTs = performance.now() + 1200;
    };

    const onPointerUp = () => {
      isPointerDown = false;
      pauseUntilTs = performance.now() + 1200;
    };

    const onManualScroll = () => {
      if (performance.now() <= ignoreScrollEventUntilTs) return;
      if (Math.abs(scroller.scrollLeft - targetScrollLeft) <= 1) return;
      targetScrollLeft = scroller.scrollLeft;
      pauseUntilTs = performance.now() + 1200;
    };

    const tick = (ts: number) => {
      if (!lastTs) {
        lastTs = ts;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const deltaSeconds = (ts - lastTs) / 1000;
      lastTs = ts;

      const shouldAutoplay = !isHovered && !isPointerDown && ts > pauseUntilTs && lightboxIndex === null && period > 0 && maxScrollLeft > 0;

      if (shouldAutoplay) {
        // Safari can quantize scrollLeft writes; keep an internal float position.
        targetScrollLeft += deltaSeconds * pxPerSecond;
        if (targetScrollLeft >= period) {
          targetScrollLeft -= period;
        }

        ignoreScrollEventUntilTs = ts + 220;
        scroller.scrollLeft = targetScrollLeft;
      }

      rafId = requestAnimationFrame(tick);
    };

    recalculatePeriod();
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        if (resizeRafId) cancelAnimationFrame(resizeRafId);
        resizeRafId = requestAnimationFrame(recalculatePeriod);
      });
      resizeObserver.observe(scroller);
      Array.from(scroller.children).forEach((child) => {
        if (child instanceof Element) {
          resizeObserver?.observe(child);
        }
      });
    }
    scroller.addEventListener("mouseenter", onMouseEnter);
    scroller.addEventListener("mouseleave", onMouseLeave);
    scroller.addEventListener("pointerdown", onPointerDown);
    scroller.addEventListener("load", recalculatePeriod, true);
    scroller.addEventListener("loadedmetadata", recalculatePeriod, true);
    scroller.addEventListener("scroll", onManualScroll, {passive: true});
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("resize", recalculatePeriod);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      scroller.removeEventListener("mouseenter", onMouseEnter);
      scroller.removeEventListener("mouseleave", onMouseLeave);
      scroller.removeEventListener("pointerdown", onPointerDown);
      scroller.removeEventListener("load", recalculatePeriod, true);
      scroller.removeEventListener("loadedmetadata", recalculatePeriod, true);
      scroller.removeEventListener("scroll", onManualScroll);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("resize", recalculatePeriod);
      resizeObserver?.disconnect();
    };
  }, [items.length, props.layout, lightboxIndex, carouselLoopCopies]);

  useEffect(() => {
    if (props.layout !== "carousel") return;

    const updateCarouselSourceWidth = () => {
      const vhPx = window.innerHeight * 0.4; // Carousel media uses h-[40vh].
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      // Aggressive cap for marquee while preserving acceptable sharpness.
      const estimatedWidth = Math.round(vhPx * 2.0 * dpr);
      const nextWidth = Math.max(520, Math.min(900, estimatedWidth));
      setCarouselImageSourceWidth(nextWidth);
    };

    updateCarouselSourceWidth();
    window.addEventListener("resize", updateCarouselSourceWidth);
    return () => {
      window.removeEventListener("resize", updateCarouselSourceWidth);
    };
  }, [props.layout]);

  useEffect(() => {
    if (props.layout !== "grid" || gridColumns === 1 || items.length === 0) return;

    const firstItem = items[0];
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    const applyRatio = (width: number, height: number) => {
      if (cancelled || !width || !height) return;
      const ratio = width / height;
      if (Number.isFinite(ratio) && ratio > 0) {
        setGridAspectRatio(ratio);
      }
    };

    if (firstItem._type === "mediaImage") {
      const imageUrl = firstItem.demoSrc ?? (firstItem.asset ? buildMediaImageUrl(firstItem, {width: 2200}) : null);
      if (!imageUrl) return;

      const image = new window.Image();
      image.onload = () => applyRatio(image.naturalWidth, image.naturalHeight);
      image.src = imageUrl;
      cleanup = () => {
        image.onload = null;
      };
    } else {
      const knownRatio = getMediaVideoAspectRatio(firstItem);
      if (knownRatio && Number.isFinite(knownRatio) && knownRatio > 0) {
        const rafId = window.requestAnimationFrame(() => {
          setGridAspectRatio(knownRatio);
        });
        cleanup = () => {
          window.cancelAnimationFrame(rafId);
        };
        return;
      }

      const posterUrl = resolveVideoPosterUrl(firstItem, {width: 2200});
      if (posterUrl) {
        const image = new window.Image();
        image.onload = () => applyRatio(image.naturalWidth, image.naturalHeight);
        image.src = posterUrl;
        cleanup = () => {
          image.onload = null;
        };
      } else {
        const videoUrl = resolveLegacyVideoUrl(firstItem);
        if (!videoUrl) return;

        const video = document.createElement("video");
        video.preload = "metadata";
        video.onloadedmetadata = () => {
          applyRatio(video.videoWidth, video.videoHeight);
        };
        video.src = videoUrl;
        cleanup = () => {
          video.onloadedmetadata = null;
          video.src = "";
        };
      }
    }

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [props.layout, gridColumns, items]);

  const activeItem = lightboxIndex !== null ? items[lightboxIndex] : null;
  const carouselItems =
    props.layout === "carousel" && items.length > 1 ? Array.from({length: carouselLoopCopies}, () => items).flat() : items;
  const isSingleColumnGrid = props.layout === "grid" && props.columns === 1;
  const isSingleMediaGrid = props.layout === "grid" && items.length === 1;
  const gridImageSizes =
    props.layout === "grid"
      ? (isSingleMediaGrid ? "(min-width: 768px) 80vw, 100vw" : GRID_SIZES_BY_COLUMNS[props.columns] ?? GRID_SIZES_BY_COLUMNS[3])
      : undefined;
  const gridImageSourceWidth =
    props.layout === "grid"
      ? (isSingleMediaGrid ? 1600 : GRID_SOURCE_WIDTH_BY_COLUMNS[props.columns] ?? GRID_SOURCE_WIDTH_BY_COLUMNS[3])
      : undefined;

  return (
    <>
      {props.layout === "grid" ? (
        <div className={`grid grid-cols-1 gap-4 ${GRID_COLUMNS_CLASS[props.columns]}`}>
          {items.map((item, index) => (
            <div
              key={`${item._type}-${index}`}
              ref={(el) => setCardRef(index, el)}
              className={`relative overflow-hidden${isSingleMediaGrid && !isSingleColumnGrid ? " mx-auto" : ""}`}
              style={{
                ...(!isSingleColumnGrid ? {aspectRatio: gridAspectRatio} : {}),
                ...(!isSingleColumnGrid && isSingleMediaGrid
                  ? {
                      maxHeight: "80vh",
                      width: `min(100%, ${80 * gridAspectRatio}vh)`,
                    }
                  : {}),
              }}
            >
              <MediaItemCard
                item={item}
                index={index}
                fillContainer={!isSingleColumnGrid}
                containInFill={!isSingleColumnGrid && isSingleMediaGrid}
                useIntrinsicHeight={isSingleColumnGrid}
                imageSizes={gridImageSizes}
                imageSourceWidth={gridImageSourceWidth}
                onClick={isSingleMediaGrid ? undefined : (sourceEl) => open(index, sourceEl)}
              />
            </div>
          ))}
        </div>
      ) : (
        <div
          ref={marqueeScrollerRef}
          className="flex items-start gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {carouselItems.map((item, index) => {
            const baseIndex = index % items.length;

            return (
              <div
                key={`${item._type}-${index}`}
                ref={(el) => {
                  if (index < items.length) setCardRef(baseIndex, el);
                }}
                className="w-fit shrink-0 self-start"
              >
                <MediaItemCard
                  item={item}
                  index={baseIndex}
                  preserveAspectRatio
                  imageSizes={CAROUSEL_SIZES}
                  imageSourceWidth={carouselImageSourceWidth}
                  onClick={(sourceEl) => open(baseIndex, sourceEl)}
                />
              </div>
            );
          })}
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="fixed inset-0 m-0 h-dvh max-h-dvh w-dvw max-w-dvw select-none border-none bg-black/90 p-0 backdrop:bg-transparent"
        onClick={(e) => {
          if (isAnimating.current) return;

          const target = e.target;
          if (!(target instanceof Element)) return;

          if (target.closest("[data-lightbox-control='true']")) return;

          if (isPointInsideVisibleMedia(e.clientX, e.clientY)) return;

          close();
        }}
      >
        {activeItem && (
          <>
            {/* Media content — animated via GSAP */}
            <div className="pointer-events-none flex h-full w-full items-center justify-center">
              <div ref={contentRef} className="pointer-events-auto flex max-h-[85vh] max-w-[90vw] flex-col items-center justify-center">
                <div ref={mediaRef} className="inline-block w-fit max-w-[90vw]">
                  <LightboxMedia
                    item={activeItem}
                    index={lightboxIndex!}
                    previewSrc={lightboxPreviewSrc}
                    previewAspectRatio={lightboxPreviewAspectRatio}
                  />
                </div>
                {activeItem.caption && (
                  <p className="mt-3 max-w-[90vw] text-center text-sm text-white/70">{activeItem.caption}</p>
                )}
              </div>
            </div>

            {/* UI controls — fade separately */}
            <div ref={uiRef} className="pointer-events-none absolute inset-0">
              <button
                onClick={close}
                data-lightbox-control="true"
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
                    data-lightbox-control="true"
                    className="pointer-events-auto absolute left-4 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
                    aria-label="Previous item"
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>
                  <button
                    onClick={next}
                    data-lightbox-control="true"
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

function LightboxMedia({
  item,
  index,
  previewSrc,
  previewAspectRatio,
}: {
  item: MediaItem;
  index: number;
  previewSrc?: string | null;
  previewAspectRatio?: number | null;
}) {
  if (item._type === "mediaVideo") {
    const playbackId = resolveMuxPlaybackId(item);
    const videoUrl = resolveLegacyVideoUrl(item);
    const posterUrl = resolveVideoPosterUrl(item, {width: 2400});
    const mimeType = item.mimeType ?? "video/webm";
    const videoAspectRatio =
      getMediaVideoAspectRatio(item)
      ?? ((previewAspectRatio && previewAspectRatio > 0) ? previewAspectRatio : 16 / 9);
    const videoBoxWidth = `min(90vw, calc(85vh * ${videoAspectRatio}))`;
    const videoBoxHeight = `min(85vh, calc(90vw / ${videoAspectRatio}))`;

    if (!playbackId && !videoUrl) return null;

    return (
      <div className="relative inline-block" style={{width: videoBoxWidth, height: videoBoxHeight}}>
        <AdaptiveVideo
          playbackId={playbackId}
          mp4Src={resolveMuxStaticMp4Url(item)}
          src={videoUrl}
          mimeType={mimeType}
          className="block h-full w-full object-contain"
          controls
          autoPlay
          playsInline
          preload="metadata"
          poster={posterUrl ?? undefined}
          ariaLabel={item.accessibilityText || item.caption || "Video content"}
        />
      </div>
    );
  }

  return (
    <LightboxImage
      key={`${index}-${item.demoSrc ?? item.asset?._ref ?? "image"}-${previewSrc ?? "no-preview"}`}
      item={item}
      index={index}
      previewSrc={previewSrc}
      previewAspectRatio={previewAspectRatio}
    />
  );
}

function getImageAspectRatio(
  item: Extract<MediaItem, {_type: "mediaImage"}>,
  previewAspectRatio?: number | null,
) {
  const assetRef = item.asset?._ref;
  if (assetRef) {
    const dims = assetRef.match(/-(\d+)x(\d+)-/);
    if (dims) {
      const width = Number.parseInt(dims[1], 10);
      const height = Number.parseInt(dims[2], 10);
      if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
        return width / height;
      }
    }
  }

  if (previewAspectRatio && previewAspectRatio > 0) return previewAspectRatio;
  return 3 / 2;
}

function LightboxImage({
  item,
  index,
  previewSrc,
  previewAspectRatio,
}: {
  item: Extract<MediaItem, {_type: "mediaImage"}>;
  index: number;
  previewSrc?: string | null;
  previewAspectRatio?: number | null;
}) {
  const imageAspectRatio = getImageAspectRatio(item, previewAspectRatio);
  const previewCandidate = previewSrc ?? null;

  const highResImageUrl = item.demoSrc ?? (item.asset ? buildMediaImageUrl(item, {width: 2600}) : null);
  const lowResImageUrl =
    item.demoSrc ?? (item.asset ? buildMediaImageUrl(item, {width: 1200}) : null);

  const previewIsInlineData = previewCandidate?.startsWith("data:") ?? false;
  const fallbackUrl =
    (previewIsInlineData ? null : previewCandidate)
    ?? lowResImageUrl
    ?? highResImageUrl;
  const shouldUpgrade = !!highResImageUrl && highResImageUrl !== fallbackUrl;
  const [viewportSize] = useState<{width: number; height: number}>(() => ({
    width: typeof window === "undefined" ? 1600 : window.innerWidth,
    height: typeof window === "undefined" ? 900 : window.innerHeight,
  }));
  const [highResLoaded, setHighResLoaded] = useState(false);

  if (!fallbackUrl) return null;

  const maxDisplayWidth = viewportSize.width * 0.9;
  const maxDisplayHeight = viewportSize.height * 0.85;

  let boxPixelWidth = maxDisplayWidth;
  let boxPixelHeight = boxPixelWidth / imageAspectRatio;

  if (boxPixelHeight > maxDisplayHeight) {
    boxPixelHeight = maxDisplayHeight;
    boxPixelWidth = boxPixelHeight * imageAspectRatio;
  }

  const roundedBoxWidth = Math.max(1, Math.round(boxPixelWidth));
  const roundedBoxHeight = Math.max(1, Math.round(boxPixelHeight));

  return (
    <div
      className="relative inline-block"
      style={{width: `${roundedBoxWidth}px`, height: `${roundedBoxHeight}px`, maxWidth: "90vw", maxHeight: "85vh"}}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={fallbackUrl}
        alt={item.alt ?? `Media item ${index + 1}`}
        className="block h-full w-full object-contain opacity-100"
        draggable={false}
        loading="eager"
        decoding="async"
      />
      {shouldUpgrade && highResImageUrl && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={highResImageUrl}
            alt={item.alt ?? `Media item ${index + 1}`}
            className={`pointer-events-none absolute inset-0 block h-full w-full object-contain transition-opacity duration-150 ease-out ${highResLoaded ? "opacity-100" : "opacity-0"}`}
            draggable={false}
            loading="eager"
            decoding="async"
            onLoad={() => setHighResLoaded(true)}
          />
        </>
      )}
    </div>
  );
}
