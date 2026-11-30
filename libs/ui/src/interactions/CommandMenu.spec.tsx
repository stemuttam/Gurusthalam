import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
  CommandMenu,
  CommandMenuEmpty,
  CommandMenuGroup,
  CommandMenuInput,
  CommandMenuItem,
  CommandMenuList,
  CommandMenuSeparator,
} from './CommandMenu.js';

function renderCommandMenu({
  onOpenChange = vi.fn(),
  onSelect = vi.fn(),
  defaultOpen = true,
}: {
  onOpenChange?: (open: boolean) => void;
  onSelect?: () => void;
  defaultOpen?: boolean;
} = {}) {
  render(
    <>
      <button type="button">Outside control</button>

      <CommandMenu
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
        onSelect={onSelect}
      >
        <CommandMenuInput aria-label="Search commands" />

        <CommandMenuList>
          <CommandMenuGroup heading="Navigation">
            <CommandMenuItem value="dashboard" onSelect={onSelect}>
              Dashboard
            </CommandMenuItem>

            <CommandMenuItem value="courses" onSelect={onSelect}>
              Courses
            </CommandMenuItem>
          </CommandMenuGroup>

          <CommandMenuSeparator />

          <CommandMenuGroup heading="Actions">
            <CommandMenuItem value="settings" onSelect={onSelect}>
              Settings
            </CommandMenuItem>

            <CommandMenuItem value="archived" disabled>
              Archived
            </CommandMenuItem>
          </CommandMenuGroup>

          <CommandMenuEmpty>No matching commands.</CommandMenuEmpty>
        </CommandMenuList>
      </CommandMenu>
    </>,
  );

  return { onOpenChange, onSelect };
}

