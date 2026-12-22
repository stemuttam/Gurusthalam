/**
 * One-based position of a section or item within its owning collection.
 *
 * Positions are ordering attributes, not identities. They may change when
 * composition is reordered; QuizSectionId and QuizItemId remain stable.
 */
export class QuizCompositionPosition {
  static readonly MIN_VALUE = 1;
  static readonly MAX_VALUE = Number.MAX_SAFE_INTEGER;

  readonly value: number;

  private constructor(value: number) {
    this.value = value;
    Object.freeze(this);
  }

  static first(): QuizCompositionPosition {
    return new QuizCompositionPosition(QuizCompositionPosition.MIN_VALUE);
  }

  static from(value: number): QuizCompositionPosition {
    if (!QuizCompositionPosition.isValid(value)) {
      throw new TypeError(
        'QuizCompositionPosition must be a positive safe integer.',
      );
    }

    return new QuizCompositionPosition(value);
  }

  static isValid(value: unknown): value is number {
    return (
      typeof value === 'number' &&
      Number.isSafeInteger(value) &&
      value >= QuizCompositionPosition.MIN_VALUE
    );
  }

  equals(other: QuizCompositionPosition): boolean {
    return (
      other instanceof QuizCompositionPosition && this.value === other.value
    );
  }

  toNumber(): number {
    return this.value;
  }

  toString(): string {
    return String(this.value);
  }
}

Object.freeze(QuizCompositionPosition);
