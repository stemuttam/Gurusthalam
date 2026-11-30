import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

export type TabsOrientation = 'horizontal' | 'vertical';
export type TabsActivationMode = 'automatic' | 'manual';

interface TabsContextValue {
  value: string;
  setValue: (value: string) => void;
  baseId: string;
  orientation: TabsOrientation;
  activationMode: TabsActivationMode;
}

interface TabsListContextValue {
  tabStopValue: string;
  setTabStopValue: (value: string) => void;
  focusedValue: string | null;
  setFocusedValue: (value: string | null) => void;
  focusedIndex: number | null;
  setFocusedIndex: (index: number | null) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);
const TabsListContext = createContext<TabsListContextValue | null>(null);

function useTabsContext(componentName: string): TabsContextValue {
  const context = useContext(TabsContext);

  if (!context) {
    throw new Error(`${componentName} must be used inside Tabs.`);
  }

  return context;
}

/**
 * Converts a tab value into a deterministic ID-safe suffix.
 *
 * Encoding Unicode code points avoids whitespace and punctuation in IDs,
 * while ensuring the same value produces the same tab/panel relationship.
 */
function createTabIdSuffix(value: string): string {
  if (value.length === 0) {
    return 'empty';
  }

  return Array.from(value, (character) => {
    const codePoint = character.codePointAt(0);

    return codePoint === undefined ? '0' : codePoint.toString(16);
  }).join('-');
}

export interface TabsProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'defaultValue' | 'onChange'
> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  orientation?: TabsOrientation;
  activationMode?: TabsActivationMode;
  children: ReactNode;
}

export function Tabs({
  value: controlledValue,
  defaultValue = '',
  onValueChange,
  orientation = 'horizontal',
  activationMode = 'automatic',
  children,
  className,
  ...props
}: TabsProps) {
  const baseId = useId();
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);

  const value = controlledValue ?? uncontrolledValue;

  function setValue(nextValue: string) {
    if (controlledValue === undefined) {
      setUncontrolledValue(nextValue);
    }

    onValueChange?.(nextValue);
  }

  const context: TabsContextValue = {
    value,
    setValue,
    baseId,
    orientation,
    activationMode,
  };

  const classes = ['gt-tabs', `gt-tabs--${orientation}`, className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <TabsContext.Provider value={context}>
      <div {...props} className={classes} data-orientation={orientation}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export interface TabsListProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  label?: string;
}

export function TabsList({
  children,
  label = 'Tabs',
  className,
  onKeyDown,
  onBlur,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...props
}: TabsListProps) {
  const { orientation, activationMode, setValue, value } =
    useTabsContext('TabsList');

  const listRef = useRef<HTMLDivElement>(null);

  // Every tablist owns its own roving tab stop and focus history.
  const [tabStopValue, setTabStopValue] = useState(value);
  const [focusedValue, setFocusedValue] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  /**
   * Reconcile the tab stop after child insertion, removal, selection changes,
   * or disabled-state changes.
   *
   * If a previously focused tab disappears or becomes disabled while focus
   * remains within the tab interaction, move focus to the nearest enabled
   * tab at the previous position, falling back to the last enabled tab.
   */
  useLayoutEffect(() => {
    const listElement = listRef.current;

    if (!listElement) {
      return;
    }

    const enabledTabs = Array.from(
      listElement.querySelectorAll<HTMLButtonElement>(
        '[role="tab"]:not(:disabled)',
      ),
    ).filter((tab) => tab.closest('[role="tablist"]') === listElement);

    const selectedTab = enabledTabs.find(
      (tab) => tab.getAttribute('aria-selected') === 'true',
    );

    const fallbackTab = selectedTab ?? enabledTabs[0];
    const nextTabStopValue = fallbackTab?.dataset.value ?? value;

    setTabStopValue((previousValue) =>
      previousValue === nextTabStopValue ? previousValue : nextTabStopValue,
    );

    if (focusedValue === null) {
      return;
    }

    const allOwnedTabs = Array.from(
      listElement.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ).filter((tab) => tab.closest('[role="tablist"]') === listElement);

    const previouslyFocusedTab = allOwnedTabs.find(
      (tab) => tab.dataset.value === focusedValue,
    );

    // Keep focus when the previously focused tab is still enabled.
    if (previouslyFocusedTab && !previouslyFocusedTab.disabled) {
      return;
    }

    const activeElement = document.activeElement;

    // Do not steal focus when the user deliberately moved to another element
    // inside or outside this list. Removed tabs commonly leave focus on body;
    // disabled tabs may remain activeElement, so both cases need recovery.
    const focusIsOnAnotherElementInsideList =
      listElement.contains(activeElement) &&
      activeElement !== previouslyFocusedTab;

    const focusWasDeliberatelyMovedOutsideList =
      !listElement.contains(activeElement) &&
      activeElement !== document.body &&
      activeElement !== document.documentElement;

    if (
      focusIsOnAnotherElementInsideList ||
      focusWasDeliberatelyMovedOutsideList
    ) {
      return;
    }

    if (enabledTabs.length === 0) {
      setFocusedValue(null);
      setFocusedIndex(null);
      return;
    }

    const fallbackIndex = Math.min(focusedIndex ?? 0, enabledTabs.length - 1);

    const nextFocusedTab = enabledTabs[fallbackIndex];

    if (!nextFocusedTab) {
      setFocusedValue(null);
      setFocusedIndex(null);
      return;
    }

    nextFocusedTab.focus();
    setFocusedValue(nextFocusedTab.dataset.value ?? null);
    setFocusedIndex(fallbackIndex);
  }, [children, focusedIndex, focusedValue, value]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event);

    if (event.defaultPrevented) {
      return;
    }

    // A nested tablist owns its own keyboard interaction.
    if (
      event.target instanceof Element &&
      event.target.closest('[role="tablist"]') !== event.currentTarget
    ) {
      return;
    }

    const keys =
      orientation === 'horizontal'
        ? ['ArrowLeft', 'ArrowRight']
        : ['ArrowUp', 'ArrowDown'];

    if (
      !keys.includes(event.key) &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return;
    }

    // Only include enabled tabs directly owned by this tablist.
    const tabs = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        '[role="tab"]:not(:disabled)',
      ),
    ).filter((tab) => tab.closest('[role="tablist"]') === event.currentTarget);

    if (tabs.length === 0) {
      return;
    }

    const currentIndex = tabs.indexOf(
      document.activeElement as HTMLButtonElement,
    );

    let nextIndex = currentIndex;

    if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex =
        currentIndex < 0
          ? tabs.length - 1
          : (currentIndex - 1 + tabs.length) % tabs.length;
    }

    const nextTab = tabs[nextIndex];

    if (!nextTab) {
      return;
    }

    event.preventDefault();
    nextTab.focus();

    if (activationMode === 'automatic') {
      const nextValue = nextTab.dataset.value;

      if (nextValue !== undefined) {
        setValue(nextValue);
      }
    }
  }

  function handleBlur(event: React.FocusEvent<HTMLDivElement>) {
    onBlur?.(event);

    if (event.defaultPrevented) {
      return;
    }

    // Preserve focus history for browser-driven focus loss caused by removal
    // or disabling. Clear it when focus deliberately moves to another element.
    if (
      event.relatedTarget instanceof Node &&
      !event.currentTarget.contains(event.relatedTarget)
    ) {
      setFocusedValue(null);
      setFocusedIndex(null);
    }
  }

  const listContext: TabsListContextValue = {
    tabStopValue,
    setTabStopValue,
    focusedValue,
    setFocusedValue,
    focusedIndex,
    setFocusedIndex,
  };

  const classes = ['gt-tabs__list', className ?? ''].filter(Boolean).join(' ');

  const resolvedAriaLabel = ariaLabel ?? (ariaLabelledBy ? undefined : label);

  return (
    <TabsListContext.Provider value={listContext}>
      <div
        {...props}
        ref={listRef}
        className={classes}
        role="tablist"
        aria-label={resolvedAriaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-orientation={orientation}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
      >
        {children}
      </div>
    </TabsListContext.Provider>
  );
}

