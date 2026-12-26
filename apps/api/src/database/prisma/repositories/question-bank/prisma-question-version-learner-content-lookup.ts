import {
  QuestionType,
  type QuestionVersionContent,
  type QuestionVersionLearnerContentLookup,
  type QuestionVersionLearnerContentSnapshot,
} from '@gurusthalam/question-bank';

import type { PrismaClient } from '@gurusthalam/database';

import { withPrismaRepositoryErrorBoundary } from '../prisma-repository-error.mapper.js';

type PersistedQuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'SHORT_ANSWER'
  | 'LONG_ANSWER'
  | 'NUMERIC'
  | 'MATCHING'
  | 'ORDERING'
  | 'FILL_IN_THE_BLANK';

type PersistedMatchingMode = 'ONE_TO_ONE' | 'MANY_TO_ONE';

interface OrderedTextRecord {
  readonly id: string;
  readonly text: string;
  readonly position: number;
}

interface FillBlankSegmentRecord {
  readonly id: string;
  readonly kind: 'TEXT' | 'BLANK';
  readonly text: string | null;
  readonly blankId: string | null;
  readonly position: number;
}

interface QuestionVersionContentRecord {
  readonly id: string;
  readonly questionVersionId: string;
  readonly questionType: PersistedQuestionType;
  readonly promptText: string | null;
  readonly numericUnit: string | null;
  readonly matchingMode: PersistedMatchingMode | null;
  readonly options: readonly OrderedTextRecord[];
  readonly matchingLeftItems: readonly OrderedTextRecord[];
  readonly matchingRightItems: readonly OrderedTextRecord[];
  readonly orderingItems: readonly OrderedTextRecord[];
  readonly fillBlankSegments: readonly FillBlankSegmentRecord[];
}

interface QuestionVersionLearnerContentRecord {
  readonly id: string;
  readonly questionId: string;
  readonly versionNumber: bigint;
  readonly questionType: PersistedQuestionType;
  readonly createdAt: Date;
  readonly content: QuestionVersionContentRecord | null;
}

const LEARNER_CONTENT_SELECT = {
  id: true,
  questionId: true,
  versionNumber: true,
  questionType: true,
  createdAt: true,
  content: {
    select: {
      id: true,
      questionVersionId: true,
      questionType: true,
      promptText: true,
      numericUnit: true,
      matchingMode: true,
      options: {
        select: {
          id: true,
          text: true,
          position: true,
        },
        orderBy: {
          position: 'asc' as const,
        },
      },
      matchingLeftItems: {
        select: {
          id: true,
          text: true,
          position: true,
        },
        orderBy: {
          position: 'asc' as const,
        },
      },
      matchingRightItems: {
        select: {
          id: true,
          text: true,
          position: true,
        },
        orderBy: {
          position: 'asc' as const,
        },
      },
      orderingItems: {
        select: {
          id: true,
          text: true,
          position: true,
        },
        orderBy: {
          position: 'asc' as const,
        },
      },
      fillBlankSegments: {
        select: {
          id: true,
          kind: true,
          text: true,
          blankId: true,
          position: true,
        },
        orderBy: {
          position: 'asc' as const,
        },
      },
    },
  },
} as const;

/**
 * Prisma implementation of the learner-safe Question Version lookup.
 *
 * Security properties:
 * - Exact version ID and Question ID are required.
 * - Only completed Question Versions are eligible.
 * - Tenant ownership is enforced through the Question relation.
 * - The Prisma select never includes answerKey or answer-key children.
 * - Only learner-facing content columns and relations are selected.
 * - No latest-version fallback is performed.
 */
export class PrismaQuestionVersionLearnerContentLookup implements QuestionVersionLearnerContentLookup {
  constructor(private readonly prisma: PrismaClient) {}

  async findExactLearnerContent(
    tenantId: string,
    questionId: string,
    versionId: string,
  ): Promise<QuestionVersionLearnerContentSnapshot | null> {
    assertCanonicalIdentifier(tenantId, 'tenantId');
    assertCanonicalIdentifier(questionId, 'questionId');
    assertCanonicalIdentifier(versionId, 'versionId');

    const record = await withPrismaRepositoryErrorBoundary(
      'QuestionVersionLearnerContentLookup.findExactLearnerContent',
      async () =>
        this.prisma.questionVersion.findFirst({
          where: {
            id: versionId,
            questionId,
            completedAt: {
              not: null,
            },
            question: {
              is: {
                tenantId,
                createdByPrincipalId: {
                  not: null,
                },
              },
            },
          },
          select: LEARNER_CONTENT_SELECT,
        }),
    );

    if (record === null) {
      return null;
    }

    return mapLearnerContentRecord(
      record as unknown as QuestionVersionLearnerContentRecord,
    );
  }
}

