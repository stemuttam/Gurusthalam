import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

import {
  DialogOverlayScopeContext,
  getOwnedPortalRoots,
  isBodyChildOwnedByDialog,
  isTopmostOverlayLayer,
  isWithinOverlayScope,
  registerOverlayLayer,
  registerOwnedPortalRoot,
  type DialogOverlayScope,
  type RegisteredOverlayLayer,
} from './overlay-layer.js';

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

const NON_CONTENT_BODY_ELEMENTS = new Set([
  'BASE',
  'LINK',
  'META',
  'SCRIPT',
  'STYLE',
  'TEMPLATE',
  'TITLE',
]);

interface DialogStackEntry {
  element: HTMLElement;
  parent: HTMLElement | null;
  order: number;
}

interface ElementIsolationSnapshot {
  inertAttribute: boolean;
  inertProperty: boolean | undefined;
  hadOwnInertProperty: boolean;
  ownInertPropertyValue: unknown;
  ariaHidden: string | null;
}

const openDialogs: DialogStackEntry[] = [];

let registrationOrder = 0;
let originalBodyOverflow: string | null = null;

const isolationSnapshots = new Map<HTMLElement, ElementIsolationSnapshot>();

let bodyObserver: MutationObserver | null = null;

function isDescendantOf(
  candidate: DialogStackEntry,
  ancestor: HTMLElement,
): boolean {
  let parent = candidate.parent;

  while (parent) {
    if (parent === ancestor) {
      return true;
    }

    const parentEntry = openDialogs.find((entry) => entry.element === parent);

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

function rememberIsolationState(element: HTMLElement): void {
  if (isolationSnapshots.has(element)) {
    return;
  }

  isolationSnapshots.set(element, {
    inertAttribute: element.hasAttribute('inert'),
    inertProperty:
      typeof element.inert === 'boolean' ? element.inert : undefined,
    hadOwnInertProperty: Object.prototype.hasOwnProperty.call(element, 'inert'),
    ownInertPropertyValue: Object.prototype.hasOwnProperty.call(
      element,
      'inert',
    )
      ? (element as HTMLElement & { inert?: unknown }).inert
      : undefined,
    ariaHidden: element.getAttribute('aria-hidden'),
  });
}

function setElementInert(element: HTMLElement, inert: boolean): void {
  if (inert) {
    element.setAttribute('inert', '');
  } else {
    element.removeAttribute('inert');
  }

  (element as HTMLElement & { inert: boolean }).inert = inert;
}

function restoreIsolationState(element: HTMLElement): void {
  const snapshot = isolationSnapshots.get(element);

  if (!snapshot) {
    return;
  }

  if (snapshot.inertAttribute) {
    element.setAttribute('inert', '');
  } else {
    element.removeAttribute('inert');
  }

  if (snapshot.inertProperty !== undefined) {
    (element as HTMLElement & { inert: boolean }).inert =
      snapshot.inertProperty;
  } else if (snapshot.hadOwnInertProperty) {
    Reflect.set(element, 'inert', snapshot.ownInertPropertyValue);
  } else if (Object.prototype.hasOwnProperty.call(element, 'inert')) {
    Reflect.deleteProperty(element, 'inert');
  }

  if (snapshot.ariaHidden === null) {
    element.removeAttribute('aria-hidden');
  } else {
    element.setAttribute('aria-hidden', snapshot.ariaHidden);
  }
}

function getActiveDialogOverlay(): HTMLElement | null {
  const topmostDialog = getTopmostDialog();

  return topmostDialog?.closest<HTMLElement>('.gt-dialog-overlay') ?? null;
}

function refreshModalIsolation(): void {
  if (openDialogs.length === 0) {
    return;
  }

  const activeDialog = getTopmostDialog();
  const activeOverlay = getActiveDialogOverlay();

  if (!activeDialog || !activeOverlay) {
    return;
  }

  for (const child of Array.from(document.body.children)) {
    if (!(child instanceof HTMLElement)) {
      continue;
    }

    if (NON_CONTENT_BODY_ELEMENTS.has(child.tagName)) {
      continue;
    }

    rememberIsolationState(child);

    if (
      child === activeOverlay ||
      isBodyChildOwnedByDialog(activeDialog, child)
    ) {
      restoreIsolationState(child);
      continue;
    }

    setElementInert(child, true);
    child.setAttribute('aria-hidden', 'true');
  }
}

function startModalIsolation(): void {
  refreshModalIsolation();

  if (bodyObserver || typeof MutationObserver === 'undefined') {
    return;
  }

  bodyObserver = new MutationObserver(() => {
    refreshModalIsolation();
  });

  bodyObserver.observe(document.body, {
    childList: true,
  });
}

function stopModalIsolation(): void {
  bodyObserver?.disconnect();
  bodyObserver = null;

  for (const element of isolationSnapshots.keys()) {
    restoreIsolationState(element);
  }

  isolationSnapshots.clear();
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

function unregisterDialog(dialog: HTMLElement): boolean {
  const index = openDialogs.findIndex((entry) => entry.element === dialog);

  if (index === -1) {
    return false;
  }

  const wasTopmost = isTopmostDialog(dialog);

  openDialogs.splice(index, 1);

  if (openDialogs.length === 0) {
    stopModalIsolation();

    document.body.style.overflow = originalBodyOverflow ?? '';
    originalBodyOverflow = null;
  } else {
    document.body.style.overflow = 'hidden';
    refreshModalIsolation();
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

function getFocusableElements(
  containers: readonly HTMLElement[],
): HTMLElement[] {
  const elements = new Set<HTMLElement>();

  for (const container of containers) {
    if (container.matches(FOCUSABLE_SELECTOR)) {
      elements.add(container);
    }

    for (const element of container.querySelectorAll<HTMLElement>(
      FOCUSABLE_SELECTOR,
    )) {
      elements.add(element);
    }
  }

  return Array.from(elements).filter(isElementVisible);
}

function getDialogFocusContainers(dialog: HTMLElement): HTMLElement[] {
  return [dialog, ...getOwnedPortalRoots(dialog)];
}

function dialogContainsTarget(dialog: HTMLElement, target: Node): boolean {
  return isWithinOverlayScope(dialog, target);
}

function focusInitialElement(dialog: HTMLElement): void {
  const containers = getDialogFocusContainers(dialog);

  for (const container of containers) {
    const explicitAutofocus =
      container.querySelector<HTMLElement>('[autofocus]');

    if (explicitAutofocus && isElementVisible(explicitAutofocus)) {
      explicitAutofocus.focus();
      return;
    }
  }

  const focusableElements = getFocusableElements(containers);

  (focusableElements[0] ?? dialog).focus();
}

function restoreFocusAfterClose(previousFocus: HTMLElement | null): void {
  if (!previousFocus?.isConnected) {
    return;
  }

  const topmostDialog = getTopmostDialog();

  if (topmostDialog && !dialogContainsTarget(topmostDialog, previousFocus)) {
    return;
  }

  if (previousFocus.closest('[inert], [aria-hidden="true"]')) {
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
  const overlayRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const layerRef = useRef<RegisteredOverlayLayer | null>(null);
  const unregisterParentPortalRef = useRef<(() => void) | null>(null);

  const parentScope = useContext(DialogOverlayScopeContext);
  const parentDialogRef = parentScope?.dialogRef ?? null;

  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  const registerPortalRoot = useCallback((root: HTMLElement) => {
    const owner = dialogRef.current;

    if (!owner) {
      return () => undefined;
    }

    const unregister = registerOwnedPortalRoot(owner, root);
    refreshModalIsolation();

    return () => {
      unregister();
      refreshModalIsolation();
    };
  }, []);

  const contains = useCallback((target: Node) => {
    const dialog = dialogRef.current;

    return Boolean(dialog && dialogContainsTarget(dialog, target));
  }, []);

  const getPortalRoots = useCallback(() => {
    const dialog = dialogRef.current;

    return dialog ? getOwnedPortalRoots(dialog) : [];
  }, []);

  const scope = useMemo<DialogOverlayScope>(
    () => ({
      dialogRef,
      registerPortalRoot,
      contains,
      getPortalRoots,
    }),
    [contains, getPortalRoots, registerPortalRoot],
  );

  useEffect(() => {
    if (!open) {
      return;
    }

    const dialog = dialogRef.current;
    const overlay = overlayRef.current;

    if (!dialog || !overlay) {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    registerDialog(dialog, parentDialogRef?.current ?? null);

    const layer = registerOverlayLayer({
      element: dialog,
      kind: 'dialog',
      owner: parentDialogRef?.current ?? null,
    });

    layerRef.current = layer;

    if (parentScope) {
      unregisterParentPortalRef.current =
        parentScope.registerPortalRoot(overlay);
    }

    if (isTopmostDialog(dialog)) {
      focusInitialElement(dialog);
    }

    startModalIsolation();

    function handleKeyDown(event: globalThis.KeyboardEvent): void {
      // A child component or consumer may already have claimed this event.
      // Do not let the containing Dialog process it again.
      if (event.defaultPrevented) {
        return;
      }

      const currentDialog = dialogRef.current;
      const currentLayer = layerRef.current;

      if (
        !currentDialog ||
        !currentLayer ||
        !isTopmostDialog(currentDialog) ||
        !isTopmostOverlayLayer(currentLayer.token)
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

      const elements = getFocusableElements(
        getDialogFocusContainers(currentDialog),
      );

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
      const focusIsInside =
        activeElement instanceof Node &&
        dialogContainsTarget(currentDialog, activeElement);

      if (event.shiftKey && (activeElement === first || !focusIsInside)) {
        event.preventDefault();
        last.focus();
        return;
      }

      if (!event.shiftKey && (activeElement === last || !focusIsInside)) {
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
        dialogContainsTarget(currentDialog, event.target)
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

      unregisterParentPortalRef.current?.();
      unregisterParentPortalRef.current = null;

      layerRef.current?.unregister();
      layerRef.current = null;

      const wasTopmost = unregisterDialog(dialog);

      if (wasTopmost) {
        restoreFocusAfterClose(previousFocusRef.current);
      }

      previousFocusRef.current = null;
    };
  }, [open, parentDialogRef, parentScope]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const classes = ['gt-dialog', className ?? ''].filter(Boolean).join(' ');

  return (
    <DialogOverlayScopeContext.Provider value={scope}>
      {createPortal(
        <div
          ref={overlayRef}
          className="gt-dialog-overlay"
          data-testid="gt-dialog-overlay"
          onMouseDown={(event) => {
            onMouseDown?.(event);

            if (event.defaultPrevented) {
              return;
            }

            const dialog = dialogRef.current;

            if (!dialog || !isTopmostDialog(dialog)) {
              return;
            }

            if (closeOnOverlayClick && event.target === event.currentTarget) {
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
            aria-describedby={description ? descriptionId : undefined}
            tabIndex={-1}
          >
            <header className="gt-dialog__header">
              <div className="gt-dialog__heading">
                <h2 id={titleId} className="gt-dialog__title">
                  {title}
                </h2>

                {description ? (
                  <p id={descriptionId} className="gt-dialog__description">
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

                    if (dialog && isTopmostDialog(dialog)) {
                      onOpenChangeRef.current(false);
                    }
                  }}
                >
                  <span aria-hidden="true">×</span>
                </button>
              ) : null}
            </header>

            <div className="gt-dialog__body">{children}</div>
          </div>
        </div>,
        document.body,
      )}
    </DialogOverlayScopeContext.Provider>
  );
}
