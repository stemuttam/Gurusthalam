const ID_REFERENCE_ATTRIBUTES = [
  'aria-activedescendant',
  'aria-controls',
  'aria-describedby',
  'aria-details',
  'aria-errormessage',
  'aria-flowto',
  'aria-labelledby',
  'aria-owns',
] as const;

const BOOLEAN_ARIA_ATTRIBUTES = [
  'aria-busy',
  'aria-disabled',
  'aria-expanded',
  'aria-hidden',
  'aria-modal',
  'aria-multiline',
  'aria-multiselectable',
  'aria-readonly',
  'aria-required',
] as const;

const INTERACTIVE_SELECTOR = [
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'a[href]',
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="link"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="option"]',
  '[role="combobox"]',
  '[role="listbox"]',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="textbox"]',
  '[role="searchbox"]',
  '[role="treeitem"]',
  '[role="progressbar"]',
].join(',');

const NAMED_SEMANTIC_SELECTOR = [
  'img:not([aria-hidden="true"])',
  '[role="img"]:not([aria-hidden="true"])',
  '[role="dialog"]:not([aria-hidden="true"])',
  '[role="alertdialog"]:not([aria-hidden="true"])',
].join(',');

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  '[contenteditable="true"]',
  '[tabindex]',
].join(',');

const VALID_BOOLEAN_ARIA_VALUES = new Set(['true', 'false']);

const VALID_INVALID_ARIA_VALUES = new Set([
  'true',
  'false',
  'grammar',
  'spelling',
]);

const VALID_PRESSED_ARIA_VALUES = new Set(['true', 'false', 'mixed']);

const VALID_CHECKED_ARIA_VALUES = new Set(['true', 'false', 'mixed']);

export interface AccessibilityViolation {
  rule: string;
  message: string;
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function getElements(root: ParentNode, selector: string): Element[] {
  return Array.from(root.querySelectorAll(selector));
}

function getElementTextAlternative(element: Element): string {
  const clone = element.cloneNode(true);

  if (!(clone instanceof Element)) {
    return '';
  }

  clone
    .querySelectorAll('[aria-hidden="true"], [hidden]')
    .forEach((hiddenElement) => hiddenElement.remove());

  return normalizeText(clone.textContent);
}

function getReferencedAccessibleName(
  element: Element,
  document: Document,
): string {
  const labelledBy = element.getAttribute('aria-labelledby');

  if (labelledBy !== null) {
    return normalizeText(
      labelledBy
        .trim()
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' '),
    );
  }

  const ariaLabel = element.getAttribute('aria-label');

  if (ariaLabel !== null) {
    return normalizeText(ariaLabel);
  }

  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLButtonElement
  ) {
    const labels = element.labels;

    if (labels && labels.length > 0) {
      return normalizeText(
        Array.from(labels)
          .map((label) => getElementTextAlternative(label))
          .join(' '),
      );
    }
  }

  if (element instanceof HTMLImageElement) {
    return normalizeText(element.getAttribute('alt'));
  }

  if (
    element instanceof HTMLInputElement &&
    ['button', 'submit', 'reset', 'image'].includes(element.type)
  ) {
    return normalizeText(
      element.type === 'image' ? element.getAttribute('alt') : element.value,
    );
  }

  const visibleText = getElementTextAlternative(element);

  if (visibleText.length > 0) {
    return visibleText;
  }

  return normalizeText(element.getAttribute('title'));
}

function isHiddenFromAccessibilityTree(element: Element): boolean {
  return element.closest('[aria-hidden="true"]') !== null;
}

function hasInertAncestor(element: Element): boolean {
  return element.closest('[inert]') !== null;
}

function isDisabled(element: Element): boolean {
  return element instanceof HTMLButtonElement ||
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
    ? element.disabled
    : element.getAttribute('aria-disabled') === 'true';
}

function getDocument(root: ParentNode): Document {
  if (root instanceof Document) {
    return root;
  }

  return root.ownerDocument ?? document;
}

/**
 * Collects structural accessibility regressions from rendered DOM.
 *
 * This is a targeted regression checker, not a complete WCAG or axe-core
 * implementation. It is intended to run alongside component interaction
 * tests and browser/screen-reader qualification.
 */
