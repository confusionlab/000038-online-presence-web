'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';

type NavItem = {
  label: string;
  href: string;
  number: string;
};

const NAV_ITEMS: NavItem[] = [
  { label: 'Manifesto', href: '/manifesto', number: '01' },
  { label: 'Projects', href: '/projects', number: '02' },
  { label: 'Experiments', href: '/experiments', number: '03' },
  { label: 'Collaborate', href: '/collaborate', number: '04' },
];

const LOGO_VIDEO_URL =
  'https://pub-1e9619a93bf74fd897bf85626ca71380.r2.dev/Text%20Logo%20Fast.webm';

function isSafariBrowser() {
  if (typeof navigator === 'undefined') return false;

  const ua = navigator.userAgent;
  return /Safari/i.test(ua) && !/(Chrome|Chromium|CriOS|Edg|EdgiOS|OPR|OPiOS|FxiOS)/i.test(ua);
}

export function SiteNavbar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [videoPlaybackFailed, setVideoPlaybackFailed] = useState(false);

  const bgRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const showVideoLogo = isOpen && !videoPlaybackFailed;

  useEffect(() => {
    const targets = [headerRef.current, ...linkRefs.current].filter(
      (item): item is HTMLDivElement | HTMLAnchorElement => Boolean(item)
    );

    if (targets.length === 0) return;

    gsap.set(targets, { autoAlpha: 0, x: 100 });
    gsap.set(bgRef.current, { autoAlpha: 0 });
  }, []);

  useEffect(() => {
    const targets = [headerRef.current, ...linkRefs.current].filter(
      (item): item is HTMLDivElement | HTMLAnchorElement => Boolean(item)
    );

    if (targets.length === 0) return;

    if (isOpen) {
      const tl = gsap.timeline();
      tl.to(bgRef.current, { autoAlpha: 1, duration: 0.22, ease: 'power2.out' });
      tl.to(
        targets,
        {
          autoAlpha: 1,
          x: 0,
          duration: 0.34,
          stagger: 0.08,
          ease: 'power3.out',
        },
        0
      );
      return () => {
        tl.kill();
      };
    }

    const closeTl = gsap.timeline();
    closeTl.to(targets, {
      autoAlpha: 0,
      x: 100,
      duration: 0.2,
      stagger: {
        each: 0.04,
        from: 'end',
      },
      ease: 'power2.in',
    });
    closeTl.to(bgRef.current, { autoAlpha: 0, duration: 0.16 }, 0);

    return () => {
      closeTl.kill();
    };
  }, [isOpen]);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    if (isOpen) {
      if (video.currentTime > 0.002) {
        video.currentTime = 0.001;
      }
      void video.play().catch(() => {
        setVideoPlaybackFailed(true);
      });
      return;
    }

    video.pause();
    video.currentTime = 0.001;
  }, [isOpen]);

  if (pathname === '/') {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-[100]">
      <div className="pointer-events-auto absolute right-0 top-0">
        <button
          type="button"
          onClick={() =>
            setIsOpen((prev) => {
              const next = !prev;
              if (next) {
                if (isSafariBrowser()) {
                  setVideoPlaybackFailed(true);
                } else {
                  const testVideo = document.createElement('video');
                  const supportsWebm = Boolean(
                    testVideo.canPlayType('video/webm; codecs="vp9"')
                  );
                  setVideoPlaybackFailed(!supportsWebm);
                }
              } else {
                setVideoPlaybackFailed(false);
              }
              return next;
            })
          }
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className={`absolute right-8 top-8 z-[101] select-none transition-opacity duration-[400ms] ${
            isOpen
              ? 'pointer-events-none opacity-0 delay-0'
              : 'cursor-pointer opacity-100 delay-[300ms]'
          }`}
        >
          <Image
            src="/images/navbar/toggle-logo.png"
            alt="Toggle navigation"
            width={40}
            height={40}
            className="pointer-events-none h-10 w-10"
            priority
          />
        </button>

        <div
          className={`relative pb-5 pl-5 ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
          onClick={() => {
            if (isOpen) {
              setIsOpen(false);
            }
          }}
          onMouseLeave={() => setIsOpen(false)}
        >
          <div
            ref={bgRef}
            className="pointer-events-none absolute -bottom-[276px] -left-[347px] inset-0 z-[-1]"
            style={{
              backgroundImage: "url('/images/navbar/paper-mask.png')",
              backgroundPosition: '0 0',
              backgroundSize: '100% 100%',
              backgroundRepeat: 'no-repeat',
            }}
            aria-hidden="true"
          />

          <div className="relative z-[100] flex w-[336px] flex-col pt-8 pr-16">
            <div ref={headerRef} className="opacity-0">
              <div className="relative aspect-[468/120] w-full overflow-visible">
                <Image
                  src="/images/navbar/text-logo-fallback.png"
                  alt="ConFusion Lab"
                  fill
                  className={`origin-center scale-[1.08] object-cover ${showVideoLogo ? 'hidden' : 'block'}`}
                  priority
                />
                <video
                  ref={videoRef}
                  src={LOGO_VIDEO_URL}
                  loop={false}
                  muted
                  playsInline
                  preload="auto"
                  className={`h-full w-full origin-center scale-[1.08] object-cover ${showVideoLogo ? 'block' : 'hidden'}`}
                  onLoadedData={(event) => {
                    event.currentTarget.pause();
                    event.currentTarget.currentTime = 0.001;
                  }}
                  onEnded={(event) => {
                    event.currentTarget.pause();
                    if (!Number.isNaN(event.currentTarget.duration)) {
                      event.currentTarget.currentTime = Math.max(
                        0,
                        event.currentTarget.duration - 0.001
                      );
                    }
                  }}
                />
              </div>
            </div>

            <nav className="flex flex-col gap-0" aria-label="Primary">
              {NAV_ITEMS.map((item, index) => {
                const isHovered = hoveredIndex === index;
                const shouldDim = hoveredIndex !== null && !isHovered;

                return (
                  <Link
                    key={item.href}
                    ref={(element) => {
                      linkRefs.current[index] = element;
                    }}
                    href={item.href}
                    className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center pt-[6px] pb-[6px] text-[14px] leading-[1] opacity-0 transition-opacity duration-200 ${
                      shouldDim ? 'opacity-40' : 'opacity-100'
                    }`}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    style={{ fontFamily: 'var(--font-space-mono)' }}
                  >
                    <div className="flex min-w-0 items-center text-black">
                      <span
                        className={`overflow-hidden transition-all duration-200 ${
                          isHovered ? 'mr-[6px] w-[13px] opacity-100' : 'w-0 opacity-0'
                        }`}
                      >
                        &gt;
                      </span>
                      <span>{item.label}</span>
                    </div>
                    <div className="flex min-w-[2ch] justify-end text-black">
                      <span className={`transition-all duration-200 ${isHovered ? 'mr-[13px]' : ''}`}>
                        {item.number}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}
