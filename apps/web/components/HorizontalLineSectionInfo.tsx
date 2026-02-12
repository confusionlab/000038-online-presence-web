import {HorizontalLineSection} from './HorizontalLineSection'

type HorizontalLineSectionInfoProps = {
  headingLines: string[]
  body: string
  className?: string
}

export function HorizontalLineSectionInfo({
  headingLines,
  body,
  className,
}: HorizontalLineSectionInfoProps) {
  const lines = headingLines.filter((line) => line.trim().length > 0).slice(0, 3)

  return (
    <section
      className={`[--rail-left:clamp(18px,2.8vw,34px)] [--rail-width:2.5px] relative w-full pt-[clamp(32px,4.8vw,72px)] pr-[clamp(12px,1.6vw,24px)] pb-[clamp(30px,4.2vw,64px)] pl-[calc(var(--rail-left)+var(--rail-width))] mb-[clamp(60px,8.4vw,128px)] text-[#0f0f0f]${className ? ` ${className}` : ''}`}
    >
      <span
        className="absolute left-[var(--rail-left)] top-[clamp(10px,1.4vw,18px)] bottom-[clamp(10px,1.2vw,18px)] w-[var(--rail-width)] overflow-visible"
        aria-hidden="true"
      >
        <span className="ui-line-v absolute inset-0 block h-full w-full" />
      </span>

      <div className="flex flex-col gap-[clamp(6px,0.7vw,12px)] pr-[clamp(4px,0.6vw,10px)]">
        {(lines.length ? lines : ['']).map((line, index) => (
          <HorizontalLineSection key={`${line}-${index}`} title={line} />
        ))}
      </div>

      <p className="m-0 max-w-[65ch] whitespace-pre-line p-[clamp(14px,1.8vw,24px)] text-[clamp(18px,2.25vw,42px)] leading-[1.08] tracking-[-0.006em] [font-family:'EBGaramondCustom','EB_Garamond',serif] max-[900px]:text-[clamp(18px,5.4vw,36px)]">
        {body}
      </p>
    </section>
  )
}

export type {HorizontalLineSectionInfoProps}
