# Gurusthalam UI — F2-F-I Production Accessibility Checkpoint

## Document control

| Property | Value |
|---|---|
| Project | Gurusthalam |
| Workstream | F2 — Enterprise UI Library |
| Phase | F2-F-I — Production Checkpoint |
| Scope | `libs/ui` and accessibility-related design-system foundations |
| Branch | `main` |
| F2-F-H predecessor commit | `1914e48b7acdc3257ff2332b4b59c1d6b0eabf6b` |
| Previous baseline | `e8a72f31b88bfb39e82947397cf08a9ed3064b79` |
| Checkpoint status | F2-F-I automated verification passed; documentation and runner commit/push pending; manual qualification outstanding |
| Decision | CONDITIONAL |

## 1. Purpose

This document records the formal production checkpoint for the Gurusthalam F2-F accessibility workstream.

It consolidates:

- The implementation and source-control baseline.
- The F2-F-H automated qualification evidence.
- The committed and pushed checkpoint.
- Known limitations of the automated accessibility checks.
- Remaining browser and assistive-technology risks.
- Required manual qualification activities.
- Production checkpoint acceptance and sign-off criteria.

This checkpoint is an engineering evidence and governance record. It is not a declaration of complete manual accessibility qualification and does not certify WCAG conformance.

## 2. Checkpoint baseline

### 2.1 Source-control baseline

The F2-F-H checkpoint was committed with:

- Commit: `1914e48b7acdc3257ff2332b4b59c1d6b0eabf6b`
- Message: `test(ui): complete F2-F-H accessibility qualification`
- Branch: `main`
- Remote: `origin/main`
- Repository: `stemuttam/Gurusthalam`

The supplied local Git evidence confirms:

- `git rev-parse HEAD` returned `1914e48b7acdc3257ff2332b4b59c1d6b0eabf6b`.
- `git rev-parse origin/main` returned the same SHA.
- `git status -sb` reported `## main...origin/main`.
- The push from `e8a72f3` to `1914e48` completed successfully.

The production checkpoint runner independently verifies the current local HEAD and the live remote `main` reference. The expected SHA is deliberately fixed to the reviewed F2-F-H checkpoint. If `main` advances, the checkpoint must be reviewed and the expected SHA updated deliberately; the script must not silently accept a different commit.

### 2.2 Files included in the F2-F-H commit

Exactly five files were committed:

1. `libs/design-system/src/components/components.css`
2. `libs/design-system/src/components/interactions.css`
3. `libs/design-system/src/components/popover.css`
4. `libs/ui/docs/accessibility/F2-F-H-final-accessibility-qualification.md`
5. `scripts/phase-f2-f-h-accessibility-qualification.ps1`

The three CSS changes were formatting-only:

- A final newline was added to `components.css`.
- A final newline was added to `interactions.css`.
- A leading blank line was removed from `popover.css`.

No CSS selectors, declarations, component behavior, or accessibility interaction contracts were changed by those three formatting adjustments.

The commit summary was five files changed, 491 insertions, and three deletions.

### 2.3 Unrelated local files

The following untracked files were intentionally excluded from the checkpoint:

- `scripts/phase-5.14-a4e-identity-mapping.ps1`
- `scripts/phase-5.14-a4e-provision-test-principal.ps1`
- `tmp-f2-ui-dependency-graph.json`

They are not part of the F2-F-I acceptance scope. They must remain untouched unless separately authorized.

## 3. F2-F implementation outcome

The F2-F workstream addressed the following areas:

