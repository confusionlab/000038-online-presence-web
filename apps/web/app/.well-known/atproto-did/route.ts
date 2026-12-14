export const dynamic = "force-static";

export function GET() {
  return new Response("did:plc:og6jykrgqckgrgoq3bnydukk", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
