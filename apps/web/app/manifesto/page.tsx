export default function ManifestoPage() {
  return (
    <main className="manifesto-page grid min-h-svh place-items-center px-6 py-[clamp(3rem,10vw,8rem)]">
      <article className="grid w-full max-w-[640px] gap-[clamp(0.75rem,2vw,1.1rem)] text-left font-['EBGaramondCustom',Georgia,serif] text-[clamp(1rem,1vw+0.8rem,1.25rem)] leading-[1.2] tracking-[0.008em]">
        <h1 className="mb-[clamp(1rem,2.2vw,1.75rem)] font-['ConfusionSansCustom',sans-serif] text-[clamp(1.2rem,1vw+1rem,1.6rem)] font-medium tracking-[0.012em]">
          ConFusion Lab Manifesto
        </h1>

        <p>This is not our manifesto.</p>
        <p>We don&apos;t have a manifesto.</p>
        <p>Actually, we do. We just have too many.</p>
        <p>We tried to pick one,</p>
        <p>But every day we found ourselves writing a completely new one.</p>
        <p>Then we realized...</p>
        <p>This is exactly what we&apos;re about.</p>
        <p>So we do not have a manifesto.</p>
        <p>
          <em>That</em> is our manifesto.
        </p>

        <p className="mt-[clamp(1.1rem,3vw,2rem)] text-[clamp(0.95rem,0.7vw+0.8rem,1.1rem)]">
          P.S. If you are curious, here are some of the attempts.
        </p>
      </article>
    </main>
  );
}
