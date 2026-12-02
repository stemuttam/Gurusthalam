# Gurusthalam UI — F2-F-H Final Accessibility Qualification

## Document control

| Property               | Value                                                                       |
| ---------------------- | --------------------------------------------------------------------------- |
| Project                | Gurusthalam                                                                 |
| Workstream             | F2 — Enterprise UI Library                                                  |
| Phase                  | F2-F-H — Full production qualification                                      |
| Scope                  | `libs/ui` and relevant design-system accessibility foundations              |
| Qualification baseline | `e8a72f31b88bfb39e82947397cf08a9ed3064b79`                                  |
| Branch                 | `main`                                                                      |
| Status                 | Automated qualification evidence recorded; manual qualification outstanding |

## 1. Purpose

This document records the final automated engineering qualification for the Gurusthalam UI accessibility workstream.

It provides:

- Repeatable automated validation commands.
- Recorded test and quality-gate evidence.
- A manual browser and assistive-technology qualification record.
- Known limitations and remaining risks.
- Explicit exit criteria for F2-F-H.

This document does not certify WCAG conformance.

Automated DOM tests and successful build pipelines do not establish that every component works correctly with real browsers, operating-system accessibility features, or assistive technologies.

## 2. Qualification scope

The qualification covers:

- Semantic HTML and ARIA relationships.
- Accessible names and descriptions.
- Keyboard interaction and focus ownership.
- Dialog and nested-overlay behavior.
- Form validation and selection controls.
- Theme and focus-indicator foundations.
- Automated accessibility regression checks.
- Cross-component accessibility interactions.
- TypeScript, lint, build, formatting, and Git whitespace gates.

The implementation must preserve existing public exports and consumer-facing component contracts unless a separately reviewed change is approved.

## 3. Automated qualification evidence

### 3.1 Recorded evidence

The following results were supplied from the local repository for the F2-F-G implementation at the qualification baseline.

| Gate                              |             Recorded result | Status |
| --------------------------------- | --------------------------: | ------ |
| Full UI test files                |              44 / 44 passed | PASS   |
| Full UI tests                     |            631 / 631 passed | PASS   |
| Cross-component integration tests |                3 / 3 passed | PASS   |
| UI typecheck                      |               Nx successful | PASS   |
| UI lint                           |               Nx successful | PASS   |
| UI build                          |               Nx successful | PASS   |
| Prettier check                    | All matched files formatted | PASS   |
| `git diff --check`                |          No reported errors | PASS   |

The full UI test command used:

```powershell
pnpm exec nx test @gurusthalam/ui --skip-nx-cache
```

The remaining commands used:

```powershell
pnpm exec nx typecheck @gurusthalam/ui --skip-nx-cache
pnpm exec nx lint @gurusthalam/ui --skip-nx-cache
pnpm exec nx build @gurusthalam/ui --skip-nx-cache
pnpm exec prettier --check libs/ui/src
git diff --check
```

The recorded test output reported:

```text
Test Files  44 passed (44)
Tests       631 passed (631)
```

### 3.2 Repeatable qualification runner

