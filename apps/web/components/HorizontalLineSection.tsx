type HorizontalLineSectionProps = {
  title: string;
  className?: string;
};

export function HorizontalLineSection({ title, className }: HorizontalLineSectionProps) {
  return (
    <div className={`relative w-full overflow-visible${className ? ` ${className}` : ''}`} aria-label="Horizontal line section">
      <span className="ui-line-h absolute left-0 right-0 top-[2px] h-[2.5px]" aria-hidden="true" />
      <h2 className="relative z-[1] m-0 whitespace-nowrap px-[clamp(6px,0.8vw,12px)] pl-[clamp(18px,2.4vw,36px)] text-[3.2rem] leading-[0.88] tracking-[-0.018em] font-bold uppercase text-[#050505] [font-family:var(--font-confusion-sans)] min-[900px]:text-[3.8rem] min-[1200px]:text-[4.4rem] min-[1600px]:text-[5.2rem]">
        {title}
      </h2>
      <span className="ui-line-h absolute bottom-[2px] left-0 right-0 h-[2.5px]" aria-hidden="true" />
    </div>
  );
}

export type { HorizontalLineSectionProps };
