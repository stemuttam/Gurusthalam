import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

type MenuFocusPosition = 'first' | 'last';

interface DropdownMenuContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  menuId: string;
  triggerId: string;
  isSubmenu: boolean;
  focusItem: (position: MenuFocusPosition) => void;
  scheduleCloseAfterTab: () => void;
  cancelScheduledClose: () => void;
}

const DropdownMenuContext = createContext<DropdownMenuContextValue | null>(
  null,
);

function useDropdownMenuContext(componentName: string) {
  const context = useContext(DropdownMenuContext);

  if (!context) {
    throw new Error(`${componentName} must be used inside DropdownMenu.`);
  }

  return context;
}

const MENU_ITEM_SELECTOR =
  '[role="menuitem"]:not([aria-disabled="true"]):not([disabled])';

const TYPEAHEAD_RESET_MS = 500;

function getEnabledMenuItems(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR),
  ).filter((item) => item.closest('[role="menu"]') === container);
}

export interface DropdownMenuProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  defaultOpen?: boolean;
}

export function DropdownMenu({
  children,
  defaultOpen = false,
  className,
  ...props
}: DropdownMenuProps) {
  // Read the parent context before providing this menu's own context.
  // This allows nested instances to expose submenu-specific semantics.
  const parentContext = useContext(DropdownMenuContext);
  const isSubmenu = parentContext !== null;

  const id = useId();
  const [open, setOpen] = useState(defaultOpen);
  const rootRef = useRef<HTMLDivElement>(null);
  const pendingFocusRef = useRef<MenuFocusPosition | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const menuId = `${id}-menu`;
  const triggerId = `${id}-trigger`;

  function cancelScheduledClose() {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function scheduleCloseAfterTab() {
    cancelScheduledClose();

    // Preserve the browser's native Tab/Shift+Tab focus movement before
    // removing the currently focused menu item from the document.
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setOpen(false);
    }, 0);
  }

  function focusItem(position: MenuFocusPosition) {
    pendingFocusRef.current = position;
  }

  useLayoutEffect(() => {
    if (!open) {
      pendingFocusRef.current = null;
      return;
    }

    const position = pendingFocusRef.current;

    if (!position) {
      return;
    }

    // Resolve this menu by its own ID. Nested menus must not be mistaken
    // for items owned by this menu.
    const menu = document.getElementById(menuId);
    const ownedMenu = menu && rootRef.current?.contains(menu) ? menu : null;

    const items = ownedMenu ? getEnabledMenuItems(ownedMenu) : [];
    const target = position === 'first' ? items[0] : items[items.length - 1];

    pendingFocusRef.current = null;
    target?.focus();
  }, [menuId, open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        cancelScheduledClose();
        pendingFocusRef.current = null;
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      cancelScheduledClose();
    };
  }, []);

  const context: DropdownMenuContextValue = {
    open,
    setOpen,
    menuId,
    triggerId,
    isSubmenu,
    focusItem,
    scheduleCloseAfterTab,
    cancelScheduledClose,
  };

  return (
    <DropdownMenuContext.Provider value={context}>
      <div
        {...props}
        ref={rootRef}
        className={['gt-dropdown', className ?? ''].filter(Boolean).join(' ')}
      >
        {children}
      </div>
    </DropdownMenuContext.Provider>
  );
}

export interface DropdownMenuTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export function DropdownMenuTrigger({
  children,
  className,
  onClick,
  onKeyDown,
  ...props
}: DropdownMenuTriggerProps) {
  const context = useDropdownMenuContext('DropdownMenuTrigger');

  return (
    <button
      {...props}
      id={context.triggerId}
      type="button"
      role={context.isSubmenu ? 'menuitem' : undefined}
      tabIndex={context.isSubmenu ? -1 : undefined}
      className={['gt-dropdown__trigger', className ?? '']
        .filter(Boolean)
        .join(' ')}
      aria-haspopup="menu"
      aria-expanded={context.open}
      aria-controls={context.open ? context.menuId : undefined}
      onClick={(event) => {
        onClick?.(event);

        if (event.defaultPrevented) {
          return;
        }

        const nextOpen = !context.open;

        context.cancelScheduledClose();
        context.setOpen(nextOpen);

        if (nextOpen) {
          context.focusItem('first');
        }
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);

        if (event.defaultPrevented) {
          return;
        }

        if (context.isSubmenu) {
          // ArrowUp and ArrowDown belong to the parent menu's navigation.
          // Allow them to bubble so the parent menu can move focus between
          // its own enabled menu items.
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            return;
          }

          // ArrowRight opens a nested submenu.
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            event.stopPropagation();
            context.cancelScheduledClose();
            context.setOpen(true);
            context.focusItem('first');
          }

          return;
        }

        // Top-level menu trigger keyboard behavior.
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          event.stopPropagation();
          context.cancelScheduledClose();
          context.setOpen(true);
          context.focusItem('first');
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          event.stopPropagation();
          context.cancelScheduledClose();
          context.setOpen(true);
          context.focusItem('last');
        }
      }}
    >
      {children}
    </button>
  );
}

