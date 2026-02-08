type ProjectTitleProps = {
  title: string;
  fusionA?: string | null;
  fusionB?: string | null;
};

export function ProjectTitle({ title, fusionA, fusionB }: ProjectTitleProps) {
  return (
    <section
      className="flex w-fit max-w-full items-center gap-[30px] m-0 max-[720px]:w-full max-[720px]:flex-col max-[720px]:items-center max-[720px]:gap-4"
      aria-label="Project title"
    >
      <h1 className="m-0 max-w-[clamp(260px,55vw,760px)] -translate-y-[5px] text-[clamp(34px,5.2vw,86px)] text-center leading-[0.92] tracking-[-0.014em] text-[#34393a] italic font-normal [text-wrap:pretty] [font-family:'EBGaramondItalicCustom','EB_Garamond',serif] min-[721px]:text-left max-[720px]:max-w-full">
        {title}
      </h1>
      <div className="[--fusion-height:clamp(58px,7vw,104px)] flex h-[var(--fusion-height)] shrink-0 items-center gap-[clamp(10px,1.6vw,20px)] overflow-visible max-[720px]:[--fusion-height:clamp(52px,16vw,84px)]">
        <svg
          className="block h-[var(--fusion-height)] w-[clamp(74px,8.5vw,122px)] overflow-visible max-[720px]:w-[clamp(64px,22vw,100px)]"
          width="144"
          height="148"
          viewBox="0 0 144 148"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M143.667 0.75H114.466V146.683H143.667M113.743 73.2266H1.06055M1.06055 73.2266L12.6505 61.6366M1.06055 73.2266L12.6505 84.8166"
            stroke="black"
            strokeWidth="1.5"
          />
        </svg>
        <div className="flex h-[calc(100%+24px)] min-h-[calc(100%+24px)] flex-col justify-between">
          <p className="m-0 whitespace-nowrap text-[clamp(16.5px,2.025vw,36px)] leading-[1] tracking-[0.09em] text-[#111] [font-family:'TypewriterCustom','Courier_New',monospace] max-[720px]:text-[clamp(15px,5.7vw,25.5px)]">
            {fusionA || ' '}
          </p>
          <p className="m-0 whitespace-nowrap text-[clamp(16.5px,2.025vw,36px)] leading-[1] tracking-[0.09em] text-[#111] [font-family:'TypewriterCustom','Courier_New',monospace] max-[720px]:text-[clamp(15px,5.7vw,25.5px)]">
            {fusionB || ' '}
          </p>
        </div>
      </div>
    </section>
  );
}
