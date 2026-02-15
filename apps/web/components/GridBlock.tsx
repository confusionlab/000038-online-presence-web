import Image from "next/image";
import type {SanityImageSource} from "@sanity/image-url";

import {Line} from "@/components/Line";
import {buildSanityImageUrl} from "@/sanity/image";

type GridBlockProps = {
  title?: string;
  topLeftText?: string;
  topRightText?: string;
  bottomLeftText?: string;
  bottomRightText?: string;
  centerImageUrl?: string | null;
  centerImage?: SanityImageSource | null;
  centerImageAlt?: string;
};

export function GridBlock({
  title,
  topLeftText,
  topRightText,
  bottomLeftText,
  bottomRightText,
  centerImageUrl,
  centerImage,
  centerImageAlt,
}: GridBlockProps) {
  const resolvedTitle = typeof title === "string" && title.trim().length > 0 ? title : "Confusion Lab";
  const resolvedTopLeft = typeof topLeftText === "string" && topLeftText.trim().length > 0 ? topLeftText : "Type";
  const resolvedTopRight = typeof topRightText === "string" && topRightText.trim().length > 0 ? topRightText : "Ver. 01";
  const resolvedBottomLeft = typeof bottomLeftText === "string" && bottomLeftText.trim().length > 0
    ? bottomLeftText
    : "Confusion";
  const resolvedBottomRight = typeof bottomRightText === "string" && bottomRightText.trim().length > 0
    ? bottomRightText
    : "Lab";
  const resolvedCenterImageUrl =
    (typeof centerImageUrl === "string" && centerImageUrl.length > 0
      ? centerImageUrl
      : null) ?? buildSanityImageUrl(centerImage, {width: 1600, height: 1600, quality: 82});
  const imageAlt = typeof centerImageAlt === "string" && centerImageAlt.trim().length > 0
    ? centerImageAlt
    : "Grid center image";

  return (
    <section className="not-prose relative left-1/2 my-[clamp(4.5rem,7.2vw,7.875rem)] w-screen -translate-x-1/2 px-4">
      <div className="relative mx-auto aspect-[16/9] w-full max-w-7xl overflow-hidden bg-[#ecebe6]">
        <div className="absolute inset-0 bg-[url('/images/ui/grid.webp')] bg-cover bg-center opacity-[0.68]" />

        <Line className="pointer-events-none absolute inset-x-0 top-0 z-30" />
        <Line className="pointer-events-none absolute inset-x-0 bottom-0 z-30" />
        <Line direction="vertical" className="pointer-events-none absolute inset-y-0 left-0 z-30" />
        <Line direction="vertical" className="pointer-events-none absolute inset-y-0 right-0 z-30" />

        <div className="absolute right-0 top-0 z-40 flex h-[clamp(4.35rem,7.2vw,6rem)] w-[min(92%,46rem)] bg-[#ecebe6]/95">
          <div className="relative flex grow items-center justify-center px-4">
            <Line className="pointer-events-none absolute inset-x-0 top-0" />
            <Line className="pointer-events-none absolute inset-x-0 bottom-0" />
            <Line direction="vertical" className="pointer-events-none absolute inset-y-0 left-0" />
            <Line direction="vertical" className="pointer-events-none absolute inset-y-0 right-0" />
            <h3 className="m-0 text-center text-[clamp(1.3rem,3.5vw,3.45rem)] leading-[0.94] tracking-[-0.012em] text-[#2d3031] [font-family:var(--font-confusion-sans)]">
              {resolvedTitle}
            </h3>
          </div>

          <div className="relative grid w-[min(44vw,13.2rem)] grid-cols-2 grid-rows-2 bg-[#ecebe6]/95 text-[#17191a] [font-family:'TypewriterCustom',monospace]">
            <span className="absolute inset-x-0 top-1/2 z-20 block h-[1.5px] ui-line-h" aria-hidden="true" />
            <span className="absolute inset-y-0 left-1/2 z-20 block w-[1.5px] ui-line-v" aria-hidden="true" />
            <Line className="pointer-events-none absolute inset-x-0 top-0 z-20" />
            <Line className="pointer-events-none absolute inset-x-0 bottom-0 z-20" />
            <Line direction="vertical" className="pointer-events-none absolute inset-y-0 left-0 z-20" />
            <Line direction="vertical" className="pointer-events-none absolute inset-y-0 right-0 z-20" />

            <div className="col-start-1 row-start-1 flex items-center justify-center px-1 text-center text-[clamp(0.62rem,1vw,1.16rem)] leading-[1.05]">
              {resolvedTopLeft}
            </div>
            <div className="col-start-2 row-start-1 flex items-center justify-center px-1 text-center text-[clamp(0.62rem,1vw,1.16rem)] leading-[1.05]">
              {resolvedTopRight}
            </div>
            <div className="col-start-1 row-start-2 flex items-center justify-center px-1 text-center text-[clamp(0.62rem,1vw,1.16rem)] leading-[1.05]">
              {resolvedBottomLeft}
            </div>
            <div className="col-start-2 row-start-2 flex items-center justify-center px-1 text-center text-[clamp(0.62rem,1vw,1.16rem)] leading-[1.05]">
              {resolvedBottomRight}
            </div>
          </div>
        </div>

        <Line className="pointer-events-none absolute right-0 top-0 z-50 w-[3.2rem]" />
        <Line direction="vertical" className="pointer-events-none absolute right-0 top-0 z-50 h-[3.2rem]" />

        {resolvedCenterImageUrl ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center p-5 sm:p-8 md:p-10">
            <div className="relative h-[min(64%,34rem)] w-[min(64%,34rem)] max-h-full max-w-full overflow-hidden bg-[#dfddd5]/70">
              <Image
                src={resolvedCenterImageUrl}
                alt={imageAlt}
                fill
                sizes="(max-width: 768px) 65vw, (max-width: 1280px) 44vw, 38vw"
                className="object-cover"
              />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
