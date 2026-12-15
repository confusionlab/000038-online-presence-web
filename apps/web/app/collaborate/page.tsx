import { HorizontalLineSection } from '@/components/HorizontalLineSection';

export default function CollaboratePage() {
  return (
    <main className="grid min-h-svh place-items-center bg-[#f6f5ef] bg-[url('/images/ui/paper-texture-seamless.jpeg')] bg-[size:680px_680px] bg-repeat px-6 py-12 text-[#1d2b20]">
      <section className="flex w-full max-w-[820px] flex-col items-start text-left">
        <div className="w-[calc(50vw+50%)] space-y-2">
          <HorizontalLineSection title="Let's make things" />
          <HorizontalLineSection title="together" />
        </div>

        <p className="mt-16 text-left text-[clamp(23.1px,3.57vw,29.4px)] leading-[1.4] text-[#000000] [font-family:'TypewriterCustom','Courier_New',monospace]">
          We collaborate with poets and engineers,
          <br />
          executives and pirates.
        </p>

        <p className="mt-6 text-left text-[clamp(23.1px,3.57vw,29.4px)] leading-[1.3] tracking-[0.02em] text-[#000000] [font-family:'TypewriterCustom','Courier_New',monospace]">
          Say hi at hello@confusionlab.com
        </p>
      </section>
    </main>
  );
}
