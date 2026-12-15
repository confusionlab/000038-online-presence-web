import { HorizontalLineSection } from '@/components/HorizontalLineSection';

export default function CollaboratePage() {
  return (
    <main className="grid min-h-svh place-items-center px-6 py-12">
      <section className="flex w-full max-w-[820px] flex-col items-start text-left">
        <div className="w-[calc(50vw+50%)] space-y-2">
          <HorizontalLineSection title="Let's make things" />
          <HorizontalLineSection title="together" />
        </div>

        <p className="mt-16 text-left text-[clamp(23.1px,3.57vw,29.4px)] leading-[1.4] text-heading [font-family:'TypewriterCustom','Courier_New',monospace]">
          We collaborate with poets and engineers,
          <br />
          executives and pirates.
        </p>

        <p className="mt-6 text-left text-[clamp(23.1px,3.57vw,29.4px)] leading-[1.3] tracking-[0.02em] text-heading [font-family:'TypewriterCustom','Courier_New',monospace]">
          Say hi at hello@confusionlab.com
        </p>
      </section>
    </main>
  );
}
