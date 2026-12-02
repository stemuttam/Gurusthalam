import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

import {
  useDialogOverlayScope,
  isTopmostOverlayLayer,
  registerOverlayLayer,
  type RegisteredOverlayLayer,
} from './overlay-layer.js';

interface CommandMenuContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  query: string;
  setQuery: (query: string) => void;
  activeItemId: string | null;
  setActiveItemId: (id: string | null) => void;
  inputId: string;
  listId: string;
  rootRef: RefObject<HTMLDivElement | null>;
  layerRef: RefObject<RegisteredOverlayLayer | null>;
  portalContainer: HTMLDivElement | null;
  matchingCount: number;
  registerItem: (id: string, matches: boolean) => void;
  unregisterItem: (id: string) => void;
  registerNestedRoot: (root: HTMLDivElement) => void;
  unregisterNestedRoot: (root: HTMLDivElement) => void;
  selectItem: () => void;
}

const CommandMenuContext = createContext<CommandMenuContextValue | null>(null);

const COMMAND_ITEM_SELECTOR = '[data-command-item="true"]:not(:disabled)';

function useCommandMenuContext(componentName: string) {
  const context = useContext(CommandMenuContext);

  if (!context) {
    throw new Error(`${componentName} must be used inside CommandMenu.`);
  }

  return context;
}

function getEnabledCommandItems(
  root: HTMLDivElement | null,
  listId: string,
): HTMLButtonElement[] {
  if (!root) {
    return [];
  }

  const listbox = document.getElementById(listId);

  if (
    !(listbox instanceof HTMLDivElement) ||
    !root.contains(listbox) ||
    listbox.getAttribute('role') !== 'listbox'
  ) {
    return [];
  }

  return Array.from(
    listbox.querySelectorAll<HTMLButtonElement>(COMMAND_ITEM_SELECTOR),
  ).filter((item) => item.closest('[role="listbox"]') === listbox);
}

export interface CommandMenuProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: () => void;
}

