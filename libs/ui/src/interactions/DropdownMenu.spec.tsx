import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './DropdownMenu.js';

describe('DropdownMenu', () => {
  function renderMenu(onSelect = vi.fn()) {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Course actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem onSelect={onSelect}>Edit course</DropdownMenuItem>
          <DropdownMenuItem onSelect={onSelect}>
            Duplicate course
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled>Archived action</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    return onSelect;
  }

  it('starts closed and opens when its trigger is activated', () => {
    renderMenu();

    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    expect(screen.getByRole('menu')).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'Course actions' })
        .getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('renders menu items and separators with semantic roles', () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    expect(screen.getByRole('menuitem', { name: 'Edit course' })).toBeTruthy();
    expect(
      screen.getByRole('menuitem', { name: 'Duplicate course' }),
    ).toBeTruthy();
    expect(screen.getByRole('separator')).toBeTruthy();
  });

  it('exposes the correct trigger and menu accessibility relationships', () => {
    renderMenu();

    const trigger = screen.getByRole('button', { name: 'Course actions' });

    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(trigger);

    const menu = screen.getByRole('menu');

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-controls')).toBe(menu.id);
    expect(menu.getAttribute('aria-labelledby')).toBe(trigger.id);
  });

  it('calls onSelect and closes the menu after selecting an item', () => {
    const onSelect = renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit course' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('does not select a disabled item', () => {
    const onSelect = renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Archived action' }));

    expect(onSelect).not.toHaveBeenCalled();
  });

  it('closes on Escape and restores focus to the trigger', () => {
    renderMenu();

    const trigger = screen.getByRole('button', { name: 'Course actions' });

    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('focuses the first enabled item when opened with a trigger click', () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Edit course' }),
    );
  });

  it('focuses the first enabled item when opened with ArrowDown', () => {
    renderMenu();

    const trigger = screen.getByRole('button', { name: 'Course actions' });

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Edit course' }),
    );
  });

  it('focuses the last enabled item when opened with ArrowUp', () => {
    renderMenu();

    const trigger = screen.getByRole('button', { name: 'Course actions' });

    fireEvent.keyDown(trigger, { key: 'ArrowUp' });

    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Duplicate course' }),
    );
  });

  it('supports ArrowDown and Home movement between menu items', () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    const menu = screen.getByRole('menu');
    const firstItem = screen.getByRole('menuitem', { name: 'Edit course' });
    const secondItem = screen.getByRole('menuitem', {
      name: 'Duplicate course',
    });

    firstItem.focus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(secondItem);

    fireEvent.keyDown(menu, { key: 'Home' });

    expect(document.activeElement).toBe(firstItem);
  });

  it('supports ArrowUp and End movement between menu items', () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    const menu = screen.getByRole('menu');
    const firstItem = screen.getByRole('menuitem', { name: 'Edit course' });
    const secondItem = screen.getByRole('menuitem', {
      name: 'Duplicate course',
    });

    firstItem.focus();
    fireEvent.keyDown(menu, { key: 'ArrowUp' });

    expect(document.activeElement).toBe(secondItem);

    fireEvent.keyDown(menu, { key: 'End' });

    expect(document.activeElement).toBe(secondItem);
  });

  it('wraps from the last enabled item to the first enabled item', () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    const menu = screen.getByRole('menu');
    const firstItem = screen.getByRole('menuitem', { name: 'Edit course' });
    const secondItem = screen.getByRole('menuitem', {
      name: 'Duplicate course',
    });

    secondItem.focus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(firstItem);
  });

  it('skips disabled items during keyboard navigation', () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    const menu = screen.getByRole('menu');
    const secondItem = screen.getByRole('menuitem', {
      name: 'Duplicate course',
    });

    secondItem.focus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Edit course' }),
    );

    expect(document.activeElement?.getAttribute('aria-disabled')).not.toBe(
      'true',
    );
  });

  it('supports typeahead navigation by menu item text', () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    const menu = screen.getByRole('menu');

    fireEvent.keyDown(menu, { key: 'd' });

    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Duplicate course' }),
    );
  });

  it('does not prevent native Tab behavior and closes after the key event', async () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    const menu = screen.getByRole('menu');
    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });

    menu.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(screen.getByRole('menu')).toBeTruthy();

    // The component intentionally defers closing so the browser can perform
    // its native Tab/Shift+Tab focus movement before the menu unmounts.
    // Wrapping the timer flush in act() ensures React processes the resulting
    // state update within the test's act boundary.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes when the user clicks outside the menu', () => {
    render(
      <>
        <button type="button">Outside target</button>

        <DropdownMenu>
          <DropdownMenuTrigger>Course actions</DropdownMenuTrigger>

          <DropdownMenuContent>
            <DropdownMenuItem>Edit course</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    expect(screen.getByRole('menu')).toBeTruthy();

    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Outside target' }),
    );

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('does not close when the user interacts inside the menu', () => {
    renderMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Course actions' }));

    const menu = screen.getByRole('menu');
    const item = screen.getByRole('menuitem', { name: 'Edit course' });

    fireEvent.pointerDown(item);

    expect(screen.getByRole('menu')).toBe(menu);
  });

  it('does not close when a trigger click is prevented', () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger onClick={(event) => event.preventDefault()}>
          Course actions
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Edit course</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const trigger = screen.getByRole('button', { name: 'Course actions' });

    fireEvent.click(trigger);

    expect(screen.queryByRole('menu')).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('does not select an item when its click is prevented', () => {
    const onSelect = vi.fn();

    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Course actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem
            onClick={(event) => event.preventDefault()}
            onSelect={onSelect}
          >
            Edit course
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit course' }));

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('keeps nested menu keyboard navigation isolated from its parent', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem>Parent action</DropdownMenuItem>

          <DropdownMenu>
            <DropdownMenuTrigger>Nested actions</DropdownMenuTrigger>

            <DropdownMenuContent>
              <DropdownMenuItem>Nested first action</DropdownMenuItem>
              <DropdownMenuItem>Nested second action</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    fireEvent.click(screen.getByRole('menuitem', { name: 'Nested actions' }));

    const nestedMenu = screen.getAllByRole('menu')[1];

    if (!nestedMenu) {
      throw new Error('Expected the nested dropdown menu to be rendered.');
    }
    const nestedFirstItem = screen.getByRole('menuitem', {
      name: 'Nested first action',
    });
    const nestedSecondItem = screen.getByRole('menuitem', {
      name: 'Nested second action',
    });

    nestedFirstItem.focus();
    fireEvent.keyDown(nestedFirstItem, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(nestedSecondItem);
    expect(screen.getByRole('menuitem', { name: 'Parent action' })).not.toBe(
      document.activeElement,
    );
  });

  it('closes only the nested menu when Escape is pressed inside it', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem>Parent action</DropdownMenuItem>

          <DropdownMenu>
            <DropdownMenuTrigger>Nested actions</DropdownMenuTrigger>

            <DropdownMenuContent>
              <DropdownMenuItem>Nested action</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const nestedTrigger = screen.getByRole('menuitem', {
      name: 'Nested actions',
    });

    fireEvent.click(nestedTrigger);

    const nestedMenus = screen.getAllByRole('menu');

    expect(nestedMenus).toHaveLength(2);

    const nestedMenu = nestedMenus[1];

    if (!nestedMenu) {
      throw new Error('Expected the nested dropdown menu to be rendered.');
    }

    const nestedItem = screen.getByRole('menuitem', {
      name: 'Nested action',
    });

    expect(nestedItem.closest('[role="menu"]')).toBe(nestedMenu);

    fireEvent.keyDown(nestedItem, { key: 'Escape' });

    expect(screen.getAllByRole('menu')).toHaveLength(1);
    expect(document.activeElement).toBe(nestedTrigger);

    expect(
      screen.getByRole('menuitem', { name: 'Parent action' }),
    ).toBeTruthy();
  });

  it('exposes nested triggers as accessible submenu menuitems', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem>Parent action</DropdownMenuItem>

          <DropdownMenu>
            <DropdownMenuTrigger>Nested actions</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Nested action</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const nestedTrigger = screen.getByRole('menuitem', {
      name: 'Nested actions',
    });

    expect(nestedTrigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(nestedTrigger.getAttribute('aria-expanded')).toBe('false');
    expect(nestedTrigger.hasAttribute('aria-controls')).toBe(false);
  });

  it('adds the submenu controls relationship only while the submenu is open', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenu>
            <DropdownMenuTrigger>Nested actions</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Nested action</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const nestedTrigger = screen.getByRole('menuitem', {
      name: 'Nested actions',
    });

    expect(nestedTrigger.hasAttribute('aria-controls')).toBe(false);

    fireEvent.click(nestedTrigger);

    const nestedMenu = screen.getByRole('menu', {
      name: 'Nested actions',
    });

    expect(nestedTrigger.getAttribute('aria-expanded')).toBe('true');
    expect(nestedTrigger.getAttribute('aria-controls')).toBe(nestedMenu.id);
    expect(nestedMenu.getAttribute('aria-labelledby')).toBe(nestedTrigger.id);
  });

  it('includes nested submenu triggers in parent menu keyboard navigation', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem>Parent action</DropdownMenuItem>

          <DropdownMenu>
            <DropdownMenuTrigger>Nested actions</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Nested action</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const parentAction = screen.getByRole('menuitem', {
      name: 'Parent action',
    });
    const nestedTrigger = screen.getByRole('menuitem', {
      name: 'Nested actions',
    });
    const parentMenu = screen.getByRole('menu', {
      name: 'Parent actions',
    });

    parentAction.focus();
    fireEvent.keyDown(parentMenu, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(nestedTrigger);
  });

  it('opens a focused submenu with ArrowRight and focuses its first item', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem>Parent action</DropdownMenuItem>

          <DropdownMenu>
            <DropdownMenuTrigger>Nested actions</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Nested first action</DropdownMenuItem>
              <DropdownMenuItem>Nested second action</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const nestedTrigger = screen.getByRole('menuitem', {
      name: 'Nested actions',
    });

    nestedTrigger.focus();

    fireEvent.keyDown(nestedTrigger, { key: 'ArrowRight' });

    expect(nestedTrigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(
      screen.getByRole('menuitem', { name: 'Nested first action' }),
    );
  });

  it('closes a submenu with ArrowLeft and restores focus to its trigger', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem>Parent action</DropdownMenuItem>

          <DropdownMenu>
            <DropdownMenuTrigger>Nested actions</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Nested action</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const nestedTrigger = screen.getByRole('menuitem', {
      name: 'Nested actions',
    });

    fireEvent.click(nestedTrigger);

    const nestedMenu = screen.getByRole('menu', {
      name: 'Nested actions',
    });
    const nestedItem = screen.getByRole('menuitem', {
      name: 'Nested action',
    });

    nestedItem.focus();
    fireEvent.keyDown(nestedMenu, { key: 'ArrowLeft' });

    expect(screen.getAllByRole('menu')).toHaveLength(1);
    expect(nestedTrigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(nestedTrigger);
    expect(
      screen.getByRole('menuitem', { name: 'Parent action' }),
    ).toBeTruthy();
  });

  it('does not let ArrowLeft in a root menu close that root menu', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Parent action</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const parentMenu = screen.getByRole('menu', {
      name: 'Parent actions',
    });

    fireEvent.keyDown(parentMenu, { key: 'ArrowLeft' });

    expect(screen.getByRole('menu')).toBe(parentMenu);
  });
  it('moves to the next parent menu item with ArrowDown on a submenu trigger', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem>First parent action</DropdownMenuItem>

          <DropdownMenu>
            <DropdownMenuTrigger>Nested actions</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Nested action</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenuItem>Last parent action</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const nestedTrigger = screen.getByRole('menuitem', {
      name: 'Nested actions',
    });

    const lastParentItem = screen.getByRole('menuitem', {
      name: 'Last parent action',
    });

    nestedTrigger.focus();
    fireEvent.keyDown(nestedTrigger, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(lastParentItem);
    expect(nestedTrigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('moves to the previous parent menu item with ArrowUp on a submenu trigger', () => {
    render(
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger>Parent actions</DropdownMenuTrigger>

        <DropdownMenuContent>
          <DropdownMenuItem>First parent action</DropdownMenuItem>

          <DropdownMenu>
            <DropdownMenuTrigger>Nested actions</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Nested action</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const nestedTrigger = screen.getByRole('menuitem', {
      name: 'Nested actions',
    });

    const firstParentItem = screen.getByRole('menuitem', {
      name: 'First parent action',
    });

    nestedTrigger.focus();
    fireEvent.keyDown(nestedTrigger, { key: 'ArrowUp' });

    expect(document.activeElement).toBe(firstParentItem);
    expect(nestedTrigger.getAttribute('aria-expanded')).toBe('false');
  });
});
