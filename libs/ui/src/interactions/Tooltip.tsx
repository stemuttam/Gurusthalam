import {
  cloneElement,
  useEffect,
  useId,
  useState,
  type HTMLAttributes,
  type ReactElement,
} from 'react';

export type TooltipPlacement = 'top' | 'right' | 'bottom' | 'left';

type TooltipChildProps = {
  'aria-describedby'?: string;
  onBlur?: React.FocusEventHandler;
  onFocus?: React.FocusEventHandler;
  onMouseEnter?: React.MouseEventHandler;
  onMouseLeave?: React.MouseEventHandler;
};

export interface TooltipProps extends Omit<
  HTMLAttributes<HTMLSpanElement>,
  'content'
> {
  content: string;
  children: ReactElement<TooltipChildProps>;
  placement?: TooltipPlacement;
  disabled?: boolean;
}

export function Tooltip({
  content,
  children,
  placement = 'top',
  disabled = false,
  className,
  onKeyDown,
  onMouseEnter,
  onMouseLeave,
  ...props
}: TooltipProps) {
  const tooltipId = useId();

  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const open = !disabled && !dismissed && (focused || hovered);

  const existingDescription = children.props['aria-describedby'];

  const describedBy = open
    ? Array.from(
        new Set(
          [existingDescription, tooltipId].filter((value): value is string =>
            Boolean(value),
          ),
        ),
      ).join(' ')
    : existingDescription;

  // Reset Escape dismissal after the trigger is neither focused nor hovered.
  useEffect(() => {
    if (!focused && !hovered) {
      setDismissed(false);
    }
  }, [focused, hovered]);

  // Disabling a tooltip also clears its interaction state.
  useEffect(() => {
    if (disabled) {
      setFocused(false);
      setHovered(false);
      setDismissed(false);
    }
  }, [disabled]);

  const child = cloneElement(children, {
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
    onFocus: (event) => {
      children.props.onFocus?.(event);
      setFocused(true);
    },
    onBlur: (event) => {
      children.props.onBlur?.(event);
      setFocused(false);
    },
    onMouseEnter: (event) => {
      children.props.onMouseEnter?.(event);
    },
    onMouseLeave: (event) => {
      children.props.onMouseLeave?.(event);
    },
  });

  return (
    <span
      {...props}
      className={['gt-tooltip', className ?? ''].filter(Boolean).join(' ')}
      onMouseEnter={(event) => {
        onMouseEnter?.(event);
        setHovered(true);
      }}
      onMouseLeave={(event) => {
        onMouseLeave?.(event);
        setHovered(false);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);

        if (event.defaultPrevented) {
          return;
        }

        if (event.key === 'Escape' && open) {
          setDismissed(true);
        }
      }}
    >
      {child}

      {open ? (
        <span
          id={tooltipId}
          role="tooltip"
          className="gt-tooltip__content"
          data-placement={placement}
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}
