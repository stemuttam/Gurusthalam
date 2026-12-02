// @vitest-environment jsdom

import { useState, type ReactNode } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './DropdownMenu.js';
import { Dialog } from './Dialog.js';
import { Popover, PopoverContent, PopoverTrigger } from './Popover.js';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './Tabs.js';
import { Tooltip } from './Tooltip.js';

import { Checkbox } from '../selection/Checkbox.js';
import { Form } from '../forms/Form.js';
import { FormField } from '../forms/FormField.js';
import { Input } from '../forms/Input.js';

import {
  collectAccessibilityViolations,
  formatAccessibilityViolations,
} from '../accessibility/accessibility-regression.utils.js';

afterEach(() => {
  cleanup();
});

interface DialogHarnessProps {
  children: ReactNode;
}

function DialogHarness({ children }: DialogHarnessProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open application dialog
      </button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Cross-component dialog"
        description="Accessibility integration regression fixture."
        showCloseButton={false}
      >
        {children}
      </Dialog>

      <output data-testid="dialog-state">{open ? 'open' : 'closed'}</output>
    </>
  );
}

describe('cross-component accessibility integration', () => {
  it('assigns Escape ownership and restores focus across Dialog, Popover, and Tooltip', async () => {
    render(
      <DialogHarness>
        <Popover>
          <PopoverTrigger>More details</PopoverTrigger>

          <PopoverContent>
            <Tooltip content="Additional help for this action">
              <button type="button">Help action</button>
            </Tooltip>
          </PopoverContent>
        </Popover>
      </DialogHarness>,
    );

    const dialogOpener = screen.getByRole('button', {
      name: 'Open application dialog',
    });

    dialogOpener.focus();
    expect(document.activeElement).toBe(dialogOpener);

    fireEvent.click(dialogOpener);

    const dialog = await screen.findByRole('dialog', {
      name: 'Cross-component dialog',
    });

    const popoverTrigger = screen.getByRole('button', {
      name: 'More details',
    });

    popoverTrigger.focus();
    fireEvent.click(popoverTrigger);

    const popover = await screen.findByRole('dialog', {
      name: 'More details',
    });

    const helpButton = screen.getByRole('button', {
      name: 'Help action',
    });

    await waitFor(() => {
      expect(document.activeElement).toBe(helpButton);
      expect(screen.getByRole('tooltip').textContent).toBe(
        'Additional help for this action',
      );
    });

    // Escape first dismisses the Tooltip only.
    fireEvent.keyDown(helpButton, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    expect(
      screen.getByRole('dialog', {
        name: 'More details',
      }),
    ).toBe(popover);

    expect(
      screen.getByRole('dialog', {
        name: 'Cross-component dialog',
      }),
    ).toBe(dialog);

    // Escape next dismisses the Popover only.
    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'More details',
        }),
      ).toBeNull();

      expect(document.activeElement).toBe(popoverTrigger);
    });

    expect(
      screen.getByRole('dialog', {
        name: 'Cross-component dialog',
      }),
    ).toBe(dialog);

    // The final Escape dismisses the containing Dialog.
    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Cross-component dialog',
        }),
      ).toBeNull();

      expect(screen.getByTestId('dialog-state').textContent).toBe('closed');
      expect(document.activeElement).toBe(dialogOpener);
    });
  });

  it('preserves nested DropdownMenu keyboard ownership inside Popover and Dialog', async () => {
    const { container } = render(
      <DialogHarness>
        <Popover>
          <PopoverTrigger>Open course actions</PopoverTrigger>

          <PopoverContent>
            <DropdownMenu>
              <DropdownMenuTrigger>Actions</DropdownMenuTrigger>

              <DropdownMenuContent>
                <DropdownMenuItem>Edit course</DropdownMenuItem>

                <DropdownMenu>
                  <DropdownMenuTrigger>More actions</DropdownMenuTrigger>

                  <DropdownMenuContent>
                    <DropdownMenuItem>Archive course</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </DropdownMenuContent>
            </DropdownMenu>
          </PopoverContent>
        </Popover>
      </DialogHarness>,
    );

    const dialogOpener = screen.getByRole('button', {
      name: 'Open application dialog',
    });

    // Capture a real focused opener for Dialog's restoration contract.
    dialogOpener.focus();
    expect(document.activeElement).toBe(dialogOpener);

    fireEvent.click(dialogOpener);

    const dialog = await screen.findByRole('dialog', {
      name: 'Cross-component dialog',
    });

    const popoverTrigger = screen.getByRole('button', {
      name: 'Open course actions',
    });

    popoverTrigger.focus();
    fireEvent.click(popoverTrigger);

    // Retain the Popover reference to verify its identity.
    const popover = await screen.findByRole('dialog', {
      name: 'Open course actions',
    });

    const actionsTrigger = screen.getByRole('button', {
      name: 'Actions',
    });

    actionsTrigger.focus();
    fireEvent.click(actionsTrigger);

    const editItem = await screen.findByRole('menuitem', {
      name: 'Edit course',
    });

    await waitFor(() => {
      expect(document.activeElement).toBe(editItem);
    });

    const submenuTrigger = screen.getByRole('menuitem', {
      name: 'More actions',
    });

    // ArrowRight opens the nested submenu.
    fireEvent.keyDown(submenuTrigger, { key: 'ArrowRight' });

    const archiveItem = await screen.findByRole('menuitem', {
      name: 'Archive course',
    });

    await waitFor(() => {
      expect(document.activeElement).toBe(archiveItem);
    });

    const violations = collectAccessibilityViolations(dialog);

    expect(violations, formatAccessibilityViolations(violations)).toEqual([]);

    // First Escape closes only the nested submenu.
    fireEvent.keyDown(archiveItem, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('menuitem', {
          name: 'Archive course',
        }),
      ).toBeNull();

      expect(document.activeElement).toBe(submenuTrigger);
    });

    // The parent Popover must remain mounted.
    expect(
      screen.getByRole('dialog', {
        name: 'Open course actions',
      }),
    ).toBe(popover);

    expect(
      screen.getByRole('menuitem', {
        name: 'Edit course',
      }),
    ).toBeTruthy();

    // Second Escape closes the parent menu.
    fireEvent.keyDown(submenuTrigger, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('menuitem', {
          name: 'Edit course',
        }),
      ).toBeNull();

      expect(document.activeElement).toBe(actionsTrigger);
    });

    // The Popover must still be open after the parent menu closes.
    expect(
      screen.getByRole('dialog', {
        name: 'Open course actions',
      }),
    ).toBe(popover);

    // Third Escape closes the Popover.
    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Open course actions',
        }),
      ).toBeNull();

      expect(document.activeElement).toBe(popoverTrigger);
    });

    expect(
      screen.getByRole('dialog', {
        name: 'Cross-component dialog',
      }),
    ).toBe(dialog);

    // Fourth Escape closes the Dialog.
    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Cross-component dialog',
        }),
      ).toBeNull();

      expect(document.activeElement).toBe(dialogOpener);
    });

    // No menus should remain after the complete overlay sequence.
    expect(container.querySelector('[role="menu"]')).toBeNull();
  });

  it('maintains Tabs, FormField, Input, and Checkbox relationships inside Dialog', async () => {
    const onValueChange = vi.fn();

    render(
      <DialogHarness>
        <Tabs defaultValue="overview" onValueChange={onValueChange}>
          <TabsList label="Course settings sections">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="publishing">Publishing</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Form>
              <FormField
                name="course-name"
                label="Course name"
                description="Enter the public course title."
              >
                <Input type="text" />
              </FormField>
            </Form>
          </TabsContent>

          <TabsContent value="publishing">
            <Checkbox
              label="Publish course"
              helperText="Allow learners to discover this course."
            />
          </TabsContent>
        </Tabs>
      </DialogHarness>,
    );

    const dialogOpener = screen.getByRole('button', {
      name: 'Open application dialog',
    });

    dialogOpener.focus();
    fireEvent.click(dialogOpener);

    const dialog = await screen.findByRole('dialog', {
      name: 'Cross-component dialog',
    });

    const overviewTab = screen.getByRole('tab', {
      name: 'Overview',
    });

    const publishingTab = screen.getByRole('tab', {
      name: 'Publishing',
    });

    expect(overviewTab.getAttribute('aria-selected')).toBe('true');

    const courseName = screen.getByRole('textbox', {
      name: 'Course name',
    });

    expect(courseName.getAttribute('aria-describedby')).toBeTruthy();

    let violations = collectAccessibilityViolations(dialog);

    expect(violations, formatAccessibilityViolations(violations)).toEqual([]);

    // Horizontal tab navigation moves focus and selection together.
    act(() => {
      overviewTab.focus();
      fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    });

    await waitFor(() => {
      expect(document.activeElement).toBe(publishingTab);
      expect(publishingTab.getAttribute('aria-selected')).toBe('true');
      expect(overviewTab.getAttribute('aria-selected')).toBe('false');
    });

    expect(onValueChange).toHaveBeenCalledWith('publishing');

    const publishingPanel = screen.getByRole('tabpanel');

    expect(publishingPanel.getAttribute('aria-labelledby')).toBe(
      publishingTab.id,
    );

    expect(
      screen.getByRole('checkbox', {
        name: 'Publish course',
      }),
    ).toBeTruthy();

    violations = collectAccessibilityViolations(dialog);

    expect(violations, formatAccessibilityViolations(violations)).toEqual([]);
  });
});
