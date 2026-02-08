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
    <div className={className} aria-hidden="true">
      <div className="ui-line-h relative h-[2.5px] w-full">
        {rectangle && (
          <span
            className={`absolute top-0 w-[50px] h-2 bg-[#2f3334] ${
              rectanglePosition === 'left' ? 'left-0' : 'right-0'
            }`}
          />
        )}
      </div>
    </div>
  );
}
