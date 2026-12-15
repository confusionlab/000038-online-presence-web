import Image from "next/image";
import type {SanityImageSource} from "@sanity/image-url";

import {Line} from "@/components/Line";
import {urlForImage} from "@/sanity/image";

type GridBlockProps = {
  heading?: string;
  topLeftText?: string;
  topRightText?: string;
  bottomText?: string;
  // Legacy fallback fields.
  bottomLeftText?: string;
  bottomRightText?: string;
  backgroundStyle?: "noneFill" | "none/fill" | "none" | "fill" | "grid" | "dotted";
  centerImageUrl?: string | null;
  centerImage?: SanityImageSource | null;
  centerImageAlt?: string;
};

export function GridBlock({
  heading,
  topLeftText,
  topRightText,
  bottomText,
  bottomLeftText,
  bottomRightText,
  backgroundStyle = "grid",
  centerImageUrl,
  centerImage,
  centerImageAlt,
}: GridBlockProps) {
  const resolvedHeading = typeof heading === "string" && heading.trim().length > 0 ? heading : "Confusion Lab";
  const resolvedTopLeft = typeof topLeftText === "string" && topLeftText.trim().length > 0 ? topLeftText : "Type";
  const resolvedTopRight = typeof topRightText === "string" && topRightText.trim().length > 0 ? topRightText : "Ver. 01";
  const resolvedBottomLeft = typeof bottomLeftText === "string" && bottomLeftText.trim().length > 0
    ? bottomLeftText
    : "Confusion";
  const resolvedBottomRight = typeof bottomRightText === "string" && bottomRightText.trim().length > 0
    ? bottomRightText
    : "Lab";
  const resolvedBottomRowText =
    typeof bottomText === "string" && bottomText.trim().length > 0
      ? bottomText.trim()
      : `${resolvedBottomLeft} ${resolvedBottomRight}`.trim();
  const resolvedCenterImageUrl =
    (typeof centerImageUrl === "string" && centerImageUrl.length > 0
      ? centerImageUrl
      : null)
    ?? (centerImage
      ? urlForImage(centerImage)?.ignoreImageParams().auto("format").quality(82).url() ?? null
      : null);
  const imageAlt = typeof centerImageAlt === "string" && centerImageAlt.trim().length > 0
    ? centerImageAlt
    : "Grid center image";
  const normalizedBackgroundStyle = String(backgroundStyle).trim().toLowerCase().replace(/\s+/g, "");
  const overlayStyle: "noneFill" | "grid" | "dotted" =
    normalizedBackgroundStyle.includes("none") || normalizedBackgroundStyle === "fill"
      ? "noneFill"
      : normalizedBackgroundStyle.includes("dot")
        ? "dotted"
        : "grid";
  const imageWrapperClass = overlayStyle === "noneFill"
    ? "absolute inset-0 z-10 flex items-center justify-center p-0"
    : "absolute inset-0 z-10 flex items-center justify-center px-5 pb-5 pt-7 sm:px-8 sm:pb-8 sm:pt-10 md:px-10 md:pb-10 md:pt-12";
  const imageClass = overlayStyle === "noneFill" ? "object-cover object-center" : "object-contain object-center";

  return (
    <section className="not-prose relative left-1/2 my-[clamp(4.5rem,7.2vw,7.875rem)] w-screen -translate-x-1/2 px-4">
      <div className="relative isolate mx-auto aspect-[16/9] w-full max-w-[70vw] max-h-[70vh] overflow-hidden">
        {overlayStyle === "grid" ? (
          <div className="pointer-events-none absolute inset-0 z-20 bg-[url('/images/ui/grid.webp')] bg-repeat bg-[length:700px_700px]" />
        ) : null}
        {overlayStyle === "dotted" ? (
          <div className="pointer-events-none absolute inset-0 z-20 bg-[url('/images/ui/dotted.webp')] bg-repeat bg-[length:700px_700px]" />
        ) : null}

        <Line className="pointer-events-none absolute inset-x-0 top-0 z-30" />
        <Line className="pointer-events-none absolute inset-x-0 bottom-0 z-30" />
        <Line direction="vertical" className="pointer-events-none absolute inset-y-0 left-0 z-30" />
        <Line direction="vertical" className="pointer-events-none absolute inset-y-0 right-0 z-30" />

        <div className="absolute right-0 top-0 z-40 inline-flex h-[clamp(3.4rem,5.5vw,4.75rem)] w-fit max-w-[92%] bg-[url('/images/ui/paper-texture-seamless.jpeg')] bg-repeat bg-[length:680px_680px]">
          <div className="relative flex grow items-center justify-center px-8 py-1">
            <Line className="pointer-events-none absolute inset-x-0 top-0" />
            <Line className="pointer-events-none absolute inset-x-0 bottom-0" />
            <Line direction="vertical" className="pointer-events-none absolute inset-y-0 left-0" />
            <h3 className="m-0 text-center text-[35px] leading-[0.9] tracking-[-0.012em] text-[#2d3031] [font-family:var(--font-confusion-sans)]">
              {resolvedHeading}
            </h3>
          </div>

          <div className="relative w-fit shrink-0 text-[#17191a] [font-family:'TypewriterCustom',monospace]">
            <Line className="pointer-events-none absolute inset-x-0 top-0 z-20" />
            <Line className="pointer-events-none absolute inset-x-0 bottom-0 z-20" />
            <Line direction="vertical" className="pointer-events-none absolute inset-y-0 left-0 z-20" />
            <Line direction="vertical" className="pointer-events-none absolute inset-y-0 right-0 z-20" />
            <Line className="pointer-events-none absolute inset-x-0 top-1/2 z-20" />
            <Line
              direction="vertical"
              className="pointer-events-none absolute left-1/2 top-0 z-20 h-1/2 -translate-x-1/2"
            />
            <div className="grid h-full grid-cols-2 grid-rows-2">
              <div className="col-start-1 row-start-1 flex min-w-[clamp(3.2rem,7.2vw,5.6rem)] items-center justify-center px-[0.45em] py-[0.14em] text-center text-[clamp(0.93rem,1.5vw,1.74rem)] leading-[0.95]">
                {resolvedTopLeft}
              </div>
              <div className="col-start-2 row-start-1 flex min-w-[clamp(3.2rem,7.2vw,5.6rem)] items-center justify-center px-[0.45em] py-[0.14em] text-center text-[clamp(0.93rem,1.5vw,1.74rem)] leading-[0.95]">
                {resolvedTopRight}
              </div>
              <div className="col-span-2 row-start-2 flex items-center justify-center px-[0.55em] py-[0.14em] text-center text-[clamp(0.93rem,1.5vw,1.74rem)] leading-[0.95]">
                {resolvedBottomRowText}
              </div>
            </div>
          </div>
        </div>

        <Line className="pointer-events-none absolute right-0 top-0 z-50 w-[3.2rem]" />
        <Line direction="vertical" className="pointer-events-none absolute right-0 top-0 z-50 h-[3.2rem]" />

        {resolvedCenterImageUrl ? (
          <div className={imageWrapperClass}>
            <div className="relative h-full w-full">
              <Image
                src={resolvedCenterImageUrl}
                alt={imageAlt}
                fill
                sizes="(max-width: 768px) 65vw, (max-width: 1280px) 44vw, 38vw"
                className={imageClass}
              />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
