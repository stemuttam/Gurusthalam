import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';

export interface SwitchProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  label: ReactNode;
  description?: ReactNode;
  errorMessage?: ReactNode;
  invalid?: boolean;
  className?: string;
}

function mergeIds(...values: Array<string | undefined>): string | undefined {
  const ids = [
    ...new Set(values.flatMap((value) => value?.trim().split(/\s+/) ?? [])),
  ].filter(Boolean);

  return ids.length > 0 ? ids.join(' ') : undefined;
}

function hasContent(value: ReactNode): boolean {
  return value !== null && value !== undefined && value !== false;
}

function isAriaInvalid(
  value: InputHTMLAttributes<HTMLInputElement>['aria-invalid'],
): boolean {
  return (
    value === true ||
    value === 'true' ||
    value === 'grammar' ||
    value === 'spelling'
  );
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(function Switch(
  {
    id,
    label,
    description,
    errorMessage,
    invalid = false,
    className,
    disabled,
    required,
    'aria-describedby': ariaDescribedBy,
    'aria-errormessage': ariaErrorMessage,
    'aria-invalid': ariaInvalid,
    'aria-labelledby': ariaLabelledBy,
    ...inputProps
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? `gt-switch-${generatedId}`;
  const labelId = `${inputId}-label`;
  const descriptionId = `${inputId}-description`;
  const errorId = `${inputId}-error`;

  const hasDescription = hasContent(description);
  const hasErrorMessage = hasContent(errorMessage);

  const describedBy = mergeIds(
    ariaDescribedBy,
    hasDescription ? descriptionId : undefined,
    hasErrorMessage ? errorId : undefined,
  );

  const labelledBy = mergeIds(ariaLabelledBy, labelId);

  const errorMessageId = mergeIds(
    ariaErrorMessage,
    hasErrorMessage ? errorId : undefined,
  );

  const resolvedInvalid =
    invalid || hasErrorMessage || isAriaInvalid(ariaInvalid);

  return (
    <div
      className={['gt-selection-field', 'gt-switch-field', className ?? '']
        .filter(Boolean)
        .join(' ')}
    >
      <label
        className={['gt-switch', disabled ? 'gt-switch--disabled' : '']
          .filter(Boolean)
          .join(' ')}
        htmlFor={inputId}
      >
        <input
          {...inputProps}
          ref={ref}
          id={inputId}
          type="checkbox"
          role="switch"
          className="gt-switch__input"
          disabled={disabled}
          required={required}
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-errormessage={errorMessageId}
          aria-invalid={resolvedInvalid || undefined}
        />

        <span className="gt-switch__track" aria-hidden="true">
          <span className="gt-switch__thumb" />
        </span>

        <span className="gt-switch__content">
          <span id={labelId} className="gt-switch__label">
            {label}
          </span>

          {hasDescription ? (
            <span id={descriptionId} className="gt-help-text">
              {description}
            </span>
          ) : null}
        </span>
      </label>

      {hasErrorMessage ? (
        <span id={errorId} className="gt-error-text" role="alert">
          {errorMessage}
        </span>
      ) : null}
    </div>
  );
});

Switch.displayName = 'Switch';
