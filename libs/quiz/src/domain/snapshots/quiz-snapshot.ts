import {
  createQuizMetadata,
  type QuizMetadata,
} from '../metadata/quiz-metadata.js';

import {
  QuizSnapshotQuestionType,
  QuizSnapshotMatchingMode,
  type QuizSnapshotContent,
  type QuizSnapshotQuestionType as SnapshotQuestionType,
  type QuizSnapshotOption,
  type QuizSnapshotMatchingItem,
  type QuizSnapshotOrderingItem,
  type QuizSnapshotFillInTheBlankSegment,
} from './quiz-snapshot-content.js';

export interface QuizSnapshotQuestionReference {
  readonly id: string;
  readonly questionId: string;
  readonly versionNumber: number;
  readonly questionType: SnapshotQuestionType;
  readonly createdAt: string;
  readonly content: QuizSnapshotContent;
}

export interface QuizSnapshotItem {
  readonly id: string;
  readonly position: number;
  readonly questionReference: QuizSnapshotQuestionReference;
}

export interface QuizSnapshotSection {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly position: number;
  readonly items: readonly QuizSnapshotItem[];
}

export interface QuizSnapshotPrimitives {
  readonly quizId: string;
  readonly metadata: QuizMetadata;
  readonly sections: readonly QuizSnapshotSection[];
}

const ROOT_KEYS = Object.freeze(['quizId', 'metadata', 'sections']);
const SECTION_KEYS = Object.freeze([
  'id',
  'title',
  'description',
  'position',
  'items',
]);
const ITEM_KEYS = Object.freeze(['id', 'position', 'questionReference']);
const QUESTION_REFERENCE_KEYS = Object.freeze([
  'id',
  'questionId',
  'versionNumber',
  'questionType',
  'createdAt',
  'content',
]);

/**
 * Immutable learner-safe content snapshot owned by the Quiz domain.
 *
 * A QuizSnapshot captures one exact composition/content state. It does
 * not represent the QuizVersion identity or publication timestamp;
 * those belong to the QuizVersion entity introduced in D-G-D.
 *
 * All input is treated as untrusted at runtime, even when TypeScript
 * types are supplied by a caller.
 */
export class QuizSnapshot {
  readonly quizId: string;
  readonly metadata: QuizMetadata;
  readonly sections: readonly QuizSnapshotSection[];

  private constructor(primitives: QuizSnapshotPrimitives) {
    this.quizId = primitives.quizId;
    this.metadata = primitives.metadata;
    this.sections = primitives.sections;

    Object.freeze(this);
  }

  /**
   * Creates a detached, deeply immutable QuizSnapshot.
   *
   * The supplied structure must already be complete and valid.
   * This method does not sort, normalize, repair or fill missing data.
   */
  static create(input: unknown): QuizSnapshot {
    const root = requireExactRecord(input, ROOT_KEYS, 'QuizSnapshot');

    const quizId = requireCanonicalIdentifier(root.quizId, 'quizId');
    const metadata = createQuizMetadata(root.metadata);

    if (!Array.isArray(root.sections)) {
      throw new TypeError('QuizSnapshot sections must be an array.');
    }

    if (root.sections.length === 0) {
      throw new TypeError('QuizSnapshot must contain at least one section.');
    }

    const sections = root.sections.map((section, index) =>
      createSection(section, index),
    );

    assertUnique(
      sections.map((section) => section.id),
      'QuizSnapshot section identities',
    );

    assertUnique(
      sections.map((section) => section.position),
      'QuizSnapshot section positions',
    );

    const allItems = sections.flatMap((section) => section.items);

    assertUnique(
      allItems.map((item) => item.id),
      'QuizSnapshot item identities',
    );

    assertUnique(
      allItems.map((item) => item.questionReference.id),
      'QuizSnapshot QuestionVersion identities',
    );

    const orderedSections = Object.freeze(
      [...sections].sort((left, right) => left.position - right.position),
    );

    const primitives: QuizSnapshotPrimitives = Object.freeze({
      quizId,
      metadata,
      sections: orderedSections,
    });

    return new QuizSnapshot(primitives);
  }

  /**
   * Rehydrates a historical snapshot without generating or repairing data.
   *
   * Historical snapshots use the same strict contract as new snapshots.
   */
  static fromPrimitives(value: unknown): QuizSnapshot {
    return QuizSnapshot.create(value);
  }

