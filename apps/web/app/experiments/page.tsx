'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

const experimentImages = [
  '/images/experiments/experiments-hero-1.webp',
  '/images/experiments/experiments-hero-2.webp',
  '/images/experiments/experiments-hero-3.webp',
  '/images/experiments/experiments-hero-4.webp',
];

export default function ExperimentsPage() {
  const [imageIndex, setImageIndex] = useState(0);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setImageIndex((current) => (current + 1) % experimentImages.length);
    }, 800);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f6f5ef] bg-[url('/images/ui/paper-texture-seamless.jpeg')] bg-[size:680px_680px] bg-repeat p-4">
      <div className="relative h-[min(72vh,680px)] w-[min(88vw,880px)]">
        {experimentImages.map((src, index) => (
          <Image
            key={src}
            src={src}
            alt="Experiments"
            fill
            priority={index === 0}
            className={`object-contain mix-blend-multiply transition-opacity duration-300 will-change-[opacity] ${
              index === imageIndex ? 'opacity-100' : 'opacity-0'
            }`}
            sizes="(max-width: 768px) 88vw, 880px"
          />
        ))}
      </div>
    </main>
  );
}