function assertCanonicalIdentifier(
  value: unknown,
  field: string,
): asserts value is string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.trim().length === 0 ||
    value.trim() !== value
  ) {
    throw new TypeError(`${field} must be a non-empty canonical string.`);
  }
}

function mapLearnerContentRecord(
  record: QuestionVersionLearnerContentRecord,
): QuestionVersionLearnerContentSnapshot {
  if (record === null || typeof record !== 'object') {
    throw new TypeError('Persisted QuestionVersion record is required.');
  }

  assertCanonicalIdentifier(record.id, 'QuestionVersion id');
  assertCanonicalIdentifier(record.questionId, 'QuestionVersion questionId');

  if (typeof record.versionNumber !== 'bigint') {
    throw new TypeError('Persisted QuestionVersion number must be a bigint.');
  }

  if (
    record.versionNumber < 1n ||
    record.versionNumber > BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    throw new RangeError(
      'Persisted QuestionVersion number is outside the safe-integer range.',
    );
  }

  if (
    !(record.createdAt instanceof Date) ||
    !Number.isFinite(record.createdAt.getTime())
  ) {
    throw new TypeError(
      'Persisted QuestionVersion createdAt must be a valid Date.',
    );
  }

  if (record.content === null || record.content === undefined) {
    throw new TypeError(
      'A completed QuestionVersion must contain learner-facing content.',
    );
  }

  if (record.content.questionVersionId !== record.id) {
    throw new TypeError(
      'QuestionVersion content belongs to another QuestionVersion.',
    );
  }

  if (record.content.questionType !== record.questionType) {
    throw new TypeError(
      'QuestionVersion content discriminator does not match its version.',
    );
  }

  const content = mapContent(record.content);
  const createdAtEpoch = record.createdAt.getTime();

  const snapshot: QuestionVersionLearnerContentSnapshot = {
    id: record.id,
    questionId: record.questionId,
    versionNumber: Number(record.versionNumber),
    questionType: record.questionType,
    get createdAt(): Date {
      return new Date(createdAtEpoch);
    },
    content,
  };

  return Object.freeze(snapshot);
}

