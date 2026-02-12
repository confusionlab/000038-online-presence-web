import { Line } from './Line';
import { TaggedBody } from './TaggedBody';

type SectionInfoProps = {
  heading: string;
  tag?: string;
  body: string;
  className?: string;
};

export function SectionInfo({heading, tag, body, className}: SectionInfoProps) {
  return (
    <section className={`flex flex-col max-w-[400px] min-w-[400px] text-[#2f3334]${className ? ` ${className}` : ''}`}>
      <Line rectangle className="mb-4" />

      <div className="px-4 pb-4">
        <h2 className="m-0 whitespace-pre-line text-[64px] leading-[0.88] tracking-[-0.025em] font-medium [font-family:var(--font-confusion-sans)]">
          {heading}
        </h2>
      </div>

      <Line className="mb-4" />

      <TaggedBody tag={tag} body={body} className="grow px-4 pb-4 max-[560px]:px-0 max-[560px]:pb-3.5" />

      <Line className="mt-auto" />
    </section>
  );
}

export type {SectionInfoProps};
