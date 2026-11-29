# Gurusthalam UI — F2-F Accessibility Inventory and Baseline

## Document control

| Property              | Value                                         |
| --------------------- | --------------------------------------------- |
| Project               | Gurusthalam                                   |
| Workstream            | F2 — Enterprise UI Library                    |
| Phase                 | F2-F-A — Accessibility inventory and baseline |
| Baseline commit       | fe302ec                                       |
| Branch                | main                                          |
| Document status       | Initial source-code audit                     |
| Implementation status | Documentation only                            |
| Next phase            | F2-F-B — Semantic HTML and ARIA               |
| Scope                 | libs/ui                                       |

## 1. Purpose

This document establishes the accessibility inventory and initial source-code
baseline for the Gurusthalam shared UI library.

The purpose is to identify:

- Publicly exported components.
- Their current semantic HTML and ARIA contracts.
- Accessible naming and description mechanisms.
- Keyboard interaction expectations.
- Focus-management expectations.
- Form validation and error communication mechanisms.
- Existing areas requiring additional automated or manual qualification.

This document does not certify WCAG conformance.

A component's use of an ARIA attribute does not, by itself, establish that
the complete interaction is accessible.

## 2. Baseline and scope

The baseline is commit:

`fe302ec`

Commit message:

`fix(ui): harden dropdown menu keyboard interactions`

The public library entry point is:

`libs/ui/src/index.ts`

The library re-exports the following categories:

- buttons
- cards
- data-display
- feedback
- forms
- interactions
- layout
- selection
- theme

The package is consumed through:

`@gurusthalam/ui`

The audit must preserve the existing public API unless a separately reviewed
change is necessary.

## 3. Accessibility principles

The following principles govern all components.

### 3.1 Semantic HTML first

Prefer native HTML elements and their built-in behavior.

Examples:

- button for button actions
- a for navigation
- input for form controls
- label for form labels
- fieldset and legend for related controls
- nav for navigation landmarks
- ol and ul for lists
- table elements for tabular data

ARIA must supplement semantic HTML, not replace native behavior unnecessarily.

### 3.2 Accessible names

Every interactive control must have an accessible name.

Acceptable naming mechanisms include:

- visible text
- an associated label
- aria-label when visible text is unavailable
- aria-labelledby referencing a valid visible label

Decorative icons must not create duplicate or misleading names.

### 3.3 Accessible descriptions

Supporting instructions and validation messages must be associated with
their controls using appropriate relationships, such as aria-describedby.

Error state must be communicated programmatically, not only visually.

### 3.4 Keyboard access

All interactive functionality must be available through the keyboard.

Keyboard behavior must follow the expected interaction pattern for the
underlying semantic widget.

### 3.5 Focus management

Focus must be:

- visible
- predictable
- not trapped unintentionally
- moved into modal interactions when required
- restored appropriately after dismissal
- preserved when an outside interaction intentionally moves focus elsewhere

### 3.6 Screen-reader communication

Dynamic state changes, errors, progress, and notifications must expose
appropriate information without excessive or repetitive announcements.

### 3.7 Visual accessibility

Components must remain usable with:

- sufficient text and non-text contrast
- browser zoom
- responsive layouts
- reduced-motion preferences
- keyboard focus indicators
- supported light and dark themes

## 4. Public component inventory

### 4.1 Buttons

| Component | Source                 | Semantic baseline | Accessible-name expectation                    |
| --------- | ---------------------- | ----------------- | ---------------------------------------------- |
| Button    | src/buttons/Button.tsx | Native button     | Visible child text or explicit accessible name |

Initial observations:

- Native button semantics are preserved.
- Default type is button.
- Loading disables the control and exposes aria-busy.
- Loading indicator is hidden from assistive technology.
- Verify that loading controls retain a meaningful accessible name.

### 4.2 Cards

| Component | Source             | Semantic baseline    | Accessible-name expectation                             |
| --------- | ------------------ | -------------------- | ------------------------------------------------------- |
| Card      | src/cards/Card.tsx | Generic div          | Meaning comes from content                              |
| StatCard  | src/cards/Card.tsx | Generic card content | Label and value must be understandable in reading order |

Initial observations:

- Card interactive styling does not automatically make the card interactive.
- Do not introduce interactive roles unless the component provides complete keyboard and focus behavior.
- Verify that consuming applications use headings and links appropriately.

