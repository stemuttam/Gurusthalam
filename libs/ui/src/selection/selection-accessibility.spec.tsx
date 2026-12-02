import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Checkbox } from './Checkbox.js';
import { RadioGroup } from './RadioGroup.js';
import { Switch } from './Switch.js';

describe('selection accessibility regression', () => {
  describe('Checkbox', () => {
    it('merges external and generated description references', () => {
      render(
        <>
          <span id="external-checkbox-help">External help</span>
          <Checkbox
            label="Accept terms"
            helperText="This choice is required."
            aria-describedby="external-checkbox-help"
          />
        </>,
      );

      const checkbox = screen.getByRole('checkbox', {
        name: 'Accept terms',
      });

      const describedBy = checkbox.getAttribute('aria-describedby') ?? '';

      expect(describedBy).toContain('external-checkbox-help');
      expect(describedBy).toContain('-help');
    });

    it('associates the error using describedby and errormessage', () => {
      render(
        <Checkbox
          label="Accept terms"
          errorMessage="You must accept the terms."
        />,
      );

      const checkbox = screen.getByRole('checkbox', {
        name: 'Accept terms',
      });
      const error = screen.getByRole('alert');

      expect(checkbox.getAttribute('aria-invalid')).toBe('true');
      expect(checkbox.getAttribute('aria-describedby')).toContain(error.id);
      expect(checkbox.getAttribute('aria-errormessage')).toBe(error.id);
    });

    it('supports explicit invalid state without an error message', () => {
      render(<Checkbox label="Accept terms" invalid />);

      expect(
        screen
          .getByRole('checkbox', { name: 'Accept terms' })
          .getAttribute('aria-invalid'),
      ).toBe('true');
    });

    it('preserves an external error-message reference', () => {
      render(
        <Checkbox label="Accept terms" aria-errormessage="external-error" />,
      );

      expect(
        screen
          .getByRole('checkbox', { name: 'Accept terms' })
          .getAttribute('aria-errormessage'),
      ).toBe('external-error');
    });
  });

  describe('RadioGroup', () => {
    const options = [
      { value: 'email', label: 'Email' },
      { value: 'sms', label: 'SMS' },
    ] as const;

    it('preserves native fieldset attributes', () => {
      render(
        <RadioGroup
          id="notification-preferences"
          data-testid="notification-group"
          title="Choose a notification method"
          aria-label="Notification preferences"
          label="Notification channel"
          options={options}
        />,
      );

      const group = screen.getByTestId('notification-group');

      expect(group.id).toBe('notification-preferences');
      expect(group.getAttribute('title')).toBe('Choose a notification method');
      expect(group.getAttribute('aria-label')).toBe('Notification preferences');
    });

    it('merges external and generated description references', () => {
      render(
        <>
          <span id="external-radio-help">External instructions</span>
          <RadioGroup
            label="Notification channel"
            options={options}
            helperText="Choose one option."
            aria-describedby="external-radio-help"
          />
        </>,
      );

      const group = screen.getByRole('group', {
        name: 'Notification channel',
      });

      const describedBy = group.getAttribute('aria-describedby') ?? '';

      expect(describedBy).toContain('external-radio-help');
      expect(describedBy).toContain('-help');
    });

    it('associates validation errors with the fieldset', () => {
      render(
        <RadioGroup
          label="Notification channel"
          options={options}
          errorMessage="Choose a notification channel."
        />,
      );

      const group = screen.getByRole('group', {
        name: 'Notification channel',
      });
      const error = screen.getByRole('alert');

      expect(group.getAttribute('aria-invalid')).toBe('true');
      expect(group.getAttribute('aria-describedby')).toContain(error.id);
      expect(group.getAttribute('aria-errormessage')).toBe(error.id);
    });

    it('preserves controlled selection behavior', () => {
      const onValueChange = vi.fn();

      render(
        <RadioGroup
          label="Notification channel"
          options={options}
          value="email"
          onValueChange={onValueChange}
        />,
      );

      fireEvent.click(screen.getByRole('radio', { name: 'SMS' }));

      expect(onValueChange).toHaveBeenCalledWith('sms');
      expect(
        (screen.getByRole('radio', { name: 'Email' }) as HTMLInputElement)
          .checked,
      ).toBe(true);
    });
  });

  describe('Switch', () => {
    it('merges external and generated description references', () => {
      render(
        <>
          <span id="external-switch-help">External instructions</span>
          <Switch
            label="Enable notifications"
            description="Receive account updates."
            aria-describedby="external-switch-help"
          />
        </>,
      );

      const control = screen.getByRole('switch', {
        name: 'Enable notifications',
      });

      const describedBy = control.getAttribute('aria-describedby') ?? '';

      expect(describedBy).toContain('external-switch-help');
      expect(describedBy).toContain('-description');
    });

    it('associates validation errors with the switch', () => {
      render(
        <Switch
          label="Enable notifications"
          errorMessage="This setting must be confirmed."
        />,
      );

      const control = screen.getByRole('switch', {
        name: 'Enable notifications',
      });
      const error = screen.getByRole('alert');

      expect(control.getAttribute('aria-invalid')).toBe('true');
      expect(control.getAttribute('aria-describedby')).toContain(error.id);
      expect(control.getAttribute('aria-errormessage')).toBe(error.id);
    });

    it('supports explicit invalid state without an error message', () => {
      render(<Switch label="Enable notifications" invalid />);

      expect(
        screen
          .getByRole('switch', { name: 'Enable notifications' })
          .getAttribute('aria-invalid'),
      ).toBe('true');
    });

    it('keeps the accessible name separate from its description', () => {
      render(
        <Switch
          label="Enable notifications"
          description="Receive account updates."
        />,
      );

      expect(
        screen.getByRole('switch', {
          name: 'Enable notifications',
        }),
      ).toBeTruthy();
    });

    it('preserves native controlled checked behavior', () => {
      const onChange = vi.fn();

      render(
        <Switch
          label="Enable notifications"
          checked={false}
          onChange={onChange}
        />,
      );

      fireEvent.click(
        screen.getByRole('switch', { name: 'Enable notifications' }),
      );

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(
        (
          screen.getByRole('switch', {
            name: 'Enable notifications',
          }) as HTMLInputElement
        ).checked,
      ).toBe(false);
    });
  });
});
