// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../buttons/Button.js';
import { Avatar } from '../data-display/Avatar.js';
import { List, ListItem } from '../data-display/List.js';
import { Pagination } from '../data-display/Pagination.js';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../data-display/Table.js';
import { Alert } from '../feedback/Alert.js';
import { Progress } from '../feedback/Progress.js';
import { Form } from '../forms/Form.js';
import { FormField } from '../forms/FormField.js';
import { Input } from '../forms/Input.js';
import {
  CommandMenu,
  CommandMenuInput,
  CommandMenuItem,
  CommandMenuList,
} from '../interactions/CommandMenu.js';
import { Checkbox } from '../selection/Checkbox.js';
import { RadioGroup } from '../selection/RadioGroup.js';
import { Switch } from '../selection/Switch.js';
import { ThemeSwitcher } from '../theme/ThemeSwitcher.js';
import { ThemeProvider } from '../theme/theme-provider.js';

import {
  collectAccessibilityViolations,
  formatAccessibilityViolations,
} from './accessibility-regression.utils.js';

// Explicit cleanup is required because this Vitest environment does not
// guarantee that Testing Library's automatic cleanup hook is registered.
afterEach(() => {
  cleanup();
});

const notificationOptions = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'push', label: 'Push notification' },
] as const;

describe('accessibility regression utilities', () => {
  it('detects duplicate IDs', () => {
    const fixture = document.createElement('div');

    fixture.innerHTML = `
      <div id="duplicate-control"></div>
      <button id="duplicate-control" type="button">
        Save
      </button>
    `;

    document.body.append(fixture);

    const violations = collectAccessibilityViolations(fixture);

    expect(violations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rule: 'duplicate-id',
        }),
      ]),
    );

    fixture.remove();
  });

  it('detects broken ARIA ID references', () => {
    const fixture = document.createElement('div');

    fixture.innerHTML = `
      <input
        type="text"
        aria-label="Email address"
        aria-describedby="missing-description"
      />
    `;

    document.body.append(fixture);

    const violations = collectAccessibilityViolations(fixture);

    expect(violations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rule: 'broken-id-reference',
        }),
      ]),
    );

    fixture.remove();
  });

  it('detects interactive controls without accessible names', () => {
    const fixture = document.createElement('div');

    fixture.innerHTML = `
      <button type="button"></button>
      <input type="text" />
      <a href="/courses"></a>
    `;

    document.body.append(fixture);

    const violations = collectAccessibilityViolations(fixture);

    expect(
      violations.filter(
        (violation) => violation.rule === 'missing-accessible-name',
      ),
    ).toHaveLength(3);

    fixture.remove();
  });

  it('detects invalid boolean ARIA values', () => {
    const fixture = document.createElement('div');

    fixture.innerHTML = `
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded="yes"
      >
        Open
      </button>
    `;

    document.body.append(fixture);

    const violations = collectAccessibilityViolations(fixture);

    expect(violations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rule: 'invalid-boolean-aria-state',
        }),
      ]),
    );

    fixture.remove();
  });

  it('detects focusable content hidden from assistive technology without inert protection', () => {
    const fixture = document.createElement('div');

    fixture.innerHTML = `
      <div aria-hidden="true">
        <button type="button">Hidden action</button>
      </div>
    `;

    document.body.append(fixture);

    const violations = collectAccessibilityViolations(fixture);

    expect(violations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rule: 'focusable-content-hidden-from-assistive-technology',
        }),
      ]),
    );

    fixture.remove();
  });

  it('accepts focusable content inside an inert and aria-hidden subtree', () => {
    const fixture = document.createElement('div');

    fixture.innerHTML = `
      <div aria-hidden="true" inert>
        <button type="button">Inactive application action</button>
      </div>
    `;

    document.body.append(fixture);

    const violations = collectAccessibilityViolations(fixture);

    expect(violations).toEqual([]);

    fixture.remove();
  });
});

