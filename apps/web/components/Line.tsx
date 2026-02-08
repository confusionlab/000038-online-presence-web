type LineProps = {
  rectangle?: boolean;
  rectanglePosition?: 'left' | 'right';
  className?: string;
};

export function Line({
  rectangle,
  rectanglePosition = 'right',
  className,
}: LineProps) {
  return (
    <div className={`flex flex-col${className ? ` ${className}` : ''}`} aria-hidden="true">
      <div className="ui-line h-[2.5px] w-full" />
      {rectangle && (
        <span
          className={`w-[50px] h-2 bg-[#2f3334] translate-y-[-2px] ${
            rectanglePosition === 'left' ? 'self-start' : 'self-end'
          }`}
        />
      )}
    </div>
  );
}
