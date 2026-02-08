import { Line } from './Line';
import styles from './SectionInfo.module.css';

type SectionInfoProps = {
  heading: string;
  tag: string;
  body: string;
};

export function SectionInfo({heading, tag, body}: SectionInfoProps) {
  return (
    <section className="flex flex-col w-full max-w-[400px] text-[#2f3334]">
      <Line rectangle className="mb-7 max-[900px]:mb-5" />

      <div className="px-10 pb-[30px] max-[900px]:px-6 max-[900px]:pb-[22px] max-[560px]:px-3 max-[560px]:pb-6">
        <h2 className={styles.heading}>
          {heading}
        </h2>
      </div>

      <Line className="mb-[22px]" />

      <div className="grow grid grid-cols-[auto_1fr] items-start gap-x-10 px-10 pb-[22px] max-[900px]:gap-x-5 max-[900px]:px-0.5 max-[900px]:pb-[18px] max-[560px]:grid-cols-1 max-[560px]:gap-y-2.5 max-[560px]:px-0 max-[560px]:pb-3.5">
        <p className="font-space text-[16px] leading-none tracking-[0.01em] whitespace-nowrap pt-[3px] max-[900px]:text-[clamp(14px,2vw,18px)]">
          {tag}
        </p>
        <p className="font-space text-[18px] leading-[1.1] tracking-[0.005em] whitespace-pre-line max-[900px]:text-[clamp(16px,2.2vw,21px)] max-[900px]:leading-[1.16]">
          {body}
        </p>
      </div>

      <Line className="mt-auto" />
    </section>
  );
}

export type {SectionInfoProps};
