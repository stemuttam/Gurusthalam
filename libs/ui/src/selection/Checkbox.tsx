import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  label: ReactNode;
  helperText?: ReactNode;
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

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(
    {
      id,
      label,
      helperText,
      errorMessage,
      invalid = false,
      className,
      disabled,
      required,
      'aria-describedby': ariaDescribedBy,
      'aria-errormessage': ariaErrorMessage,
      'aria-invalid': ariaInvalid,
      ...inputProps
    },
    ref,
  ) {
    const generatedId = useId();
    const inputId = id ?? `gt-checkbox-${generatedId}`;
    const helperId = `${inputId}-help`;
    const errorId = `${inputId}-error`;

    const hasHelperText = hasContent(helperText);
    const hasErrorMessage = hasContent(errorMessage);

    const describedBy = mergeIds(
      ariaDescribedBy,
      hasHelperText ? helperId : undefined,
      hasErrorMessage ? errorId : undefined,
    );

    const errorMessageId = mergeIds(
      ariaErrorMessage,
      hasErrorMessage ? errorId : undefined,
    );

    const resolvedInvalid =
      invalid || hasErrorMessage || isAriaInvalid(ariaInvalid);

    return (
      <div className="gt-selection-field">
        <label
          className={[
            'gt-checkbox',
            disabled ? 'gt-checkbox--disabled' : '',
            className ?? '',
          ]
            .filter(Boolean)
            .join(' ')}
          htmlFor={inputId}
        >
          <input
            {...inputProps}
            ref={ref}
            id={inputId}
            type="checkbox"
            className="gt-checkbox__input"
            disabled={disabled}
            required={required}
            aria-describedby={describedBy}
            aria-errormessage={errorMessageId}
            aria-invalid={resolvedInvalid || undefined}
          />

          <span className="gt-checkbox__label">{label}</span>
        </label>

        {hasHelperText ? (
          <span id={helperId} className="gt-help-text">
            {helperText}
          </span>
        ) : null}

        {hasErrorMessage ? (
          <span id={errorId} className="gt-error-text" role="alert">
            {errorMessage}
          </span>
        ) : null}
      </div>
    );
  },
);

Checkbox.displayName = 'Checkbox';