| Phase | Scope | Recorded outcome |
|---|---|---|
| F2-F-A | Accessibility inventory and baseline | Inventory and risk baseline established |
| F2-F-B | Semantic HTML and ARIA | CommandMenu and component semantic improvements implemented |
| F2-F-C | Keyboard navigation and focus | Dialog, DropdownMenu, Popover, Tabs, Tooltip and CommandMenu improvements implemented |
| F2-F-D | Screen-reader and form accessibility foundations | Form and selection-control accessibility improvements implemented |
| F2-F-E | Contrast, themes and responsive foundations | Theme tokens and ThemeSwitcher accessibility improvements implemented |
| F2-F-F | Automated accessibility regression | Targeted DOM accessibility regression utility and tests implemented |
| F2-F-G | Cross-component regression | Overlay, menu, tabs and form interaction regression coverage implemented |
| F2-F-H | Full production qualification | Automated quality gates passed and checkpoint committed/pushed |
| F2-F-I | Production checkpoint | This evidence, risk and sign-off record |

This table records engineering implementation and automated evidence. It does not convert outstanding manual tests into completed qualifications.

## 4. Automated qualification evidence

### 4.1 Full UI regression

The recorded full UI regression result was:

```text
Test Files  44 passed (44)
Tests       631 passed (631)
```

Command:

```powershell
pnpm exec nx test @gurusthalam/ui --skip-nx-cache
```

The cross-component integration regression reported three passing tests.

### 4.2 Quality gates

The F2-F-H qualification recorded the following results:

| Gate | Result |
|---|---|
| Fresh uncached UI regression tests | PASS |
| UI TypeScript typecheck | PASS |
| UI lint | PASS |
| UI build | PASS |
| Scoped Prettier verification | PASS |
| Unstaged Git whitespace verification | PASS |
| Staged Git whitespace verification | PASS |

Commands:

```powershell
pnpm exec nx test @gurusthalam/ui --skip-nx-cache
pnpm exec nx typecheck @gurusthalam/ui --skip-nx-cache
pnpm exec nx lint @gurusthalam/ui --skip-nx-cache
pnpm exec nx build @gurusthalam/ui --skip-nx-cache
```

The final scoped formatting check was:

```powershell
pnpm exec prettier --check `
  libs/ui/docs/accessibility/F2-F-H-final-accessibility-qualification.md `
  libs/design-system/src/components/components.css `
  libs/design-system/src/components/interactions.css `
  libs/design-system/src/components/popover.css
```

Git whitespace checks:

```powershell
git diff --check
git diff --cached --check
```

### 4.3 Commit-hook regression

The commit hook reported:

```text
NX Successfully ran target test for 15 projects and 10 tasks they depend on
```

It completed 25 tasks successfully. Nx reported that 22 of 25 task outputs were served from cache.

Nx also identified `@gurusthalam/courses:test` as a flaky task. The overall hook succeeded, but the warning remains an engineering reliability observation and must not be represented as resolved.

### 4.4 GitHub status qualification

The available GitHub commit-status inspection returned an empty status list for the F2-F-H SHA.

Interpretation:

- No individual commit status records were returned by that inspection.
- This is not evidence that GitHub Actions passed.
- This is not evidence that GitHub Actions failed.
- A separate GitHub Actions workflow-run review is required before making any CI-specific success claim.

## 5. Accessibility engineering controls established

The F2-F implementation introduced or strengthened the following controls:

- Native semantic controls remain preferred over unnecessary ARIA role substitution.
- Interactive controls receive accessible naming and description relationships.
- Form validation state and error descriptions are exposed programmatically.
- Keyboard behavior and focus ownership are tested across important interaction components.
- Dialog background isolation and nested overlay ownership are addressed.
- CommandMenu and nested DropdownMenu behavior receive focused regression coverage.
- Theme accessibility foundations include stronger boundary tokens, visible focus styling, responsive wrapping, forced-colors rules and reduced-motion foundations.
- A targeted DOM regression utility checks selected structural accessibility conditions.
- Cross-component tests exercise interactions that isolated component tests cannot fully cover.

These are implementation controls, not a substitute for browser and assistive-technology verification.

## 6. Known limitations

The following limitations remain explicit:

