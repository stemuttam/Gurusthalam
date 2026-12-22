/**
 * Core metadata owned by the Quiz bounded context.
 *
 * Metadata intentionally excludes:
 * - Question content and QuestionVersion snapshots;
 * - answer keys and expected answers;
 * - grading, scoring, and evaluation policies;
 * - delivery, admission, and Attempt execution configuration.
 *
 * Nullable descriptive fields distinguish an explicitly absent value
 * from an empty string. The factory validates and preserves supplied
 * values; it does not silently normalize or rewrite them.
 */
export interface QuizMetadata {
  readonly title: string;
  readonly description: string | null;
  readonly instructions: string | null;
}

/**
 * Input contract for constructing a Quiz metadata snapshot.
 */
export type QuizMetadataInput = {
  readonly title: string;
  readonly description: string | null;
  readonly instructions: string | null;
};

const QUIZ_METADATA_FIELDS = Object.freeze([
  'title',
  'description',
  'instructions',
] as const);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOwnField(value: Record<string, unknown>, field: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, field);
}

function isCanonicalNonEmptyTitle(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.trim().length > 0 &&
    value.trim() === value
  );
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

/**
 * Creates a detached, immutable Quiz metadata snapshot.
 *
 * Runtime validation protects this boundary from JavaScript callers,
 * deserialized values, unsafe casts, and malformed external input.
 *
 * Unknown properties are rejected instead of silently ignored. This
 * prevents unrelated or protected data from entering core metadata.
 *
 * @throws TypeError when the supplied metadata is invalid.
 */
export function createQuizMetadata(input: unknown): QuizMetadata {
  if (!isRecord(input)) {
    throw new TypeError('Quiz metadata must be a non-null, non-array object.');
  }

  const prototype = Object.getPrototypeOf(input);

  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError('Quiz metadata must be a plain object.');
  }

  const allowedFields = new Set<string>(QUIZ_METADATA_FIELDS);

  for (const field of Object.keys(input)) {
    if (!allowedFields.has(field)) {
      throw new TypeError(
        `Quiz metadata contains an unsupported field: ${field}.`,
      );
    }
  }

  for (const field of QUIZ_METADATA_FIELDS) {
    if (!hasOwnField(input, field)) {
      throw new TypeError(
        `Quiz metadata is missing the required field: ${field}.`,
      );
    }
  }

  if (!isCanonicalNonEmptyTitle(input.title)) {
    throw new TypeError(
      'Quiz metadata title must be a non-empty string without surrounding whitespace.',
    );
  }

  if (!isNullableString(input.description)) {
    throw new TypeError('Quiz metadata description must be a string or null.');
  }

  if (!isNullableString(input.instructions)) {
    throw new TypeError('Quiz metadata instructions must be a string or null.');
  }

  const metadata: QuizMetadata = {
    title: input.title,
    description: input.description,
    instructions: input.instructions,
  };

  return Object.freeze(metadata);
}

/**
 * Determines whether an unknown value satisfies the Quiz metadata
 * construction contract.
 *
 * This function is non-throwing and does not return a normalized value.
 */
export function isValidQuizMetadata(value: unknown): value is QuizMetadata {
  try {
    createQuizMetadata(value);
    return true;
  } catch {
    return false;
  }
}
