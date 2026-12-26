import { QuizId } from '../identifiers/quiz-id.js';
import { QuizVersionId } from '../identifiers/quiz-version-id.js';
import { QuizVersionNumber } from '../identifiers/quiz-version-number.js';

/**
 * Primitive representation of an exact QuizVersion reference.
 *
 * A QuizVersion reference is scoped to its owning Quiz.
 *
 * The combination of:
 * - quizId
 * - id
 * - versionNumber
 *
 * identifies one exact immutable Quiz revision.
 *
 * The version number is sequential within the owning Quiz.
 * It is not globally unique.
 */
export interface QuizVersionReferencePrimitives {
  readonly id: string;
  readonly quizId: string;
  readonly versionNumber: number;
}

/**
 * Strongly typed construction input for QuizVersionReference.
 */
export interface QuizVersionReferenceInput {
  readonly id: QuizVersionId;
  readonly quizId: QuizId;
  readonly versionNumber: QuizVersionNumber;
}

/**
 * Immutable reference to one exact QuizVersion.
 *
 * This reference is not the QuizVersion entity and does not contain
 * snapshot content, publication state, timestamps, or persistence data.
 *
 * Quiz owns the referenced identity and version-number sequence.
 */
export class QuizVersionReference {
  readonly id: QuizVersionId;
  readonly quizId: QuizId;
  readonly versionNumber: QuizVersionNumber;

  private constructor(input: QuizVersionReferenceInput) {
    this.id = input.id;
    this.quizId = input.quizId;
    this.versionNumber = input.versionNumber;

    Object.freeze(this);
  }

  /**
   * Creates an immutable reference from existing domain value objects.
   *
   * Runtime instance checks protect the boundary from untyped callers.
   */
  static create(input: unknown): QuizVersionReference {
    if (!isPlainRecord(input)) {
      throw new TypeError(
        'QuizVersionReference input must be a non-null plain object.',
      );
    }

    const expectedKeys = ['id', 'quizId', 'versionNumber'];
    const actualKeys = Object.keys(input);

    if (
      actualKeys.length !== expectedKeys.length ||
      expectedKeys.some((key) => !Object.hasOwn(input, key))
    ) {
      throw new TypeError(
        'QuizVersionReference input must contain exactly id, quizId and versionNumber.',
      );
    }

    if (!(input.id instanceof QuizVersionId)) {
      throw new TypeError(
        'QuizVersionReference id must be a QuizVersionId instance.',
      );
    }

    if (!(input.quizId instanceof QuizId)) {
      throw new TypeError(
        'QuizVersionReference quizId must be a QuizId instance.',
      );
    }

    if (!(input.versionNumber instanceof QuizVersionNumber)) {
      throw new TypeError(
        'QuizVersionReference versionNumber must be a QuizVersionNumber instance.',
      );
    }

    return new QuizVersionReference({
      id: input.id,
      quizId: input.quizId,
      versionNumber: input.versionNumber,
    });
  }

  /**
   * Rehydrates a reference from its primitive representation.
   *
   * Existing values are preserved exactly. No identity is generated,
   * no version number is incremented, and no invalid value is repaired.
   */
  static fromPrimitives(value: unknown): QuizVersionReference {
    if (!isPlainRecord(value)) {
      throw new TypeError(
        'QuizVersionReference primitives must be a non-null plain object.',
      );
    }

    const expectedKeys = ['id', 'quizId', 'versionNumber'];
    const actualKeys = Object.keys(value);

    if (
      actualKeys.length !== expectedKeys.length ||
      expectedKeys.some((key) => !Object.hasOwn(value, key))
    ) {
      throw new TypeError(
        'QuizVersionReference primitives must contain exactly id, quizId and versionNumber.',
      );
    }

    if (!QuizVersionId.isValid(value.id)) {
      throw new TypeError(
        'QuizVersionReference id must be a valid canonical QuizVersionId.',
      );
    }

    if (!QuizId.isValid(value.quizId)) {
      throw new TypeError(
        'QuizVersionReference quizId must be a valid canonical QuizId.',
      );
    }

    if (!QuizVersionNumber.isValid(value.versionNumber)) {
      throw new TypeError(
        'QuizVersionReference versionNumber must be a positive safe integer.',
      );
    }

    return new QuizVersionReference({
      id: QuizVersionId.from(value.id),
      quizId: QuizId.from(value.quizId),
      versionNumber: QuizVersionNumber.from(value.versionNumber),
    });
  }

  /**
   * Determines whether a primitive value has the exact reference shape
   * and contains valid canonical identity and version-number values.
   */
  static isValidPrimitives(
    value: unknown,
  ): value is QuizVersionReferencePrimitives {
    if (!isPlainRecord(value)) {
      return false;
    }

    const expectedKeys = ['id', 'quizId', 'versionNumber'];
    const actualKeys = Object.keys(value);

    return (
      actualKeys.length === expectedKeys.length &&
      expectedKeys.every((key) => Object.hasOwn(value, key)) &&
      QuizVersionId.isValid(value.id) &&
      QuizId.isValid(value.quizId) &&
      QuizVersionNumber.isValid(value.versionNumber)
    );
  }

  /**
   * Compares all three components of the exact reference.
   */
  equals(other: QuizVersionReference): boolean {
    return (
      other instanceof QuizVersionReference &&
      this.id.equals(other.id) &&
      this.quizId.equals(other.quizId) &&
      this.versionNumber.equals(other.versionNumber)
    );
  }

  /**
   * Returns a detached, immutable primitive representation.
   *
   * The returned object contains no mutable domain value objects.
   */
  toPrimitives(): QuizVersionReferencePrimitives {
    return Object.freeze({
      id: this.id.value,
      quizId: this.quizId.value,
      versionNumber: this.versionNumber.value,
    });
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}