export interface TabsTriggerProps extends Omit<
  HTMLAttributes<HTMLButtonElement>,
  'value'
> {
  value: string;
  children: ReactNode;
  disabled?: boolean;
}

export function TabsTrigger({
  value,
  children,
  disabled = false,
  className,
  onClick,
  onFocus,
  ...props
}: TabsTriggerProps) {
  const context = useTabsContext('TabsTrigger');
  const listContext = useContext(TabsListContext);

  const selected = context.value === value;
  const triggerId = `${context.baseId}-tab-${createTabIdSuffix(value)}`;
  const panelId = `${context.baseId}-panel-${createTabIdSuffix(value)}`;

  const isTabStop =
    !disabled && (selected || listContext?.tabStopValue === value);

  const classes = [
    'gt-tabs__trigger',
    selected ? 'gt-tabs__trigger--active' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      {...props}
      id={triggerId}
      type="button"
      role="tab"
      className={classes}
      data-value={value}
      aria-selected={selected}
      aria-controls={panelId}
      tabIndex={isTabStop ? 0 : -1}
      disabled={disabled}
      onFocus={(event) => {
        onFocus?.(event);

        if (event.defaultPrevented || !listContext) {
          return;
        }

        const listElement = event.currentTarget.closest('[role="tablist"]');

        if (!listElement) {
          return;
        }

        const enabledTabs = Array.from(
          listElement.querySelectorAll<HTMLButtonElement>(
            '[role="tab"]:not(:disabled)',
          ),
        ).filter((tab) => tab.closest('[role="tablist"]') === listElement);

        const index = enabledTabs.indexOf(event.currentTarget);

        listContext.setFocusedValue(value);
        listContext.setFocusedIndex(index >= 0 ? index : null);
      }}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented && !disabled) {
          context.setValue(value);
        }
      }}
    >
      {children}
    </button>
  );
}

export interface TabsContentProps extends HTMLAttributes<HTMLDivElement> {
  value: string;
  children: ReactNode;
  forceMount?: boolean;
}

export function TabsContent({
  value,
  children,
  forceMount = false,
  className,
  ...props
}: TabsContentProps) {
  const context = useTabsContext('TabsContent');
  const selected = context.value === value;
  const idSuffix = createTabIdSuffix(value);

  if (!selected && !forceMount) {
    return null;
  }

  const classes = ['gt-tabs__content', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <div
      {...props}
      id={`${context.baseId}-panel-${idSuffix}`}
      className={classes}
      role="tabpanel"
      aria-labelledby={`${context.baseId}-tab-${idSuffix}`}
      hidden={!selected}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
