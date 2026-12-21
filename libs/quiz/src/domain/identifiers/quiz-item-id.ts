import { randomUUID } from 'node:crypto';

/**
 * Opaque identity of a Quiz composition item.
 *
 * QuizItemId identifies the Quiz-owned composition item, not the
 * reusable Question entity or a Question version.
 *
 * A Quiz item may reference an exact Question version. That reference
 * is a separate domain contract and is not encoded in this identifier.
 *
 * The owning Quiz and the item's presence in a particular Quiz version
 * are established by the Quiz aggregate.
 *
 * The identity is intended to remain stable across structural changes
 * such as reordering or moving an item between sections.
 */
export class QuizItemId {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
    Object.freeze(this);
  }

  static generate(): QuizItemId {
    return new QuizItemId(randomUUID());
  }

  static from(value: string): QuizItemId {
    if (typeof value !== 'string' || value.length === 0) {
      throw new TypeError('QuizItemId must be a non-empty string.');
    }

    if (value.trim().length === 0) {
      throw new TypeError('QuizItemId must be a non-empty string.');
    }

    if (value.trim() !== value) {
      throw new TypeError(
        'QuizItemId must not contain leading or trailing whitespace.',
      );
    }

    return new QuizItemId(value);
  }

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

  equals(other: QuizItemId): boolean {
    return other instanceof QuizItemId && this.value === other.value;
  }
}
