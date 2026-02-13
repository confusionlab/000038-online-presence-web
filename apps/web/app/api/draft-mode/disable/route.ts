import { draftMode } from "next/headers";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development") {
    return new Response("Not Found", { status: 404 });
  }

  const dm = await draftMode();
  if (dm.isEnabled) {
    dm.disable();
  }

  const url = new URL(request.url);
  const pathname =
    url.searchParams.get("sanity-preview-pathname") ??
    url.searchParams.get("pathname") ??
    "/";

  return NextResponse.redirect(new URL(pathname, url.origin));
}
