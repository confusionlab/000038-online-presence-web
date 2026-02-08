type TaggedBodyProps = {
  tag: string;
  body: string;
  className?: string;
};

export function TaggedBody({tag, body, className}: TaggedBodyProps) {
  return (
    <div className={`grid grid-cols-[auto_1fr] items-start gap-x-3 max-[560px]:grid-cols-1 max-[560px]:gap-y-2.5${className ? ` ${className}` : ''}`}>
      <p className="text-xs leading-none tracking-[0.01em] whitespace-nowrap pt-[3px] [font-family:var(--font-space-mono)]">
        {tag}
      </p>
      <p className="text-sm leading-[1.1] tracking-[0.005em] whitespace-pre-line [font-family:var(--font-space-mono)]">
        {body}
      </p>
    </div>
  );
}

export type {TaggedBodyProps};