### 4.3 Data display

| Component  | Source                          | Semantic baseline       | Accessible-name expectation              |
| ---------- | ------------------------------- | ----------------------- | ---------------------------------------- |
| Avatar     | src/data-display/Avatar.tsx     | span with role img      | Name or alt override                     |
| Badge      | src/data-display/Badge.tsx      | span                    | Text content                             |
| List       | src/data-display/List.tsx       | ul or ol                | Native list semantics                    |
| ListItem   | src/data-display/List.tsx       | li                      | Content in reading order                 |
| Pagination | src/data-display/Pagination.tsx | nav, list, buttons      | Navigation landmark and named buttons    |
| Table      | src/data-display/Table.tsx      | Native table primitives | Caption, headers, and cell relationships |
| DataTable  | src/data-display/Table.tsx      | Table abstraction       | Table structure and sorting state        |

Initial observations:

- Avatar provides a named image role and hides its fallback decoration.
- List preserves ordered and unordered list semantics.
- Pagination provides a named navigation landmark and aria-current for the selected page.
- Table and DataTable require deeper inspection of captions, headers, sorting announcements, and any interactive cells.

### 4.4 Feedback

| Component  | Source                      | Semantic baseline | Accessible-name/state expectation       |
| ---------- | --------------------------- | ----------------- | --------------------------------------- |
| Alert      | src/feedback/Alert.tsx      | status or alert   | Dynamic message                         |
| EmptyState | src/feedback/EmptyState.tsx | section           | Heading association                     |
| Progress   | src/feedback/Progress.tsx   | progressbar       | Label and value                         |
| Skeleton   | src/feedback/Skeleton.tsx   | Decorative div    | Hidden from assistive technology        |
| Toast      | src/feedback/Toast.tsx      | status or alert   | Notification content and dismiss button |

Initial observations:

- Alert uses status by default and alert for danger.
- Toast uses status for non-error variants and alert for error.
- Progress exposes progressbar value properties.
- Skeleton is hidden from assistive technology.
- Verify announcement timing, repeated updates, and notification lifecycle.

### 4.5 Forms

| Component        | Source                         | Semantic baseline         | Accessible-name/state expectation      |
| ---------------- | ------------------------------ | ------------------------- | -------------------------------------- |
| Form             | src/forms/Form.tsx             | form                      | Form controls and submission semantics |
| FormField        | src/forms/FormField.tsx        | Label/control association | Label, description, error              |
| FormSection      | src/forms/FormSection.tsx      | fieldset and legend       | Group name and description             |
| FormActions      | src/forms/FormActions.tsx      | Generic div               | Child controls named independently     |
| FormErrorSummary | src/forms/FormErrorSummary.tsx | alert                     | Error summary heading and field links  |
| Input            | src/forms/Input.tsx            | input                     | Label, description, invalid state      |
| Textarea         | src/forms/Textarea.tsx         | textarea                  | Label, description, invalid state      |
| Select           | src/forms/Select.tsx           | select                    | Label, description, invalid state      |

Initial observations:

- FormField creates a label/control relationship using a stable control ID.
- FormField provides description and error IDs through context.
- Input, Textarea, and Select merge supplied and contextual description IDs.
- Invalid state is exposed using aria-invalid.
- Error relationships may use aria-errormessage.
- FormErrorSummary supports focusOnMount and links to field IDs.
- The FormField error container currently has no explicit live-region role.
- Dynamic error announcement behavior requires qualification.

### 4.6 Interactions

| Component    | Source                            | Semantic baseline            | Keyboard/focus expectation                                |
| ------------ | --------------------------------- | ---------------------------- | --------------------------------------------------------- |
| Dialog       | src/interactions/Dialog.tsx       | role dialog, aria-modal      | Initial focus, Tab containment, Escape, focus restoration |
| Tabs         | src/interactions/Tabs.tsx         | tablist, tab, tabpanel       | Arrow navigation, Home, End, activation mode              |
| Tooltip      | src/interactions/Tooltip.tsx      | role tooltip                 | Focus/hover exposure and Escape dismissal                 |
| DropdownMenu | src/interactions/DropdownMenu.tsx | menu and menuitem pattern    | Arrow navigation, Home, End, Escape, Tab                  |
| Popover      | src/interactions/Popover.tsx      | Trigger and dialog content   | Opening, initial focus, Escape, dismissal, restoration    |
| CommandMenu  | src/interactions/CommandMenu.tsx  | combobox and listbox pattern | Active descendant, Arrow navigation, Enter, Escape        |

