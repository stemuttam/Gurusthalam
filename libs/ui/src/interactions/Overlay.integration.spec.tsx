import {
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  CommandMenu,
  CommandMenuInput,
  CommandMenuItem,
  CommandMenuList,
} from './CommandMenu.js';
import { Dialog } from './Dialog.js';
import { Popover, PopoverContent, PopoverTrigger } from './Popover.js';
import { Tooltip } from './Tooltip.js';

function DialogHarness({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(true);

  return (
    <>
      <button type="button">Outside application control</button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Overlay integration dialog"
        showCloseButton={false}
      >
        <button type="button">Dialog action</button>
        {children}
      </Dialog>

      <output data-testid="dialog-state">{open ? 'open' : 'closed'}</output>
    </>
  );
}

function CommandMenuDialogHarness() {
  const [dialogOpen, setDialogOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <button type="button">Outside application control</button>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Overlay integration dialog"
        showCloseButton={false}
      >
        <button type="button" onClick={() => setMenuOpen(true)}>
          Open commands
        </button>

        <CommandMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <CommandMenuInput aria-label="Search dialog commands" />

          <CommandMenuList>
            <CommandMenuItem value="save">Save record</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </Dialog>

      <output data-testid="dialog-state">
        {dialogOpen ? 'open' : 'closed'}
      </output>
    </>
  );
}

describe('overlay integration', () => {
  it('keeps an inline CommandMenu inside the Dialog scope and restores focus on Escape', async () => {
    render(<CommandMenuDialogHarness />);

    const dialog = screen.getByRole('dialog', {
      name: 'Overlay integration dialog',
    });

    const openButton = screen.getByRole('button', {
      name: 'Open commands',
    });

    openButton.focus();

    expect(document.activeElement).toBe(openButton);

    fireEvent.click(openButton);

    const input = await screen.findByRole('combobox', {
      name: 'Search dialog commands',
    });

    const menu = screen
      .getByText('Save record')
      .closest('[data-command-menu="true"]');

    expect(menu).toBeInstanceOf(HTMLElement);

    await waitFor(() => {
      expect(document.activeElement).toBe(input);
    });

    // A top-level CommandMenu is rendered inline within the Dialog.
    expect(dialog.contains(input)).toBe(true);

    await waitFor(() => {
      expect(menu?.hasAttribute('inert')).toBe(false);
      expect(menu?.getAttribute('aria-hidden')).not.toBe('true');
    });

    fireEvent.keyDown(input, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('combobox', {
          name: 'Search dialog commands',
        }),
      ).toBeNull();
    });

    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(screen.getByTestId('dialog-state').textContent).toBe('open');

    // The menu should restore focus to the button that opened it.
    await waitFor(() => {
      expect(document.activeElement).toBe(openButton);
    });
  });

  it('removes CommandMenu when the Dialog tree unmounts', async () => {
    const { unmount } = render(
      <DialogHarness>
        <CommandMenu defaultOpen>
          <CommandMenuInput aria-label="Search dialog commands" />

          <CommandMenuList>
            <CommandMenuItem value="save">Save record</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </DialogHarness>,
    );

    expect(screen.getByText('Save record')).toBeTruthy();

    unmount();

    await waitFor(() => {
      expect(document.querySelector('[data-command-menu="true"]')).toBeNull();

      expect(document.body.style.overflow).toBe('');
    });
  });

  it('closes only the Popover on the first Escape and then closes the Dialog', async () => {
    render(
      <DialogHarness>
        <Popover>
          <PopoverTrigger>Open nested details</PopoverTrigger>

          <PopoverContent>
            <button type="button">Popover action</button>
          </PopoverContent>
        </Popover>
      </DialogHarness>,
    );

    const dialog = screen.getByRole('dialog', {
      name: 'Overlay integration dialog',
    });

    const trigger = screen.getByRole('button', {
      name: 'Open nested details',
    });

    trigger.focus();
    fireEvent.click(trigger);

    expect(
      screen.getByRole('dialog', {
        name: 'Open nested details',
      }),
    ).toBeTruthy();

    const popoverAction = screen.getByRole('button', {
      name: 'Popover action',
    });

    expect(document.activeElement).toBe(popoverAction);

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Open nested details',
        }),
      ).toBeNull();
    });

    expect(
      screen.getByRole('dialog', {
        name: 'Overlay integration dialog',
      }),
    ).toBe(dialog);

    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });

    expect(screen.getByTestId('dialog-state').textContent).toBe('open');

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    expect(screen.getByTestId('dialog-state').textContent).toBe('closed');
  });

  it('does not allow a Tooltip Escape to close its containing Dialog', async () => {
    render(
      <DialogHarness>
        <Tooltip content="Extra help for this action">
          <button type="button">Help action</button>
        </Tooltip>
      </DialogHarness>,
    );

    const helpButton = screen.getByRole('button', {
      name: 'Help action',
    });

    fireEvent.focus(helpButton);

    // Wait for React to commit the Tooltip focus-state update.
    await waitFor(() => {
      expect(screen.getByRole('tooltip').textContent).toBe(
        'Extra help for this action',
      );
    });

    fireEvent.keyDown(helpButton, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    expect(
      screen.getByRole('dialog', {
        name: 'Overlay integration dialog',
      }),
    ).toBeTruthy();

    expect(screen.getByTestId('dialog-state').textContent).toBe('open');
  });

  it('does not claim Escape when a Tooltip consumer prevents the event', async () => {
    const onKeyDown = vi.fn((event: ReactKeyboardEvent<HTMLButtonElement>) => {
      event.preventDefault();
    });

    render(
      <DialogHarness>
        <Tooltip content="Extra help">
          <button type="button" onKeyDown={onKeyDown}>
            Help action
          </button>
        </Tooltip>
      </DialogHarness>,
    );

    const helpButton = screen.getByRole('button', {
      name: 'Help action',
    });

    fireEvent.focus(helpButton);

    await waitFor(() => {
      expect(screen.getByRole('tooltip')).toBeTruthy();
    });

    fireEvent.keyDown(helpButton, { key: 'Escape' });

    expect(onKeyDown).toHaveBeenCalledTimes(1);

    // Consumer-prevented Escape must not dismiss the Tooltip.
    expect(screen.getByRole('tooltip')).toBeTruthy();

    expect(
      screen.getByRole('dialog', {
        name: 'Overlay integration dialog',
      }),
    ).toBeTruthy();
  });

  it('restores body isolation and scrolling after Dialog-owned overlays unmount', async () => {
    document.body.style.overflow = 'auto';

    const { unmount } = render(
      <DialogHarness>
        <CommandMenu defaultOpen>
          <CommandMenuInput aria-label="Search dialog commands" />

          <CommandMenuList>
            <CommandMenuItem value="save">Save record</CommandMenuItem>
          </CommandMenuList>
        </CommandMenu>
      </DialogHarness>,
    );

    const outsideButton = screen.getByRole('button', {
      name: 'Outside application control',
      hidden: true,
    });

    const outsideContainer = outsideButton.parentElement;

    expect(outsideContainer).toBeInstanceOf(HTMLElement);

    await waitFor(() => {
      expect(outsideContainer?.hasAttribute('aria-hidden')).toBe(true);
      expect(outsideContainer?.hasAttribute('inert')).toBe(true);
    });

    unmount();

    await waitFor(() => {
      expect(outsideContainer?.hasAttribute('aria-hidden')).toBe(false);
      expect(outsideContainer?.hasAttribute('inert')).toBe(false);
      expect(document.body.style.overflow).toBe('auto');
    });
  });
});