export interface DropdownMenuContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  align?: 'start' | 'end';
}

export function DropdownMenuContent({
  children,
  align = 'start',
  className,
  onKeyDown,
  ...props
}: DropdownMenuContentProps) {
  const context = useDropdownMenuContext('DropdownMenuContent');
  const typeaheadBufferRef = useRef<string>('');
  const lastTypeaheadTimeRef = useRef(0);

  if (!context.open) {
    return null;
  }

  function closeThisMenuAndRestoreFocus() {
    context.cancelScheduledClose();
    context.setOpen(false);
    document.getElementById(context.triggerId)?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event);

    if (event.defaultPrevented) {
      return;
    }

    // A nested menu owns its keyboard interaction. Without this boundary,
    // bubbled keys could also move focus in or dismiss an ancestor menu.
    event.stopPropagation();

    const items = getEnabledMenuItems(event.currentTarget);
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);

    if (event.key === 'Escape') {
      event.preventDefault();
      closeThisMenuAndRestoreFocus();
      return;
    }

    if (event.key === 'ArrowLeft' && context.isSubmenu) {
      event.preventDefault();
      closeThisMenuAndRestoreFocus();
      return;
    }

    if (event.key === 'Tab') {
      // Do not prevent the native browser focus movement.
      context.scheduleCloseAfterTab();
      return;
    }

    if (items.length === 0) {
      return;
    }

    let nextIndex = currentIndex;

    if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    } else if (event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1 + items.length) % items.length;
    } else if (event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + items.length) % items.length;
    } else {
      const isPrintableCharacter =
        event.key.length === 1 &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.key !== ' ';

      if (!isPrintableCharacter) {
        return;
      }

      const now = Date.now();
      const previousBuffer = typeaheadBufferRef.current;
      const isWithinTypeaheadWindow =
        now - lastTypeaheadTimeRef.current <= TYPEAHEAD_RESET_MS;

      const nextBuffer = isWithinTypeaheadWindow
        ? `${previousBuffer}${event.key.toLocaleLowerCase()}`
        : event.key.toLocaleLowerCase();

      const firstCharacter = nextBuffer.charAt(0);
      const repeatedCharacter =
        nextBuffer.length > 1 &&
        [...nextBuffer].every((character) => character === firstCharacter);

      typeaheadBufferRef.current = repeatedCharacter
        ? firstCharacter
        : nextBuffer;
      lastTypeaheadTimeRef.current = now;

      const searchText = typeaheadBufferRef.current;
      const startIndex = currentIndex < 0 ? 0 : currentIndex + 1;

      const matchingItem = [
        ...items.slice(startIndex),
        ...items.slice(0, startIndex),
      ].find((item) =>
        (item.textContent ?? '')
          .trim()
          .toLocaleLowerCase()
          .startsWith(searchText),
      );

      if (!matchingItem) {
        return;
      }

      event.preventDefault();
      matchingItem.focus();
      return;
    }

    event.preventDefault();
    items[nextIndex]?.focus();
  }

  return (
    <div
      {...props}
      id={context.menuId}
      className={[
        'gt-dropdown__content',
        `gt-dropdown__content--${align}`,
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      role="menu"
      aria-labelledby={context.triggerId}
      onKeyDown={handleKeyDown}
    >
      {children}
    </div>
  );
}

export interface DropdownMenuItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  onSelect?: () => void;
}

export function DropdownMenuItem({
  children,
  onSelect,
  disabled = false,
  className,
  onClick,
  ...props
}: DropdownMenuItemProps) {
  const context = useDropdownMenuContext('DropdownMenuItem');

  return (
    <button
      {...props}
      type="button"
      role="menuitem"
      tabIndex={-1}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      className={['gt-dropdown__item', className ?? '']
        .filter(Boolean)
        .join(' ')}
      onClick={(event) => {
        onClick?.(event);

        if (event.defaultPrevented || disabled) {
          return;
        }

        onSelect?.();
        context.cancelScheduledClose();
        context.setOpen(false);
        document.getElementById(context.triggerId)?.focus();
      }}
    >
      {children}
    </button>
  );
}

export type DropdownMenuSeparatorProps = HTMLAttributes<HTMLDivElement>;

export function DropdownMenuSeparator({
  className,
  ...props
}: DropdownMenuSeparatorProps) {
  return (
    <div
      {...props}
      role="separator"
      className={['gt-dropdown__separator', className ?? '']
        .filter(Boolean)
        .join(' ')}
    />
  );
}