Initial observations:

#### Dialog

- Uses role dialog and aria-modal.
- Associates title using aria-labelledby.
- Associates optional description using aria-describedby.
- Moves focus into the dialog.
- Implements Tab and Shift+Tab containment.
- Handles Escape.
- Restores focus to the previously focused element.
- Further qualification is required for nested overlays and outside-content inertness.

#### Tabs

- Uses tablist, tab, and tabpanel roles.
- Uses aria-selected, aria-controls, and aria-labelledby.
- Uses roving tab index.
- Supports horizontal and vertical orientation.
- Supports automatic and manual activation modes.
- Verify disabled tab handling, orientation-specific key behavior, and controlled state.

#### Tooltip

- Uses role tooltip.
- Associates the tooltip with the child through aria-describedby while open.
- Opens on focus and mouse enter.
- Closes on blur and mouse leave.
- Supports Escape dismissal.
- Verify touch, pointer, and screen-reader behavior.

#### DropdownMenu

- Uses trigger and menu relationships.
- Supports first/last item focus.
- Supports arrow navigation, Home, End, Escape, and typeahead.
- Supports native Tab traversal before deferred dismissal.
- Verify browser-native Tab and Shift+Tab behavior in a real browser.

#### Popover

- Trigger exposes aria-haspopup, aria-expanded, and aria-controls.
- Content uses role dialog and aria-labelledby.
- Supports initial focus, Escape, outside pointer dismissal, and focus restoration.
- Verify whether all supported content patterns require dialog semantics.

#### CommandMenu

- Input uses role combobox.
- List uses role listbox.
- Options use role option and aria-selected.
- Input uses aria-activedescendant.
- Supports Arrow navigation, Enter, and Escape.
- Verify the complete combobox/listbox semantic pattern, option disabled behavior,
  accessible naming, and announcements.

### 4.7 Layout

| Component  | Source                    | Semantic baseline           | Accessible-name expectation              |
| ---------- | ------------------------- | --------------------------- | ---------------------------------------- |
| PageHeader | src/layout/PageHeader.tsx | header and heading          | Heading association                      |
| Separator  | src/layout/Separator.tsx  | decorative div or separator | Decorative or orientation-aware boundary |

Initial observations:

- PageHeader supports h1, h2, and h3.
- Breadcrumbs use a named navigation landmark.
- Separator supports decorative and semantic modes.
- Verify heading hierarchy in consuming application layouts.

### 4.8 Selection

| Component  | Source                       | Semantic baseline         | Accessible-name expectation              |
| ---------- | ---------------------------- | ------------------------- | ---------------------------------------- |
| Checkbox   | src/selection/Checkbox.tsx   | Native checkbox           | Associated visible label                 |
| Radio      | src/selection/Radio.tsx      | Native radio              | Associated visible label                 |
| RadioGroup | src/selection/RadioGroup.tsx | fieldset and legend       | Group name                               |
| Switch     | src/selection/Switch.tsx     | Checkbox with switch role | Associated visible label and description |

Initial observations:

- Checkbox provides helper and error descriptions.
- Radio uses a native radio input and associated label.
- RadioGroup uses fieldset and legend.
- Switch uses a checkbox input with role switch.
- Verify required, invalid, disabled, and described-by states.

### 4.9 Theme

