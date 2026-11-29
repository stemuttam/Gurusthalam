
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from './Dialog.js';

const originalGetClientRects = HTMLElement.prototype.getClientRects;

beforeEach(() => {
  HTMLElement.prototype.getClientRects = function getClientRects() {
    if (
      this.hasAttribute('hidden') ||
      this.closest('[hidden], [inert]')
    ) {
      return [] as unknown as DOMRectList;
    }

    return [
      {
        x: 0,
        y: 0,
        width: 10,
        height: 10,
        top: 0,
        right: 10,
        bottom: 10,
        left: 0,
        toJSON: () => ({}),
      },
    ] as unknown as DOMRectList;
  };
});

afterEach(() => {
  HTMLElement.prototype.getClientRects = originalGetClientRects;
  document.body.style.overflow = '';
});

describe('Dialog', () => {
  it('does not render while closed', () => {
    render(
      <Dialog
        open={false}
        onOpenChange={() => undefined}
        title="Confirm"
      >
        Dialog content
      </Dialog>,
    );

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders an accessible modal with its title and description', () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Delete course"
        description="This action cannot be undone."
      >
        Confirm deletion
      </Dialog>,
    );

    const dialog = screen.getByRole('dialog', {
      name: 'Delete course',
    });

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
    expect(
      screen.getByText('This action cannot be undone.'),
    ).toBeTruthy();
    expect(screen.getByText('Confirm deletion')).toBeTruthy();
  });

  it('does not add aria-describedby when no description is supplied', () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Information"
      >
        Content
      </Dialog>,
    );

    expect(
      screen.getByRole('dialog').hasAttribute('aria-describedby'),
    ).toBe(false);
  });

  it('renders the correctly encoded close icon', () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Edit profile"
      >
        Profile form
      </Dialog>,
    );

    expect(screen.getByText('×')).toBeTruthy();
  });

  it('requests closure when the close button is activated', () => {
    const onOpenChange = vi.fn();

    render(
      <Dialog
        open
        onOpenChange={onOpenChange}
        title="Edit profile"
      >
        Profile form
      </Dialog>,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Close dialog' }),
    );

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('requests closure on Escape', () => {
    const onOpenChange = vi.fn();

    render(
      <Dialog
        open
        onOpenChange={onOpenChange}
        title="Keyboard dialog"
      >
        Content
      </Dialog>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('requests closure when the overlay itself is clicked', () => {
    const onOpenChange = vi.fn();

    render(
      <Dialog
        open
        onOpenChange={onOpenChange}
        title="Overlay dialog"
      >
        Content
      </Dialog>,
    );

    fireEvent.mouseDown(screen.getByTestId('gt-dialog-overlay'));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('does not close when overlay dismissal is disabled', () => {
    const onOpenChange = vi.fn();

    render(
      <Dialog
        open
        onOpenChange={onOpenChange}
        title="Persistent dialog"
        closeOnOverlayClick={false}
      >
        Content
      </Dialog>,
    );

    fireEvent.mouseDown(screen.getByTestId('gt-dialog-overlay'));

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('does not close when the overlay mouse event is prevented', () => {
    const onOpenChange = vi.fn();

    render(
      <Dialog
        open
        onOpenChange={onOpenChange}
        onMouseDown={(event) => event.preventDefault()}
        title="Protected dialog"
      >
        Content
      </Dialog>,
    );

    fireEvent.mouseDown(screen.getByTestId('gt-dialog-overlay'));

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('moves initial focus to the first focusable control', () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Focus dialog"
      >
        <button type="button">First action</button>
        <button type="button">Second action</button>
      </Dialog>,
    );

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Close dialog' }),
    );
  });

  it('wraps forward Tab from the last control to the first control', () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Focus dialog"
      >
        <button type="button">First action</button>
        <button type="button">Last action</button>
      </Dialog>,
    );

    const lastAction = screen.getByRole('button', {
      name: 'Last action',
    });
    const closeButton = screen.getByRole('button', {
      name: 'Close dialog',
    });

    lastAction.focus();
    fireEvent.keyDown(document, { key: 'Tab' });

    expect(document.activeElement).toBe(closeButton);
  });

  it('wraps backward Shift+Tab from the first control to the last control', () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Focus dialog"
      >
        <button type="button">First action</button>
        <button type="button">Last action</button>
      </Dialog>,
    );

    const closeButton = screen.getByRole('button', {
      name: 'Close dialog',
    });
    const lastAction = screen.getByRole('button', {
      name: 'Last action',
    });

    closeButton.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });

    expect(document.activeElement).toBe(lastAction);
  });

  it('keeps focus inside the dialog when focus moves outside', () => {
    render(
      <>
        <button type="button">Outside control</button>
        <Dialog
          open
          onOpenChange={() => undefined}
          title="Focus dialog"
        >
          <button type="button">Inside action</button>
        </Dialog>
      </>,
    );

    const closeButton = screen.getByRole('button', {
      name: 'Close dialog',
    });

    screen.getByRole('button', {
      name: 'Outside control',
    }).focus();

    expect(document.activeElement).toBe(closeButton);
  });

  it('locks body scrolling while open and restores the previous value on close', () => {
    document.body.style.overflow = 'auto';

    const { rerender } = render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Scroll dialog"
      >
        Content
      </Dialog>,
    );

    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <Dialog
        open={false}
        onOpenChange={() => undefined}
        title="Scroll dialog"
      >
        Content
      </Dialog>,
    );

    expect(document.body.style.overflow).toBe('auto');
  });

  it('restores focus to the previously focused element when closed', () => {
    const { rerender } = render(
      <>
        <button type="button">Open dialog</button>
        <Dialog
          open={false}
          onOpenChange={() => undefined}
          title="Focus dialog"
        >
          Content
        </Dialog>
      </>,
    );

    const opener = screen.getByRole('button', {
      name: 'Open dialog',
    });

    opener.focus();

    rerender(
      <>
        <button type="button">Open dialog</button>
        <Dialog
          open
          onOpenChange={() => undefined}
          title="Focus dialog"
        >
          Content
        </Dialog>
      </>,
    );

    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Close dialog' }),
    );

    rerender(
      <>
        <button type="button">Open dialog</button>
        <Dialog
          open={false}
          onOpenChange={() => undefined}
          title="Focus dialog"
        >
          Content
        </Dialog>
      </>,
    );

    expect(document.activeElement).toBe(opener);
  });

  it('supports hiding the close button', () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="No close button"
        showCloseButton={false}
      >
        Content
      </Dialog>,
    );

    expect(
      screen.queryByRole('button', { name: 'Close dialog' }),
    ).toBeNull();
  });

  it('does not restart focus management when the callback identity changes', () => {
    const firstCallback = vi.fn();
    const secondCallback = vi.fn();

    const { rerender } = render(
      <>
        <button type="button">Open dialog</button>
        <Dialog
          open
          onOpenChange={firstCallback}
          title="Stable focus dialog"
        >
          <button type="button">Dialog action</button>
        </Dialog>
      </>,
    );

    const dialogAction = screen.getByRole('button', {
      name: 'Dialog action',
    });

    dialogAction.focus();

    expect(document.activeElement).toBe(dialogAction);

    rerender(
      <>
        <button type="button">Open dialog</button>
        <Dialog
          open
          onOpenChange={secondCallback}
          title="Stable focus dialog"
        >
          <button type="button">Dialog action</button>
        </Dialog>
      </>,
    );

    expect(document.activeElement).toBe(dialogAction);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(firstCallback).not.toHaveBeenCalled();
    expect(secondCallback).toHaveBeenCalledWith(false);
  });

  // ------------------------------------------------------------
  // F2-F-B: Nested dialog regression tests
  // ------------------------------------------------------------

