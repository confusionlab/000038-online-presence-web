import {Line} from "./Line";
import {TaggedBody} from "./TaggedBody";

type SectionInfoProps = {
  heading: string;
  tag?: string;
  body: string;
  className?: string;
};

export function SectionInfo({heading, tag, body, className}: SectionInfoProps) {
  return (
    <section className={`flex w-[400px] min-w-[400px] max-w-[400px] flex-col text-foreground${className ? ` ${className}` : ''}`}>
      <Line rectangle className="mb-4" />

      <div className="px-4 pb-4">
        <h2 className="m-0 max-w-full whitespace-pre-line text-[2.9rem] leading-[0.96] tracking-[-0.025em] font-medium [font-family:var(--font-confusion-sans)] min-[1200px]:text-[3.2rem] min-[1600px]:text-[3.45rem]">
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