  /**
   * Non-throwing structural validity check.
   */
  static isValidPrimitives(value: unknown): value is QuizSnapshotPrimitives {
    try {
      QuizSnapshot.create(value);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Returns a detached immutable representation.
   *
   * All nested structures are rebuilt, so no caller receives a reference
   * to mutable input objects or internal collections.
   */
  toPrimitives(): QuizSnapshotPrimitives {
    const sections = Object.freeze(
      this.sections.map((section) => cloneSection(section)),
    );

    return Object.freeze({
      quizId: this.quizId,
      metadata: createQuizMetadata(this.metadata),
      sections,
    });
  }
}

function createSection(value: unknown, index: number): QuizSnapshotSection {
  const record = requireExactRecord(
    value,
    SECTION_KEYS,
    `QuizSnapshot sections[${index}]`,
  );

  const id = requireCanonicalIdentifier(record.id, `sections[${index}].id`);

  const title = requireNonEmptyString(record.title, `sections[${index}].title`);

  if (record.description !== null && typeof record.description !== 'string') {
    throw new TypeError(
      `QuizSnapshot sections[${index}].description must be a string or null.`,
    );
  }

  const position = requirePositiveSafeInteger(
    record.position,
    `sections[${index}].position`,
  );

  if (!Array.isArray(record.items) || record.items.length === 0) {
    throw new TypeError(
      `QuizSnapshot sections[${index}] must contain at least one item.`,
    );
  }

  const items = record.items.map((item, itemIndex) =>
    createItem(item, index, itemIndex),
  );

  assertUnique(
    items.map((item) => item.id),
    `QuizSnapshot sections[${index}] item identities`,
  );

  assertUnique(
    items.map((item) => item.position),
    `QuizSnapshot sections[${index}] item positions`,
  );

  const orderedItems = Object.freeze(
    [...items].sort((left, right) => left.position - right.position),
  );

  return Object.freeze({
    id,
    title,
    description: record.description as string | null,
    position,
    items: orderedItems,
  });
}

function createItem(
  value: unknown,
  sectionIndex: number,
  itemIndex: number,
): QuizSnapshotItem {
  const path = `sections[${sectionIndex}].items[${itemIndex}]`;
  const record = requireExactRecord(value, ITEM_KEYS, path);

  const id = requireCanonicalIdentifier(record.id, `${path}.id`);
  const position = requirePositiveSafeInteger(
    record.position,
    `${path}.position`,
  );

  const questionReference = createQuestionReference(
    record.questionReference,
    `${path}.questionReference`,
  );

  return Object.freeze({
    id,
    position,
    questionReference,
  });
}

function createQuestionReference(
  value: unknown,
  path: string,
): QuizSnapshotQuestionReference {
  const record = requireExactRecord(value, QUESTION_REFERENCE_KEYS, path);

  const id = requireCanonicalIdentifier(record.id, `${path}.id`);
  const questionId = requireCanonicalIdentifier(
    record.questionId,
    `${path}.questionId`,
  );

  const versionNumber = requirePositiveSafeInteger(
    record.versionNumber,
    `${path}.versionNumber`,
  );

  const questionType = record.questionType;

  if (!isSnapshotQuestionType(questionType)) {
    throw new TypeError(`${path}.questionType is not supported.`);
  }

  const createdAt = requireCanonicalIsoDateTime(
    record.createdAt,
    `${path}.createdAt`,
  );

  const content = createContent(record.content, `${path}.content`);

  if (content.questionType !== questionType) {
    throw new TypeError(
      `${path}.questionType must match the nested content discriminator.`,
    );
  }

  return Object.freeze({
    id,
    questionId,
    versionNumber,
    questionType,
    createdAt,
    content,
  });
}

function createContent(value: unknown, path: string): QuizSnapshotContent {
  if (!isPlainRecord(value)) {
    throw new TypeError(`${path} must be a plain object.`);
  }

  switch (value.questionType) {
    case QuizSnapshotQuestionType.SINGLE_CHOICE:
      return createChoiceContent(value, path, 'SINGLE_CHOICE');

    case QuizSnapshotQuestionType.MULTIPLE_CHOICE:
      return createChoiceContent(value, path, 'MULTIPLE_CHOICE');

    case QuizSnapshotQuestionType.TRUE_FALSE:
      return createPromptOnlyContent(value, path, 'TRUE_FALSE');

    case QuizSnapshotQuestionType.SHORT_ANSWER:
      return createPromptOnlyContent(value, path, 'SHORT_ANSWER');

    case QuizSnapshotQuestionType.LONG_ANSWER:
      return createPromptOnlyContent(value, path, 'LONG_ANSWER');

    case QuizSnapshotQuestionType.NUMERIC:
      return createNumericContent(value, path);

    case QuizSnapshotQuestionType.MATCHING:
      return createMatchingContent(value, path);

    case QuizSnapshotQuestionType.ORDERING:
      return createOrderingContent(value, path);

    case QuizSnapshotQuestionType.FILL_IN_THE_BLANK:
      return createFillInTheBlankContent(value, path);

    default:
      throw new TypeError(`${path}.questionType is not supported.`);
  }
}

function createChoiceContent(
  value: Record<string, unknown>,
  path: string,
  questionType: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE',
): QuizSnapshotContent {
  requireExactRecord(value, ['questionType', 'prompt', 'options'], path);

  const prompt = createTextPrompt(value.prompt, `${path}.prompt`);

  if (!Array.isArray(value.options) || value.options.length === 0) {
    throw new TypeError(`${path}.options must be a non-empty array.`);
  }

  const options = value.options.map((option, index) =>
    createOption(option, `${path}.options[${index}]`),
  );

  assertUnique(
    options.map((option) => option.id),
    `${path}.options identities`,
  );

  const frozenOptions = Object.freeze(options);

  if (questionType === 'SINGLE_CHOICE') {
    return Object.freeze({
      questionType: QuizSnapshotQuestionType.SINGLE_CHOICE,
      prompt,
      options: frozenOptions,
    });
  }

  return Object.freeze({
    questionType: QuizSnapshotQuestionType.MULTIPLE_CHOICE,
    prompt,
    options: frozenOptions,
  });
}

function createPromptOnlyContent(
  value: Record<string, unknown>,
  path: string,
  questionType: 'TRUE_FALSE' | 'SHORT_ANSWER' | 'LONG_ANSWER',
): QuizSnapshotContent {
  requireExactRecord(value, ['questionType', 'prompt'], path);

  const prompt = createTextPrompt(value.prompt, `${path}.prompt`);

  switch (questionType) {
    case 'TRUE_FALSE':
      return Object.freeze({
        questionType: QuizSnapshotQuestionType.TRUE_FALSE,
        prompt,
      });

    case 'SHORT_ANSWER':
      return Object.freeze({
        questionType: QuizSnapshotQuestionType.SHORT_ANSWER,
        prompt,
      });

    case 'LONG_ANSWER':
      return Object.freeze({
        questionType: QuizSnapshotQuestionType.LONG_ANSWER,
        prompt,
      });
  }
}

function createNumericContent(
  value: Record<string, unknown>,
  path: string,
): QuizSnapshotContent {
  requireExactRecord(value, ['questionType', 'prompt', 'unit'], path);

  const prompt = createTextPrompt(value.prompt, `${path}.prompt`);

  if (value.unit !== null && typeof value.unit !== 'string') {
    throw new TypeError(`${path}.unit must be a string or null.`);
  }

  return Object.freeze({
    questionType: QuizSnapshotQuestionType.NUMERIC,
    prompt,
    unit: value.unit as string | null,
  });
}

function createMatchingContent(
  value: Record<string, unknown>,
  path: string,
): QuizSnapshotContent {
  requireExactRecord(
    value,
    ['questionType', 'matchingMode', 'prompt', 'leftItems', 'rightItems'],
    path,
  );

  if (
    value.matchingMode !== QuizSnapshotMatchingMode.ONE_TO_ONE &&
    value.matchingMode !== QuizSnapshotMatchingMode.MANY_TO_ONE
  ) {
    throw new TypeError(`${path}.matchingMode is not supported.`);
  }

  const prompt = createTextPrompt(value.prompt, `${path}.prompt`);

  const leftItems = createNonEmptyItemArray(
    value.leftItems,
    `${path}.leftItems`,
    createMatchingItem,
  );

  const rightItems = createNonEmptyItemArray(
    value.rightItems,
    `${path}.rightItems`,
    createMatchingItem,
  );

  assertUnique(
    leftItems.map((item) => item.id),
    `${path}.leftItems identities`,
  );

  assertUnique(
    rightItems.map((item) => item.id),
    `${path}.rightItems identities`,
  );

  return Object.freeze({
    questionType: QuizSnapshotQuestionType.MATCHING,
    matchingMode: value.matchingMode,
    prompt,
    leftItems: Object.freeze(leftItems),
    rightItems: Object.freeze(rightItems),
  });
}

function createOrderingContent(
  value: Record<string, unknown>,
  path: string,
): QuizSnapshotContent {
  requireExactRecord(value, ['questionType', 'prompt', 'items'], path);

  const prompt = createTextPrompt(value.prompt, `${path}.prompt`);

  const items = createNonEmptyItemArray(
    value.items,
    `${path}.items`,
    createOrderingItem,
  );

  assertUnique(
    items.map((item) => item.id),
    `${path}.items identities`,
  );

  return Object.freeze({
    questionType: QuizSnapshotQuestionType.ORDERING,
    prompt,
    items: Object.freeze(items),
  });
}

function createFillInTheBlankContent(
  value: Record<string, unknown>,
  path: string,
): QuizSnapshotContent {
  requireExactRecord(value, ['questionType', 'prompt'], path);

  const promptRecord = requireExactRecord(
    value.prompt,
    ['segments'],
    `${path}.prompt`,
  );

  if (
    !Array.isArray(promptRecord.segments) ||
    promptRecord.segments.length === 0
  ) {
    throw new TypeError(`${path}.prompt.segments must be a non-empty array.`);
  }

  const segments = promptRecord.segments.map((segment, index) =>
    createFillSegment(segment, `${path}.prompt.segments[${index}]`),
  );

  const blankIds = segments
    .filter(
      (
        segment,
      ): segment is Extract<
        QuizSnapshotFillInTheBlankSegment,
        { readonly kind: 'BLANK' }
      > => segment.kind === 'BLANK',
    )
    .map((segment) => segment.blankId);

  if (blankIds.length === 0) {
    throw new TypeError(
      `${path}.prompt.segments must contain at least one BLANK segment.`,
    );
  }

  assertUnique(blankIds, `${path}.prompt blank identities`);

  return Object.freeze({
    questionType: QuizSnapshotQuestionType.FILL_IN_THE_BLANK,
    prompt: Object.freeze({
      segments: Object.freeze(segments),
    }),
  });
}

function createTextPrompt(value: unknown, path: string) {
  const record = requireExactRecord(value, ['text'], path);

  return Object.freeze({
    text: requireNonEmptyString(record.text, `${path}.text`),
  });
}

function createOption(value: unknown, path: string): QuizSnapshotOption {
  const record = requireExactRecord(value, ['id', 'text'], path);

  return Object.freeze({
    id: requireCanonicalIdentifier(record.id, `${path}.id`),
    text: requireNonEmptyString(record.text, `${path}.text`),
  });
}

function createMatchingItem(
  value: unknown,
  path: string,
): QuizSnapshotMatchingItem {
  const record = requireExactRecord(value, ['id', 'text'], path);

  return Object.freeze({
    id: requireCanonicalIdentifier(record.id, `${path}.id`),
    text: requireNonEmptyString(record.text, `${path}.text`),
  });
}

function createOrderingItem(
  value: unknown,
  path: string,
): QuizSnapshotOrderingItem {
  const record = requireExactRecord(value, ['id', 'text'], path);

  return Object.freeze({
    id: requireCanonicalIdentifier(record.id, `${path}.id`),
    text: requireNonEmptyString(record.text, `${path}.text`),
  });
}

function createFillSegment(
  value: unknown,
  path: string,
): QuizSnapshotFillInTheBlankSegment {
  if (!isPlainRecord(value)) {
    throw new TypeError(`${path} must be a plain object.`);
  }

  if (value.kind === 'TEXT') {
    const record = requireExactRecord(value, ['kind', 'text'], path);

    if (typeof record.text !== 'string') {
      throw new TypeError(`${path}.text must be a string.`);
    }

    return Object.freeze({
      kind: 'TEXT',
      text: record.text,
    });
  }

  if (value.kind === 'BLANK') {
    const record = requireExactRecord(value, ['kind', 'blankId'], path);

    return Object.freeze({
      kind: 'BLANK',
      blankId: requireCanonicalIdentifier(record.blankId, `${path}.blankId`),
    });
  }

  throw new TypeError(`${path}.kind must be TEXT or BLANK.`);
}

function createNonEmptyItemArray<T>(
  value: unknown,
  path: string,
  mapper: (item: unknown, itemPath: string) => T,
): T[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new TypeError(`${path} must be a non-empty array.`);
  }

  return value.map((item, index) => mapper(item, `${path}[${index}]`));
}

function requireExactRecord(
  value: unknown,
  expectedKeys: readonly string[],
  path: string,
): Record<string, unknown> {
  if (!isPlainRecord(value)) {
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

  return value;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

function requireCanonicalIdentifier(value: unknown, path: string): string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.trim().length === 0 ||
    value.trim() !== value
  ) {
    throw new TypeError(`${path} must be a non-empty canonical identifier.`);
  }

  return value;
}

function requireNonEmptyString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${path} must be a non-empty string.`);
  }

  return value;
}

function requirePositiveSafeInteger(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new TypeError(`${path} must be a positive safe integer.`);
  }

  return value;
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

function isSnapshotQuestionType(value: unknown): value is SnapshotQuestionType {
  return (
    typeof value === 'string' &&
    Object.values(QuizSnapshotQuestionType).some(
      (questionType) => questionType === value,
    )
  );
}

function assertUnique<T>(values: readonly T[], path: string): void {
  if (new Set(values).size !== values.length) {
    throw new TypeError(`${path} must be unique.`);
  }
}

function cloneSection(section: QuizSnapshotSection): QuizSnapshotSection {
  const items = Object.freeze(
    section.items.map((item) =>
      Object.freeze({
        id: item.id,
        position: item.position,
        questionReference: cloneQuestionReference(item.questionReference),
      }),
    ),
  );

  return Object.freeze({
    id: section.id,
    title: section.title,
    description: section.description,
    position: section.position,
    items,
  });
}

function cloneQuestionReference(
  reference: QuizSnapshotQuestionReference,
): QuizSnapshotQuestionReference {
  return Object.freeze({
    id: reference.id,
    questionId: reference.questionId,
    versionNumber: reference.versionNumber,
    questionType: reference.questionType,
    createdAt: reference.createdAt,
    content: cloneContent(reference.content),
  });
}

function cloneContent(content: QuizSnapshotContent): QuizSnapshotContent {
  switch (content.questionType) {
    case QuizSnapshotQuestionType.SINGLE_CHOICE:
    case QuizSnapshotQuestionType.MULTIPLE_CHOICE:
      return Object.freeze({
        questionType: content.questionType,
        prompt: Object.freeze({ text: content.prompt.text }),
        options: Object.freeze(
          content.options.map((option) =>
            Object.freeze({ id: option.id, text: option.text }),
          ),
        ),
      });

    case QuizSnapshotQuestionType.TRUE_FALSE:
    case QuizSnapshotQuestionType.SHORT_ANSWER:
    case QuizSnapshotQuestionType.LONG_ANSWER:
      return Object.freeze({
        questionType: content.questionType,
        prompt: Object.freeze({ text: content.prompt.text }),
      });

    case QuizSnapshotQuestionType.NUMERIC:
      return Object.freeze({
        questionType: content.questionType,
        prompt: Object.freeze({ text: content.prompt.text }),
        unit: content.unit,
      });

    case QuizSnapshotQuestionType.MATCHING:
      return Object.freeze({
        questionType: content.questionType,
        matchingMode: content.matchingMode,
        prompt: Object.freeze({ text: content.prompt.text }),
        leftItems: Object.freeze(
          content.leftItems.map((item) =>
            Object.freeze({ id: item.id, text: item.text }),
          ),
        ),
        rightItems: Object.freeze(
          content.rightItems.map((item) =>
            Object.freeze({ id: item.id, text: item.text }),
          ),
        ),
      });

    case QuizSnapshotQuestionType.ORDERING:
      return Object.freeze({
        questionType: content.questionType,
        prompt: Object.freeze({ text: content.prompt.text }),
        items: Object.freeze(
          content.items.map((item) =>
            Object.freeze({ id: item.id, text: item.text }),
          ),
        ),
      });

    case QuizSnapshotQuestionType.FILL_IN_THE_BLANK:
      return Object.freeze({
        questionType: content.questionType,
        prompt: Object.freeze({
          segments: Object.freeze(
            content.prompt.segments.map((segment) =>
              segment.kind === 'TEXT'
                ? Object.freeze({ kind: 'TEXT' as const, text: segment.text })
                : Object.freeze({
                    kind: 'BLANK' as const,
                    blankId: segment.blankId,
                  }),
            ),
          ),
        }),
      });
  }
}
