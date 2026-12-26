import { QuizSnapshot } from '../snapshots/quiz-snapshot.js';
import {
  QuizVersionReference,
  type QuizVersionReferencePrimitives,
} from '../version-references/quiz-version-reference.js';

export interface QuizVersionPrimitives {
  readonly reference: QuizVersionReferencePrimitives;
  readonly snapshot: ReturnType<QuizSnapshot['toPrimitives']>;
  readonly publishedAt: string;
}

export interface QuizVersionInput {
  readonly reference: QuizVersionReference;
  readonly snapshot: QuizSnapshot;
  readonly publishedAt: string;
}

const QUIZ_VERSION_KEYS = Object.freeze([
  'reference',
  'snapshot',
  'publishedAt',
] as const);

/**
 * Immutable published revision of one Quiz aggregate.
 *
 * A QuizVersion binds:
 * - one exact QuizVersionReference;
 * - one immutable, learner-safe QuizSnapshot;
 * - one immutable publication timestamp.
 *
 * QuizVersion does not allocate version numbers, generate identities,
 * mutate the Quiz aggregate, or coordinate publication transactions.
 * Those responsibilities belong to the aggregate/application boundary.
 *
 * Historical rehydration preserves the original identity, version number,
 * snapshot and publication timestamp. Invalid historical data is rejected;
 * it is never silently repaired.
 */
export class QuizVersion {
  readonly reference: QuizVersionReference;
  readonly snapshot: QuizSnapshot;
  readonly publishedAt: string;

  private constructor(input: QuizVersionInput) {
    this.reference = input.reference;
    this.snapshot = input.snapshot;
    this.publishedAt = input.publishedAt;

    Object.freeze(this);
  }

  /**
   * Creates a new immutable QuizVersion from existing domain objects.
   *
   * The caller must supply an already-created reference and snapshot.
   * This method does not generate an identity or increment a version number.
   */
  static create(input: unknown): QuizVersion {
    const record = requireExactRecord(input, QUIZ_VERSION_KEYS, 'QuizVersion');

    if (!(record.reference instanceof QuizVersionReference)) {
      throw new TypeError(
        'QuizVersion reference must be a QuizVersionReference instance.',
      );
    }

    if (!(record.snapshot instanceof QuizSnapshot)) {
      throw new TypeError(
        'QuizVersion snapshot must be a QuizSnapshot instance.',
      );
    }

    const publishedAt = requireCanonicalIsoDateTime(
      record.publishedAt,
      'QuizVersion publishedAt',
    );

    assertReferenceMatchesSnapshot(record.reference, record.snapshot);
    assertPublicationDoesNotPrecedeQuestionContent(
      record.snapshot,
      publishedAt,
    );

    return new QuizVersion({
      reference: record.reference,
      snapshot: record.snapshot,
      publishedAt,
    });
  }

  /**
   * Rehydrates an immutable QuizVersion from its primitive representation.
   *
   * Every nested object is reconstructed through its own strict domain
   * rehydration boundary. No new identity, version number, timestamp,
   * section, item or QuestionVersion reference is generated.
   */
  static fromPrimitives(value: unknown): QuizVersion {
    const record = requireExactRecord(
      value,
      QUIZ_VERSION_KEYS,
      'QuizVersion primitives',
    );

    const reference = QuizVersionReference.fromPrimitives(record.reference);
    const snapshot = QuizSnapshot.fromPrimitives(record.snapshot);

    const publishedAt = requireCanonicalIsoDateTime(
      record.publishedAt,
      'QuizVersion primitives publishedAt',
    );

    assertReferenceMatchesSnapshot(reference, snapshot);
    assertPublicationDoesNotPrecedeQuestionContent(snapshot, publishedAt);

    return new QuizVersion({
      reference,
      snapshot,
      publishedAt,
    });
  }

  /**
   * Non-throwing validation of the complete historical primitive shape.
   */
  static isValidPrimitives(value: unknown): value is QuizVersionPrimitives {
    try {
      QuizVersion.fromPrimitives(value);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Determines whether two QuizVersion entities represent the same exact
   * immutable revision.
   *
   * Identity is scoped by the complete QuizVersionReference.
   */
  equals(other: QuizVersion): boolean {
    return (
      other instanceof QuizVersion && this.reference.equals(other.reference)
    );
  }

  /**
   * Returns a detached, deeply immutable primitive representation.
   *
   * The reference and snapshot are independently materialized so callers
   * cannot obtain mutable aliases to the entity's internal objects.
   */
  toPrimitives(): QuizVersionPrimitives {
    return Object.freeze({
      reference: this.reference.toPrimitives(),
      snapshot: this.snapshot.toPrimitives(),
      publishedAt: this.publishedAt,
    });
  }
}

function requireExactRecord(
  value: unknown,
  expectedKeys: readonly string[],
  path: string,
): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${path} must be a non-null plain object.`);
  }

  const prototype = Object.getPrototypeOf(value);

  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(`${path} must be a plain object.`);
  }

  const actualKeys = Reflect.ownKeys(value);

  if (
    actualKeys.length !== expectedKeys.length ||
    actualKeys.some(
      (key) => typeof key !== 'string' || !expectedKeys.includes(key),
    ) ||
    expectedKeys.some((key) => !Object.hasOwn(value, key))
  ) {
    throw new TypeError(
      `${path} must contain exactly these properties: ${expectedKeys.join(', ')}.`,
    );
  }

  return value as Record<string, unknown>;
}

function requireCanonicalIsoDateTime(value: unknown, path: string): string {
  if (typeof value !== 'string') {
    throw new TypeError(`${path} must be a canonical ISO date-time string.`);
  }

  const parsed = new Date(value);

  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== value) {
    throw new TypeError(`${path} must be a canonical ISO date-time string.`);
  }

  return value;
}

function assertReferenceMatchesSnapshot(
  reference: QuizVersionReference,
  snapshot: QuizSnapshot,
): void {
  if (reference.quizId.value !== snapshot.quizId) {
    throw new TypeError(
      'QuizVersion reference quizId must match the QuizSnapshot quizId.',
    );
  }
}

function assertPublicationDoesNotPrecedeQuestionContent(
  snapshot: QuizSnapshot,
  publishedAt: string,
): void {
  const publicationTime = Date.parse(publishedAt);

  for (const section of snapshot.sections) {
    for (const item of section.items) {
      const questionCreatedAt = Date.parse(item.questionReference.createdAt);

      if (questionCreatedAt > publicationTime) {
        throw new TypeError(
          'QuizVersion publishedAt must not precede QuestionVersion creation.',
        );
      }
    }
  }
}
