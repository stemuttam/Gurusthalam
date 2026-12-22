import { describe, expect, it } from 'vitest';
import { QuizStatus } from '../enums/quiz-status.js';
import { getQuizLifecycleCapabilities } from './quiz-lifecycle.capabilities.js';

describe('Quiz lifecycle capabilities', () => {
  it('projects DRAFT lifecycle capabilities', () => {
    const capabilities = getQuizLifecycleCapabilities(QuizStatus.DRAFT);

    expect(capabilities.currentStatus).toBe(QuizStatus.DRAFT);
    expect(capabilities.allowedNextStatuses).toEqual([QuizStatus.PUBLISHED]);
    expect(capabilities.isTerminal).toBe(false);
    expect(capabilities.canTransitionTo(QuizStatus.PUBLISHED)).toBe(true);
    expect(capabilities.canTransitionTo(QuizStatus.ARCHIVED)).toBe(false);
  });

  it('projects PUBLISHED lifecycle capabilities', () => {
    const capabilities = getQuizLifecycleCapabilities(QuizStatus.PUBLISHED);

    expect(capabilities.currentStatus).toBe(QuizStatus.PUBLISHED);
    expect(capabilities.allowedNextStatuses).toEqual([QuizStatus.ARCHIVED]);
    expect(capabilities.isTerminal).toBe(false);
    expect(capabilities.canTransitionTo(QuizStatus.ARCHIVED)).toBe(true);
    expect(capabilities.canTransitionTo(QuizStatus.DRAFT)).toBe(false);
  });

  it('projects ARCHIVED lifecycle capabilities', () => {
    const capabilities = getQuizLifecycleCapabilities(QuizStatus.ARCHIVED);

    expect(capabilities.currentStatus).toBe(QuizStatus.ARCHIVED);
    expect(capabilities.allowedNextStatuses).toEqual([]);
    expect(capabilities.isTerminal).toBe(true);
    expect(capabilities.canTransitionTo(QuizStatus.DRAFT)).toBe(false);
    expect(capabilities.canTransitionTo(QuizStatus.PUBLISHED)).toBe(false);
    expect(capabilities.canTransitionTo(QuizStatus.ARCHIVED)).toBe(false);
  });

  it('freezes the capability object', () => {
    const capabilities = getQuizLifecycleCapabilities(QuizStatus.DRAFT);

    expect(Object.isFrozen(capabilities)).toBe(true);
  });

  it('freezes the allowed next statuses collection', () => {
    const capabilities = getQuizLifecycleCapabilities(QuizStatus.DRAFT);

    expect(Object.isFrozen(capabilities.allowedNextStatuses)).toBe(true);
  });

  it('returns a detached allowed-status collection for each projection', () => {
    const first = getQuizLifecycleCapabilities(QuizStatus.DRAFT);
    const second = getQuizLifecycleCapabilities(QuizStatus.DRAFT);

    expect(first.allowedNextStatuses).not.toBe(second.allowedNextStatuses);
    expect(first.allowedNextStatuses).toEqual(second.allowedNextStatuses);
  });

  it('does not expose a mutable policy collection', () => {
    const capabilities = getQuizLifecycleCapabilities(QuizStatus.DRAFT);

    expect(Object.isFrozen(capabilities.allowedNextStatuses)).toBe(true);
    expect(() => {
      (capabilities.allowedNextStatuses as QuizStatus[]).push(
        QuizStatus.ARCHIVED,
      );
    }).toThrow(TypeError);

    expect(capabilities.allowedNextStatuses).toEqual([QuizStatus.PUBLISHED]);
  });

  it('delegates transition checks to the canonical lifecycle policy', () => {
    const draft = getQuizLifecycleCapabilities(QuizStatus.DRAFT);
    const published = getQuizLifecycleCapabilities(QuizStatus.PUBLISHED);
    const archived = getQuizLifecycleCapabilities(QuizStatus.ARCHIVED);

    expect(draft.canTransitionTo(QuizStatus.PUBLISHED)).toBe(true);
    expect(published.canTransitionTo(QuizStatus.ARCHIVED)).toBe(true);
    expect(archived.canTransitionTo(QuizStatus.DRAFT)).toBe(false);
  });

  it('does not change its snapshot when another projection is created', () => {
    const draft = getQuizLifecycleCapabilities(QuizStatus.DRAFT);

    getQuizLifecycleCapabilities(QuizStatus.ARCHIVED);

    expect(draft.currentStatus).toBe(QuizStatus.DRAFT);
    expect(draft.allowedNextStatuses).toEqual([QuizStatus.PUBLISHED]);
    expect(draft.isTerminal).toBe(false);
  });
});
