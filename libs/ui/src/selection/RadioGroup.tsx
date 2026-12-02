import {
  useId,
  useState,
  type FieldsetHTMLAttributes,
  type ReactNode,
} from 'react';

import { Radio } from './Radio.js';

export interface RadioOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

export interface RadioGroupProps extends Omit<
  FieldsetHTMLAttributes<HTMLFieldSetElement>,
  'children' | 'onValueChange'
> {
  options: readonly RadioOption[];
  label: ReactNode;
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  helperText?: ReactNode;
  errorMessage?: ReactNode;
  required?: boolean;
  orientation?: 'vertical' | 'horizontal';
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
  value: FieldsetHTMLAttributes<HTMLFieldSetElement>['aria-invalid'],
): boolean {
  return (
    value === true ||
    value === 'true' ||
    value === 'grammar' ||
    value === 'spelling'
  );
}

export function RadioGroup({
  options,
  label,
  name,
  value,
  defaultValue,
  onValueChange,
  helperText,
  errorMessage,
  disabled = false,
  required = false,
  orientation = 'vertical',
  className,
  'aria-describedby': ariaDescribedBy,
  'aria-errormessage': ariaErrorMessage,
  'aria-invalid': ariaInvalid,
  ...fieldsetProps
}: RadioGroupProps) {
  const generatedId = useId();
  const groupName = name ?? `gt-radio-group-${generatedId}`;
  const helperId = `${generatedId}-help`;
  const errorId = `${generatedId}-error`;

  const [internalValue, setInternalValue] = useState(defaultValue ?? '');
  const isControlled = value !== undefined;
  const selectedValue = isControlled ? value : internalValue;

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

  const resolvedInvalid = hasErrorMessage || isAriaInvalid(ariaInvalid);

  function handleValueChange(nextValue: string) {
    if (!isControlled) {
      setInternalValue(nextValue);
    }

    onValueChange?.(nextValue);
  }

  return (
    <fieldset
      {...fieldsetProps}
      className={[
        'gt-selection-field',
        'gt-radio-group',
        `gt-radio-group--${orientation}`,
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={disabled}
      aria-describedby={describedBy}
      aria-errormessage={errorMessageId}
      aria-invalid={resolvedInvalid || undefined}
    >
      <legend className="gt-label">
        {label}
        {required ? (
          <span className="gt-radio-group__required" aria-hidden="true">
            {' *'}
          </span>
        ) : null}
      </legend>

      <div className="gt-radio-group__options">
        {options.map((option, index) => {
          const optionId = `${generatedId}-option-${index}`;

          return (
            <Radio
              key={option.value}
              id={optionId}
              name={groupName}
              value={option.value}
              label={option.label}
              checked={selectedValue === option.value}
              disabled={disabled || Boolean(option.disabled)}
              required={required}
              onChange={() => handleValueChange(option.value)}
            />
          );
        })}
      </div>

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
    </fieldset>
  );
}

RadioGroup.displayName = 'RadioGroup';
