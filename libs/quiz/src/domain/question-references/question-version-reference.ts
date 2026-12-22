/**
 * Primitive input for an exact Question Version reference.
 *
 * These identifiers are opaque canonical values supplied by the
 * Question Bank application integration boundary.
 */
export interface QuestionVersionReferenceInput {
  readonly id: string;
  readonly questionId: string;
  readonly versionNumber: number;
}

/**
 * Immutable reference to one exact Question Bank revision.
 *
 * This is not a Question entity or QuestionVersion snapshot.
 * It contains no content, answer key, grading data or persistence details.
 *
 * The Question Bank bounded context remains the owner of the referenced
 * identities and of the application-level lookup contract.
 */
export class QuestionVersionReference {
  readonly id: string;
  readonly questionId: string;
  readonly versionNumber: number;

  private constructor(id: string, questionId: string, versionNumber: number) {
    this.id = id;
    this.questionId = questionId;
    this.versionNumber = versionNumber;

    Object.freeze(this);
  }

  static create(
    input: QuestionVersionReferenceInput,
  ): QuestionVersionReference {
    if (!QuestionVersionReference.isValidInput(input)) {
      throw new TypeError(
        'QuestionVersionReference requires valid Question Version identity and provenance.',
      );
    }

    return new QuestionVersionReference(
      input.id,
      input.questionId,
      input.versionNumber,
    );
  }

  static fromUnknown(value: unknown): QuestionVersionReference {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError(
        'QuestionVersionReference input must be a plain object.',
      );
    }

    const prototype = Object.getPrototypeOf(value);

    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError(
        'QuestionVersionReference input must be a plain object.',
      );
    }

    const record = value as Record<string, unknown>;
    const expectedKeys = ['id', 'questionId', 'versionNumber'];
    const actualKeys = Object.keys(record);

    if (
      actualKeys.length !== expectedKeys.length ||
      expectedKeys.some((key) => !Object.hasOwn(record, key))
    ) {
      throw new TypeError(
        'QuestionVersionReference input must contain exactly id, questionId and versionNumber.',
      );
    }

    return QuestionVersionReference.create({
      id: record.id as string,
      questionId: record.questionId as string,
      versionNumber: record.versionNumber as number,
    });
  }

  static isValidInput(value: unknown): value is QuestionVersionReferenceInput {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return false;
    }

    const prototype = Object.getPrototypeOf(value);

    if (prototype !== Object.prototype && prototype !== null) {
      return false;
    }

    const record = value as Record<string, unknown>;
    const expectedKeys = ['id', 'questionId', 'versionNumber'];
    const actualKeys = Object.keys(record);

    return (
      actualKeys.length === expectedKeys.length &&
      expectedKeys.every((key) => Object.hasOwn(record, key)) &&
      isCanonicalIdentifier(record.id) &&
      isCanonicalIdentifier(record.questionId) &&
      typeof record.versionNumber === 'number' &&
      Number.isSafeInteger(record.versionNumber) &&
      record.versionNumber >= 1
    );
  }

  equals(other: QuestionVersionReference): boolean {
    return (
      other instanceof QuestionVersionReference &&
      this.id === other.id &&
      this.questionId === other.questionId &&
      this.versionNumber === other.versionNumber
    );
  }

  toPrimitives(): QuestionVersionReferenceInput {
    return Object.freeze({
      id: this.id,
      questionId: this.questionId,
      versionNumber: this.versionNumber,
    });
  }
}

function isCanonicalIdentifier(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.trim().length > 0 &&
    value.trim() === value
  );
}