export function CommandMenu({
  children,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  className,
  ...props
}: CommandMenuProps) {
  const id = useId();
  const parentContext = useContext(CommandMenuContext);
  const dialogScope = useDialogOverlayScope();

  const rootRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<RegisteredOverlayLayer | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const restoreFocusOnCloseRef = useRef(true);
  const nestedRootsRef = useRef(new Set<HTMLDivElement>());
  const unregisterDialogPortalRef = useRef<(() => void) | null>(null);

  const [portalContainer, setPortalContainer] = useState<HTMLDivElement | null>(
    null,
  );
  const [nestedPortalTarget, setNestedPortalTarget] =
    useState<HTMLElement | null>(null);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const [query, setQuery] = useState('');
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [matchingItems, setMatchingItems] = useState<Map<string, boolean>>(
    () => new Map(),
  );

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

  const setRootElement = useCallback((element: HTMLDivElement | null) => {
    rootRef.current = element;
    setPortalContainer(element);
  }, []);

  const registerNestedRoot = useCallback(
    (root: HTMLDivElement) => {
      nestedRootsRef.current.add(root);
      parentContext?.registerNestedRoot(root);
    },
    [parentContext?.registerNestedRoot],
  );

  const unregisterNestedRoot = useCallback(
    (root: HTMLDivElement) => {
      nestedRootsRef.current.delete(root);
      parentContext?.unregisterNestedRoot(root);
    },
    [parentContext?.unregisterNestedRoot],
  );

  const registerItem = useCallback((itemId: string, matches: boolean) => {
    setMatchingItems((current) => {
      if (current.get(itemId) === matches) {
        return current;
      }

      const next = new Map(current);
      next.set(itemId, matches);
      return next;
    });
  }, []);

  const unregisterItem = useCallback((itemId: string) => {
    setMatchingItems((current) => {
      if (!current.has(itemId)) {
        return current;
      }

      const next = new Map(current);
      next.delete(itemId);
      return next;
    });

    setActiveItemId((current) => (current === itemId ? null : current));
  }, []);

  const selectItem = useCallback(() => {
    onSelect?.();
    setOpen(false);
  }, [onSelect, setOpen]);

  const inputId = `${id}-input`;
  const listId = `${id}-list`;

  /*
   * Nested CommandMenus portal to body so their listboxes are not nested
   * inside an ancestor listbox.
   */
  useEffect(() => {
    if (!parentContext || !open) {
      setNestedPortalTarget(null);
      return;
    }

    setNestedPortalTarget(document.body);
  }, [open, parentContext?.registerNestedRoot]);

  /*
   * Propagate nested-root registration through all CommandMenu ancestors.
   * This prevents an ancestor menu from treating a nested menu interaction
   * as an outside pointer interaction.
   */
  useEffect(() => {
    const root = rootRef.current;

    if (!root || !parentContext) {
      return;
    }

    parentContext.registerNestedRoot(root);

    return () => {
      parentContext.unregisterNestedRoot(root);
    };
  }, [
    parentContext?.registerNestedRoot,
    parentContext?.unregisterNestedRoot,
    nestedPortalTarget,
    portalContainer,
  ]);

  /*
   * Register the menu portal with the nearest Dialog. This makes the portal
   * part of the Dialog's focus and accessibility scope.
   */
  useEffect(() => {
    const root = rootRef.current;
    const owner = dialogScope?.dialogRef.current;

    if (!open || !root || !owner || !dialogScope) {
      return;
    }

    const unregister = dialogScope.registerPortalRoot(root);
    unregisterDialogPortalRef.current = unregister;

    return () => {
      unregister();

      if (unregisterDialogPortalRef.current === unregister) {
        unregisterDialogPortalRef.current = null;
      }
    };
  }, [open, portalContainer, dialogScope]);

  /*
   * Register the open menu as a shared overlay layer. Its owner is the
   * nearest Dialog, if one exists.
   */
  useEffect(() => {
    const root = rootRef.current;

    if (!open || !root) {
      return;
    }

    const registration = registerOverlayLayer({
      element: root,
      kind: 'command-menu',
      owner: dialogScope?.dialogRef.current ?? null,
    });

    layerRef.current = registration;

    return () => {
      registration.unregister();

      if (layerRef.current === registration) {
        layerRef.current = null;
      }
    };
  }, [open, portalContainer, dialogScope]);

  /*
   * Focus management starts after the root has mounted. On close, focus
   * returns to the element that was active immediately before opening,
   * unless an outside pointer interaction should receive focus instead.
   */
  useEffect(() => {
    if (!open || !rootRef.current) {
      return;
    }

    restoreFocusOnCloseRef.current = true;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const input = rootRef.current.querySelector<HTMLInputElement>(
      '[data-command-input="true"]',
    );

    input?.focus();

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;

      if (!(target instanceof Node)) {
        return;
      }

      const root = rootRef.current;
      const insideOwnRoot = Boolean(root?.contains(target));

      const insideNestedRoot = Array.from(nestedRootsRef.current).some(
        (nestedRoot) => nestedRoot.contains(target),
      );

      if (!insideOwnRoot && !insideNestedRoot) {
        restoreFocusOnCloseRef.current = false;
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);

      const previousFocus = previousFocusRef.current;

      if (restoreFocusOnCloseRef.current && previousFocus?.isConnected) {
        previousFocus.focus();
      }

      previousFocusRef.current = null;
    };
  }, [open, setOpen, nestedPortalTarget]);

  const context: CommandMenuContextValue = {
    open,
    setOpen,
    query,
    setQuery,
    activeItemId,
    setActiveItemId,
    inputId,
    listId,
    rootRef,
    layerRef,
    portalContainer,
    matchingCount: Array.from(matchingItems.values()).filter(Boolean).length,
    registerItem,
    unregisterItem,
    registerNestedRoot,
    unregisterNestedRoot,
    selectItem,
  };

  if (!open) {
    return null;
  }

  const menu = (
    <CommandMenuContext.Provider value={context}>
      <div
        {...props}
        ref={setRootElement}
        className={['gt-command-menu', className ?? '']
          .filter(Boolean)
          .join(' ')}
        data-command-menu="true"
      >
        {children}
      </div>
    </CommandMenuContext.Provider>
  );

  if (parentContext) {
    if (!nestedPortalTarget) {
      return null;
    }

    return createPortal(menu, nestedPortalTarget);
  }

  return menu;
}

export interface CommandMenuInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange'
> {
  onValueChange?: (value: string) => void;
}

export function CommandMenuInput({
  className,
  onValueChange,
  onKeyDown,
  placeholder = 'Type a command or search...',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...props
}: CommandMenuInputProps) {
  const context = useCommandMenuContext('CommandMenuInput');

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event);

    if (event.defaultPrevented) {
      return;
    }

    const items = getEnabledCommandItems(
      context.rootRef.current,
      context.listId,
    );

    if (
      event.key === 'ArrowDown' ||
      event.key === 'ArrowUp' ||
      event.key === 'Home' ||
      event.key === 'End'
    ) {
      if (items.length === 0) {
        return;
      }

      event.preventDefault();

      const currentIndex = items.findIndex(
        (item) => item.id === context.activeItemId,
      );

      let nextIndex: number;

      switch (event.key) {
        case 'Home':
          nextIndex = 0;
          break;

        case 'End':
          nextIndex = items.length - 1;
          break;

        case 'ArrowDown':
          nextIndex = (currentIndex + 1) % items.length;
          break;

        case 'ArrowUp':
          nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
          break;

        default:
          return;
      }

      const nextItem = items[nextIndex];

      if (nextItem) {
        context.setActiveItemId(nextItem.id);
      }

      return;
    }

    if (event.key === 'Enter') {
      const activeItem = items.find((item) => item.id === context.activeItemId);

      if (activeItem) {
        event.preventDefault();
        activeItem.click();
      }

      return;
    }

    if (event.key === 'Escape') {
      const layer = context.layerRef.current;

      if (layer && !isTopmostOverlayLayer(layer.token)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      context.setOpen(false);
    }
  }

  useEffect(() => {
    if (!context.activeItemId) {
      return;
    }

    const activeItem = document.getElementById(context.activeItemId);

    if (activeItem instanceof HTMLElement) {
      activeItem.scrollIntoView?.({ block: 'nearest' });
    }
  }, [context.activeItemId]);

  return (
    <div className="gt-command-menu__input-wrapper">
      <span className="gt-command-menu__search-icon" aria-hidden="true">
        ⌕
      </span>

      <input
        {...props}
        id={context.inputId}
        data-command-input="true"
        className={['gt-command-menu__input', className ?? '']
          .filter(Boolean)
          .join(' ')}
        type="text"
        role="combobox"
        aria-label={
          ariaLabel ?? (ariaLabelledBy ? undefined : 'Search commands')
        }
        aria-labelledby={ariaLabelledBy}
        aria-autocomplete="list"
        aria-expanded="true"
        aria-controls={context.listId}
        aria-activedescendant={context.activeItemId ?? undefined}
        placeholder={placeholder}
        value={context.query}
        onChange={(event) => {
          const nextValue = event.currentTarget.value;

          context.setQuery(nextValue);
          context.setActiveItemId(null);
          onValueChange?.(nextValue);
        }}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}

