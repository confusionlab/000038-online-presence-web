const preloadedImageUrls = new Set<string>();

export const preloadImageUrls = (urls: Array<string | null | undefined>) => {
  if (typeof window === 'undefined') return;

  urls.forEach((url) => {
    if (typeof url !== 'string' || url.length === 0) return;
    if (preloadedImageUrls.has(url)) return;

    preloadedImageUrls.add(url);
    const img = new window.Image();
    img.decoding = 'async';
    img.src = url;
  });
};
