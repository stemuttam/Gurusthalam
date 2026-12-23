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

  if (quiz.status !== QuizStatus.DRAFT) {
    issues.push(
      Object.freeze({
        code: QuizPublicationReadinessIssueCode.QUIZ_NOT_DRAFT,
        message: 'Only a DRAFT Quiz can be evaluated for initial publication.',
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
          message: 'Every Quiz section must contain at least one item.',
          sectionId: section.id.value,
        }),
      );
    }

    itemCount += section.items.length;

    for (const item of section.items) {
      const reference = item.questionReference;

      if (seenQuestionVersionIds.has(reference.id)) {
        issues.push(
          Object.freeze({
            code: QuizPublicationReadinessIssueCode.DUPLICATE_QUESTION_VERSION,
            message:
              'The same exact QuestionVersion cannot appear more than once in a Quiz.',
            sectionId: section.id.value,
            itemId: item.id.value,
            questionVersionId: reference.id,
          }),
        );
      } else {
        seenQuestionVersionIds.add(reference.id);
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
