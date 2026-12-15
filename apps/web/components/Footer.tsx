import Link from "next/link";

export function Footer() {
  return (
    <footer className="w-full px-[clamp(18px,2.4vw,36px)] py-[clamp(16px,2vw,28px)]">
      <div className="flex w-full flex-col justify-between gap-4 pt-[clamp(12px,1.6vw,20px)] text-[11px] leading-[1.45] tracking-[0.01em] [font-family:var(--font-space-mono)] text-foreground/90 md:flex-row md:items-end md:gap-8">
        <p className="m-0 md:max-w-[40%]">
          © 2026 Confusion Lab. All rights reserved.
        </p>
        <p className="m-0 md:max-w-[58%] md:text-right">
          ConFusion Lab is a transmedia studio fusing art and technology. <br /> Above
          all, we are a group of passionate nerds. <br /> Want to build something unbelievably cool?{" "}
          <Link href="/collaborate" className="underline">
            Reach out
          </Link>{" "}
          — we’re always open to new projects and experiments.
        </p>
      </div>
    </footer>
  );
}