1. The DOM accessibility regression utility is a targeted structural checker, not a complete accessible-name computation engine.
2. It is not axe-core and does not replace a dedicated accessibility audit.
3. JSDOM does not reproduce real browser layout, zoom, forced-colors rendering, or assistive-technology announcements.
4. Automated focus assertions do not prove that focus indicators are visually perceivable.
5. CSS media-query presence does not prove the rendered result is usable.
6. Screen-reader behavior can differ across browser and assistive-technology combinations.
7. The automated qualification does not establish complete WCAG 2.2 conformance.
8. The F2-F-H runner transcript contained blank output at its final commit/status display. The commit and remote SHA were independently verified using separate PowerShell commands supplied for this checkpoint.

## 7. Remaining accessibility risk register

The following items remain open until actual manual evidence is recorded.

| Risk ID | Area | Remaining risk | Priority | Required evidence |
|---|---|---|---|---|
| F2F-MAN-001 | Dialog and overlays | Real-browser focus containment, background isolation and nested Escape ownership | High | Browser keyboard test and NVDA/VoiceOver session |
| F2F-MAN-002 | DropdownMenu | Native Tab/Shift+Tab behavior and nested submenu traversal may differ by browser | High | Real-browser keyboard test |
| F2F-MAN-003 | Popover | Focus entry, dismissal and restoration must be confirmed for supported content patterns | High | Browser keyboard and screen-reader test |
| F2F-MAN-004 | CommandMenu | Combobox name, expanded state, active descendant and option announcements need real AT verification | High | NVDA and VoiceOver test |
| F2F-MAN-005 | Forms and selection | Dynamic error, invalid-state and summary announcements need real AT verification | High | NVDA and VoiceOver test |
| F2F-MAN-006 | Visual accessibility | Contrast, focus visibility and selected/disabled state perception are not fully measured | High | Measured contrast and visual inspection |
| F2F-MAN-007 | Responsive and zoom | 200% and 400% zoom/reflow behavior remains unverified | High | Browser zoom qualification |
| F2F-MAN-008 | Forced colors | Actual Windows forced-colors rendering remains unverified | Medium | Windows forced-colors session |
| F2F-MAN-009 | Reduced motion | Operating-system preference and rendered transition behavior remain unverified | Medium | Reduced-motion browser session |
| F2F-ENG-001 | Nx reliability | `@gurusthalam/courses:test` was reported as flaky by Nx | Medium | Separate reproducibility investigation |

A risk may be closed only when its required evidence is attached or referenced and any discovered defect has passed retesting.

## 8. Mandatory manual qualification backlog

Manual checks must be performed in supported real browsers.

### 8.1 Keyboard and focus

- [ ] Dialog focus entry, Tab containment and focus restoration.
- [ ] Nested Dialog and overlay Escape ownership.
- [ ] DropdownMenu Arrow navigation, Home, End and typeahead.
- [ ] DropdownMenu native Tab and Shift+Tab traversal.
- [ ] Nested submenu opening, closing and parent focus restoration.
- [ ] Popover focus entry and dismissal behavior.
- [ ] Tooltip focus and pointer lifecycle.
- [ ] Tabs orientation, activation mode and disabled-tab behavior.
- [ ] CommandMenu combobox and active-option navigation.
- [ ] Checkbox, RadioGroup and Switch native keyboard behavior.
- [ ] Pagination keyboard operation and current-page announcement.
- [ ] Visible focus indicators on all interactive controls.

### 8.2 Visual and operating-system accessibility

- [ ] 100%, 200% and 400% browser zoom.
- [ ] Responsive layout and content reflow.
- [ ] Light theme visual inspection.
- [ ] Dark theme visual inspection.
- [ ] Text contrast measurements.
- [ ] Non-text contrast measurements.
- [ ] Focus-indicator visibility.
- [ ] Forced-colors/high-contrast mode on Windows.
- [ ] Reduced-motion preference.
- [ ] Dialog, menus, Popovers, forms and tables at narrow effective viewport sizes.

### 8.3 Assistive technology

