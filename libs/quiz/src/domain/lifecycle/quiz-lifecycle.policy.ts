import {
  QuizStatus,
  type QuizStatus as QuizStatusValue,
} from '../enums/quiz-status.js';

/**
 * Immutable Quiz lifecycle transition graph.
 *
 * DRAFT
 *   -> PUBLISHED
 *
 * PUBLISHED
 *   -> ARCHIVED
 *
 * ARCHIVED
 *   -> terminal
 *
 * This policy defines lifecycle eligibility only.
 *
 * It deliberately does not define:
 * - publication readiness;
 * - QuizVersion creation or revision;
 * - aggregate mutation;
 * - authorization or tenant access;
 * - persistence or transactions;
 * - domain event recording or dispatch;
 * - Attempt admission or execution.
 *
 * A subsequent immutable QuizVersion may be created without
 * changing the logical Quiz lifecycle status.
 */
const QUIZ_LIFECYCLE_TRANSITIONS: Readonly<
  Record<QuizStatusValue, readonly QuizStatusValue[]>
> = Object.freeze({
  [QuizStatus.DRAFT]: Object.freeze([QuizStatus.PUBLISHED]),

  [QuizStatus.PUBLISHED]: Object.freeze([QuizStatus.ARCHIVED]),

  [QuizStatus.ARCHIVED]: Object.freeze([]),
});

/**
 * Returns whether the requested Quiz lifecycle transition is allowed.
 *
 * This function evaluates eligibility only. It does not mutate a
 * Quiz aggregate, perform authorization, or evaluate publication readiness.
 */
export function canTransitionQuizLifecycle(
  currentStatus: QuizStatusValue,
  nextStatus: QuizStatusValue,
): boolean {
  return QUIZ_LIFECYCLE_TRANSITIONS[currentStatus].includes(nextStatus);
}

/**
 * Returns the lifecycle states immediately reachable from the supplied
 * Quiz lifecycle status.
 *
 * A defensive copy prevents consumers from mutating the canonical policy.
 */
export function getAllowedQuizLifecycleTransitions(
  currentStatus: QuizStatusValue,
): readonly QuizStatusValue[] {
  return [...QUIZ_LIFECYCLE_TRANSITIONS[currentStatus]];
}

/**
 * Determines whether a Quiz lifecycle status is terminal.
 *
 * ARCHIVED is terminal and therefore has no allowed outgoing transitions.
 */
export function isTerminalQuizLifecycleStatus(
  status: QuizStatusValue,
): boolean {
  return QUIZ_LIFECYCLE_TRANSITIONS[status].length === 0;
}

/**
 * Public immutable snapshot of the canonical Quiz lifecycle graph.
 *
 * The graph and each transition array are frozen. Consumers requiring
 * a mutable working collection must use the defensive-copy accessor.
 */
export { QUIZ_LIFECYCLE_TRANSITIONS };
