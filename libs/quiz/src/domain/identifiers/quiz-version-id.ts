import { randomUUID } from 'node:crypto';

/**
 * Opaque identity of one immutable Quiz version.
 *
 * QuizVersionId identifies a specific Quiz revision.
 *
 * It is distinct from QuizId, which identifies the stable Quiz aggregate.
 *
 * Version ordering is represented separately by QuizVersionNumber.
 * This identifier carries no ordering semantics.
 *
 * Generated values use UUIDs. Rehydrated values remain opaque canonical
 * strings and are not restricted to UUID syntax.
 */
export class QuizVersionId {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
    Object.freeze(this);
  }

  /**
   * Generates a new Quiz version identity.
   */
  static generate(): QuizVersionId {
    return new QuizVersionId(randomUUID());
  }

  /**
   * Rehydrates an existing Quiz version identity.
   */
  static from(value: string): QuizVersionId {
    if (typeof value !== 'string' || value.length === 0) {
      throw new TypeError('QuizVersionId must be a non-empty string.');
    }

    if (value.trim().length === 0) {
      throw new TypeError('QuizVersionId must be a non-empty string.');
    }

    if (value.trim() !== value) {
      throw new TypeError(
        'QuizVersionId must not contain leading or trailing whitespace.',
      );
    }

    return new QuizVersionId(value);
  }

  /**
   * Determines whether a primitive value can represent a QuizVersionId.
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

  equals(other: QuizVersionId): boolean {
    return other instanceof QuizVersionId && this.value === other.value;
  }
}
