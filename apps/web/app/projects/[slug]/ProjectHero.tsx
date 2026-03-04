'use client';

import { useCallback, useState } from 'react';

import { ScrollIndicator } from '@/components/animations/ScrollIndicator';
import { ProjectTitle } from '@/components/projects/ProjectTitle';

type ProjectHeroProps = {
  title: string;
  fusionA?: string | null;
  fusionB?: string | null;
};

export function ProjectHero({ title, fusionA, fusionB }: ProjectHeroProps) {
  const [isIntroComplete, setIsIntroComplete] = useState(false);

  const handleIntroComplete = useCallback(() => {
    setIsIntroComplete(true);
  }, []);

  return (
    <div className="relative left-1/2 min-h-screen w-screen -translate-x-1/2 px-4">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl items-center justify-center">
        <ProjectTitle title={title} fusionA={fusionA} fusionB={fusionB} onIntroComplete={handleIntroComplete} />
      </div>

      {isIntroComplete && <ScrollIndicator />}
    </div>
  );
}
