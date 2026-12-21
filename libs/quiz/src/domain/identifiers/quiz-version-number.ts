/**
 * Positive, safely representable sequential version number of a Quiz.
 *
 * QuizVersionNumber represents ordering within one owning Quiz aggregate.
 * It is not globally unique and must always be interpreted together
 * with the owning QuizId.
 *
 * The first Quiz version number is 1.
 *
 * This value object validates an individual number and provides a safe
 * successor operation. Enforcing that a new persisted Quiz version is
 * sequential belongs to the Quiz aggregate/domain operation.
 */
export class QuizVersionNumber {
  static readonly INITIAL_VALUE = 1;

  static readonly MAX_VALUE = Number.MAX_SAFE_INTEGER;

  readonly value: number;

  private constructor(value: number) {
    this.value = value;
    Object.freeze(this);
  }

  /**
   * Creates the initial version number for a new Quiz.
   */
  static initial(): QuizVersionNumber {
    return new QuizVersionNumber(QuizVersionNumber.INITIAL_VALUE);
  }

  /**
   * Rehydrates an existing positive safe-integer version number.
   *
   * No rounding, truncation, coercion, or normalization is performed.
   */
  static from(value: number): QuizVersionNumber {
    if (!QuizVersionNumber.isValid(value)) {
      throw new TypeError('QuizVersionNumber must be a positive safe integer.');
    }

    return new QuizVersionNumber(value);
  }

  /**
   * Determines whether a primitive value is a valid version number.
   */
  static isValid(value: unknown): value is number {
    return (
      typeof value === 'number' &&
      Number.isSafeInteger(value) &&
      value >= QuizVersionNumber.INITIAL_VALUE
    );
  }

  /**
   * Returns the next sequential version number.
   *
   * Throws if incrementing would exceed the safe integer range.
   */
  next(): QuizVersionNumber {
    if (this.value === QuizVersionNumber.MAX_VALUE) {
      throw new RangeError(
        'QuizVersionNumber cannot exceed Number.MAX_SAFE_INTEGER.',
      );
    }

    return new QuizVersionNumber(this.value + 1);
  }

  equals(other: QuizVersionNumber): boolean {
    return other instanceof QuizVersionNumber && this.value === other.value;
  }

  toNumber(): number {
    return this.value;
  }

  toString(): string {
    return String(this.value);
  }
}

// Protect static constants and methods from runtime reassignment.
Object.freeze(QuizVersionNumber);
