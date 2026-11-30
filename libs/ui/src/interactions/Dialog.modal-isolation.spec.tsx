import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Dialog } from './Dialog.js';

const originalGetClientRects = HTMLElement.prototype.getClientRects;

beforeEach(() => {
  HTMLElement.prototype.getClientRects = function getClientRects() {
    if (
      this.hasAttribute('hidden') ||
      this.closest('[hidden], [inert], [aria-hidden="true"]')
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

function getOverlayForDialog(name: string): HTMLElement {
  const dialog = screen.getByRole('dialog', {
    name,
    hidden: true,
  });

  const overlay = dialog.closest<HTMLElement>('.gt-dialog-overlay');

  if (!overlay) {
    throw new Error(`Expected an overlay for "${name}".`);
  }

  return overlay;
}

describe('Dialog modal isolation', () => {
  it('isolates application content from keyboard and assistive-technology navigation', () => {
    const { container } = render(
      <>
        <main>
          <button type="button">Background action</button>
        </main>

        <Dialog open onOpenChange={() => undefined} title="Active dialog">
          <button type="button">Dialog action</button>
        </Dialog>
      </>,
    );

    const dialog = screen.getByRole('dialog', {
      name: 'Active dialog',
    });

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(container.hasAttribute('inert')).toBe(true);
    expect(container.getAttribute('aria-hidden')).toBe('true');

    expect(dialog.closest('[inert]')).toBeNull();
    expect(dialog.closest('[aria-hidden="true"]')).toBeNull();
  });

  it('isolates the parent dialog while a nested dialog is active', () => {
    render(
      <Dialog open onOpenChange={() => undefined} title="Parent dialog">
        <button type="button">Parent action</button>

        <Dialog open onOpenChange={() => undefined} title="Child dialog">
          <button type="button">Child action</button>
        </Dialog>
      </Dialog>,
    );

    const parentOverlay = getOverlayForDialog('Parent dialog');
    const childOverlay = getOverlayForDialog('Child dialog');

    expect(parentOverlay.hasAttribute('inert')).toBe(true);
    expect(parentOverlay.getAttribute('aria-hidden')).toBe('true');

    expect(childOverlay.hasAttribute('inert')).toBe(false);
    expect(childOverlay.hasAttribute('aria-hidden')).toBe(false);

    expect(screen.getByRole('dialog', { name: 'Child dialog' })).toBeTruthy();
  });

  it('restores the parent dialog as the active modal when the child closes', () => {
    const renderTree = (childOpen: boolean) => (
      <Dialog open onOpenChange={() => undefined} title="Parent dialog">
        <button type="button">Parent action</button>

        <Dialog
          open={childOpen}
          onOpenChange={() => undefined}
          title="Child dialog"
        >
          <button type="button">Child action</button>
        </Dialog>
      </Dialog>
    );

    const { rerender } = render(renderTree(true));

    const parentOverlay = getOverlayForDialog('Parent dialog');
    const childOverlay = getOverlayForDialog('Child dialog');

    expect(parentOverlay.hasAttribute('inert')).toBe(true);
    expect(childOverlay.hasAttribute('inert')).toBe(false);

    rerender(renderTree(false));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);

    expect(parentOverlay.hasAttribute('inert')).toBe(false);
    expect(parentOverlay.hasAttribute('aria-hidden')).toBe(false);
  });

  it('restores the exact pre-existing inert and aria-hidden states after the final dialog closes', () => {
    const renderTree = (open: boolean) => (
      <Dialog
        open={open}
        onOpenChange={() => undefined}
        title="State restoration dialog"
      >
        Dialog content
      </Dialog>
    );

    const { container, rerender } = render(renderTree(false));

    container.setAttribute('aria-hidden', 'false');
    container.setAttribute('inert', '');

    rerender(renderTree(true));

    expect(container.hasAttribute('inert')).toBe(true);
    expect(container.getAttribute('aria-hidden')).toBe('true');

    rerender(renderTree(false));

    expect(container.hasAttribute('inert')).toBe(true);
    expect(container.getAttribute('aria-hidden')).toBe('false');
  });

  it('restores a pre-existing inert state instead of removing it', () => {
    const renderTree = (open: boolean) => (
      <Dialog
        open={open}
        onOpenChange={() => undefined}
        title="Pre-existing inert dialog"
      >
        Dialog content
      </Dialog>
    );

    const { container, rerender } = render(renderTree(false));

    container.setAttribute('inert', '');

    rerender(renderTree(true));

    expect(container.hasAttribute('inert')).toBe(true);

    rerender(renderTree(false));

    expect(container.hasAttribute('inert')).toBe(true);
  });

  it('restores a pre-existing aria-hidden value exactly', () => {
    const renderTree = (open: boolean) => (
      <Dialog
        open={open}
        onOpenChange={() => undefined}
        title="Pre-existing aria hidden dialog"
      >
        Dialog content
      </Dialog>
    );

    const { container, rerender } = render(renderTree(false));

    container.setAttribute('aria-hidden', 'false');

    rerender(renderTree(true));

    expect(container.getAttribute('aria-hidden')).toBe('true');

    rerender(renderTree(false));

    expect(container.getAttribute('aria-hidden')).toBe('false');
  });

  it('isolates body-level content inserted while a modal is already open', async () => {
    render(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Dynamic content dialog"
      >
        Dialog content
      </Dialog>,
    );

    const dynamicContent = document.createElement('main');
    dynamicContent.setAttribute('data-testid', 'dynamic-background');

    await act(async () => {
      document.body.appendChild(dynamicContent);
    });

    await waitFor(() => {
      expect(dynamicContent.hasAttribute('inert')).toBe(true);
      expect(dynamicContent.getAttribute('aria-hidden')).toBe('true');
    });

    dynamicContent.remove();
  });

  it('restores focus to the parent dialog after closing a nested dialog', () => {
    const renderTree = (childOpen: boolean) => (
      <Dialog open onOpenChange={() => undefined} title="Parent dialog">
        <button type="button">Parent action</button>

        <Dialog
          open={childOpen}
          onOpenChange={() => undefined}
          title="Child dialog"
        >
          Child content
        </Dialog>
      </Dialog>
    );

    const { rerender } = render(renderTree(false));

    const parentAction = screen.getByRole('button', {
      name: 'Parent action',
    });

    parentAction.focus();

    rerender(renderTree(true));

    expect(screen.getByRole('dialog', { name: 'Child dialog' })).toBeTruthy();

    rerender(renderTree(false));

    expect(document.activeElement).toBe(parentAction);
    expect(parentAction.closest('[inert]')).toBeNull();
    expect(parentAction.closest('[aria-hidden="true"]')).toBeNull();
  });

  it('restores the original body overflow after all dialogs close', () => {
    document.body.style.overflow = 'auto';

    const renderTree = (open: boolean) => (
      <Dialog
        open={open}
        onOpenChange={() => undefined}
        title="Overflow dialog"
      >
        Dialog content
      </Dialog>
    );

    const { rerender } = render(renderTree(true));

    expect(document.body.style.overflow).toBe('hidden');

    rerender(renderTree(false));

    expect(document.body.style.overflow).toBe('auto');
  });
});
