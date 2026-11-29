
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

export interface DialogProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'title'
> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  closeOnOverlayClick?: boolean;
  showCloseButton?: boolean;
  closeLabel?: string;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not(:disabled)',
  'input:not(:disabled):not([type="hidden"])',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

type DialogRef = RefObject<HTMLDivElement | null>;

interface DialogStackEntry {
  element: HTMLElement;
  parent: HTMLElement | null;
  order: number;
}

/**
 * React context identifies the logical parent dialog.
 *
 * This relationship is preserved through React portals, allowing nested
 * dialogs to be ordered independently of effect registration order.
 */
const DialogContext = createContext<DialogRef | null>(null);

/**
 * Shared modal stack.
 *
 * A dialog is considered topmost when it is the most recently registered
 * leaf in the dialog hierarchy. A parent with an open descendant cannot
 * become topmost merely because its effect ran later.
 */
const openDialogs: DialogStackEntry[] = [];

let registrationOrder = 0;
let originalBodyOverflow: string | null = null;

function isDescendantOf(
  candidate: DialogStackEntry,
  ancestor: HTMLElement,
): boolean {
  let parent = candidate.parent;

  while (parent) {
    if (parent === ancestor) {
      return true;
    }

    const parentEntry = openDialogs.find(
      (entry) => entry.element === parent,
    );

    parent = parentEntry?.parent ?? null;
  }

  return false;
}

function getTopmostDialog(): HTMLElement | null {
  const leafEntries = openDialogs.filter(
    (entry) =>
      !openDialogs.some((candidate) =>
        isDescendantOf(candidate, entry.element),
      ),
  );

  if (leafEntries.length === 0) {
    return null;
  }

  return leafEntries.reduce((topmost, candidate) =>
    candidate.order > topmost.order ? candidate : topmost,
  ).element;
}

function isTopmostDialog(dialog: HTMLElement): boolean {
  return getTopmostDialog() === dialog;
}

function registerDialog(
  dialog: HTMLElement,
  parentDialog: HTMLElement | null,
): void {
  const existingIndex = openDialogs.findIndex(
    (entry) => entry.element === dialog,
  );

  if (existingIndex !== -1) {
    openDialogs.splice(existingIndex, 1);
  }

  if (openDialogs.length === 0) {
    originalBodyOverflow = document.body.style.overflow;
  }

  openDialogs.push({
    element: dialog,
    parent: parentDialog,
    order: ++registrationOrder,
  });

  document.body.style.overflow = 'hidden';
}

/**
 * Removes a dialog from the stack and reports whether it was topmost
 * immediately before removal.
 */
function unregisterDialog(dialog: HTMLElement): boolean {
  const index = openDialogs.findIndex(
    (entry) => entry.element === dialog,
  );

  if (index === -1) {
    return false;
  }

  const wasTopmost = isTopmostDialog(dialog);

  openDialogs.splice(index, 1);

  if (openDialogs.length === 0) {
    document.body.style.overflow = originalBodyOverflow ?? '';
    originalBodyOverflow = null;
  } else {
    document.body.style.overflow = 'hidden';
  }

  return wasTopmost;
}

function isElementVisible(element: HTMLElement): boolean {
  if (
    element.matches(':disabled') ||
    element.getAttribute('aria-disabled') === 'true' ||
    element.closest('[aria-hidden="true"], [hidden], [inert]')
  ) {
    return false;
  }

  const computedStyle = window.getComputedStyle(element);

  if (
    computedStyle.display === 'none' ||
    computedStyle.visibility === 'hidden' ||
    computedStyle.visibility === 'collapse'
  ) {
    return false;
  }

  return element.getClientRects().length > 0;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(isElementVisible);
}

function focusInitialElement(container: HTMLElement): void {
  const explicitAutofocus =
    container.querySelector<HTMLElement>('[autofocus]');

  if (explicitAutofocus && isElementVisible(explicitAutofocus)) {
    explicitAutofocus.focus();
    return;
  }

  const focusableElements = getFocusableElements(container);

  (focusableElements[0] ?? container).focus();
}

