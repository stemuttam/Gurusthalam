import {
  createContext,
  useCallback,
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
  mountedPanelValues: ReadonlySet<string>;
  tabIdsByValue: ReadonlyMap<string, readonly string[]>;
  registerPanel: (value: string, mounted: boolean) => void;
  registerTab: (value: string, id: string, mounted: boolean) => void;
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
  const [mountedPanelValues, setMountedPanelValues] = useState<Set<string>>(
    () => new Set(),
  );
  const [tabIdsByValue, setTabIdsByValue] = useState<Map<string, string[]>>(
    () => new Map(),
  );

  const value = controlledValue ?? uncontrolledValue;

  function setValue(nextValue: string) {
    if (controlledValue === undefined) {
      setUncontrolledValue(nextValue);
    }

    onValueChange?.(nextValue);
  }

  const registerPanel = useCallback((panelValue: string, mounted: boolean) => {
    setMountedPanelValues((previous) => {
      const alreadyMounted = previous.has(panelValue);

      if (alreadyMounted === mounted) {
        return previous;
      }

      const next = new Set(previous);

      if (mounted) {
        next.add(panelValue);
      } else {
        next.delete(panelValue);
      }

      return next;
    });
  }, []);

  const registerTab = useCallback(
    (tabValue: string, id: string, mounted: boolean) => {
      setTabIdsByValue((previous) => {
        const currentIds = previous.get(tabValue) ?? [];
        const alreadyRegistered = currentIds.includes(id);

        if (alreadyRegistered === mounted) {
          return previous;
        }

        const next = new Map(previous);

        if (mounted) {
          next.set(tabValue, [...currentIds, id]);
        } else {
          const remainingIds = currentIds.filter(
            (registeredId) => registeredId !== id,
          );

          if (remainingIds.length === 0) {
            next.delete(tabValue);
          } else {
            next.set(tabValue, remainingIds);
          }
        }

        return next;
      });
    },
    [],
  );

  const context: TabsContextValue = {
    value,
    setValue,
    baseId,
    orientation,
    activationMode,
    mountedPanelValues,
    tabIdsByValue,
    registerPanel,
    registerTab,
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

  const [tabStopValue, setTabStopValue] = useState(value);
  const [focusedValue, setFocusedValue] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);

  /**
   * Reconcile the roving tab stop and recover focus after a focused tab
   * is removed or disabled.
   *
   * A focused tab remains the tab stop during manual keyboard navigation.
   * Otherwise, the selected enabled tab is preferred.
   */
  useLayoutEffect(() => {
    const listElement = listRef.current;

    if (!listElement) {
      return;
    }

    const allOwnedTabs = Array.from(
      listElement.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    ).filter((tab) => tab.closest('[role="tablist"]') === listElement);

    const enabledTabs = allOwnedTabs.filter((tab) => !tab.disabled);

    const selectedTab = enabledTabs.find(
      (tab) => tab.getAttribute('aria-selected') === 'true',
    );

    const focusedTab = focusedValue
      ? allOwnedTabs.find((tab) => tab.dataset.value === focusedValue)
      : undefined;

    const activeElement = document.activeElement;

    const focusIsOnTrackedTab =
      focusedTab !== undefined && activeElement === focusedTab;

    const focusIsOnAnotherElementInsideList =
      listElement.contains(activeElement) && activeElement !== focusedTab;

    const focusWasDeliberatelyMovedOutsideList =
      !listElement.contains(activeElement) &&
      activeElement !== document.body &&
      activeElement !== document.documentElement;

    if (
      focusIsOnTrackedTab &&
      focusedTab !== undefined &&
      !focusedTab.disabled &&
      focusedValue !== null
    ) {
      const nextTabStopValue = focusedValue;

      setTabStopValue((previous) =>
        previous === nextTabStopValue ? previous : nextTabStopValue,
      );

      return;
    }

    if (
      focusIsOnAnotherElementInsideList ||
      focusWasDeliberatelyMovedOutsideList
    ) {
      return;
    }

    if (focusedValue !== null && enabledTabs.length === 0) {
      setFocusedValue(null);
      setFocusedIndex(null);
      return;
    }

    if (focusedValue !== null) {
      const previouslyFocusedTab = allOwnedTabs.find(
        (tab) => tab.dataset.value === focusedValue,
      );

      if (!previouslyFocusedTab || previouslyFocusedTab.disabled) {
        if (enabledTabs.length === 0) {
          setFocusedValue(null);
          setFocusedIndex(null);
          return;
        }

        const fallbackIndex = Math.min(
          focusedIndex ?? 0,
          enabledTabs.length - 1,
        );

        const nextFocusedTab = enabledTabs[fallbackIndex];

        if (nextFocusedTab) {
          nextFocusedTab.focus();
          setFocusedValue(nextFocusedTab.dataset.value ?? null);
          setFocusedIndex(fallbackIndex);
          setTabStopValue(nextFocusedTab.dataset.value ?? value);
          return;
        }
      }
    }

    const currentTabStop = enabledTabs.find(
      (tab) => tab.dataset.value === tabStopValue,
    );

    // When no tab currently owns focus, prefer the selected enabled tab.
    // This also restores the selected tab when it becomes enabled again.
    const nextTabStop = selectedTab ?? currentTabStop ?? enabledTabs[0];

    const nextTabStopValue = nextTabStop?.dataset.value ?? value;

    setTabStopValue((previous) =>
      previous === nextTabStopValue ? previous : nextTabStopValue,
    );
  }, [children, focusedIndex, focusedValue, tabStopValue, value]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event);

    if (event.defaultPrevented) {
      return;
    }

    // Nested tablists own their keyboard interaction.
    if (
      event.target instanceof Element &&
      event.target.closest('[role="tablist"]') !== event.currentTarget
    ) {
      return;
    }

    const navigationKeys =
      orientation === 'horizontal'
        ? ['ArrowLeft', 'ArrowRight']
        : ['ArrowUp', 'ArrowDown'];

    if (
      !navigationKeys.includes(event.key) &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return;
    }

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

    const nextValue = nextTab.dataset.value;

    if (nextValue !== undefined) {
      setTabStopValue(nextValue);

      if (activationMode === 'automatic') {
        setValue(nextValue);
      }
    }
  }

  function handleBlur(event: React.FocusEvent<HTMLDivElement>) {
    onBlur?.(event);

    if (event.defaultPrevented) {
      return;
    }

    if (
      event.relatedTarget instanceof Node &&
      !event.currentTarget.contains(event.relatedTarget)
    ) {
      setFocusedValue(null);
      setFocusedIndex(null);

      const enabledTabs = Array.from(
        event.currentTarget.querySelectorAll<HTMLButtonElement>(
          '[role="tab"]:not(:disabled)',
        ),
      ).filter(
        (tab) => tab.closest('[role="tablist"]') === event.currentTarget,
      );

      const selectedTab = enabledTabs.find(
        (tab) => tab.getAttribute('aria-selected') === 'true',
      );

      setTabStopValue(
        selectedTab?.dataset.value ?? enabledTabs[0]?.dataset.value ?? value,
      );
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
  const instanceId = useId();

  const selected = context.value === value;

  const triggerId = `${context.baseId}-tab-${createTabIdSuffix(value)}-${createTabIdSuffix(instanceId)}`;
  const panelId = `${context.baseId}-panel-${createTabIdSuffix(value)}`;

  const isTabStop =
    !disabled &&
    (listContext?.tabStopValue === value ||
      (listContext?.tabStopValue === undefined && selected));

  useLayoutEffect(() => {
    context.registerTab(value, triggerId, true);

    return () => {
      context.registerTab(value, triggerId, false);
    };
  }, [context.registerTab, triggerId, value]);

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
      aria-controls={
        context.mountedPanelValues.has(value) ? panelId : undefined
      }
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

        listContext.setTabStopValue(value);
        listContext.setFocusedValue(value);
        listContext.setFocusedIndex(index >= 0 ? index : null);
      }}
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented && !disabled) {
          listContext?.setTabStopValue(value);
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
  const panelId = `${context.baseId}-panel-${idSuffix}`;

  const labelledBy = context.tabIdsByValue.get(value)?.[0];

  useLayoutEffect(() => {
    const shouldMount = selected || forceMount;

    context.registerPanel(value, shouldMount);

    return () => {
      if (shouldMount) {
        context.registerPanel(value, false);
      }
    };
  }, [context.registerPanel, forceMount, selected, value]);

  if (!selected && !forceMount) {
    return null;
  }

  const classes = ['gt-tabs__content', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <div
      {...props}
      id={panelId}
      className={classes}
      role="tabpanel"
      aria-labelledby={labelledBy}
      hidden={!selected}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
