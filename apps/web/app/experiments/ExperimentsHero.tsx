'use client';

import { useRive } from '@rive-app/react-canvas';

export function ExperimentsHero() {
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
    <section className="flex h-screen w-screen items-center justify-center px-4">
      <div className="h-[min(72vh,680px)] w-[min(88vw,880px)]">
        <RiveComponent className="h-full w-full mix-blend-multiply" />
      </div>
    </section>
  );
}
