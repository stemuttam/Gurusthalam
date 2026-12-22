/**
 * Lifecycle state of the Quiz aggregate.
 *
 * Quiz owns this lifecycle independently of the generic Assessment
 * bounded context. A QuizVersion is an immutable revision and does
 * not have this lifecycle.
 */
export const QuizStatus = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  ARCHIVED: 'ARCHIVED',
} as const;

export type QuizStatus = (typeof QuizStatus)[keyof typeof QuizStatus];

/**
 * Canonical immutable list of supported Quiz lifecycle states.
 */
export const QUIZ_STATUSES = Object.freeze(
  Object.values(QuizStatus),
) as readonly QuizStatus[];

/**
 * Checks whether an unknown value is a supported Quiz lifecycle state.
 */
export function isQuizStatus(value: unknown): value is QuizStatus {
  return (
    typeof value === 'string' && QUIZ_STATUSES.includes(value as QuizStatus)
  );
}

// Protect the exported status vocabulary from runtime reassignment.
Object.freeze(QuizStatus);