- [ ] NVDA with Firefox or Chrome on Windows.
- [ ] VoiceOver with Safari on macOS or a supported Apple device.
- [ ] Dialog and nested overlay announcements.
- [ ] DropdownMenu and submenu announcements.
- [ ] Tabs and tabpanel relationships.
- [ ] CommandMenu combobox and active-option announcements.
- [ ] Form labels, invalid states and error descriptions.
- [ ] FormErrorSummary links and announcements.
- [ ] Toast and Alert dynamic announcements.
- [ ] Progress labels and values.

Every manual test must record the OS, browser, assistive-technology version, test date, scenario, expected behavior, observed behavior, result and evidence location.

Permitted results:

- `PASS`
- `FAIL`
- `BLOCKED`
- `NOT RUN`
- `N/A` with a reason

Do not mark a test as passed based solely on source inspection or JSDOM assertions.

## 9. Production checkpoint runner

The repeatable checkpoint runner is:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/phase-f2-f-i-accessibility-production-checkpoint.ps1
```

The runner verifies:

1. The current branch is `main`.
2. The current local HEAD is the expected F2-F-H checkpoint.
3. The live remote `origin/main` SHA matches that checkpoint.
4. The checkpoint commit message is correct.
5. The checkpoint contains exactly the five reviewed files.
6. The latest F2-F-H qualification transcript contains all expected PASS markers.
7. The tracked working tree has no staged or unstaged changes.

Untracked files are reported but are not treated as a failure. The runner does not stage, commit, push, modify source files, or delete untracked files.

It writes its own transcript beneath the ignored `tmp/` directory.

## 10. Checkpoint acceptance criteria

### Automated and source-control evidence

- [x] F2-F-H automated UI regression recorded as passed.
- [x] UI typecheck recorded as passed.
- [x] UI lint recorded as passed.
- [x] UI build recorded as passed.
- [x] Scoped formatting verification recorded as passed.
- [x] Git whitespace checks recorded as passed.
- [x] Commit hook completed successfully.
- [x] F2-F-H commit created.
- [x] F2-F-H commit pushed to `origin/main`.
- [x] Local HEAD and `origin/main` matched in supplied verification.
- [x] F2-F-I production checkpoint runner executed successfully.
- [ ] F2-F-I checkpoint document and runner committed and pushed.

### Manual accessibility evidence

- [ ] Real-browser keyboard qualification complete.
- [ ] Focus visibility and restoration complete.
- [ ] Zoom and reflow qualification complete.
- [ ] Light and dark theme visual qualification complete.
- [ ] Contrast measurements recorded.
- [ ] Forced-colors qualification complete.
- [ ] Reduced-motion qualification complete.
- [ ] NVDA qualification complete.
- [ ] VoiceOver qualification complete.
- [ ] All discovered defects resolved or formally accepted with accountable owners.

## 11. Final checkpoint decision

**Decision: CONDITIONAL**

The automated engineering qualification and F2-F-H source-control checkpoint are recorded as complete.

The F2-F accessibility workstream must not be represented as fully manually qualified until the remaining browser, visual and assistive-technology checks are performed and recorded.

No WCAG 2.2 conformance claim is made by this document.

F2-F-I may be closed as an automated production-evidence checkpoint after its own runner and documentation are committed and pushed. The outstanding manual qualification backlog must remain visible and owned after this checkpoint.

## 12. Sign-off

```text
Project: Gurusthalam
Workstream: F2 — Enterprise UI Library
Phase: F2-F-I — Production Checkpoint

F2-F-H predecessor commit:
1914e48b7acdc3257ff2332b4b59c1d6b0eabf6b

F2-F-I checkpoint commit:
(To be completed after commit)

Automated qualification:
PASS — based on recorded F2-F-H evidence

Manual browser qualification:
INCOMPLETE — evidence outstanding

Assistive-technology qualification:
INCOMPLETE — evidence outstanding

Known engineering warning:
Nx reported @gurusthalam/courses:test as a flaky task.

Final decision:
CONDITIONAL

Checkpoint owner:
(To be completed)

Checkpoint date:
(To be completed)

Outstanding risks and owners:
(To be completed)
```
