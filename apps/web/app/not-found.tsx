import { Line } from "@/components/Line";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center gap-6 px-6">
      <h1 className="text-3xl text-heading [font-family:var(--font-confusion-sans)]">404</h1>
      <Line direction="vertical" className="h-12" />
      <p className="text-sm [font-family:var(--font-space-mono)]">This page could not be found.</p>
    </main>
  );
}