| Component       | Source                       | Semantic baseline   | Accessibility expectation            |
| --------------- | ---------------------------- | ------------------- | ------------------------------------ |
| ThemeProvider   | src/theme/theme-provider.tsx | Provider            | Theme state must not impair contrast |
| ThemeSwitcher   | src/theme/ThemeSwitcher.tsx  | Interactive control | Accessible name and selected state   |
| useTheme        | src/theme/use-theme.ts       | Hook                | No direct semantic output            |
| Theme utilities | src/theme/*                  | Utilities           | Correct preference resolution        |

Theme components require further source inspection and contrast testing.

## 5. Keyboard interaction matrix

| Component    | Expected keyboard behavior                    | Baseline status                              |
| ------------ | --------------------------------------------- | -------------------------------------------- |
| Button       | Enter and Space                               | Native behavior; verify                      |
| Dialog       | Tab, Shift+Tab, Escape                        | Implemented; further qualification           |
| Tabs         | Arrow keys, Home, End, Tab                    | Implemented; further qualification           |
| Tooltip      | Focus, blur, Escape                           | Implemented; further qualification           |
| DropdownMenu | Arrow keys, Home, End, Escape, typeahead, Tab | Implemented; browser qualification required  |
| Popover      | Enter, Space, ArrowDown, Escape               | Implemented; further qualification           |
| CommandMenu  | ArrowUp, ArrowDown, Enter, Escape             | Implemented; semantic qualification required |
| Checkbox     | Space                                         | Native behavior; verify                      |
| Radio        | Arrow keys and Space                          | Native behavior; verify                      |
| Switch       | Space                                         | Native checkbox behavior; verify             |
| Pagination   | Tab, Enter, Space                             | Native button behavior; verify               |

The expected interaction matrix is a qualification target, not a substitute
for testing the implementation.

## 6. Focus management matrix

| Component        | Focus entry                     | Focus exit/restoration                             | Qualification |
| ---------------- | ------------------------------- | -------------------------------------------------- | ------------- |
| Dialog           | Initial focus inside dialog     | Previous focus restored                            | Required      |
| DropdownMenu     | First or last menu item         | Trigger restoration on Escape                      | Required      |
| Popover          | Initial focus in dialog content | Trigger restoration unless outside interaction     | Required      |
| CommandMenu      | Search input                    | Previous focus restored unless outside interaction | Required      |
| Tabs             | Selected tab                    | Roving tab index                                   | Required      |
| Tooltip          | Remains on trigger              | No focus transfer                                  | Required      |
| FormErrorSummary | Optional focus on mount         | User navigates to field links                      | Required      |

## 7. Initial risk register

The following are review priorities, not confirmed WCAG violations.

| ID       | Area            | Risk                                                  | Priority | Planned phase |
| -------- | --------------- | ----------------------------------------------------- | -------- | ------------- |
| A11Y-001 | CommandMenu     | Combobox/listbox semantic and interaction consistency | High     | F2-F-B        |
| A11Y-002 | Tabs            | Disabled tab and activation/focus edge cases          | High     | F2-F-C        |
| A11Y-003 | Dialog          | Modal isolation and nested focus behavior             | High     | F2-F-C        |
| A11Y-004 | Popover         | Dialog semantics and focus lifecycle                  | High     | F2-F-C        |
| A11Y-005 | Forms           | Dynamic validation error announcement                 | High     | F2-F-D        |
| A11Y-006 | Tooltip         | Touch and assistive-technology lifecycle              | Medium   | F2-F-C        |
| A11Y-007 | Selection       | Required, invalid, and description associations       | Medium   | F2-F-D        |
| A11Y-008 | Toast and Alert | Dynamic announcement timing and repetition            | Medium   | F2-F-D        |
| A11Y-009 | Progress        | Indeterminate and value announcement behavior         | Medium   | F2-F-D        |
| A11Y-010 | Theme           | Contrast and non-text contrast                        | High     | F2-F-E        |
| A11Y-011 | Pagination      | Current page and navigation labels                    | Medium   | F2-F-F        |
| A11Y-012 | Table/DataTable | Caption, headers, sorting announcements               | High     | F2-F-F        |

## 8. Required automated coverage

The following test categories must be represented in the final accessibility
regression suite.

### 8.1 Semantic tests

- Correct native HTML elements.
- Correct role and accessible name.
- Valid aria-labelledby references.
- Valid aria-describedby references.
- Valid aria-controls references.
- Valid aria-activedescendant references.
- No duplicate IDs.
- No broken ID references.
- Correct hidden and disabled states.

### 8.2 Keyboard tests

- Keyboard-only operation.
- Arrow navigation.
- Home and End behavior.
- Enter and Space activation.
- Escape dismissal.
- Tab and Shift+Tab traversal.
- Typeahead where applicable.

### 8.3 Focus tests

- Initial focus.
- Roving tab index.
- Focus containment where required.
- Focus restoration.
- Outside interaction behavior.
- Focus visibility.

### 8.4 Form tests

- Label association.
- Description association.
- Required state.
- Invalid state.
- Error message association.
- Error summary links.
- Dynamic error updates.

### 8.5 Visual tests

- Text contrast.
- Non-text contrast.
- Focus indicator visibility.
- Zoom and responsive layout.
- Reduced-motion behavior.
- Light and dark theme checks.

Automated DOM tests do not replace manual screen-reader and browser testing.

## 9. Manual qualification requirements

The following must be manually tested in supported browsers:

- Dialog focus containment and restoration.
- DropdownMenu native Tab and Shift+Tab traversal.
- Popover focus behavior.
- Tooltip focus and pointer lifecycle.
- Tabs navigation and activation.
- CommandMenu announcements and active option behavior.
- Form validation announcements.
- Theme contrast and focus visibility.

Screen-reader testing should include representative combinations of
NVDA with Firefox or Chrome and VoiceOver with Safari where supported.

## 10. F2-F phase exit criteria

### F2-F-A — Accessibility inventory and baseline

- [x] Public component exports inventoried.
- [x] Main component source implementations reviewed.
- [x] Semantic and ARIA mechanisms documented.
- [x] Keyboard and focus expectations documented.
- [x] Initial risk register created.
- [ ] Existing component test files fully mapped.
- [ ] Theme and DataTable details fully qualified.
- [ ] Local documentation committed.

### F2-F-B — Semantic HTML and ARIA

- [ ] CommandMenu semantic contract reviewed.
- [ ] Other identified semantic issues corrected.
- [ ] Accessible names and ID relationships verified.
- [ ] Regression tests passed.

### F2-F-C — Keyboard navigation and focus

- [ ] Dialog qualified.
- [ ] DropdownMenu qualified.
- [ ] Popover qualified.
- [ ] Tabs qualified.
- [ ] Tooltip qualified.
- [ ] CommandMenu qualified.

### F2-F-D — Screen-reader and form accessibility

- [ ] Labels and descriptions qualified.
- [ ] Validation errors qualified.
- [ ] Error summaries qualified.
- [ ] Dynamic announcements qualified.

### F2-F-E — Contrast, themes, and responsive accessibility

- [ ] Text contrast verified.
- [ ] Non-text contrast verified.
- [ ] Focus indicators verified.
- [ ] Light and dark themes verified.
- [ ] Responsive and zoom behavior verified.
- [ ] Reduced-motion behavior verified.

### F2-F-F — Automated accessibility regression

- [ ] DOM accessibility checks implemented.
- [ ] Component interaction tests implemented.
- [ ] Automated accessibility assertions integrated into tests.

### F2-F-G — Cross-component regression

- [ ] Existing component behavior preserved.
- [ ] Cross-component interactions verified.
- [ ] Public API compatibility verified.

### F2-F-H — Full production qualification

- [ ] Fresh uncached tests passed.
- [ ] Typecheck passed.
- [ ] Lint passed.
- [ ] Build passed.
- [ ] Git diff checks passed.

### F2-F-I — Production checkpoint

- [ ] Evidence recorded.
- [ ] Known limitations recorded.
- [ ] Remaining risks recorded.
- [ ] Checkpoint committed and pushed.

## 11. Governance

- Do not remove existing functionality merely to simplify accessibility work.
- Do not introduce arbitrary ARIA roles.
- Prefer native HTML behavior.
- Do not claim WCAG conformance without supporting evidence.
- Do not treat an automated axe or DOM scan as complete accessibility certification.
- Preserve existing public APIs unless a reviewed change is necessary.
- Provide complete updated files and exact paths for implementation.
- Validate locally before committing.
- Stage only intended files.
- Do not use `git add .`.
- Do not modify unrelated untracked files.

## 12. Baseline conclusion

The Gurusthalam UI library already contains meaningful accessibility foundations:
native form controls, semantic lists, navigation landmarks, dialog and tab
roles, accessible naming relationships, and keyboard interaction logic.

The next work must focus on verifying the completeness and consistency of
these patterns, particularly CommandMenu semantics, overlay focus behavior,
dynamic form errors, screen-reader announcements, and visual accessibility.

F2-F-A is an inventory and source-review checkpoint. It is not a declaration
that every component has passed accessibility qualification.
