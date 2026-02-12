type TaggedBodyProps = {
  tag?: string;
  body: string;
  className?: string;
};

export function TaggedBody({tag, body, className}: TaggedBodyProps) {
  const hasTag = typeof tag === "string" && tag.trim().length > 0;

  return (
    <div className={`grid ${hasTag ? "grid-cols-[auto_1fr] gap-x-3 max-[560px]:grid-cols-1 max-[560px]:gap-y-2.5" : "grid-cols-1"} items-start${className ? ` ${className}` : ''}`}>
      {hasTag && (
        <p className="text-xs leading-none tracking-[0.01em] whitespace-nowrap pt-[3px] [font-family:var(--font-space-mono)]">
          {tag}
        </p>
      )}
      <p className="text-sm leading-[1.1] tracking-[0.005em] whitespace-pre-line [font-family:var(--font-space-mono)]">
        {body}
      </p>
    </div>
  );
}

export type {TaggedBodyProps};
