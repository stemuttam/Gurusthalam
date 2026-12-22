import { describe, expect, it } from 'vitest';
import {
  QUIZ_LIFECYCLE_TRANSITIONS,
  canTransitionQuizLifecycle,
  getAllowedQuizLifecycleTransitions,
  isTerminalQuizLifecycleStatus,
} from './quiz-lifecycle.policy.js';
import { QuizStatus } from '../enums/quiz-status.js';

describe('Quiz lifecycle policy', () => {
  describe('canonical transition graph', () => {
    it('defines DRAFT as transitioning only to PUBLISHED', () => {
      expect(QUIZ_LIFECYCLE_TRANSITIONS[QuizStatus.DRAFT]).toEqual([
        QuizStatus.PUBLISHED,
      ]);
    });

    it('defines PUBLISHED as transitioning only to ARCHIVED', () => {
      expect(QUIZ_LIFECYCLE_TRANSITIONS[QuizStatus.PUBLISHED]).toEqual([
        QuizStatus.ARCHIVED,
      ]);
    });

    it('defines ARCHIVED as a terminal state', () => {
      expect(QUIZ_LIFECYCLE_TRANSITIONS[QuizStatus.ARCHIVED]).toEqual([]);
    });

    it('freezes the canonical graph and every transition array', () => {
      expect(Object.isFrozen(QUIZ_LIFECYCLE_TRANSITIONS)).toBe(true);

      for (const transitions of Object.values(QUIZ_LIFECYCLE_TRANSITIONS)) {
        expect(Object.isFrozen(transitions)).toBe(true);
      }
    });
  });

  describe('canTransitionQuizLifecycle', () => {
    it.each([
      [QuizStatus.DRAFT, QuizStatus.PUBLISHED, true],
      [QuizStatus.DRAFT, QuizStatus.DRAFT, false],
      [QuizStatus.DRAFT, QuizStatus.ARCHIVED, false],
      [QuizStatus.PUBLISHED, QuizStatus.ARCHIVED, true],
      [QuizStatus.PUBLISHED, QuizStatus.DRAFT, false],
      [QuizStatus.PUBLISHED, QuizStatus.PUBLISHED, false],
      [QuizStatus.ARCHIVED, QuizStatus.DRAFT, false],
      [QuizStatus.ARCHIVED, QuizStatus.PUBLISHED, false],
      [QuizStatus.ARCHIVED, QuizStatus.ARCHIVED, false],
    ])(
      'evaluates transition from %s to %s as %s',
      (currentStatus, nextStatus, expected) => {
        expect(canTransitionQuizLifecycle(currentStatus, nextStatus)).toBe(
          expected,
        );
      },
    );
  });

  describe('getAllowedQuizLifecycleTransitions', () => {
    it('returns the allowed next status for DRAFT', () => {
      expect(getAllowedQuizLifecycleTransitions(QuizStatus.DRAFT)).toEqual([
        QuizStatus.PUBLISHED,
      ]);
    });

    it('returns the allowed next status for PUBLISHED', () => {
      expect(getAllowedQuizLifecycleTransitions(QuizStatus.PUBLISHED)).toEqual([
        QuizStatus.ARCHIVED,
      ]);
    });

    it('returns an empty list for ARCHIVED', () => {
      expect(getAllowedQuizLifecycleTransitions(QuizStatus.ARCHIVED)).toEqual(
        [],
      );
    });

    it('returns a defensive copy of the canonical transition array', () => {
      const transitions = getAllowedQuizLifecycleTransitions(QuizStatus.DRAFT);

      expect(transitions).not.toBe(
        QUIZ_LIFECYCLE_TRANSITIONS[QuizStatus.DRAFT],
      );
    });

    it('does not allow mutation of a returned copy to affect the policy', () => {
      const transitions = [
        ...getAllowedQuizLifecycleTransitions(QuizStatus.DRAFT),
      ];

      transitions.push(QuizStatus.ARCHIVED);

      expect(getAllowedQuizLifecycleTransitions(QuizStatus.DRAFT)).toEqual([
        QuizStatus.PUBLISHED,
      ]);
    });
  });

  describe('isTerminalQuizLifecycleStatus', () => {
    it('identifies DRAFT as non-terminal', () => {
      expect(isTerminalQuizLifecycleStatus(QuizStatus.DRAFT)).toBe(false);
    });

    it('identifies PUBLISHED as non-terminal', () => {
      expect(isTerminalQuizLifecycleStatus(QuizStatus.PUBLISHED)).toBe(false);
    });

    it('identifies ARCHIVED as terminal', () => {
      expect(isTerminalQuizLifecycleStatus(QuizStatus.ARCHIVED)).toBe(true);
    });
  });
});