describe('CommandMenu', () => {
  it('renders the command menu when initially open', () => {
    renderCommandMenu();

    expect(screen.getByRole('combobox')).toBeTruthy();
    expect(screen.getByRole('listbox')).toBeTruthy();
  });

  it('does not render when initially closed', () => {
    renderCommandMenu({ defaultOpen: false });

    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('focuses the search input when opened', async () => {
    renderCommandMenu();

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('combobox'));
    });
  });

  it('renders command groups and their accessible names', () => {
    renderCommandMenu();

    expect(screen.getByRole('group', { name: 'Navigation' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Actions' })).toBeTruthy();
  });

  it('renders command items', () => {
    renderCommandMenu();

    expect(screen.getByRole('option', { name: 'Dashboard' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Courses' })).toBeTruthy();
  });

  it('renders the visual separator as presentational and hidden from assistive technology', () => {
    renderCommandMenu();

    const listbox = screen.getByRole('listbox');
    const separator = document.querySelector('.gt-command-menu__separator');

    expect(separator).toBeTruthy();
    expect(separator?.getAttribute('role')).toBe('presentation');
    expect(separator?.getAttribute('aria-hidden')).toBe('true');
    expect(listbox.contains(separator)).toBe(true);
  });

  it('filters commands using the search input', async () => {
    renderCommandMenu();

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'course' },
    });

    expect(screen.getByRole('option', { name: 'Courses' })).toBeTruthy();

    await waitFor(() => {
      expect(screen.queryByRole('option', { name: 'Dashboard' })).toBeNull();
      expect(screen.queryByRole('option', { name: 'Settings' })).toBeNull();
    });
  });

  it('matches search values without case sensitivity', () => {
    renderCommandMenu();

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'DASH' },
    });

    expect(screen.getByRole('option', { name: 'Dashboard' })).toBeTruthy();
  });

  it('shows the empty state when no commands match', async () => {
    renderCommandMenu();

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'not-a-command' },
    });

    expect((await screen.findByRole('status')).textContent).toBe(
      'No matching commands.',
    );
  });

  it('keeps the empty-results status outside the listbox', async () => {
    renderCommandMenu();

    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'not-a-command' },
    });

    const status = await screen.findByRole('status');
    const listbox = screen.getByRole('listbox');

    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.getAttribute('aria-atomic')).toBe('true');
    expect(listbox.contains(status)).toBe(false);
  });

  it('hides the empty state when the search is cleared', async () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');

    fireEvent.change(input, { target: { value: 'not-a-command' } });
    expect(await screen.findByRole('status')).toBeTruthy();

    fireEvent.change(input, { target: { value: '' } });

    await waitFor(() => {
      expect(screen.queryByRole('status')).toBeNull();
    });
  });

  it('selects an enabled command and closes the menu', () => {
    const onSelect = vi.fn();

    renderCommandMenu({ onSelect });

    fireEvent.click(screen.getByRole('option', { name: 'Dashboard' }));

    expect(onSelect).toHaveBeenCalled();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('does not select a disabled command', () => {
    const onSelect = vi.fn();

    renderCommandMenu({ onSelect });

    fireEvent.click(screen.getByRole('option', { name: 'Archived' }));

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox')).toBeTruthy();
  });

  it('moves the active command with ArrowDown', () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');
    const dashboard = screen.getByRole('option', { name: 'Dashboard' });
    const courses = screen.getByRole('option', { name: 'Courses' });

    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(dashboard.getAttribute('aria-selected')).toBe('true');
    expect(input.getAttribute('aria-activedescendant')).toBe(dashboard.id);

    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(courses.getAttribute('aria-selected')).toBe('true');
    expect(input.getAttribute('aria-activedescendant')).toBe(courses.id);
  });

  it('moves to the last enabled command with ArrowUp from the start', () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');
    const settings = screen.getByRole('option', { name: 'Settings' });

    fireEvent.keyDown(input, { key: 'ArrowUp' });

    expect(settings.getAttribute('aria-selected')).toBe('true');
    expect(input.getAttribute('aria-activedescendant')).toBe(settings.id);
  });

  it('wraps ArrowDown from the last enabled command to the first', () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');
    const dashboard = screen.getByRole('option', { name: 'Dashboard' });

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(input.getAttribute('aria-activedescendant')).toBe(dashboard.id);
  });

  it('moves to the first enabled command with Home', () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');
    const dashboard = screen.getByRole('option', { name: 'Dashboard' });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Home' });

    expect(input.getAttribute('aria-activedescendant')).toBe(dashboard.id);
    expect(dashboard.getAttribute('aria-selected')).toBe('true');
  });

  it('moves to the last enabled command with End', () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');
    const settings = screen.getByRole('option', { name: 'Settings' });

    fireEvent.keyDown(input, { key: 'Home' });
    fireEvent.keyDown(input, { key: 'End' });

    expect(input.getAttribute('aria-activedescendant')).toBe(settings.id);
    expect(settings.getAttribute('aria-selected')).toBe('true');
  });

  it('does not include disabled commands in keyboard navigation', () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');
    const archived = screen.getByRole('option', { name: 'Archived' });

    fireEvent.keyDown(input, { key: 'End' });

    expect(input.getAttribute('aria-activedescendant')).not.toBe(archived.id);
  });

  it('does not prevent navigation keys when there are no enabled commands', () => {
    render(
      <CommandMenu defaultOpen>
        <CommandMenuInput />
        <CommandMenuList>
          <CommandMenuItem value="disabled" disabled>
            Disabled command
          </CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    const input = screen.getByRole('combobox');

    for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End']) {
      const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
      });

      input.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
    }
  });

  it('clears the active descendant when filtering removes the active option', () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');
    const dashboard = screen.getByRole('option', { name: 'Dashboard' });

    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(input.getAttribute('aria-activedescendant')).toBe(dashboard.id);

    fireEvent.change(input, { target: { value: 'course' } });

    expect(input.getAttribute('aria-activedescendant')).toBeNull();
    expect(screen.getByRole('option', { name: 'Courses' })).toBeTruthy();
  });

  it('clears the active descendant when an active item becomes disabled', async () => {
    const { rerender } = render(
      <CommandMenu defaultOpen>
        <CommandMenuInput aria-label="Search commands" />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
          <CommandMenuItem value="courses" disabled={false}>
            Courses
          </CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    const input = screen.getByRole('combobox');
    const courses = screen.getByRole('option', { name: 'Courses' });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(input.getAttribute('aria-activedescendant')).toBe(courses.id);

    rerender(
      <CommandMenu defaultOpen>
        <CommandMenuInput aria-label="Search commands" />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
          <CommandMenuItem value="courses" disabled>
            Courses
          </CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    await waitFor(() => {
      expect(input.getAttribute('aria-activedescendant')).toBeNull();
    });

    expect(
      screen
        .getByRole('option', { name: 'Courses' })
        .getAttribute('aria-selected'),
    ).toBe('false');
  });

  it('clears the active descendant when the active item is unmounted', async () => {
    function DynamicMenu() {
      const [showCourses, setShowCourses] = useState(true);

      return (
        <>
          <button type="button" onClick={() => setShowCourses(false)}>
            Remove courses
          </button>

          <CommandMenu defaultOpen>
            <CommandMenuInput aria-label="Search commands" />
            <CommandMenuList>
              <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
              {showCourses ? (
                <CommandMenuItem value="courses">Courses</CommandMenuItem>
              ) : null}
            </CommandMenuList>
          </CommandMenu>
        </>
      );
    }

    render(<DynamicMenu />);

    const input = screen.getByRole('combobox');
    const courses = screen.getByRole('option', { name: 'Courses' });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(input.getAttribute('aria-activedescendant')).toBe(courses.id);

    fireEvent.click(screen.getByRole('button', { name: 'Remove courses' }));

    await waitFor(() => {
      expect(input.getAttribute('aria-activedescendant')).toBeNull();
    });

    expect(screen.queryByRole('option', { name: 'Courses' })).toBeNull();
  });

  it('portals a nested command menu outside the parent listbox', async () => {
    render(
      <CommandMenu defaultOpen>
        <CommandMenuInput aria-label="Parent search" />

        <CommandMenuList>
          <CommandMenuItem value="parent-first">Parent first</CommandMenuItem>
          <CommandMenuItem value="parent-last">Parent last</CommandMenuItem>
        </CommandMenuList>

        <CommandMenu defaultOpen>
          <CommandMenuInput aria-label="Nested search" />
          <CommandMenuList>
            <CommandMenuItem value="nested-only">Nested only</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </CommandMenu>,
    );

    const parentInput = screen.getByRole('combobox', {
      name: 'Parent search',
    });

    const nestedInput = screen.getByRole('combobox', {
      name: 'Nested search',
    });

    const parentListboxId = parentInput.getAttribute('aria-controls');

    if (!parentListboxId) {
      throw new Error(
        'Parent CommandMenuInput must reference its listbox through aria-controls.',
      );
    }

    const parentListbox = document.getElementById(parentListboxId);

    const nestedRoot = nestedInput.closest('[data-command-menu="true"]');

    expect(parentListbox).toBeTruthy();
    expect(nestedRoot).toBeTruthy();
    expect(document.body.contains(nestedRoot)).toBe(true);
    expect(parentListbox?.contains(nestedRoot)).toBe(false);

    const nestedOption = screen.getByRole('option', {
      name: 'Nested only',
    });

    const parentLast = screen.getByRole('option', {
      name: 'Parent last',
    });

    fireEvent.keyDown(parentInput, { key: 'End' });

    expect(parentInput.getAttribute('aria-activedescendant')).toBe(
      parentLast.id,
    );

    expect(parentInput.getAttribute('aria-activedescendant')).not.toBe(
      nestedOption.id,
    );
  });

  it('does not close parent menus when interacting with a nested portal', async () => {
    const parentOpenChange = vi.fn();
    const childOpenChange = vi.fn();

    render(
      <CommandMenu defaultOpen onOpenChange={parentOpenChange}>
        <CommandMenuInput aria-label="Parent search" />

        <CommandMenuList>
          <CommandMenuItem value="parent">Parent command</CommandMenuItem>
        </CommandMenuList>

        <CommandMenu defaultOpen onOpenChange={childOpenChange}>
          <CommandMenuInput aria-label="Nested search" />

          <CommandMenuList>
            <CommandMenuItem value="nested">Nested command</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </CommandMenu>,
    );

    const nestedInput = screen.getByRole('combobox', {
      name: 'Nested search',
    });

    fireEvent.pointerDown(nestedInput);

    expect(
      screen.getByRole('combobox', { name: 'Parent search' }),
    ).toBeTruthy();
    expect(nestedInput).toBeTruthy();

    expect(parentOpenChange).not.toHaveBeenCalled();
    expect(childOpenChange).not.toHaveBeenCalled();
  });

  it('closes a nested menu on an outside pointer interaction without closing its parent', () => {
    const parentOpenChange = vi.fn();
    const childOpenChange = vi.fn();

    render(
      <>
        <button type="button">Outside control</button>

        <CommandMenu defaultOpen onOpenChange={parentOpenChange}>
          <CommandMenuInput aria-label="Parent search" />

          <CommandMenuList>
            <CommandMenuItem value="parent">Parent command</CommandMenuItem>
          </CommandMenuList>

          <CommandMenu defaultOpen onOpenChange={childOpenChange}>
            <CommandMenuInput aria-label="Nested search" />

            <CommandMenuList>
              <CommandMenuItem value="nested">Nested command</CommandMenuItem>
            </CommandMenuList>
          </CommandMenu>
        </CommandMenu>
      </>,
    );

    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Outside control' }),
    );

    expect(
      screen.queryByRole('combobox', { name: 'Nested search' }),
    ).toBeNull();
    expect(
      screen.queryByRole('combobox', { name: 'Parent search' }),
    ).toBeNull();

    expect(childOpenChange).toHaveBeenCalledWith(false);
    expect(parentOpenChange).toHaveBeenCalledWith(false);
  });

  it('keeps deeply nested portal interactions inside every ancestor menu', () => {
    const rootOpenChange = vi.fn();
    const middleOpenChange = vi.fn();

    render(
      <CommandMenu defaultOpen onOpenChange={rootOpenChange}>
        <CommandMenuInput aria-label="Root search" />

        <CommandMenuList>
          <CommandMenuItem value="root">Root command</CommandMenuItem>
        </CommandMenuList>

        <CommandMenu defaultOpen onOpenChange={middleOpenChange}>
          <CommandMenuInput aria-label="Middle search" />

          <CommandMenuList>
            <CommandMenuItem value="middle">Middle command</CommandMenuItem>
          </CommandMenuList>

          <CommandMenu defaultOpen>
            <CommandMenuInput aria-label="Deep search" />

            <CommandMenuList>
              <CommandMenuItem value="deep">Deep command</CommandMenuItem>
            </CommandMenuList>
          </CommandMenu>
        </CommandMenu>
      </CommandMenu>,
    );

    const deepInput = screen.getByRole('combobox', {
      name: 'Deep search',
    });

    fireEvent.pointerDown(deepInput);

    expect(screen.getByRole('combobox', { name: 'Root search' })).toBeTruthy();
    expect(
      screen.getByRole('combobox', { name: 'Middle search' }),
    ).toBeTruthy();
    expect(deepInput).toBeTruthy();

    expect(rootOpenChange).not.toHaveBeenCalled();
    expect(middleOpenChange).not.toHaveBeenCalled();
  });
  it('closes only the nested menu on Escape and restores focus to its parent input', () => {
    const parentOpenChange = vi.fn();
    const childOpenChange = vi.fn();

    render(
      <CommandMenu defaultOpen onOpenChange={parentOpenChange}>
        <CommandMenuInput aria-label="Parent search" />

        <CommandMenuList>
          <CommandMenuItem value="parent">Parent command</CommandMenuItem>
        </CommandMenuList>

        <CommandMenu defaultOpen onOpenChange={childOpenChange}>
          <CommandMenuInput aria-label="Nested search" />

          <CommandMenuList>
            <CommandMenuItem value="nested">Nested command</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </CommandMenu>,
    );

    const parentInput = screen.getByRole('combobox', {
      name: 'Parent search',
    });

    const nestedInput = screen.getByRole('combobox', {
      name: 'Nested search',
    });

    expect(nestedInput).toBeTruthy();

    fireEvent.keyDown(nestedInput, {
      key: 'Escape',
    });

    expect(
      screen.queryByRole('combobox', {
        name: 'Nested search',
      }),
    ).toBeNull();

    expect(
      screen.getByRole('combobox', {
        name: 'Parent search',
      }),
    ).toBe(parentInput);

    expect(document.activeElement).toBe(parentInput);

    expect(childOpenChange).toHaveBeenCalledWith(false);
    expect(parentOpenChange).not.toHaveBeenCalled();
  });

  it('selects the active command with Enter', () => {
    const onSelect = vi.fn();

    renderCommandMenu({ onSelect });

    const input = screen.getByRole('combobox');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSelect).toHaveBeenCalled();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('does not prevent Enter when no command is active', () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    });

    input.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(screen.getByRole('combobox')).toBeTruthy();
  });

  it('allows the consumer to prevent built-in keyboard handling', () => {
    render(
      <CommandMenu defaultOpen>
        <CommandMenuInput
          aria-label="Search commands"
          onKeyDown={(event) => event.preventDefault()}
        />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    const input = screen.getByRole('combobox');

    fireEvent.keyDown(input, { key: 'ArrowDown' });

    expect(input.getAttribute('aria-activedescendant')).toBeNull();
  });

  it('closes on Escape and notifies the owner', () => {
    const onOpenChange = vi.fn();

    renderCommandMenu({ onOpenChange });

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });

    expect(screen.queryByRole('combobox')).toBeNull();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('keeps listbox options out of the normal Tab sequence', () => {
    renderCommandMenu();

    const options = screen.getAllByRole('option');

    expect(options.length).toBeGreaterThan(0);

    for (const option of options) {
      expect(option.getAttribute('tabindex')).toBe('-1');
    }
  });

  it('provides a fallback accessible name for an unnamed search input', () => {
    render(
      <CommandMenu defaultOpen>
        <CommandMenuInput />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    expect(
      screen.getByRole('combobox', { name: 'Search commands' }),
    ).toBeTruthy();
  });

  it('preserves a caller-provided input accessible name', () => {
    render(
      <CommandMenu defaultOpen>
        <CommandMenuInput aria-label="Find a destination" />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    expect(
      screen.getByRole('combobox', { name: 'Find a destination' }),
    ).toBeTruthy();
  });

  it('preserves an input labelledby relationship', () => {
    render(
      <CommandMenu defaultOpen>
        <span id="command-search-label">Choose a command</span>
        <CommandMenuInput aria-labelledby="command-search-label" />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    const input = screen.getByRole('combobox', {
      name: 'Choose a command',
    });

    expect(input.getAttribute('aria-labelledby')).toBe('command-search-label');
  });

  it('preserves input descriptions supplied by the caller', () => {
    render(
      <CommandMenu defaultOpen>
        <span id="command-search-help">Type to filter available commands.</span>
        <CommandMenuInput aria-describedby="command-search-help" />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    expect(screen.getByRole('combobox').getAttribute('aria-describedby')).toBe(
      'command-search-help',
    );
  });

  it('supports a custom listbox accessible name', () => {
    render(
      <CommandMenu defaultOpen>
        <CommandMenuInput />
        <CommandMenuList aria-label="Available destinations">
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    expect(
      screen.getByRole('listbox', { name: 'Available destinations' }),
    ).toBeTruthy();
  });

  it('supports a listbox labelledby relationship', () => {
    render(
      <CommandMenu defaultOpen>
        <span id="destination-list-label">Destination commands</span>
        <CommandMenuInput />
        <CommandMenuList aria-labelledby="destination-list-label">
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    const listbox = screen.getByRole('listbox', {
      name: 'Destination commands',
    });

    expect(listbox.getAttribute('aria-labelledby')).toBe(
      'destination-list-label',
    );
  });

  it('does not restart focus management when the callback identity changes', async () => {
    const firstCallback = vi.fn();
    const secondCallback = vi.fn();

    const { rerender } = render(
      <>
        <button type="button">Outside control</button>

        <CommandMenu defaultOpen onOpenChange={firstCallback}>
          <CommandMenuInput aria-label="Search commands" />
          <CommandMenuList>
            <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </>,
    );

    const input = screen.getByRole('combobox');

    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });

    rerender(
      <>
        <button type="button">Outside control</button>

        <CommandMenu defaultOpen onOpenChange={secondCallback}>
          <CommandMenuInput aria-label="Search commands" />
          <CommandMenuList>
            <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </>,
    );

    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(input, { key: 'Escape' });

    expect(firstCallback).not.toHaveBeenCalled();
    expect(secondCallback).toHaveBeenCalledWith(false);
  });

  it('restores focus to the previously focused element after Escape', async () => {
    renderCommandMenu();

    const outsideControl = screen.getByRole('button', {
      name: 'Outside control',
    });

    outsideControl.focus();

    // Reopen in a fresh render so the outside control is the previous focus.
    const { unmount } = render(
      <CommandMenu defaultOpen>
        <CommandMenuInput aria-label="Search commands" />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    const input = screen.getAllByRole('combobox').at(-1);

    if (!input) {
      throw new Error('Expected the command menu search input to be rendered.');
    }

    fireEvent.keyDown(input, { key: 'Escape' });

    await waitFor(() => {
      expect(document.activeElement).toBe(outsideControl);
    });

    unmount();
  });

  it('does not restore focus to the previous element after an outside pointer interaction', () => {
    renderCommandMenu();

    const input = screen.getByRole('combobox');
    const outsideControl = screen.getByRole('button', {
      name: 'Outside control',
    });

    fireEvent.pointerDown(outsideControl);

    expect(screen.queryByRole('combobox')).toBeNull();
    expect(document.activeElement).not.toBe(input);
  });

  it('closes when the user clicks outside the menu', () => {
    renderCommandMenu();

    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Outside control' }),
    );

    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('supports controlled open state', () => {
    const onOpenChange = vi.fn();

    render(
      <CommandMenu open onOpenChange={onOpenChange}>
        <CommandMenuInput />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole('combobox')).toBeTruthy();
  });

  it('supports custom classes and HTML attributes', () => {
    render(
      <CommandMenu
        defaultOpen
        className="custom-command-menu"
        data-testid="custom-command-menu"
      >
        <CommandMenuInput className="custom-input" />
        <CommandMenuList>
          <CommandMenuItem value="dashboard" data-testid="custom-item">
            Dashboard
          </CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    expect(screen.getByTestId('custom-command-menu').className).toContain(
      'custom-command-menu',
    );

    expect(screen.getByRole('combobox').className).toContain('custom-input');
    expect(screen.getByTestId('custom-item')).toBeTruthy();
  });

  it('calls the item-level and menu-level selection callbacks exactly once', () => {
    const onItemSelect = vi.fn();
    const onMenuSelect = vi.fn();

    render(
      <CommandMenu defaultOpen onSelect={onMenuSelect}>
        <CommandMenuInput />
        <CommandMenuList>
          <CommandMenuItem value="dashboard" onSelect={onItemSelect}>
            Dashboard
          </CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    fireEvent.click(screen.getByRole('option', { name: 'Dashboard' }));

    expect(onItemSelect).toHaveBeenCalledTimes(1);
    expect(onMenuSelect).toHaveBeenCalledTimes(1);
  });

  it('does not call selection callbacks when an item click is prevented', () => {
    const onItemSelect = vi.fn();
    const onMenuSelect = vi.fn();

    render(
      <CommandMenu defaultOpen onSelect={onMenuSelect}>
        <CommandMenuInput />
        <CommandMenuList>
          <CommandMenuItem
            value="dashboard"
            onSelect={onItemSelect}
            onClick={(event) => event.preventDefault()}
          >
            Dashboard
          </CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    fireEvent.click(screen.getByRole('option', { name: 'Dashboard' }));

    expect(onItemSelect).not.toHaveBeenCalled();
    expect(onMenuSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox')).toBeTruthy();
  });

  it('notifies the owner when a command is selected', () => {
    const onOpenChange = vi.fn();

    render(
      <CommandMenu defaultOpen onOpenChange={onOpenChange}>
        <CommandMenuInput />
        <CommandMenuList>
          <CommandMenuItem value="dashboard">Dashboard</CommandMenuItem>
        </CommandMenuList>
      </CommandMenu>,
    );

    fireEvent.click(screen.getByRole('option', { name: 'Dashboard' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('does not generate duplicate IDs across multiple command menus', () => {
    render(
      <>
        <CommandMenu defaultOpen>
          <CommandMenuInput aria-label="First command search" />
          <CommandMenuList>
            <CommandMenuItem value="first">First command</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>

        <CommandMenu defaultOpen>
          <CommandMenuInput aria-label="Second command search" />
          <CommandMenuList>
            <CommandMenuItem value="second">Second command</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </>,
    );

    const inputs = screen.getAllByRole('combobox');
    const listboxes = screen.getAllByRole('listbox');
    const options = screen.getAllByRole('option');

    const ids = [...inputs, ...listboxes, ...options].map(
      (element) => element.id,
    );

    expect(new Set(ids).size).toBe(ids.length);

    for (const input of inputs) {
      const controlledId = input.getAttribute('aria-controls');

      if (controlledId === null || controlledId.length === 0) {
        throw new Error(
          'Expected every command search input to reference its controlled listbox.',
        );
      }

      expect(document.getElementById(controlledId)).toBeTruthy();
    }
  });
});
