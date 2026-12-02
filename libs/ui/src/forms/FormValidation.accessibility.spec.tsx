import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Form } from './Form.js';
import { FormErrorSummary } from './FormErrorSummary.js';
import { FormField } from './FormField.js';
import { Input } from './Input.js';

describe('form validation accessibility integration', () => {
  it('announces newly supplied form errors through the summary', async () => {
    const { rerender } = render(
      <Form validationErrors={{}}>
        <FormErrorSummary />
        <FormField name="email" label="Email address">
          <Input type="email" />
        </FormField>
      </Form>,
    );

    expect(screen.queryByRole('alert')).toBeNull();

    rerender(
      <Form
        validationErrors={{
          email: 'Enter a valid email address.',
        }}
      >
        <FormErrorSummary />
        <FormField name="email" label="Email address">
          <Input type="email" />
        </FormField>
      </Form>,
    );

    const summary = await screen.findByRole('alert', {
      name: 'There are problems with your submission',
    });

    expect(summary.textContent).toContain('Enter a valid email address.');

    const input = screen.getByRole('textbox', {
      name: 'Email address',
    });

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toContain(
      `${input.id}-form-error`,
    );
    expect(input.getAttribute('aria-errormessage')).toBe(
      `${input.id}-form-error`,
    );
  });

  it('clears the field invalid state when validation errors are removed', async () => {
    const { rerender } = render(
      <Form
        validationErrors={{
          email: 'Enter a valid email address.',
        }}
      >
        <FormErrorSummary />
        <FormField name="email" label="Email address">
          <Input type="email" />
        </FormField>
      </Form>,
    );

    const input = screen.getByRole('textbox', {
      name: 'Email address',
    });

    expect(input.getAttribute('aria-invalid')).toBe('true');

    rerender(
      <Form validationErrors={{}}>
        <FormErrorSummary />
        <FormField name="email" label="Email address">
          <Input type="email" />
        </FormField>
      </Form>,
    );

    await waitFor(() => {
      expect(input.getAttribute('aria-invalid')).toBeNull();
      expect(input.getAttribute('aria-errormessage')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('keeps inline field errors associated without creating a second alert', () => {
    render(
      <Form
        validationErrors={{
          email: 'Enter a valid email address.',
        }}
      >
        <FormErrorSummary />
        <FormField name="email" label="Email address">
          <Input type="email" />
        </FormField>
      </Form>,
    );

    const input = screen.getByRole('textbox', {
      name: 'Email address',
    });

    expect(input.getAttribute('aria-invalid')).toBe('true');

    // The summary is the single form-level alert.
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    expect(input.getAttribute('aria-describedby')?.split(/\s+/)).toContain(
      `${input.id}-form-error`,
    );
  });

  it('moves actual DOM focus to the summary when requested', () => {
    render(
      <FormErrorSummary
        errors={{
          email: 'Enter a valid email address.',
        }}
        focusOnMount
      />,
    );

    const summary = screen.getByRole('alert', {
      name: 'There are problems with your submission',
    });

    expect(document.activeElement).toBe(summary);
  });

  it('supports multiple messages for one field without duplicate entries', () => {
    render(
      <Form
        validationErrors={{
          email: [
            'Email is required.',
            'Email is invalid.',
            'Email is invalid.',
          ],
        }}
      >
        <FormErrorSummary />
        <FormField name="email" label="Email address">
          <Input type="email" />
        </FormField>
      </Form>,
    );

    expect(
      screen.getByText('Email is required. Email is invalid.'),
    ).toBeTruthy();
  });
});
