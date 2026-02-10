'use client';

import { useRive } from '@rive-app/react-canvas';

export default function ExperimentsPage() {
  const { RiveComponent } = useRive({
    src: '/images/experiments/experiments-hero.riv',
    autoplay: false,
    autoBind: true,
    onRiveReady: (rive) => {
      const [firstStateMachine] = rive.stateMachineNames ?? [];
      if (firstStateMachine) {
        rive.play(firstStateMachine);
      }
    },
  });

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f6f5ef] bg-[url('/images/ui/paper-texture-seamless.jpeg')] bg-[size:680px_680px] bg-repeat p-4">
      <div className="h-[min(72vh,680px)] w-[min(88vw,880px)]">
        <RiveComponent className="h-full w-full mix-blend-multiply" />
      </div>
    </main>
  );
}
