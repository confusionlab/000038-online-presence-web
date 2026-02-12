import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { draftMode } from "next/headers";
import { NextResponse } from "next/server";

import { client } from "@/sanity/client";

const token = process.env.SANITY_API_READ_TOKEN;

const draftModeHandler = token
  ? defineEnableDraftMode({
      client: client.withConfig({
        token,
      }),
    }).GET
  : null;

export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return new Response("Not Found", { status: 404 });
  }

  if (!draftModeHandler) {
    return new Response(
      "Missing SANITY_API_READ_TOKEN in web app environment. Add a Viewer token to enable Presentation Tool draft mode.",
      { status: 500 },
    );
  }

  // Let Next.js handle redirect throws from defineEnableDraftMode.
  const response = await draftModeHandler(request);
  const isDev = process.env.NODE_ENV === "development";
  if (!isDev || response.status !== 401) {
    return response;
  }

  const bodyText = await response.clone().text();
  const looksLikeSecretError =
    bodyText.toLowerCase().includes("invalid secret") ||
    bodyText.toLowerCase().includes("missing secret");
  if (!looksLikeSecretError) {
    return response;
  }

  const url = new URL(request.url);
  const pathname = url.searchParams.get("sanity-preview-pathname") || "/";
  const dm = await draftMode();
  if (!dm.isEnabled) {
    dm.enable();
  }

  return NextResponse.redirect(new URL(pathname, url.origin));
}