function mapContent(
  record: QuestionVersionContentRecord,
): QuestionVersionContent {
  assertCanonicalIdentifier(record.id, 'QuestionVersionContent id');

  switch (record.questionType) {
    case QuestionType.SINGLE_CHOICE:
    case QuestionType.MULTIPLE_CHOICE: {
      const promptText = requirePrompt(record.promptText);

      return Object.freeze({
        questionType: record.questionType,
        prompt: Object.freeze({
          text: promptText,
        }),
        options: freezeOrderedTextItems(
          record.options,
          'QuestionVersion options',
        ),
      });
    }

    case QuestionType.TRUE_FALSE:
    case QuestionType.SHORT_ANSWER:
    case QuestionType.LONG_ANSWER:
      return Object.freeze({
        questionType: record.questionType,
        prompt: Object.freeze({
          text: requirePrompt(record.promptText),
        }),
      });

    case QuestionType.NUMERIC:
      return Object.freeze({
        questionType: QuestionType.NUMERIC,
        prompt: Object.freeze({
          text: requirePrompt(record.promptText),
        }),
        unit: requireNullableString(
          record.numericUnit,
          'QuestionVersion numericUnit',
        ),
      });

    case QuestionType.MATCHING: {
      if (
        record.matchingMode !== 'ONE_TO_ONE' &&
        record.matchingMode !== 'MANY_TO_ONE'
      ) {
        throw new TypeError(
          'MATCHING content requires a supported matchingMode.',
        );
      }

      return Object.freeze({
        questionType: QuestionType.MATCHING,
        matchingMode: record.matchingMode,
        prompt: Object.freeze({
          text: requirePrompt(record.promptText),
        }),
        leftItems: freezeOrderedTextItems(
          record.matchingLeftItems,
          'QuestionVersion matchingLeftItems',
        ),
        rightItems: freezeOrderedTextItems(
          record.matchingRightItems,
          'QuestionVersion matchingRightItems',
        ),
      });
    }

    case QuestionType.ORDERING:
      return Object.freeze({
        questionType: QuestionType.ORDERING,
        prompt: Object.freeze({
          text: requirePrompt(record.promptText),
        }),
        items: freezeOrderedTextItems(
          record.orderingItems,
          'QuestionVersion orderingItems',
        ),
      });

    case QuestionType.FILL_IN_THE_BLANK: {
      if (record.promptText !== null) {
        throw new TypeError(
          'FILL_IN_THE_BLANK prompt must be represented by segments.',
        );
      }

      const segments = orderAndValidate(
        record.fillBlankSegments,
        'QuestionVersion fillBlankSegments',
      ).map((segment) => {
        assertCanonicalIdentifier(
          segment.id,
          'QuestionVersion fillBlank segment id',
        );

        if (segment.kind === 'TEXT') {
          if (typeof segment.text !== 'string' || segment.blankId !== null) {
            throw new TypeError(
              'TEXT fill-in-the-blank segments require text and no blankId.',
            );
          }

          return Object.freeze({
            kind: 'TEXT' as const,
            text: segment.text,
          });
        }

        if (segment.kind === 'BLANK') {
          if (
            segment.text !== null ||
            typeof segment.blankId !== 'string' ||
            segment.blankId.length === 0 ||
            segment.blankId.trim() !== segment.blankId
          ) {
            throw new TypeError(
              'BLANK fill-in-the-blank segments require blankId and no text.',
            );
          }

          return Object.freeze({
            kind: 'BLANK' as const,
            blankId: segment.blankId,
          });
        }

        throw new TypeError(
          `Unsupported fill-in-the-blank segment kind: ${String(segment.kind)}.`,
        );
      });

      return Object.freeze({
        questionType: QuestionType.FILL_IN_THE_BLANK,
        prompt: Object.freeze({
          segments: Object.freeze(segments),
        }),
      });
    }

    default:
      return assertNever(record.questionType);
  }
}

function requirePrompt(value: unknown): string {
  if (typeof value !== 'string') {
    throw new TypeError('QuestionVersion promptText is required.');
  }

  return value;
}

function requireNullableString(value: unknown, field: string): string | null {
  if (value !== null && typeof value !== 'string') {
    throw new TypeError(`${field} must be a string or null.`);
  }

  return value;
}

function freezeOrderedTextItems(
  rows: readonly OrderedTextRecord[],
  field: string,
): readonly Readonly<{ id: string; text: string }>[] {
  return Object.freeze(
    orderAndValidate(rows, field).map((row) => {
      assertCanonicalIdentifier(row.id, `${field} item id`);

      if (typeof row.text !== 'string') {
        throw new TypeError(`${field} item text must be a string.`);
      }

      return Object.freeze({
        id: row.id,
        text: row.text,
      });
    }),
  );
}

/**
 * Validates zero-based contiguous positions before returning ordered rows.
 *
 * The query orders rows for efficient retrieval, but the mapper independently
 * verifies the persistence invariant instead of silently repairing corrupt
 * or incomplete historical content.
 */
function orderAndValidate<T extends { readonly position: number }>(
  rows: readonly T[],
  field: string,
): T[] {
  if (!Array.isArray(rows)) {
    throw new TypeError(`${field} must be an array.`);
  }

  const seen = new Set<number>();

  for (const row of rows) {
    if (
      row === null ||
      typeof row !== 'object' ||
      !Number.isSafeInteger(row.position) ||
      row.position < 0
    ) {
      throw new TypeError(
        `${field} positions must be non-negative safe integers.`,
      );
    }

    if (seen.has(row.position)) {
      throw new TypeError(`${field} contains a duplicate position.`);
    }

    seen.add(row.position);
  }

  const ordered = [...rows].sort(
    (left, right) => left.position - right.position,
  );

  for (let index = 0; index < ordered.length; index += 1) {
    if (ordered[index]?.position !== index) {
      throw new TypeError(
        `${field} positions must be contiguous and zero-based.`,
      );
    }
  }

  return ordered;
}

function assertNever(value: never): never {
  throw new TypeError(`Unsupported persisted QuestionType: ${String(value)}.`);
}
