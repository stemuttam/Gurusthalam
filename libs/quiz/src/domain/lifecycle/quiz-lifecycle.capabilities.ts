import { type QuizStatus as QuizStatusValue } from '../enums/quiz-status.js';
import {
  canTransitionQuizLifecycle,
  getAllowedQuizLifecycleTransitions,
  isTerminalQuizLifecycleStatus,
} from './quiz-lifecycle.policy.js';

/**
 * Immutable read-side representation of the lifecycle capabilities
 * available to a Quiz at a particular lifecycle status.
 *
 * This contract composes the canonical lifecycle policy.
 * It does not introduce a second transition graph or state machine.
 *
 * It contains no persistence, transport, authorization, publication
 * readiness, aggregate mutation, or workflow execution concerns.
 */
export interface QuizLifecycleCapabilities {
  readonly currentStatus: QuizStatusValue;
  readonly allowedNextStatuses: readonly QuizStatusValue[];
  readonly isTerminal: boolean;
  readonly canTransitionTo: (nextStatus: QuizStatusValue) => boolean;
}

/**
 * Creates an immutable projection of the capabilities available
 * from the supplied Quiz lifecycle status.
 *
 * The returned status list is a detached, frozen snapshot.
 * The transition predicate delegates to the canonical lifecycle policy.
 *
 * This function does not:
 * - mutate a Quiz aggregate;
 * - authorize a user or tenant;
 * - evaluate publication readiness;
 * - create or publish a QuizVersion;
 * - persist data or emit domain events.
 */
export function getQuizLifecycleCapabilities(
  currentStatus: QuizStatusValue,
): QuizLifecycleCapabilities {
  const allowedNextStatuses = Object.freeze([
    ...getAllowedQuizLifecycleTransitions(currentStatus),
  ]);

  return Object.freeze({
    currentStatus,
    allowedNextStatuses,
    isTerminal: isTerminalQuizLifecycleStatus(currentStatus),
    canTransitionTo: (nextStatus: QuizStatusValue): boolean =>
      canTransitionQuizLifecycle(currentStatus, nextStatus),
  });
}
