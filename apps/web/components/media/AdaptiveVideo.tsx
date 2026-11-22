"use client";

import {useEffect, useRef} from "react";
import type {ReactEventHandler} from "react";
import Hls from "hls.js";

import {muxStreamUrlForPlaybackId} from "./types";

type BrowserConnectionInfo = {
  downlink?: number;
  saveData?: boolean;
};

function getPreferredStartupBandwidthEstimate() {
  if (typeof navigator === "undefined") return 5_000_000;

  const nav = navigator as Navigator & {
    connection?: BrowserConnectionInfo;
    mozConnection?: BrowserConnectionInfo;
    webkitConnection?: BrowserConnectionInfo;
  };
  const connection = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
  if (connection?.saveData) return 500_000;

  const downlinkMbps = connection?.downlink;
  if (typeof downlinkMbps !== "number" || !Number.isFinite(downlinkMbps) || downlinkMbps <= 0) {
    return 5_000_000;
  }

  const estimate = downlinkMbps * 1_000_000 * 0.85;
  return Math.round(Math.min(Math.max(estimate, 2_000_000), 20_000_000));
}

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

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let hls: Hls | null = null;
    let triedMp4 = false;
    let triedHls = false;

    const destroyHls = () => {
      hls?.destroy();
      hls = null;
    };

    const playWhenReady = () => {
      if (autoPlay) {
        // Source changes and asynchronous HLS setup can interrupt autoplay.
        // Browsers may still require a user gesture for unmuted playback.
        void video.play().catch(() => {});
      }
    };

    const loadMp4 = () => {
      if (!mp4Src || triedMp4) return false;
      triedMp4 = true;
      destroyHls();
      video.src = mp4Src;
      return true;
    };

    const loadHls = () => {
      if (!playbackId || triedHls) return false;
      triedHls = true;
      const hlsUrl = muxStreamUrlForPlaybackId(playbackId);
      // Prefer hls.js wherever MSE is available: some Chromium builds report
      // native HLS support ("maybe") but then fail to play the stream.
      // Native HLS remains the path for browsers without MSE (older iOS).
      if (Hls.isSupported()) {
        const startupBandwidthEstimate = getPreferredStartupBandwidthEstimate();
        hls = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
          abrEwmaDefaultEstimate: startupBandwidthEstimate,
          abrEwmaDefaultEstimateMax: Math.max(startupBandwidthEstimate * 2, 10_000_000),
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          // hls.js errors do not necessarily emit an HTML video error event.
          if (data.fatal) {
            destroyHls();
            loadMp4();
          }
        });
        hls.loadSource(hlsUrl);
        hls.attachMedia(video);
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = hlsUrl;
      } else if (!loadMp4()) {
        video.src = hlsUrl;
      }
      return true;
    };

    const onError = () => {
      if (!playbackId) return;
      // Try each format only once per source, so two failures cannot loop.
      if (!triedHls) loadHls();
      else loadMp4();
    };

    video.addEventListener("error", onError);
    video.addEventListener("canplay", playWhenReady);

    if (playbackId) {
      if (!preferMp4 || !loadMp4()) loadHls();
    } else if (src) {
      video.load();
    }

    return () => {
      video.removeEventListener("error", onError);
      video.removeEventListener("canplay", playWhenReady);
      destroyHls();
      video.removeAttribute("src");
      video.load();
    };
  }, [autoPlay, playbackId, preferMp4, mp4Src, src]);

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