Run from the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/phase-f2-f-h-accessibility-qualification.ps1
```

The runner executes the current automated gates and records a transcript under:

```text
tmp/f2-f-h-accessibility-qualification-<timestamp>.log
```

The runner is fail-fast. A failed command makes the overall script exit with a non-zero status.

The runner does not stage, commit, or push files.

### 3.3 Evidence interpretation

A passing test suite establishes that the covered automated assertions passed in the configured test environment.

It does not establish:

- Correct browser layout at every zoom level.
- Correct forced-colors rendering.
- Actual visual contrast in every rendered state.
- Screen-reader announcement quality or timing.
- Complete keyboard usability in every supported browser.
- Full WCAG 2.2 conformance.

## 4. Manual browser qualification

These checks must be performed in real browsers. Record the browser version, operating system, date, result, and any defect.

Use the following result values:

- `PASS` — tested and passed.
- `FAIL` — tested and a defect was found.
- `BLOCKED` — the required environment or assistive technology was unavailable.
- `NOT RUN` — no test has been performed.
- `N/A` — not applicable, with a written reason.

Do not change `NOT RUN` to `PASS` based on source inspection or JSDOM tests.

### 4.1 Keyboard-only interaction

| Scenario                                     | Expected result                                           | Result  |
| -------------------------------------------- | --------------------------------------------------------- | ------- |
| Navigate buttons using Tab and Shift+Tab     | Logical order and visible focus                           | NOT RUN |
| Activate buttons with Enter and Space        | Native activation works                                   | NOT RUN |
| Open and operate Dialog using keyboard       | Focus enters and remains within modal                     | NOT RUN |
| Close Dialog with Escape                     | Dialog closes and focus returns appropriately             | NOT RUN |
| Open DropdownMenu                            | Initial focus follows the menu contract                   | NOT RUN |
| Navigate DropdownMenu                        | Arrow keys, Home, End and typeahead work                  | NOT RUN |
| Traverse DropdownMenu with Tab and Shift+Tab | Browser-native traversal is preserved                     | NOT RUN |
| Operate nested DropdownMenu submenu          | Parent and child keyboard ownership remain distinct       | NOT RUN |
| Operate Popover                              | Focus entry, dismissal and restoration are predictable    | NOT RUN |
| Operate Tabs                                 | Arrow, Home, End and activation mode behave as configured | NOT RUN |
| Operate CommandMenu                          | Combobox input and active option remain synchronized      | NOT RUN |
| Operate Checkbox, RadioGroup and Switch      | Native keyboard interaction is preserved                  | NOT RUN |
| Operate Pagination                           | Named controls and current page are understandable        | NOT RUN |
| Dismiss Tooltip with Escape                  | Tooltip closes without unintended parent dismissal        | NOT RUN |

### 4.2 Focus visibility and restoration

| Scenario                         | Expected result                                                  | Result  |
| -------------------------------- | ---------------------------------------------------------------- | ------- |
| Tab through interactive controls | Focus indicator remains clearly visible                          | NOT RUN |
| Open and close Dialog            | Focus returns to the invoking control when appropriate           | NOT RUN |
| Open and dismiss Popover         | Focus restoration follows dismissal reason                       | NOT RUN |
| Open and dismiss CommandMenu     | Focus restoration does not steal focus after outside interaction | NOT RUN |
| Navigate Tabs                    | Roving focus and selected state remain consistent                | NOT RUN |
| Open nested overlays             | Only the topmost overlay owns Escape                             | NOT RUN |
| Open modal Dialog                | Background content cannot receive keyboard focus                 | NOT RUN |

### 4.3 Zoom and reflow

Test at browser zoom levels of 100%, 200%, and 400%.

| Scenario                           | Expected result                                              | Result  |
| ---------------------------------- | ------------------------------------------------------------ | ------- |
| UI at 100% zoom                    | No unintended clipping or overlap                            | NOT RUN |
| UI at 200% zoom                    | Content and controls remain usable                           | NOT RUN |
| UI at 400% zoom                    | Layout reflows without loss of functionality                 | NOT RUN |
| Forms at narrow effective viewport | Labels, errors and controls remain readable                  | NOT RUN |
| Dialog at high zoom                | Dialog content remains reachable and dismissible             | NOT RUN |
| Menus and Popovers at high zoom    | Content remains visible and operable                         | NOT RUN |
| ThemeSwitcher at narrow width      | Options remain reachable and understandable                  | NOT RUN |
| Tables at high zoom                | Important data remains accessible without obscuring controls | NOT RUN |

### 4.4 Themes, contrast and focus indicators

Test both light and dark themes.

| Scenario                                | Expected result                                               | Result  |
| --------------------------------------- | ------------------------------------------------------------- | ------- |
| Normal text contrast                    | Meets the applicable contrast requirement                     | NOT RUN |
| Large text contrast                     | Meets the applicable contrast requirement                     | NOT RUN |
| Control boundaries and meaningful icons | Meet applicable non-text contrast requirements                | NOT RUN |
| Focus indicators                        | Clearly distinguish focused controls                          | NOT RUN |
| Selected and disabled states            | Remain distinguishable without relying on color alone         | NOT RUN |
| Error and success states                | Meaning is communicated through text or another non-color cue | NOT RUN |
| ThemeSwitcher selected state            | Visual and programmatic state agree                           | NOT RUN |
| Light theme                             | Text and controls remain legible                              | NOT RUN |
| Dark theme                              | Text and controls remain legible                              | NOT RUN |

Record actual foreground and background color values and contrast ratios for each tested state. Do not infer a complete contrast pass from token values alone.

### 4.5 Forced colors

On a Windows environment with forced-colors/high-contrast mode available:

| Scenario                      | Expected result                              | Result  |
| ----------------------------- | -------------------------------------------- | ------- |
| Focus indicators              | Remain visible                               | NOT RUN |
| Buttons and selected controls | Boundaries and states remain distinguishable | NOT RUN |
| Switch                        | State and focus remain visible               | NOT RUN |
| Dialog and menus              | Text, boundaries and controls remain usable  | NOT RUN |
| Skip link                     | Remains visible when focused                 | NOT RUN |

### 4.6 Reduced motion

Enable the operating-system or browser reduced-motion preference.

| Scenario                       | Expected result                                           | Result  |
| ------------------------------ | --------------------------------------------------------- | ------- |
| Component transitions          | Motion is reduced or removed                              | NOT RUN |
| Animated feedback              | Does not create unnecessary motion                        | NOT RUN |
| Scrolling behavior             | Smooth scrolling is disabled where the foundation applies | NOT RUN |
| Dialog and overlay transitions | State changes remain understandable                       | NOT RUN |

## 5. Assistive-technology qualification

Perform representative tests with real assistive technologies.

### 5.1 NVDA

Suggested combination: NVDA with Firefox or Chrome on Windows.

| Scenario                   | Expected result                                                        | Result  |
| -------------------------- | ---------------------------------------------------------------------- | ------- |
| Dialog opening and closing | Dialog name, description and modal context are announced appropriately | NOT RUN |
| Nested overlays            | Escape and focus ownership are understandable                          | NOT RUN |
| DropdownMenu and submenu   | Menu and menuitem roles and navigation are understandable              | NOT RUN |
| Tabs                       | Tab name, selected state and panel relationships are announced         | NOT RUN |
| CommandMenu                | Combobox name, expanded state and active option are announced          | NOT RUN |
| Form validation            | Invalid state and error descriptions are announced                     | NOT RUN |
| FormErrorSummary           | Summary and field links are understandable                             | NOT RUN |
| Toast and Alert            | Dynamic notifications are announced without excessive repetition       | NOT RUN |
| Progress                   | Label and value are announced appropriately                            | NOT RUN |

### 5.2 VoiceOver

Suggested combination: VoiceOver with Safari on macOS or a supported Apple device.

| Scenario                   | Expected result                                        | Result  |
| -------------------------- | ------------------------------------------------------ | ------- |
| Dialog opening and closing | Dialog context and focus behavior are understandable   | NOT RUN |
| Popover and Tooltip        | Names, descriptions and dismissal are understandable   | NOT RUN |
| DropdownMenu and submenu   | Menu structure and navigation are understandable       | NOT RUN |
| Tabs                       | Selected state and tabpanel relationship are announced | NOT RUN |
| CommandMenu                | Combobox and active option are understandable          | NOT RUN |
| Form validation            | Labels, invalid state and errors are announced         | NOT RUN |
| Dynamic notifications      | Important announcements are conveyed appropriately     | NOT RUN |

### 5.3 Manual test record

For each manual session, record:

```text
Date:
Tester:
Operating system and version:
Browser and version:
Assistive technology and version:
Device:
Test scenario:
Result: PASS / FAIL / BLOCKED / NOT RUN / N/A
Observed behavior:
Expected behavior:
Defect or issue reference:
Evidence location:
Retest result:
```

## 6. Known limitations

1. The shared DOM regression utility is a targeted structural checker. It is not a complete accessible-name computation engine.
2. The shared checker is not axe-core and does not replace a dedicated accessibility audit.
3. JSDOM does not reproduce real browser layout, zoom, operating-system forced-colors behavior, or assistive-technology announcements.
4. Automated focus assertions do not prove that focus indicators are visually perceivable.
5. CSS media-query presence does not prove the rendered result is usable.
6. Screen-reader behavior can differ by browser and assistive-technology combination.
7. This record does not claim WCAG 2.2 conformance.

## 7. Defect handling

For every failed manual check:

1. Record the exact browser, OS, and assistive-technology versions.
2. Record the expected and observed behavior.
3. Capture a reproducible sequence.
4. Identify the affected component and consumer impact.
5. Create a focused regression test where the behavior can be automated.
6. Correct the underlying component or design-system issue.
7. Repeat the relevant automated and manual checks.
8. Preserve the original failure and retest evidence.

Do not mark a failed item as passed merely because a source-code change was made. A successful retest is required.

## 8. F2-F-H exit criteria

### Automated gates

- [x] Fresh uncached UI tests passed: 44 files, 631 tests.
- [x] UI typecheck passed.
- [x] UI lint passed.
- [x] UI build passed.
- [x] Prettier check passed.
- [x] Git diff whitespace check passed.
- [x] Cross-component accessibility regression passed.

### Manual qualification

- [ ] Keyboard-only browser qualification recorded.
- [ ] Focus visibility and restoration recorded.
- [ ] 200% and 400% zoom/reflow recorded.
- [ ] Light and dark theme visual checks recorded.
- [ ] Text and non-text contrast measurements recorded.
- [ ] Forced-colors qualification recorded.
- [ ] Reduced-motion qualification recorded.
- [ ] NVDA qualification recorded.
- [ ] VoiceOver qualification recorded.
- [ ] All discovered defects resolved or formally accepted with an owner and follow-up plan.

### Phase decision

Automated engineering gates are recorded as passed based on the evidence listed in this document.

Manual browser and assistive-technology checks remain outstanding until their results are entered above.

F2-F-H must not be represented as complete manual accessibility qualification or WCAG conformance while those checks remain outstanding.

## 9. Final sign-off

```text
Automated qualification owner:
Automated qualification date:
Qualification commit:

Manual browser qualification owner:
Manual qualification date:

Assistive-technology qualification owner:
Assistive-technology qualification date:

Open accessibility defects:
Accepted risks and owners:

Final decision:
[ ] PASS — automated and required manual qualification complete
[ ] CONDITIONAL — documented exceptions and owners approved
[ ] FAIL — blocking accessibility defects remain
[ ] INCOMPLETE — required qualification has not been performed
```
