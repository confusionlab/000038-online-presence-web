import { createClient } from "next-sanity";
import type { QueryParams } from "next-sanity";
import { defineLive } from "next-sanity/live";

import { apiVersion, client, dataset, projectId } from "@/sanity/client";

const token = process.env.SANITY_API_READ_TOKEN;
const studioUrl = process.env.NEXT_PUBLIC_SANITY_STUDIO_URL ?? "http://localhost:3333";
export const isVisualEditingDev = process.env.NODE_ENV === "development";

const liveClient = createClient({
  projectId,
  dataset,
  apiVersion,
  useCdn: false,
  stega: {
    studioUrl,
  },
});

const { sanityFetch: liveSanityFetch, SanityLive: LiveSanityBridge } = defineLive({
  client: liveClient,
  serverToken: token,
  browserToken: token,
  fetchOptions: {
    revalidate: 30,
  },
});

type SanityFetchArgs<QueryString extends string> = {
  query: QueryString;
  params?: QueryParams | Promise<QueryParams>;
  tags?: string[];
  perspective?: "published" | "drafts";
  stega?: boolean;
};

export async function sanityFetch<QueryString extends string>(
  options: SanityFetchArgs<QueryString>,
) {
  if (isVisualEditingDev) {
    return liveSanityFetch(options);
  }

  const params = options.params ? await options.params : undefined;
  const fallbackClient = client.withConfig({
    perspective: options.perspective ?? "published",
    stega: options.stega ?? false,
  });
  const data = await fallbackClient.fetch(options.query, params, {
    next: { revalidate: 30 },
  });

  return {
    data,
    sourceMap: null,
    tags: options.tags ?? ["sanity"],
  };
}

export const SanityLive = isVisualEditingDev ? LiveSanityBridge : () => null;
