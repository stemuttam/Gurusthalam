import type { QuestionType } from '../question-types/question-type.js';
import type { QuestionVersionContent } from '../content/question-version-content.js';

/**
 * Exact, tenant-scoped, learner-safe Question Version content.
 *
 * This contract intentionally excludes:
 * - Answer keys and accepted answers;
 * - Correct option identifiers;
 * - Expected numeric values;
 * - Reference answers;
 * - Matching and ordering solutions;
 * - Grading, scoring, and evaluation configuration;
 * - Question Bank persistence entities and Prisma types.
 *
 * `createdAt` is exposed as a defensive Date copy by implementations.
 */
export interface QuestionVersionLearnerContentSnapshot {
  readonly id: string;
  readonly questionId: string;
  readonly versionNumber: number;
  readonly questionType: QuestionType;
  readonly createdAt: Date;
  readonly content: QuestionVersionContent;
}

/**
 * Retrieves learner-facing content from one exact completed
 * Question Version owned by the supplied trusted tenant.
 *
 * The implementation must never substitute a latest version.
 */
export interface QuestionVersionLearnerContentLookup {
  findExactLearnerContent(
    tenantId: string,
    questionId: string,
    versionId: string,
  ): Promise<QuestionVersionLearnerContentSnapshot | null>;
}