describe('shared UI accessibility regression', () => {
  it('preserves accessible names and valid ARIA relationships across representative public components', () => {
    const { container } = render(
      <>
        <main>
          <Button>Save course</Button>

          <Avatar name="Aarav Sharma" />

          <Alert title="Saved successfully">Your course was updated.</Alert>

          <Progress label="Course progress" value={45} />

          <List>
            <ListItem>Introduction</ListItem>
            <ListItem>Learning objectives</ListItem>
          </List>

          <Checkbox
            label="Accept terms"
            helperText="You must accept the terms."
          />

          <RadioGroup
            label="Notification channel"
            options={notificationOptions}
            helperText="Choose your preferred channel."
          />

          <Switch
            label="Enable notifications"
            description="Receive important account updates."
          />

          <Form>
            <FormField
              name="email"
              label="Email address"
              description="Enter your account email."
            >
              <Input type="email" />
            </FormField>
          </Form>

          <Pagination
            totalPages={5}
            page={1}
            ariaLabel="Course results pagination"
          />

          <Table aria-label="Course records">
            <TableCaption>Available courses</TableCaption>

            <TableHeader>
              <TableRow>
                <TableHead>Course</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              <TableRow>
                <TableCell>Mathematics</TableCell>
                <TableCell>Published</TableCell>
              </TableRow>
            </TableBody>
          </Table>

          <ThemeProvider>
            <ThemeSwitcher />
          </ThemeProvider>
        </main>
      </>,
    );

    const violations = collectAccessibilityViolations(container);

    expect(violations, formatAccessibilityViolations(violations)).toEqual([]);
  });

  it('keeps Pagination navigation named and exposes the current page correctly', () => {
    const onPageChange = vi.fn();

    const { container } = render(
      <Pagination
        totalPages={5}
        defaultPage={1}
        onPageChange={onPageChange}
        ariaLabel="Course results pagination"
      />,
    );

    // Scope all queries to this test's own render container.
    // This prevents other mounted components from creating ambiguous matches.
    const pagination = within(container);

    const navigation = pagination.getByRole('navigation', {
      name: 'Course results pagination',
    });

    expect(navigation).toBeTruthy();

    expect(
      pagination
        .getByRole('button', {
          name: 'Page 1',
        })
        .getAttribute('aria-current'),
    ).toBe('page');

    fireEvent.click(
      pagination.getByRole('button', {
        name: 'Next',
      }),
    );

    expect(onPageChange).toHaveBeenCalledWith(2);

    expect(
      pagination
        .getByRole('button', {
          name: 'Page 2',
        })
        .getAttribute('aria-current'),
    ).toBe('page');

    expect(
      pagination
        .getByRole('button', {
          name: 'Page 1',
        })
        .getAttribute('aria-current'),
    ).toBeNull();

    const violations = collectAccessibilityViolations(container);

    expect(violations, formatAccessibilityViolations(violations)).toEqual([]);
  });

  it('keeps CommandMenu active-descendant relationships valid during keyboard navigation', () => {
    const onSelect = vi.fn();

    const { container } = render(
      <>
        <button type="button">Open commands</button>

        <CommandMenu defaultOpen>
          <CommandMenuInput aria-label="Search commands" />

          <CommandMenuList aria-label="Available commands">
            <CommandMenuItem value="courses" onSelect={onSelect}>
              Courses
            </CommandMenuItem>

            <CommandMenuItem value="settings">Settings</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </>,
    );

    const input = screen.getByRole('combobox', {
      name: 'Search commands',
    });

    const courses = screen.getByRole('option', {
      name: 'Courses',
    });

    fireEvent.keyDown(input, {
      key: 'ArrowDown',
    });

    expect(input.getAttribute('aria-activedescendant')).toBe(courses.id);

    expect(courses.getAttribute('aria-selected')).toBe('true');

    const violations = collectAccessibilityViolations(container);

    expect(violations, formatAccessibilityViolations(violations)).toEqual([]);

    fireEvent.keyDown(input, {
      key: 'Enter',
    });

    expect(onSelect).toHaveBeenCalledTimes(1);

    expect(
      screen.queryByRole('combobox', {
        name: 'Search commands',
      }),
    ).toBeNull();
  });

  it('keeps generated ARIA IDs unique across multiple mounted form controls', () => {
    const { container } = render(
      <Form>
        <FormField
          name="first-email"
          label="Primary email"
          description="Your main email address."
        >
          <Input type="email" />
        </FormField>

        <FormField
          name="second-email"
          label="Recovery email"
          description="An alternate email address."
        >
          <Input type="email" />
        </FormField>

        <Checkbox label="Accept terms" helperText="Required to continue." />
      </Form>,
    );

    const violations = collectAccessibilityViolations(container);

    expect(violations, formatAccessibilityViolations(violations)).toEqual([]);

    const formControls = within(container);

    const primaryEmail = formControls.getByRole('textbox', {
      name: 'Primary email',
    });

    const recoveryEmail = formControls.getByRole('textbox', {
      name: 'Recovery email',
    });

    expect(primaryEmail.id).not.toBe(recoveryEmail.id);

    expect(primaryEmail.getAttribute('aria-describedby')).toBeTruthy();

    expect(recoveryEmail.getAttribute('aria-describedby')).toBeTruthy();
  });
});