export interface CommandMenuListProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function CommandMenuList({
  children,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...props
}: CommandMenuListProps) {
  const context = useCommandMenuContext('CommandMenuList');

  return (
    <div
      {...props}
      id={context.listId}
      role="listbox"
      aria-label={ariaLabelledBy ? undefined : (ariaLabel ?? 'Commands')}
      aria-labelledby={ariaLabelledBy}
      className={['gt-command-menu__list', className ?? '']
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}

export interface CommandMenuGroupProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  heading?: string;
}

export function CommandMenuGroup({
  children,
  heading,
  className,
  ...props
}: CommandMenuGroupProps) {
  const headingId = useId();

  return (
    <div
      {...props}
      role="group"
      aria-labelledby={heading ? headingId : undefined}
      className={['gt-command-menu__group', className ?? '']
        .filter(Boolean)
        .join(' ')}
    >
      {heading ? (
        <div id={headingId} className="gt-command-menu__group-heading">
          {heading}
        </div>
      ) : null}

      {children}
    </div>
  );
}

export interface CommandMenuItemProps extends Omit<
  HTMLAttributes<HTMLButtonElement>,
  'onSelect'
> {
  children: ReactNode;
  value: string;
  disabled?: boolean;
  onSelect?: () => void;
}

export function CommandMenuItem({
  children,
  value,
  disabled = false,
  onSelect,
  className,
  onClick,
  onMouseMove,
  ...props
}: CommandMenuItemProps) {
  const context = useCommandMenuContext('CommandMenuItem');
  const id = useId();

  const normalizedQuery = context.query.trim().toLocaleLowerCase();
  const matches =
    normalizedQuery.length === 0 ||
    value.toLocaleLowerCase().includes(normalizedQuery);

  useEffect(() => {
    context.registerItem(id, matches);

    return () => {
      context.unregisterItem(id);
    };
  }, [context.registerItem, context.unregisterItem, id, matches]);

  useEffect(() => {
    if ((!matches || disabled) && context.activeItemId === id) {
      context.setActiveItemId(null);
    }
  }, [context.activeItemId, context.setActiveItemId, disabled, id, matches]);

  if (!matches) {
    return null;
  }

  return (
    <button
      {...props}
      id={id}
      type="button"
      role="option"
      tabIndex={-1}
      aria-selected={context.activeItemId === id && !disabled}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      data-command-item="true"
      className={[
        'gt-command-menu__item',
        context.activeItemId === id && !disabled
          ? 'gt-command-menu__item--active'
          : '',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      onMouseMove={(event) => {
        onMouseMove?.(event);

        if (!event.defaultPrevented && !disabled) {
          context.setActiveItemId(id);
        }
      }}
      onClick={(event) => {
        onClick?.(event);

        if (event.defaultPrevented || disabled) {
          return;
        }

        onSelect?.();
        context.selectItem();
      }}
    >
      {children}
    </button>
  );
}

export type CommandMenuSeparatorProps = HTMLAttributes<HTMLDivElement>;

export function CommandMenuSeparator({
  className,
  ...props
}: CommandMenuSeparatorProps) {
  return (
    <div
      {...props}
      role="presentation"
      aria-hidden="true"
      className={['gt-command-menu__separator', className ?? '']
        .filter(Boolean)
        .join(' ')}
    />
  );
}

export interface CommandMenuEmptyProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
}

export function CommandMenuEmpty({
  children = 'No commands found.',
  className,
  ...props
}: CommandMenuEmptyProps) {
  const context = useCommandMenuContext('CommandMenuEmpty');

  if (
    !context.query.trim() ||
    context.matchingCount > 0 ||
    !context.portalContainer
  ) {
    return null;
  }

  return createPortal(
    <div
      {...props}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={['gt-command-menu__empty', className ?? '']
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>,
    context.portalContainer,
  );
}
