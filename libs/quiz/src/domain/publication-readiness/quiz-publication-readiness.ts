import { QuizStatus } from '../enums/quiz-status.js';
import type { Quiz } from '../entities/quiz.js';

export const QuizPublicationReadinessIssueCode = {
  QUIZ_NOT_DRAFT: 'QUIZ_NOT_DRAFT',
  NO_SECTIONS: 'NO_SECTIONS',
  EMPTY_SECTION: 'EMPTY_SECTION',
  DUPLICATE_QUESTION_VERSION: 'DUPLICATE_QUESTION_VERSION',
} as const;

export type QuizPublicationReadinessIssueCode =
  (typeof QuizPublicationReadinessIssueCode)[keyof typeof QuizPublicationReadinessIssueCode];

export interface QuizPublicationReadinessIssue {
  readonly code: QuizPublicationReadinessIssueCode;
  readonly message: string;
  readonly sectionId?: string;
  readonly itemId?: string;
  readonly questionVersionId?: string;
}

export interface QuizPublicationReadinessResult {
  readonly ready: boolean;
  readonly issues: readonly QuizPublicationReadinessIssue[];
  readonly sectionCount: number;
  readonly itemCount: number;
  readonly uniqueQuestionVersionCount: number;
}

/**
 * Pure local Quiz publication-readiness policy.
 *
 * A Quiz can be published when:
 * - it is a new DRAFT with its initial editable revision open; or
 * - it is PUBLISHED and a subsequent editable revision is open.
 *
 * A PUBLISHED Quiz without an open draft revision cannot be published
 * again. It must first pass through beginRevision().
 *
 * This policy deliberately performs no I/O and does not verify that
 * referenced Question Bank versions exist. That check belongs to the
 * Quiz application boundary through the safe QuestionVersion verifier.
 *
 * It does not mutate the Quiz, publish it, allocate a QuizVersion,
 * or expose Question Bank content or answer keys.
 */
export function evaluateQuizPublicationReadiness(
  quiz: Quiz,
): QuizPublicationReadinessResult {
  if (quiz === null || typeof quiz !== 'object') {
    throw new TypeError('A valid Quiz aggregate is required.');
  }

  const issues: QuizPublicationReadinessIssue[] = [];
  const sections = quiz.sections;

  const hasOpenDraftRevision = (
    quiz as Quiz & { readonly hasOpenDraftRevision?: boolean }
  ).hasOpenDraftRevision;

  const isEditableDraft =
    quiz.status === QuizStatus.DRAFT && hasOpenDraftRevision !== false;

  const isPublishedRevision =
    quiz.status === QuizStatus.PUBLISHED && hasOpenDraftRevision === true;

  if (!isEditableDraft && !isPublishedRevision) {
    issues.push(
      Object.freeze({
        code: QuizPublicationReadinessIssueCode.QUIZ_NOT_DRAFT,
        message:
          'Quiz publication requires an editable draft revision. A new revision must be opened before republishing.',
      }),
    );
  }

  if (sections.length === 0) {
    issues.push(
      Object.freeze({
        code: QuizPublicationReadinessIssueCode.NO_SECTIONS,
        message: 'A Quiz must contain at least one section before publication.',
      }),
    );
  }

  let itemCount = 0;

  const seenQuestionVersionIds = new Set<string>();

  for (const section of sections) {
    if (section.items.length === 0) {
      issues.push(
        Object.freeze({
          code: QuizPublicationReadinessIssueCode.EMPTY_SECTION,
          message: `Section ${section.id.value} must contain at least one item.`,
          sectionId: section.id.value,
        }),
      );
    }

    for (const item of section.items) {
      itemCount += 1;

      const questionVersionId = item.questionReference.id;

      if (seenQuestionVersionIds.has(questionVersionId)) {
        issues.push(
          Object.freeze({
            code: QuizPublicationReadinessIssueCode.DUPLICATE_QUESTION_VERSION,
            message: `QuestionVersion ${questionVersionId} may only appear once in a published QuizVersion.`,
            sectionId: section.id.value,
            itemId: item.id.value,
            questionVersionId,
          }),
        );
      } else {
        seenQuestionVersionIds.add(questionVersionId);
      }
    }
  }

  const frozenIssues = Object.freeze(issues);

  return Object.freeze({
    ready: frozenIssues.length === 0,
    issues: frozenIssues,
    sectionCount: sections.length,
    itemCount,
    uniqueQuestionVersionCount: seenQuestionVersionIds.size,
  });
}
