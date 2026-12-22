import { describe, expect, it } from 'vitest';

import { QUIZ_STATUSES, QuizStatus, isQuizStatus } from './quiz-status.js';

describe('QuizStatus', () => {
  it('exposes the canonical Quiz lifecycle states', () => {
    expect(QuizStatus).toEqual({
      DRAFT: 'DRAFT',
      PUBLISHED: 'PUBLISHED',
      ARCHIVED: 'ARCHIVED',
    });
  });

  it('exposes the canonical immutable status list', () => {
    expect(QUIZ_STATUSES).toEqual([
      QuizStatus.DRAFT,
      QuizStatus.PUBLISHED,
      QuizStatus.ARCHIVED,
    ]);

    expect(Object.isFrozen(QUIZ_STATUSES)).toBe(true);
  });

  it.each([QuizStatus.DRAFT, QuizStatus.PUBLISHED, QuizStatus.ARCHIVED])(
    'recognizes supported status %s',
    (status) => {
      expect(isQuizStatus(status)).toBe(true);
    },
  );

  it.each([undefined, null, '', 'draft', 'PUBLISH', 'DELETED', 1, {}, []])(
    'rejects unsupported status value %#',
    (value) => {
      expect(isQuizStatus(value)).toBe(false);
    },
  );

  it('does not recognize generic or unrelated lifecycle states', () => {
    expect(isQuizStatus('IN_REVIEW')).toBe(false);
    expect(isQuizStatus('UNPUBLISHED')).toBe(false);
    expect(isQuizStatus('CANCELLED')).toBe(false);
  });
});
