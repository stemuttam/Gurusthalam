import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';

import {
  useDialogOverlayScope,
  isTopmostOverlayLayer,
  registerOverlayLayer,
  type RegisteredOverlayLayer,
} from './overlay-layer.js';

export type PopoverSide = 'top' | 'right' | 'bottom' | 'left';

export type PopoverAlign = 'start' | 'center' | 'end';

interface PopoverContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  contentId: string;
  triggerId: string;
  rootRef: RefObject<HTMLDivElement | null>;
}

const PopoverContext = createContext<PopoverContextValue | null>(null);

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function isAvailableFocusableElement(element: HTMLElement): boolean {
  return (
    !element.hasAttribute('hidden') &&
    element.getAttribute('aria-hidden') !== 'true' &&
    !element.closest('[hidden], [inert], [aria-hidden="true"]')
  );
}

function focusInitialPopoverElement(root: HTMLElement): void {
  const content = root.querySelector<HTMLElement>('[role="dialog"]');

  if (!content) {
    return;
  }

  const firstFocusable = Array.from(
    content.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).find(isAvailableFocusableElement);

  (firstFocusable ?? content).focus();
}

function usePopoverContext(componentName: string): PopoverContextValue {
  const context = useContext(PopoverContext);

  if (!context) {
    throw new Error(`${componentName} must be used inside Popover.`);
  }

  return context;
}

export interface PopoverProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function Popover({
  children,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  className,
  ...props
}: PopoverProps) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocusOnCloseRef = useRef(true);
  const layerRef = useRef<RegisteredOverlayLayer | null>(null);

  const dialogScope = useDialogOverlayScope();

  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const openRef = useRef(open);
  const isControlledRef = useRef(isControlled);
  const onOpenChangeRef = useRef(onOpenChange);

  openRef.current = open;
  isControlledRef.current = isControlled;
  onOpenChangeRef.current = onOpenChange;

  const setOpen = useCallback((nextOpen: boolean) => {
    if (nextOpen === openRef.current) {
      return;
    }

    if (!isControlledRef.current) {
      setUncontrolledOpen(nextOpen);
    }

    onOpenChangeRef.current?.(nextOpen);
  }, []);

  const contentId = `${id}-content`;
  const triggerId = `${id}-trigger`;

  /*
   * Register an open Popover in the shared overlay stack. This replaces the
   * component-local stack so Dialog, Popover, and CommandMenu agree on which
   * layer owns Escape.
   */
  useEffect(() => {
    if (!open) {
      return;
    }

    const root = rootRef.current;

    if (!root) {
      return;
    }

    const registration = registerOverlayLayer({
      element: root,
      kind: 'popover',
      owner: dialogScope?.dialogRef.current ?? null,
    });

    layerRef.current = registration;

    return () => {
      registration.unregister();

      if (layerRef.current === registration) {
        layerRef.current = null;
      }
    };
  }, [open, dialogScope]);

  useEffect(() => {
    if (!open) {
      return;
    }

    restoreFocusOnCloseRef.current = true;

    const root = rootRef.current;

    returnFocusRef.current =
      root?.querySelector<HTMLButtonElement>('[data-popover-trigger="true"]') ??
      null;

    if (root) {
      focusInitialPopoverElement(root);
    }

    function handlePointerDown(event: PointerEvent) {
      const currentRoot = rootRef.current;

      if (
        currentRoot &&
        event.target instanceof Node &&
        !currentRoot.contains(event.target)
      ) {
        restoreFocusOnCloseRef.current = false;
        setOpen(false);
      }
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      // Respect an Escape event already handled by a child or consumer.
      if (event.defaultPrevented) {
        return;
      }

      if (event.key !== 'Escape') {
        return;
      }

      const currentRoot = rootRef.current;
      const layer = layerRef.current;

      if (!currentRoot || !layer || !isTopmostOverlayLayer(layer.token)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);

      const returnFocus = returnFocusRef.current;

      if (
        restoreFocusOnCloseRef.current &&
        returnFocus?.isConnected &&
        !returnFocus.disabled
      ) {
        returnFocus.focus();
      }

      returnFocusRef.current = null;
    };
  }, [open, setOpen]);

  const context: PopoverContextValue = {
    open,
    setOpen,
    contentId,
    triggerId,
    rootRef,
  };

  return (
    <PopoverContext.Provider value={context}>
      <div
        {...props}
        ref={rootRef}
        className={['gt-popover', className ?? ''].filter(Boolean).join(' ')}
      >
        {children}
      </div>
    </PopoverContext.Provider>
  );
}

export interface PopoverTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export function PopoverTrigger({
  children,
  className,
  disabled = false,
  onClick,
  onKeyDown,
  ...props
}: PopoverTriggerProps) {
  const context = usePopoverContext('PopoverTrigger');

  return (
    <button
      {...props}
      id={context.triggerId}
      type="button"
      data-popover-trigger="true"
      className={['gt-popover__trigger', className ?? '']
        .filter(Boolean)
        .join(' ')}
      aria-haspopup="dialog"
      aria-expanded={context.open}
      aria-controls={context.contentId}
      disabled={disabled}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);

        if (event.defaultPrevented || disabled) {
          return;
        }

        context.setOpen(!context.open);
      }}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(event);

        if (event.defaultPrevented || disabled) {
          return;
        }

        if (event.key === 'ArrowDown' && !context.open) {
          event.preventDefault();
          context.setOpen(true);
        }
      }}
    >
      {children}
    </button>
  );
}

export interface PopoverContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  side?: PopoverSide;
  align?: PopoverAlign;
  sideOffset?: number;
}

export function PopoverContent({
  children,
  side = 'bottom',
  align = 'center',
  sideOffset = 8,
  className,
  style,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...props
}: PopoverContentProps) {
  const context = usePopoverContext('PopoverContent');

  if (!context.open) {
    return null;
  }

  /*
   * The trigger remains the default accessible name for backwards
   * compatibility. Consumers may provide aria-label or aria-labelledby
   * when the dialog needs a distinct name.
   */
  const resolvedAriaLabelledBy =
    ariaLabelledBy ?? (ariaLabel ? undefined : context.triggerId);

  return (
    <div
      {...props}
      id={context.contentId}
      role="dialog"
      aria-label={ariaLabel}
      aria-labelledby={resolvedAriaLabelledBy}
      tabIndex={-1}
      data-side={side}
      data-align={align}
      className={['gt-popover__content', className ?? '']
        .filter(Boolean)
        .join(' ')}
      style={
        {
          ...style,
          '--gt-popover-side-offset': `${sideOffset}px`,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