export function collectAccessibilityViolations(
  root: ParentNode = document,
): AccessibilityViolation[] {
  const violations: AccessibilityViolation[] = [];
  const ownerDocument = getDocument(root);

  const elements = getElements(root, '*');

  const idCounts = new Map<string, number>();

  for (const element of elements) {
    const id = element.getAttribute('id');

    if (!id) {
      continue;
    }

    idCounts.set(id, (idCounts.get(id) ?? 0) + 1);
  }

  for (const [id, count] of idCounts) {
    if (count > 1) {
      violations.push({
        rule: 'duplicate-id',
        message: `ID "${id}" occurs ${count} times.`,
      });
    }
  }

  for (const element of elements) {
    for (const attribute of ID_REFERENCE_ATTRIBUTES) {
      const value = element.getAttribute(attribute);

      if (!value) {
        continue;
      }

      const referencedIds = value.trim().split(/\s+/);

      for (const referencedId of referencedIds) {
        if (!ownerDocument.getElementById(referencedId)) {
          violations.push({
            rule: 'broken-id-reference',
            message:
              `${attribute} on <${element.tagName.toLowerCase()}> ` +
              `references missing ID "${referencedId}".`,
          });
        }
      }
    }

    for (const attribute of BOOLEAN_ARIA_ATTRIBUTES) {
      const value = element.getAttribute(attribute);

      if (value !== null && !VALID_BOOLEAN_ARIA_VALUES.has(value.trim())) {
        violations.push({
          rule: 'invalid-boolean-aria-state',
          message:
            `${attribute} on <${element.tagName.toLowerCase()}> ` +
            `must be "true" or "false", received "${value}".`,
        });
      }
    }

    const invalidValue = element.getAttribute('aria-invalid');

    if (
      invalidValue !== null &&
      !VALID_INVALID_ARIA_VALUES.has(invalidValue.trim())
    ) {
      violations.push({
        rule: 'invalid-aria-invalid',
        message: `Invalid aria-invalid value "${invalidValue}".`,
      });
    }

    const pressedValue = element.getAttribute('aria-pressed');

    if (
      pressedValue !== null &&
      !VALID_PRESSED_ARIA_VALUES.has(pressedValue.trim())
    ) {
      violations.push({
        rule: 'invalid-aria-pressed',
        message: `Invalid aria-pressed value "${pressedValue}".`,
      });
    }

    const checkedValue = element.getAttribute('aria-checked');

    if (
      checkedValue !== null &&
      !VALID_CHECKED_ARIA_VALUES.has(checkedValue.trim())
    ) {
      violations.push({
        rule: 'invalid-aria-checked',
        message: `Invalid aria-checked value "${checkedValue}".`,
      });
    }

    const role = element.getAttribute('role');

    if (
      (role === 'tab' || role === 'option') &&
      !VALID_BOOLEAN_ARIA_VALUES.has(
        element.getAttribute('aria-selected') ?? '',
      )
    ) {
      violations.push({
        rule: 'missing-selection-state',
        message: `${role} must expose aria-selected="true" or "false".`,
      });
    }

    if (role === 'tab' || role === 'option') {
      // Selection state is required for these widget roles.
      continue;
    }
  }

  const namedElements = [
    ...getElements(root, INTERACTIVE_SELECTOR),
    ...getElements(root, NAMED_SEMANTIC_SELECTOR),
  ];

  const checkedElements = new Set<Element>();

  for (const element of namedElements) {
    if (checkedElements.has(element)) {
      continue;
    }

    checkedElements.add(element);

    if (isHiddenFromAccessibilityTree(element)) {
      continue;
    }

    const name = getReferencedAccessibleName(element, ownerDocument);

    if (!name) {
      const role = element.getAttribute('role');

      violations.push({
        rule: 'missing-accessible-name',
        message:
          `<${element.tagName.toLowerCase()}>` +
          `${role ? ` with role="${role}"` : ''} ` +
          'has no detectable accessible name.',
      });
    }
  }

  for (const element of getElements(root, FOCUSABLE_SELECTOR)) {
    const hiddenAncestor = element.closest('[aria-hidden="true"]');

    if (!hiddenAncestor || hasInertAncestor(element)) {
      continue;
    }

    if (isDisabled(element)) {
      continue;
    }

    violations.push({
      rule: 'focusable-content-hidden-from-assistive-technology',
      message:
        `<${element.tagName.toLowerCase()}> is inside aria-hidden content ` +
        'without an inert ancestor.',
    });
  }

  return violations;
}

/**
 * Returns a readable assertion message for Vitest failures.
 */
export function formatAccessibilityViolations(
  violations: readonly AccessibilityViolation[],
): string {
  if (violations.length === 0) {
    return 'No accessibility regression violations detected.';
  }

  return violations
    .map(
      (violation, index) =>
        `${index + 1}. [${violation.rule}] ${violation.message}`,
    )
    .join('\n');
}
