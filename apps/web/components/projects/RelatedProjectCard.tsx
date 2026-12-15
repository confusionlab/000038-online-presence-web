import Image from 'next/image';
import Link from 'next/link';

import { Line } from '@/components/Line';

type RelatedProjectCardProps = {
  href: string;
  title: string;
  fusionA: string | null;
  fusionB: string | null;
  imageUrl: string | null;
};

export function RelatedProjectCard({
  href,
  title,
  fusionA,
  fusionB,
  imageUrl,
}: RelatedProjectCardProps) {
  const fusionText = `${fusionA ?? 'Project'} x ${fusionB ?? 'Project'}`;

  return (
    <Link href={href} className="group block bg-surface">
      <div className="relative aspect-[4/7] overflow-hidden">
        <Line className="absolute inset-x-0 top-0 z-20" />
        <Line className="absolute inset-x-0 bottom-0 z-20" />
        <Line direction="vertical" className="absolute inset-y-0 left-0 z-20" />
        <Line direction="vertical" className="absolute inset-y-0 right-0 z-20" />

        <div className="flex h-full w-full flex-col">
          <div className="relative min-h-0 flex-1 overflow-hidden bg-foreground/5">
            {imageUrl ? (
              <Image
                src={imageUrl}
                alt={title}
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 20vw"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center px-3 text-center text-[10px] uppercase tracking-[0.12em] text-muted [font-family:'TypewriterCustom',var(--font-space-mono),monospace]">
                No image
              </div>
            )}
          </div>

          <Line />
          <div className="flex min-h-[78px] shrink-0 flex-col gap-2 px-4 py-3">
            <p className="line-clamp-2 text-[clamp(1rem,1.5vw,1.35rem)] leading-[1.1] tracking-[0.01em] whitespace-normal break-words [font-family:'TypewriterCustom',var(--font-space-mono),monospace]">
              {title}
            </p>
            <p className="text-[clamp(0.95rem,1.25vw,1.05rem)] leading-none tracking-[0.04em] uppercase text-foreground/80 [font-family:'TypewriterCustom',var(--font-space-mono),monospace]">
              {fusionText}
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}

export type { RelatedProjectCardProps };
