import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './Tabs.js';

describe('Tabs', () => {
  function renderTabs() {
    return render(
      <Tabs defaultValue="overview">
        <TabsList label="Course sections">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="resources">Resources</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview content</TabsContent>
        <TabsContent value="lessons">Lessons content</TabsContent>
        <TabsContent value="resources">Resources content</TabsContent>
      </Tabs>,
    );
  }

  it('renders the selected tab and its panel', () => {
    renderTabs();

    expect(
      screen
        .getByRole('tab', { name: 'Overview' })
        .getAttribute('aria-selected'),
    ).toBe('true');

    expect(screen.getByRole('tabpanel').textContent).toBe('Overview content');
  });

  it('changes the selected tab when a trigger is clicked', () => {
    renderTabs();

    fireEvent.click(screen.getByRole('tab', { name: 'Lessons' }));

    expect(
      screen
        .getByRole('tab', { name: 'Lessons' })
        .getAttribute('aria-selected'),
    ).toBe('true');

    expect(screen.getByRole('tabpanel').textContent).toBe('Lessons content');
  });

  it('supports arrow-key navigation in automatic mode', () => {
    renderTabs();

    const overview = screen.getByRole('tab', { name: 'Overview' });
    act(() => {
      overview.focus();
    });

    fireEvent.keyDown(overview, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(
      screen.getByRole('tab', { name: 'Lessons' }),
    );

    expect(
      screen
        .getByRole('tab', { name: 'Lessons' })
        .getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('supports Home and End navigation', () => {
    renderTabs();

    const overview = screen.getByRole('tab', { name: 'Overview' });
    act(() => {
      overview.focus();
    });

    fireEvent.keyDown(overview, { key: 'End' });

    expect(document.activeElement).toBe(
      screen.getByRole('tab', { name: 'Resources' }),
    );

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Resources' }), {
      key: 'Home',
    });

    expect(document.activeElement).toBe(overview);
  });

  it('supports controlled values', () => {
    const onValueChange = vi.fn();

    render(
      <Tabs value="overview" onValueChange={onValueChange}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Lessons' }));

    expect(onValueChange).toHaveBeenCalledWith('lessons');
    expect(screen.getByRole('tabpanel').textContent).toBe('Overview panel');
  });

  it('associates each tab with its corresponding panel', () => {
    renderTabs();

    const tab = screen.getByRole('tab', { name: 'Overview' });
    const panel = screen.getByRole('tabpanel');

    expect(tab.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
  });

  it('uses vertical orientation and supports vertical arrow navigation', () => {
    render(
      <Tabs defaultValue="overview" orientation="vertical">
        <TabsList label="Vertical sections">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    const list = screen.getByRole('tablist');

    expect(list.getAttribute('aria-orientation')).toBe('vertical');

    const overview = screen.getByRole('tab', { name: 'Overview' });
    act(() => {
      overview.focus();
    });

    fireEvent.keyDown(overview, { key: 'ArrowDown' });

    expect(document.activeElement).toBe(
      screen.getByRole('tab', { name: 'Lessons' }),
    );
  });

  it('does not activate a tab during keyboard navigation in manual mode', () => {
    render(
      <Tabs defaultValue="overview" activationMode="manual">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    const overview = screen.getByRole('tab', { name: 'Overview' });
    const lessons = screen.getByRole('tab', { name: 'Lessons' });

    act(() => {
      overview.focus();
    });
    fireEvent.keyDown(overview, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(lessons);
    expect(overview.getAttribute('aria-selected')).toBe('true');
    expect(lessons.getAttribute('aria-selected')).toBe('false');
  });

  it('activates a manually navigated tab when clicked', () => {
    render(
      <Tabs defaultValue="overview" activationMode="manual">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Lessons' }));

    expect(
      screen
        .getByRole('tab', { name: 'Lessons' })
        .getAttribute('aria-selected'),
    ).toBe('true');

    expect(screen.getByRole('tabpanel').textContent).toBe('Lessons panel');
  });

  it('skips disabled tabs during keyboard navigation', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="restricted" disabled>
            Restricted
          </TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    const overview = screen.getByRole('tab', { name: 'Overview' });
    act(() => {
      overview.focus();
    });

    fireEvent.keyDown(overview, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(
      screen.getByRole('tab', { name: 'Lessons' }),
    );
  });

  it('keeps roving tab stops independent across multiple tablists', () => {
    render(
      <Tabs defaultValue="shared-disabled">
        <TabsList label="First navigation">
          <TabsTrigger value="shared-disabled" disabled>
            First disabled
          </TabsTrigger>
          <TabsTrigger value="first-enabled">First enabled</TabsTrigger>
          <TabsTrigger value="first-other">First other</TabsTrigger>
        </TabsList>

        <TabsList label="Second navigation">
          <TabsTrigger value="shared-disabled" disabled>
            Second disabled
          </TabsTrigger>
          <TabsTrigger value="second-enabled">Second enabled</TabsTrigger>
          <TabsTrigger value="second-other">Second other</TabsTrigger>
        </TabsList>

        <TabsContent value="shared-disabled">Shared panel</TabsContent>
      </Tabs>,
    );

    expect(
      screen
        .getByRole('tab', { name: 'First enabled' })
        .getAttribute('tabindex'),
    ).toBe('0');

    expect(
      screen
        .getByRole('tab', { name: 'Second enabled' })
        .getAttribute('tabindex'),
    ).toBe('0');

    expect(
      screen.getByRole('tab', { name: 'First other' }).getAttribute('tabindex'),
    ).toBe('-1');

    expect(
      screen
        .getByRole('tab', { name: 'Second other' })
        .getAttribute('tabindex'),
    ).toBe('-1');
  });

  it('moves focus to the nearest enabled tab when the focused tab is removed', () => {
    const renderTree = (includeLessons: boolean) => (
      <Tabs defaultValue="overview">
        <TabsList label="Course sections">
          <TabsTrigger value="overview">Overview</TabsTrigger>

          {includeLessons ? (
            <TabsTrigger value="lessons">Lessons</TabsTrigger>
          ) : null}

          <TabsTrigger value="resources">Resources</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="resources">Resources panel</TabsContent>
      </Tabs>
    );

    const { rerender } = render(renderTree(true));

    const lessons = screen.getByRole('tab', { name: 'Lessons' });
    act(() => {
      lessons.focus();
    });

    expect(document.activeElement).toBe(lessons);

    rerender(renderTree(false));

    expect(document.activeElement).toBe(
      screen.getByRole('tab', { name: 'Resources' }),
    );
  });

  it('moves focus when the currently focused tab becomes disabled', () => {
    const renderTree = (lessonsDisabled: boolean) => (
      <Tabs defaultValue="overview">
        <TabsList label="Course sections">
          <TabsTrigger value="overview">Overview</TabsTrigger>

          <TabsTrigger value="lessons" disabled={lessonsDisabled}>
            Lessons
          </TabsTrigger>

          <TabsTrigger value="resources">Resources</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="resources">Resources panel</TabsContent>
      </Tabs>
    );

    const { rerender } = render(renderTree(false));

    const lessons = screen.getByRole('tab', { name: 'Lessons' });
    act(() => {
      lessons.focus();
    });

    expect(document.activeElement).toBe(lessons);

    rerender(renderTree(true));

    expect(document.activeElement).toBe(
      screen.getByRole('tab', { name: 'Resources' }),
    );
  });

  it('preserves focus on an existing tab when another tab is inserted', () => {
    const renderTree = (includeIntroduction: boolean) => (
      <Tabs defaultValue="overview">
        <TabsList label="Course sections">
          {includeIntroduction ? (
            <TabsTrigger value="introduction">Introduction</TabsTrigger>
          ) : null}

          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>
    );

    const { rerender } = render(renderTree(false));

    const lessons = screen.getByRole('tab', { name: 'Lessons' });
    act(() => {
      lessons.focus();
    });

    rerender(renderTree(true));

    expect(document.activeElement).toBe(
      screen.getByRole('tab', { name: 'Lessons' }),
    );
  });

  it('does not steal focus when the user deliberately moves outside the tablist', () => {
    const renderTree = (includeLessons: boolean) => (
      <>
        <button type="button">Outside control</button>

        <Tabs defaultValue="overview">
          <TabsList label="Course sections">
            <TabsTrigger value="overview">Overview</TabsTrigger>

            {includeLessons ? (
              <TabsTrigger value="lessons">Lessons</TabsTrigger>
            ) : null}

            <TabsTrigger value="resources">Resources</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">Overview panel</TabsContent>
          <TabsContent value="resources">Resources panel</TabsContent>
        </Tabs>
      </>
    );

    const { rerender } = render(renderTree(true));

    const lessons = screen.getByRole('tab', { name: 'Lessons' });
    const outsideControl = screen.getByRole('button', {
      name: 'Outside control',
    });

    act(() => {
      lessons.focus();
    });
    act(() => {
      outsideControl.focus();
    });

    rerender(renderTree(false));

    expect(document.activeElement).toBe(outsideControl);
  });

  it('keeps the selected tab as the tab stop when selection changes', () => {
    function ControlledTabs() {
      const [selected, setSelected] = useState('overview');

      return (
        <Tabs value={selected} onValueChange={setSelected}>
          <TabsList label="Course sections">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="lessons">Lessons</TabsTrigger>
            <TabsTrigger value="resources">Resources</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">Overview panel</TabsContent>
          <TabsContent value="lessons">Lessons panel</TabsContent>
          <TabsContent value="resources">Resources panel</TabsContent>
        </Tabs>
      );
    }

    render(<ControlledTabs />);

    fireEvent.click(screen.getByRole('tab', { name: 'Lessons' }));

    expect(
      screen.getByRole('tab', { name: 'Lessons' }).getAttribute('tabindex'),
    ).toBe('0');

    expect(
      screen.getByRole('tab', { name: 'Overview' }).getAttribute('tabindex'),
    ).toBe('-1');
  });

  it('keeps force-mounted inactive panels in the DOM but hidden', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" forceMount>
          Overview panel
        </TabsContent>

        <TabsContent value="lessons" forceMount>
          Lessons panel
        </TabsContent>
      </Tabs>,
    );

    const overviewPanel = screen.getByText('Overview panel');
    const lessonsPanel = screen.getByText('Lessons panel');

    expect(overviewPanel.closest('[role="tabpanel"]')).toBeTruthy();
    expect(lessonsPanel.closest('[role="tabpanel"]')).toBeTruthy();

    expect(
      lessonsPanel.closest('[role="tabpanel"]')?.hasAttribute('hidden'),
    ).toBe(true);
  });

  it('preserves a consumer-provided aria-label on the tablist', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList aria-label="Learning content navigation">
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">Overview panel</TabsContent>
      </Tabs>,
    );

    expect(screen.getByRole('tablist').getAttribute('aria-label')).toBe(
      'Learning content navigation',
    );
  });

  it('supports aria-labelledby on the tablist without adding a competing default label', () => {
    render(
      <Tabs defaultValue="overview">
        <span id="course-tablist-label">Course navigation</span>
        <TabsList aria-labelledby="course-tablist-label">
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">Overview panel</TabsContent>
      </Tabs>,
    );

    const tablist = screen.getByRole('tablist', {
      name: 'Course navigation',
    });

    expect(tablist.getAttribute('aria-labelledby')).toBe(
      'course-tablist-label',
    );
    expect(tablist.hasAttribute('aria-label')).toBe(false);
  });

  it('retains the default tablist accessible name when no explicit name is supplied', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">Overview panel</TabsContent>
      </Tabs>,
    );

    expect(screen.getByRole('tablist', { name: 'Tabs' })).toBeTruthy();
  });

  it('generates safe, matching tab and panel IDs for values with spaces and punctuation', () => {
    render(
      <Tabs defaultValue="course overview/2026">
        <TabsList>
          <TabsTrigger value="course overview/2026">
            Course overview
          </TabsTrigger>
        </TabsList>
        <TabsContent value="course overview/2026">
          Course overview panel
        </TabsContent>
      </Tabs>,
    );

    const tab = screen.getByRole('tab', { name: 'Course overview' });
    const panel = screen.getByRole('tabpanel');

    expect(tab.id).not.toMatch(/\s/);
    expect(panel.id).not.toMatch(/\s/);
    expect(tab.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
  });

  it('does not let a nested tablist handle its keyboard events in the parent tablist', () => {
    render(
      <Tabs defaultValue="outer-one">
        <TabsList label="Outer sections">
          <TabsTrigger value="outer-one">Outer one</TabsTrigger>
          <TabsTrigger value="outer-two">Outer two</TabsTrigger>
        </TabsList>

        <TabsContent value="outer-one">
          <Tabs defaultValue="inner-one">
            <TabsList label="Inner sections">
              <TabsTrigger value="inner-one">Inner one</TabsTrigger>
              <TabsTrigger value="inner-two">Inner two</TabsTrigger>
            </TabsList>

            <TabsContent value="inner-one">Inner one panel</TabsContent>
            <TabsContent value="inner-two">Inner two panel</TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="outer-two">Outer two panel</TabsContent>
      </Tabs>,
    );

    const innerOne = screen.getByRole('tab', { name: 'Inner one' });
    const innerTwo = screen.getByRole('tab', { name: 'Inner two' });
    const outerOne = screen.getByRole('tab', { name: 'Outer one' });

    act(() => {
      innerOne.focus();
    });
    fireEvent.keyDown(innerOne, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(innerTwo);
    expect(
      screen
        .getByRole('tab', { name: 'Outer one' })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(outerOne).toBeTruthy();
  });

  it('starts at the first enabled tab when ArrowRight is pressed from outside the tab sequence', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="resources">Resources</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
        <TabsContent value="resources">Resources panel</TabsContent>
      </Tabs>,
    );

    const list = screen.getByRole('tablist');

    fireEvent.keyDown(list, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(
      screen.getByRole('tab', { name: 'Overview' }),
    );
  });

  it('uses the first enabled tab as the tab stop when the selected tab is disabled', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview" disabled>
            Overview
          </TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="resources">Resources</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
        <TabsContent value="resources">Resources panel</TabsContent>
      </Tabs>,
    );

    const overview = screen.getByRole('tab', {
      name: 'Overview',
    }) as HTMLButtonElement;

    const lessons = screen.getByRole('tab', {
      name: 'Lessons',
    }) as HTMLButtonElement;

    const resources = screen.getByRole('tab', {
      name: 'Resources',
    }) as HTMLButtonElement;

    expect(overview.disabled).toBe(true);
    expect(overview.getAttribute('tabindex')).toBe('-1');
    expect(overview.getAttribute('aria-selected')).toBe('true');

    expect(lessons.disabled).toBe(false);
    expect(lessons.getAttribute('tabindex')).toBe('0');

    expect(resources.disabled).toBe(false);
    expect(resources.getAttribute('tabindex')).toBe('-1');
  });

  it('recalculates the tab stop when the selected tab becomes disabled or enabled', () => {
    const { rerender } = render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    const overview = screen.getByRole('tab', {
      name: 'Overview',
    }) as HTMLButtonElement;

    const lessons = screen.getByRole('tab', {
      name: 'Lessons',
    }) as HTMLButtonElement;

    expect(overview.getAttribute('tabindex')).toBe('0');
    expect(lessons.getAttribute('tabindex')).toBe('-1');

    rerender(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview" disabled>
            Overview
          </TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    expect(overview.disabled).toBe(true);
    expect(overview.getAttribute('tabindex')).toBe('-1');
    expect(lessons.getAttribute('tabindex')).toBe('0');

    rerender(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    expect(overview.disabled).toBe(false);
    expect(overview.getAttribute('tabindex')).toBe('0');
    expect(lessons.getAttribute('tabindex')).toBe('-1');
  });

  it('updates the roving tab stop when focus moves in manual activation mode', () => {
    render(
      <Tabs defaultValue="overview" activationMode="manual">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="resources">Resources</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
        <TabsContent value="resources">Resources panel</TabsContent>
      </Tabs>,
    );

    const overview = screen.getByRole('tab', { name: 'Overview' });
    const lessons = screen.getByRole('tab', { name: 'Lessons' });

    act(() => {
      overview.focus();
    });

    fireEvent.keyDown(overview, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(lessons);
    expect(lessons.getAttribute('tabindex')).toBe('0');
    expect(overview.getAttribute('tabindex')).toBe('-1');

    expect(overview.getAttribute('aria-selected')).toBe('true');
    expect(lessons.getAttribute('aria-selected')).toBe('false');
  });

  it('restores the selected tab as the tab stop when focus leaves a manual tablist', () => {
    render(
      <>
        <button type="button">Outside control</button>

        <Tabs defaultValue="overview" activationMode="manual">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="lessons">Lessons</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">Overview panel</TabsContent>
          <TabsContent value="lessons">Lessons panel</TabsContent>
        </Tabs>
      </>,
    );

    const overview = screen.getByRole('tab', { name: 'Overview' });
    const lessons = screen.getByRole('tab', { name: 'Lessons' });
    const outside = screen.getByRole('button', { name: 'Outside control' });

    act(() => {
      overview.focus();
    });

    fireEvent.keyDown(overview, { key: 'ArrowRight' });

    expect(lessons.getAttribute('tabindex')).toBe('0');

    act(() => {
      outside.focus();
    });

    expect(document.activeElement).toBe(outside);
    expect(overview.getAttribute('tabindex')).toBe('0');
    expect(lessons.getAttribute('tabindex')).toBe('-1');
  });

  it('does not expose aria-controls for an unmounted inactive panel', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    const overview = screen.getByRole('tab', { name: 'Overview' });
    const lessons = screen.getByRole('tab', { name: 'Lessons' });
    const panel = screen.getByRole('tabpanel');

    expect(overview.getAttribute('aria-controls')).toBe(panel.id);
    expect(lessons.hasAttribute('aria-controls')).toBe(false);
  });

  it('adds aria-controls when an inactive panel becomes mounted', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="lessons">Lessons panel</TabsContent>
      </Tabs>,
    );

    const lessons = screen.getByRole('tab', { name: 'Lessons' });

    expect(lessons.hasAttribute('aria-controls')).toBe(false);

    fireEvent.click(lessons);

    const panel = screen.getByRole('tabpanel');

    expect(lessons.getAttribute('aria-controls')).toBe(panel.id);
    expect(panel.getAttribute('aria-labelledby')).toBe(lessons.id);
  });

  it('preserves aria-controls relationships for force-mounted inactive panels', () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" forceMount>
          Overview panel
        </TabsContent>

        <TabsContent value="lessons" forceMount>
          Lessons panel
        </TabsContent>
      </Tabs>,
    );

    const overview = screen.getByRole('tab', { name: 'Overview' });
    const lessons = screen.getByRole('tab', { name: 'Lessons' });

    const overviewPanel = document.getElementById(
      overview.getAttribute('aria-controls') ?? '',
    );

    const lessonsPanel = document.getElementById(
      lessons.getAttribute('aria-controls') ?? '',
    );

    expect(overviewPanel).not.toBeNull();
    expect(lessonsPanel).not.toBeNull();

    expect(overviewPanel?.hasAttribute('hidden')).toBe(false);
    expect(lessonsPanel?.hasAttribute('hidden')).toBe(true);
  });

  it('generates unique tab IDs when multiple tablists contain the same value', () => {
    render(
      <Tabs defaultValue="shared">
        <TabsList label="First navigation">
          <TabsTrigger value="shared">First shared tab</TabsTrigger>
          <TabsTrigger value="first-other">First other</TabsTrigger>
        </TabsList>

        <TabsList label="Second navigation">
          <TabsTrigger value="shared">Second shared tab</TabsTrigger>
          <TabsTrigger value="second-other">Second other</TabsTrigger>
        </TabsList>

        <TabsContent value="shared">Shared panel</TabsContent>
      </Tabs>,
    );

    const firstTab = screen.getByRole('tab', { name: 'First shared tab' });
    const secondTab = screen.getByRole('tab', { name: 'Second shared tab' });

    expect(firstTab.id).not.toBe(secondTab.id);

    const allIds = Array.from(document.querySelectorAll('[id]')).map(
      (element) => element.id,
    );

    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('associates a panel with a registered tab when multiple tablists share a value', () => {
    render(
      <Tabs defaultValue="shared">
        <TabsList label="First navigation">
          <TabsTrigger value="shared">First shared tab</TabsTrigger>
        </TabsList>

        <TabsList label="Second navigation">
          <TabsTrigger value="shared">Second shared tab</TabsTrigger>
        </TabsList>

        <TabsContent value="shared">Shared panel</TabsContent>
      </Tabs>,
    );

    const firstTab = screen.getByRole('tab', { name: 'First shared tab' });
    const panel = screen.getByRole('tabpanel');

    expect(panel.getAttribute('aria-labelledby')).toBe(firstTab.id);
  });
});
