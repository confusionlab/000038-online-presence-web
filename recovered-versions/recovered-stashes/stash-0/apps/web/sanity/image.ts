import {createImageUrlBuilder, type SanityImageSource} from "@sanity/image-url";

import {dataset, projectId} from "@/sanity/client";

type BuildImageUrlOptions = {
  width?: number;
  height?: number;
  quality?: number;
  ignoreImageParams?: boolean;
};

const imageBuilder = projectId && dataset ? createImageUrlBuilder({projectId, dataset}) : null;

export const urlForImage = (source?: SanityImageSource | null) =>
  imageBuilder && source ? imageBuilder.image(source) : null;

export const buildSanityImageUrl = (
  source: SanityImageSource | null | undefined,
  options: BuildImageUrlOptions = {},
) => {
  const builder = urlForImage(source);
  if (!builder) return null;

  let nextBuilder = builder.auto("format").fit("max").quality(options.quality ?? 75);
  if (options.ignoreImageParams) {
    nextBuilder = nextBuilder.ignoreImageParams();
  }
  if (typeof options.width === "number") {
    nextBuilder = nextBuilder.width(options.width);
  }
  if (typeof options.height === "number") {
    nextBuilder = nextBuilder.height(options.height);
  }

  return nextBuilder.url();
};
