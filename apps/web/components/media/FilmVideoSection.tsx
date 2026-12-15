import {AdaptiveVideo} from "./AdaptiveVideo";
import {
  type FilmVideo,
  getMediaVideoAspectRatio,
  resolveMuxPlaybackId,
  resolveMuxStaticMp4Url,
  resolveVideoPosterUrl,
} from "./types";

const FALLBACK_RATIO = 16 / 9;

export function FilmVideoSection({value}: {value: FilmVideo}) {
  const playbackId = resolveMuxPlaybackId(value);
  if (!playbackId) return null;

  const ratio = getMediaVideoAspectRatio(value) ?? FALLBACK_RATIO;
  const caption = typeof value.caption === "string" ? value.caption.trim() : "";
  const title = typeof value.title === "string" ? value.title.trim() : "";

  return (
    <section className="not-prose my-[clamp(4.5rem,7.2vw,7.875rem)]">
      <div className="w-full">
        <div
          className="relative mx-auto w-full overflow-hidden bg-black"
          style={{
            aspectRatio: `${ratio}`,
            maxWidth: `min(100%, calc(90vh * ${ratio}))`,
          }}
        >
          <AdaptiveVideo
            playbackId={playbackId}
            mp4Src={resolveMuxStaticMp4Url(value)}
            poster={resolveVideoPosterUrl(value) ?? undefined}
            ariaLabel={title || caption || "Film"}
            className="absolute inset-0 block h-full w-full bg-black object-contain"
            controls
            playsInline
            preload="metadata"
          />
        </div>
        {caption && (
          <p className="mx-auto mt-3 w-full max-w-[43rem] text-left text-[clamp(1rem,0.3vw+0.9rem,1.1rem)] leading-[1.35] text-foreground/85 [font-family:'EBGaramondCustom','EB_Garamond',serif]">
            {caption}
          </p>
        )}
      </div>
    </section>
  );
}
