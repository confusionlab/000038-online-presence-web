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
  const labelRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const numberRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const showVideoLogo = isOpen && !videoPlaybackFailed;

  useEffect(() => {
    const linkTargets = linkRefs.current.filter(
      (item): item is HTMLAnchorElement => Boolean(item)
    );
    const textTargets = [headerRef.current, ...labelRefs.current, ...numberRefs.current].filter(
      (item): item is HTMLDivElement | HTMLSpanElement => Boolean(item)
    );

    if (linkTargets.length === 0 || textTargets.length === 0) return;

    gsap.set(linkTargets, { x: 50 });
    gsap.set(textTargets, { autoAlpha: 0 });
    gsap.set(bgRef.current, { autoAlpha: 0 });
  }, []);

  useEffect(() => {
    const linkTargets = linkRefs.current.filter(
      (item): item is HTMLAnchorElement => Boolean(item)
    );
    const textTargets = [headerRef.current, ...labelRefs.current, ...numberRefs.current].filter(
      (item): item is HTMLDivElement | HTMLSpanElement => Boolean(item)
    );

    if (linkTargets.length === 0 || textTargets.length === 0) return;

    if (isOpen) {
      const tl = gsap.timeline();
      tl.to(bgRef.current, { autoAlpha: 1, duration: 0.32, ease: 'power1.out' });
      tl.to(
        linkTargets,
        {
          x: 0,
          duration: 0.5,
          stagger: {
            amount: 0.1,
          },
          ease: 'power1.out',
        },
        0
      );
      tl.to(
        textTargets,
        {
          autoAlpha: 1,
          duration: 0.5,
          stagger: {
            amount: 0.1,
          },
          ease: 'power1.out',
        },
        0
      );
      return () => {
        tl.kill();
      };
    }

    const closeTl = gsap.timeline();
    closeTl.to(
      textTargets,
      {
        autoAlpha: 0,
        duration: 0.4,
        stagger: {
          amount: 0.05,
        },
        ease: 'power1.in',
      },
      0
    );
    closeTl.to(
      linkTargets,
      {
        x: 50,
        duration: 0.4,
        stagger: {
          amount: 0.1,
        },
        ease: 'power1.in',
      },
      0
    );
    closeTl.to(bgRef.current, { autoAlpha: 0, duration: 0.6, ease: 'power1.in' }, 0);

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
      <div className="absolute right-0 top-0">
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
              : 'pointer-events-auto cursor-pointer opacity-100 delay-[300ms]'
          }`}
        >
          <Image
            src="/images/navbar/toggle-logo.png"
            alt="Toggle navigation"
            width={40}
            height={40}
            sizes="40px"
            className="pointer-events-none h-10 w-10 dark:hue-rotate-180 dark:invert"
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
            className="pointer-events-none absolute -bottom-[276px] -left-[347px] inset-0 z-[-1] opacity-0 dark:contrast-115 dark:invert"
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
              <Link href="/" aria-label="Go to homepage" className="block">
                <div className="relative aspect-[468/120] w-full overflow-visible dark:brightness-75 dark:hue-rotate-180 dark:invert">
                  <Image
                    src="/images/navbar/text-logo-fallback.png"
                    alt="ConFusion Lab"
                    fill
                    sizes="336px"
                    className={`origin-center scale-[1.08] object-cover ${showVideoLogo ? 'hidden' : 'block'}`}
                    priority
                  />
                  <video
                    ref={videoRef}
                    src={LOGO_VIDEO_URL}
                    loop={false}
                    muted
                    playsInline
                    preload="metadata"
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
              </Link>
            </div>

            <nav className="flex flex-col gap-0" aria-label="Primary">
              {NAV_ITEMS.map((item, index) => {
                const isHovered = hoveredIndex === index;
                const shouldDim = hoveredIndex !== null && !isHovered;
                const linkOpacityClass = !isOpen
                  ? 'opacity-0'
                  : shouldDim
                    ? 'opacity-40'
                    : 'opacity-100';

                return (
                  <Link
                    key={item.href}
                    ref={(element) => {
                      linkRefs.current[index] = element;
                    }}
                    href={item.href}
                    className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center pt-[6px] pb-[6px] text-[14px] leading-[1] transition-opacity duration-200 ${linkOpacityClass}`}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    style={{ fontFamily: 'var(--font-space-mono)' }}
                  >
                    <div className="flex min-w-0 items-center text-heading">
                      <span
                        className={`overflow-hidden transition-all duration-200 ${
                          isHovered ? 'mr-[6px] w-[13px] opacity-100' : 'w-0 opacity-0'
                        }`}
                      >
                        &gt;
                      </span>
                      <span
                        ref={(element) => {
                          labelRefs.current[index] = element;
                        }}
                      >
                        {item.label}
                      </span>
                    </div>
                    <div className="flex min-w-[2ch] justify-end text-heading">
                      <span
                        ref={(element) => {
                          numberRefs.current[index] = element;
                        }}
                        className={`transition-all duration-200 ${isHovered ? 'mr-[13px]' : ''}`}
                      >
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
