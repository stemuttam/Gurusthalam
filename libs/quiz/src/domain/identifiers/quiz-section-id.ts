import { randomUUID } from 'node:crypto';

/**
 * Opaque identity of a Quiz composition section.
 *
 * QuizSectionId is an independently generated identity. It is not
 * derived from QuizId or QuizVersionId.
 *
 * Its owning Quiz and its presence in a particular Quiz version are
 * established by the Quiz aggregate.
 *
 * The identity is intended to remain stable across structural changes
 * such as reordering or moving a section.
 *
 * Generated values use UUIDs. Rehydrated values remain opaque canonical
 * strings and are not restricted to UUID syntax.
 */
export class QuizSectionId {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
    Object.freeze(this);
  }

  static generate(): QuizSectionId {
    return new QuizSectionId(randomUUID());
  }

  static from(value: string): QuizSectionId {
    if (typeof value !== 'string' || value.length === 0) {
      throw new TypeError('QuizSectionId must be a non-empty string.');
    }

    if (value.trim().length === 0) {
      throw new TypeError('QuizSectionId must be a non-empty string.');
    }

    if (value.trim() !== value) {
      throw new TypeError(
        'QuizSectionId must not contain leading or trailing whitespace.',
      );
    }

    return new QuizSectionId(value);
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

  equals(other: QuizSectionId): boolean {
    return other instanceof QuizSectionId && this.value === other.value;
  }
}
