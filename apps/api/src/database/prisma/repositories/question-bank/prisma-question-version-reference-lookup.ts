import type {
  QuestionVersionReferenceLookup,
  QuestionVersionReferenceLookupInput,
} from '@gurusthalam/question-bank';

import type { PrismaClient } from '@gurusthalam/database';

import { withPrismaRepositoryErrorBoundary } from '../prisma-repository-error.mapper.js';

/**
 * Minimal tenant-scoped QuestionVersion identity lookup.
 *
 * This repository intentionally selects no content or answer-key relations.
 */
export class PrismaQuestionVersionReferenceLookup implements QuestionVersionReferenceLookup {
  constructor(private readonly prisma: PrismaClient) {}

  async findExact(
    tenantId: string,
    questionId: string,
    versionId: string,
  ): Promise<QuestionVersionReferenceLookupInput | null> {
    const record = await withPrismaRepositoryErrorBoundary(
      'QuestionVersionReferenceLookup.findExact',
      async () =>
        this.prisma.questionVersion.findFirst({
          where: {
            id: versionId,
            questionId,
            completedAt: { not: null },
            question: {
              is: {
                tenantId,
                createdByPrincipalId: { not: null },
              },
            },
          },
          select: {
            id: true,
            questionId: true,
            versionNumber: true,
          },
        }),
    );

    if (record === null) {
      return null;
    }

    // Validate persisted data outside the Prisma error boundary.
    // Invalid domain data must not be disguised as a database failure.
    const versionNumber = Number(record.versionNumber);

    if (!Number.isSafeInteger(versionNumber) || versionNumber < 1) {
      throw new TypeError(
        'Persisted QuestionVersion number is not a positive safe integer.',
      );
    }

    return Object.freeze({
      id: record.id,
      questionId: record.questionId,
      versionNumber,
    });
  }
}
