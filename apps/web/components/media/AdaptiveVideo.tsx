"use client";

import {useEffect, useRef, useState} from "react";
import type {ReactEventHandler} from "react";
import Hls from "hls.js";

import {muxStreamUrlForPlaybackId} from "./types";

type AdaptiveVideoProps = {
  playbackId?: string | null;
  mp4Src?: string | null;
  preferMp4?: boolean;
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
  mp4Src,
  preferMp4,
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
  const [failedMp4Key, setFailedMp4Key] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let hls: Hls | null = null;
    const currentMp4Key = playbackId && mp4Src ? `${playbackId}:${mp4Src}` : null;
    const shouldUseMp4 = Boolean(
      playbackId && preferMp4 && mp4Src && currentMp4Key && failedMp4Key !== currentMp4Key,
    );

    if (shouldUseMp4 && mp4Src) {
      video.src = mp4Src;
    } else if (playbackId) {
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
  }, [failedMp4Key, playbackId, preferMp4, mp4Src, src]);

  const onError: ReactEventHandler<HTMLVideoElement> = () => {
    const currentMp4Key = playbackId && mp4Src ? `${playbackId}:${mp4Src}` : null;
    if (playbackId && preferMp4 && mp4Src && currentMp4Key && failedMp4Key !== currentMp4Key) {
      setFailedMp4Key(currentMp4Key);
    }
  };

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
      onError={onError}
    >
      {!playbackId && src ? <source src={src} type={mimeType ?? "video/webm"} /> : null}
    </video>
  );
}
