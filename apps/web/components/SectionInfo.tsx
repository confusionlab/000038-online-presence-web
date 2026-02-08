import { Line } from './Line';
import styles from './SectionInfo.module.css';

type SectionInfoProps = {
  heading: string;
  tag: string;
  body: string;
  className?: string;
};

export function SectionInfo({heading, tag, body, className}: SectionInfoProps) {
  return (
    <section className={`flex flex-col max-w-[400px] min-w-[400px] text-[#2f3334]${className ? ` ${className}` : ''}`}>
      <Line rectangle className="mb-4" />

      <div className="px-4 pb-4">
        <h2 className={styles.heading}>
          {heading}
        </h2>
      </div>

      <Line className="mb-4" />

      <div className="grow grid grid-cols-[auto_1fr] items-start gap-x-3 px-4 pb-4 max-[560px]:grid-cols-1 max-[560px]:gap-y-2.5 max-[560px]:px-0 max-[560px]:pb-3.5">
        <p className="font-space text-xs leading-none tracking-[0.01em] whitespace-nowrap pt-[3px]">
          {tag}
        </p>
        <p className="font-space text-sm leading-[1.1] tracking-[0.005em] whitespace-pre-line">
          {body}
        </p>
      </div>

      <Line className="mt-auto" />
    </section>
  );
}

export type {SectionInfoProps};