function restoreFocusAfterClose(
  previousFocus: HTMLElement | null,
): void {
  if (!previousFocus?.isConnected) {
    return;
  }

  const topmostDialog = getTopmostDialog();

  // Never move focus outside a dialog that is still open.
  if (topmostDialog && !topmostDialog.contains(previousFocus)) {
    return;
  }

  previousFocus.focus();
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  closeOnOverlayClick = true,
  showCloseButton = true,
  closeLabel = 'Close dialog',
  className,
  onMouseDown,
  ...props
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();

  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const parentDialogRef = useContext(DialogContext);

  // Keep the latest callback without restarting the modal lifecycle.
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  useEffect(() => {
    if (!open) {
      return;
    }

    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    registerDialog(
      dialog,
      parentDialogRef?.current ?? null,
    );

    // A parent effect may run after a nested dialog effect.
    // Only the actual topmost dialog is allowed to move focus.
    if (isTopmostDialog(dialog)) {
      focusInitialElement(dialog);
    }

    function handleKeyDown(event: KeyboardEvent): void {
      const currentDialog = dialogRef.current;

      if (
        !currentDialog ||
        !isTopmostDialog(currentDialog)
      ) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        onOpenChangeRef.current(false);
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const elements = getFocusableElements(currentDialog);

      if (elements.length === 0) {
        event.preventDefault();
        currentDialog.focus();
        return;
      }

      const first = elements[0];
      const last = elements[elements.length - 1];

      if (!first || !last) {
        return;
      }

      const activeElement = document.activeElement;

      if (
        event.shiftKey &&
        (activeElement === first ||
          !currentDialog.contains(activeElement))
      ) {
        event.preventDefault();
        last.focus();
        return;
      }

      if (
        !event.shiftKey &&
        (activeElement === last ||
          !currentDialog.contains(activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    }

    function handleFocusIn(event: FocusEvent): void {
      const currentDialog = dialogRef.current;

      if (
        !currentDialog ||
        !isTopmostDialog(currentDialog) ||
        !(event.target instanceof Node) ||
        currentDialog.contains(event.target)
      ) {
        return;
      }

      focusInitialElement(currentDialog);
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);

      const wasTopmost = unregisterDialog(dialog);

      if (wasTopmost) {
        restoreFocusAfterClose(previousFocusRef.current);
      }

      previousFocusRef.current = null;
    };
  }, [open, parentDialogRef]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const classes = ['gt-dialog', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <DialogContext.Provider value={dialogRef}>
      {createPortal(
        <div
          className="gt-dialog-overlay"
          data-testid="gt-dialog-overlay"
          onMouseDown={(event) => {
            onMouseDown?.(event);

            if (event.defaultPrevented) {
              return;
            }

            const dialog = dialogRef.current;

            if (
              !dialog ||
              !isTopmostDialog(dialog)
            ) {
              return;
            }

            if (
              closeOnOverlayClick &&
              event.target === event.currentTarget
            ) {
              onOpenChangeRef.current(false);
            }
          }}
        >
          <div
            {...props}
            ref={dialogRef}
            className={classes}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={
              description ? descriptionId : undefined
            }
            tabIndex={-1}
          >
            <header className="gt-dialog__header">
              <div className="gt-dialog__heading">
                <h2
                  id={titleId}
                  className="gt-dialog__title"
                >
                  {title}
                </h2>

                {description ? (
                  <p
                    id={descriptionId}
                    className="gt-dialog__description"
                  >
                    {description}
                  </p>
                ) : null}
              </div>

              {showCloseButton ? (
                <button
                  type="button"
                  className="gt-dialog__close"
                  aria-label={closeLabel}
                  onClick={() => {
                    const dialog = dialogRef.current;

                    if (
                      dialog &&
                      isTopmostDialog(dialog)
                    ) {
                      onOpenChangeRef.current(false);
                    }
                  }}
                >
                  <span aria-hidden="true">×</span>
                </button>
              ) : null}
            </header>

            <div className="gt-dialog__body">
              {children}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </DialogContext.Provider>
  );
}
