import Link from 'next/link';

export default function ExperimentsPage() {
  return (
    <main className="min-h-dvh bg-[#f6f5ef] bg-[url('/images/ui/paper-texture-seamless.jpeg')] bg-[size:680px_680px] bg-repeat px-6 py-12 text-[#1d2b20] max-[700px]:px-3 max-[700px]:py-6">
      <section className="mx-auto max-w-[920px] border border-[rgba(29,43,32,0.16)] bg-[rgba(250,249,244,0.82)] shadow-[0_24px_50px_rgba(22,32,24,0.12)] backdrop-blur-[2px]">
        <header className="flex items-center justify-between gap-5 border-b border-[rgba(29,43,32,0.15)] px-6 py-5 max-[700px]:flex-col max-[700px]:items-start">
          <Link
            href="/"
            className="border border-[rgba(29,43,32,0.28)] px-[14px] py-[10px] text-[6px] uppercase tracking-[0.08em] text-[#1d2b20] no-underline hover:bg-[rgba(29,43,32,0.08)]"
          >
            Back to Home
          </Link>
          <span className="text-[6px] uppercase tracking-[0.12em] text-[rgba(29,43,32,0.65)]">
            (02) Experiments
          </span>
        </header>
        <div className="px-6 pt-10 pb-11 max-[700px]:px-[18px] max-[700px]:pt-[30px] max-[700px]:pb-[34px]">
          <h1 className="m-0 text-[clamp(22px,4.5vw,37px)] leading-[0.95] -tracking-[0.03em]">
            Experiments
          </h1>
          <p className="mt-[18px] max-w-[620px] text-[clamp(9px,1.65vw,12px)] leading-[1.35] text-[rgba(29,43,32,0.8)]">
            This section is staged for upcoming interactive studies and prototypes. Route and style
            are production-ready while experiment content is being finalized.
          </p>
          <p className="mt-[22px] max-w-[540px] text-[7px] leading-[1.6] tracking-[0.02em] text-[rgba(29,43,32,0.72)]">
            Placeholder route is live by design for this migration pass.
          </p>
        </div>
      </section>
    </main>
  );
}
