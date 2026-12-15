type LineProps = {
  rectangle?: boolean;
  rectanglePosition?: 'left' | 'right';
  className?: string;
  drawFrom?: 'left' | 'right';
  drawGroup?: string;
  direction?: 'horizontal' | 'vertical';
};

export function Line({
  rectangle,
  rectanglePosition = 'right',
  className,
  drawFrom = 'left',
  drawGroup,
  direction = 'horizontal',
}: LineProps) {
  if (direction === 'vertical') {
    return (
      <div className={className} aria-hidden="true">
        <div
          className="ui-line-v relative h-full w-[2.5px]"
          data-line-draw="vertical"
          data-line-anchor={drawFrom === 'right' ? 'end' : 'start'}
          data-line-group={drawGroup}
        />
      </div>
    );
  }

  return (
    <div className={className} aria-hidden="true">
      <div
        className="ui-line-h relative h-[2.5px] w-full"
        data-line-draw="horizontal"
        data-line-anchor={drawFrom === 'right' ? 'end' : 'start'}
        data-line-group={drawGroup}
      >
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
