import { randomUUID } from 'node:crypto';

/**
 * Opaque identity of a Quiz aggregate.
 *
 * QuizId identifies the stable Quiz entity across all of its versions.
 *
 * It is intentionally distinct from:
 * - AssessmentId
 * - QuestionId
 * - QuizVersionId
 * - Course assessment references
 *
 * Generated values use UUIDs. Rehydrated values remain opaque canonical
 * strings and are not restricted to UUID syntax.
 *
 * Persistence-specific identifier representations must not leak into
 * the Quiz domain.
 */
export class QuizId {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
    Object.freeze(this);
  }

  /**
   * Generates a new Quiz identity.
   */
  static generate(): QuizId {
    return new QuizId(randomUUID());
  }

  /**
   * Rehydrates an existing Quiz identity.
   *
   * The supplied canonical value is preserved exactly.
   */
  static from(value: string): QuizId {
    if (typeof value !== 'string' || value.length === 0) {
      throw new TypeError('QuizId must be a non-empty string.');
    }

    if (value.trim().length === 0) {
      throw new TypeError('QuizId must be a non-empty string.');
    }

    if (value.trim() !== value) {
      throw new TypeError(
        'QuizId must not contain leading or trailing whitespace.',
      );
    }

    return new QuizId(value);
  }

  /**
   * Determines whether a primitive value can represent a QuizId.
   */
  static isValid(value: unknown): value is string {
    return (
      typeof value === 'string' &&
      value.length > 0 &&
      value.trim().length > 0 &&
      value.trim() === value
    );
  }

  toString(): string {
    return this.value;
  }

  equals(other: QuizId): boolean {
    return other instanceof QuizId && this.value === other.value;
  }
}
