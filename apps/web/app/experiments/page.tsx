'use client';

import { useRive } from '@rive-app/react-canvas';
import { Inter } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  weight: ['600', '700'],
});

const mockExperiments = [
  { date: '24.12.02', name: 'Rive and Pixi ConFusion Lab Test', tag: 'Rive, Graphic, Design' },
  { date: '25.12.02', name: 'Virtual Reality Usability Testing', tag: 'VR, Usability, Testing' },
  { date: '26.12.02', name: 'AI-Driven Interface Development', tag: 'AI, Development, Interface' },
  { date: '27.12.02', name: 'User Experience Workshop', tag: 'UX, Workshop, Education' },
  { date: '28.12.02', name: 'Color Theory and Application', tag: 'Color, Design, Theory' },
  { date: '29.12.02', name: 'Motion Graphics Exploration', tag: 'Motion, Graphics, Exploration' },
  { date: '30.12.02', name: 'Responsive Web Design Strategies', tag: 'Web, Design, Responsive' },
  {
    date: '31.12.02',
    name: 'Prototyping Techniques for Designers',
    tag: 'Prototyping, Techniques, Design',
  },
  { date: '01.01.03', name: 'Cognitive Load Assessment in Apps', tag: 'Cognitive, Load, Apps' },
  { date: '02.01.03', name: 'Augmented Reality Interaction Study', tag: 'AR, Interaction, Study' },
  { date: '03.01.03', name: 'Typography in Digital Media', tag: 'Typography, Digital, Media' },
  { date: '04.01.03', name: 'Design Thinking and Innovation', tag: 'Design, Thinking, Innovation' },
  { date: '05.01.03', name: 'Social Media Engagement Metrics', tag: 'Social, Media, Engagement' },
  { date: '06.01.03', name: 'Infographic Design Best Practices', tag: 'Infographic, Design, Best' },
  { date: '07.01.03', name: 'Gamification in User Experience', tag: 'Gamification, User, Experience' },
  { date: '08.01.03', name: 'Accessibility in Digital Design', tag: 'Accessibility, Digital, Inclusion' },
  { date: '09.01.03', name: 'Data Visualization Techniques', tag: 'Data, Visualization, Techniques' },
];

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
    <main className="bg-[#f6f5ef] bg-[url('/images/ui/paper-texture-seamless.jpeg')] bg-[size:680px_680px] bg-repeat pb-16">
      <section className="flex h-screen w-screen items-center justify-center px-4">
        <div className="h-[min(72vh,680px)] w-[min(88vw,880px)]">
          <RiveComponent className="h-full w-full mix-blend-multiply" />
        </div>
      </section>

      <section className="w-full px-4 pt-8">
        <div className="mx-auto max-w-[1440px] overflow-x-auto">
          <div className="relative min-w-[980px]">
            <div className="pointer-events-none absolute left-[calc(4rem-25px)] right-[calc(4rem-25px)] top-0 h-[2px] ui-line-h" />
            <div className="pointer-events-none absolute left-[calc(4rem-25px)] right-[calc(4rem-25px)] top-[6px] h-[2px] ui-line-h" />
            <div className="pointer-events-none absolute inset-y-0 left-[calc(4rem+(100%-12rem)*0.09202454)] w-[2px] ui-line-v" />
            <div className="pointer-events-none absolute inset-y-0 left-[calc(4rem+(100%-12rem)*0.09202454+0.5%)] w-[2px] ui-line-v" />
            <div className="pointer-events-none absolute inset-y-0 left-[calc(6rem+(100%-12rem)*0.66030675)] w-[2px] ui-line-v" />

            <div className="pt-2 [font-family:'TypewriterCustom',monospace] text-[clamp(14px,1.6vw,35px)] leading-[1.15] text-[#141414]">
              <div
                className={`grid grid-cols-[0.75fr_4.55fr_2.85fr] gap-8 px-16 py-3 text-[clamp(13.5px,1.08vw,26.1px)] font-bold uppercase tracking-[0.04em] ${inter.className}`}
              >
                <p>DATE</p>
                <p>NAME</p>
                <p>TAG</p>
              </div>

              <div className="mx-[calc(4rem-25px)] h-[2px] ui-line-h" />

              {mockExperiments.map((experiment) => (
                <div key={`${experiment.date}-${experiment.name}`}>
                  <div className="grid grid-cols-[0.75fr_4.55fr_2.85fr] gap-8 px-16 py-[0.6rem]">
                    <p>{experiment.date}</p>
                    <p className="truncate">{experiment.name}</p>
                    <p className="truncate">{experiment.tag}</p>
                  </div>
                  <div className="mx-[calc(4rem-25px)] h-[2px] ui-line-h" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
