"use client";

import {useEffect, useRef} from "react";
import type {ReactEventHandler} from "react";
import Hls from "hls.js";

import {muxStreamUrlForPlaybackId} from "./types";

type AdaptiveVideoProps = {
  playbackId?: string | null;
  src?: string | null;
  mimeType?: string;
  className?: string;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
  playsInline?: boolean;
  preload?: "none" | "metadata" | "auto";
  poster?: string;
  ariaLabel?: string;
  controls?: boolean;
  onLoadedMetadata?: ReactEventHandler<HTMLVideoElement>;
};

export function AdaptiveVideo({
  playbackId,
  src,
  mimeType,
  className,
  autoPlay,
  loop,
  muted,
  playsInline,
  preload,
  poster,
  ariaLabel,
  controls,
  onLoadedMetadata,
}: AdaptiveVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let hls: Hls | null = null;

    if (playbackId) {
      const hlsUrl = muxStreamUrlForPlaybackId(playbackId);
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = hlsUrl;
      } else if (Hls.isSupported()) {
        hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
        });
        hls.loadSource(hlsUrl);
        hls.attachMedia(video);
      } else {
        video.src = hlsUrl;
      }
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
      if (video) {
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [playbackId]);

  return (
    <video
      ref={videoRef}
      className={className}
      autoPlay={autoPlay}
      loop={loop}
      muted={muted}
      playsInline={playsInline}
      preload={preload}
      poster={poster}
      aria-label={ariaLabel}
      controls={controls}
      onLoadedMetadata={onLoadedMetadata}
    >
      {!playbackId && src ? <source src={src} type={mimeType ?? "video/webm"} /> : null}
    </video>
  );
}