it('allows the inner dialog to receive focus without the outer dialog stealing it', () => {
  render(
    <Dialog
      open
      onOpenChange={() => undefined}
      title="Outer dialog"
    >
      <button type="button">Outer action</button>

      <Dialog
        open
        onOpenChange={() => undefined}
        title="Inner dialog"
      >
        <button type="button">Inner action</button>
      </Dialog>
    </Dialog>,
  );

  const outerDialog = screen.getByRole('dialog', {
    name: 'Outer dialog',
  });

  const innerDialog = screen.getByRole('dialog', {
    name: 'Inner dialog',
  });

  const innerCloseButton =
    innerDialog.querySelector<HTMLButtonElement>(
      '.gt-dialog__close',
    );

  expect(outerDialog).toBeTruthy();
  expect(innerDialog).toBeTruthy();
  expect(innerCloseButton).not.toBeNull();

  if (!innerCloseButton) {
    throw new Error(
      'Expected the inner dialog close button to exist.',
    );
  }

  expect(document.activeElement).toBe(innerCloseButton);
  expect(innerDialog.contains(document.activeElement)).toBe(true);
  expect(outerDialog.contains(document.activeElement)).toBe(false);
});


  it('requests closure only for the topmost dialog when Escape is pressed', () => {
    const outerCallback = vi.fn();
    const innerCallback = vi.fn();

    render(
      <Dialog
        open
        onOpenChange={outerCallback}
        title="Outer dialog"
      >
        <Dialog
          open
          onOpenChange={innerCallback}
          title="Inner dialog"
        >
          Inner content
        </Dialog>
      </Dialog>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(innerCallback).toHaveBeenCalledTimes(1);
    expect(innerCallback).toHaveBeenCalledWith(false);
    expect(outerCallback).not.toHaveBeenCalled();
  });

  it('restores focus to the previously focused outer control when the inner dialog closes', () => {
    const { rerender } = render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Outer dialog"
      >
        <button type="button">Outer action</button>

        <Dialog
          open={false}
          onOpenChange={() => undefined}
          title="Inner dialog"
        >
          Inner content
        </Dialog>
      </Dialog>,
    );

    const outerAction = screen.getByRole('button', {
      name: 'Outer action',
    });

    // Establish the correct focus restoration target before opening the child.
    outerAction.focus();

    expect(document.activeElement).toBe(outerAction);

    rerender(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Outer dialog"
      >
        <button type="button">Outer action</button>

        <Dialog
          open
          onOpenChange={() => undefined}
          title="Inner dialog"
        >
          Inner content
        </Dialog>
      </Dialog>,
    );

    expect(document.activeElement).toBe(
      screen.getAllByRole('button', { name: 'Close dialog' })[1],
    );

    rerender(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Outer dialog"
      >
        <button type="button">Outer action</button>

        <Dialog
          open={false}
          onOpenChange={() => undefined}
          title="Inner dialog"
        >
          Inner content
        </Dialog>
      </Dialog>,
    );

    expect(document.activeElement).toBe(outerAction);
  });

  it('keeps body scrolling locked when one of two independent dialogs closes', () => {
    document.body.style.overflow = 'auto';

    const { rerender } = render(
      <>
        <Dialog
          open
          onOpenChange={() => undefined}
          title="First dialog"
        >
          First content
        </Dialog>

        <Dialog
          open
          onOpenChange={() => undefined}
          title="Second dialog"
        >
          Second content
        </Dialog>
      </>,
    );

    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <>
        <Dialog
          open={false}
          onOpenChange={() => undefined}
          title="First dialog"
        >
          First content
        </Dialog>

        <Dialog
          open
          onOpenChange={() => undefined}
          title="Second dialog"
        >
          Second content
        </Dialog>
      </>,
    );

    expect(document.body.style.overflow).toBe('hidden');
    expect(
      screen.getByRole('dialog', { name: 'Second dialog' }),
    ).toBeTruthy();
  });

  it('restores the original body overflow after the final nested dialog closes', () => {
    document.body.style.overflow = 'auto';

    const { rerender } = render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Outer dialog"
      >
        <Dialog
          open
          onOpenChange={() => undefined}
          title="Inner dialog"
        >
          Inner content
        </Dialog>
      </Dialog>,
    );

    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <Dialog
        open={false}
        onOpenChange={() => undefined}
        title="Outer dialog"
      >
        <Dialog
          open={false}
          onOpenChange={() => undefined}
          title="Inner dialog"
        >
          Inner content
        </Dialog>
      </Dialog>,
    );

    expect(document.body.style.overflow).toBe('auto');
  });

  it('does not allow a lower dialog overlay to close while an inner dialog is open', () => {
  const outerCallback = vi.fn();

  render(
    <Dialog
      open
      onOpenChange={outerCallback}
      title="Outer dialog"
    >
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Inner dialog"
      >
        Inner content
      </Dialog>
    </Dialog>,
  );

  const overlays = screen.getAllByTestId('gt-dialog-overlay');
  const outerOverlay = overlays[0];

  expect(outerOverlay).toBeDefined();

  if (!outerOverlay) {
    throw new Error('Expected the outer dialog overlay to exist.');
  }

  fireEvent.mouseDown(outerOverlay);

  expect(outerCallback).not.toHaveBeenCalled();
});

  // ------------------------------------------------------------
  // F2-F-B: Focus visibility regression tests
  // ------------------------------------------------------------

  it('excludes focusable descendants of aria-hidden ancestors', () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Visibility dialog"
      >
        <div aria-hidden="true">
          <button type="button">Hidden action</button>
        </div>

        <button type="button">Visible action</button>
      </Dialog>,
    );

    const visibleAction = screen.getByRole('button', {
      name: 'Visible action',
    });

    visibleAction.focus();

    fireEvent.keyDown(document, { key: 'Tab' });

    // The close button is the first focusable element.
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Close dialog' }),
    );
  });

  it('excludes disabled descendants of a disabled fieldset from focus navigation', () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Disabled fieldset"
      >
        <fieldset disabled>
          <button type="button">Disabled fieldset action</button>
          <input aria-label="Disabled fieldset input" />
        </fieldset>

        <button type="button">Enabled action</button>
      </Dialog>,
    );

    const enabledAction = screen.getByRole('button', {
      name: 'Enabled action',
    });

    enabledAction.focus();

    fireEvent.keyDown(document, { key: 'Tab' });

    // The enabled action is the last focusable element.
    // Tab must wrap to the close button.
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Close dialog' }),
    );
  });
});
