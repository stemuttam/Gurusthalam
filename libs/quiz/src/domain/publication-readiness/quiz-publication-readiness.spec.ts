import { describe, expect, it } from 'vitest';

import type { Quiz } from '../entities/quiz.js';
import { QuizStatus } from '../enums/quiz-status.js';
import {
  evaluateQuizPublicationReadiness,
  QuizPublicationReadinessIssueCode,
} from './quiz-publication-readiness.js';

function createQuiz(input: {
  readonly status?: string;
  readonly sections?: readonly {
    readonly id: string;
    readonly items: readonly {
      readonly id: string;
      readonly questionReference: {
        readonly id: string;
        readonly questionId: string;
        readonly versionNumber: number;
      };
    }[];
  }[];
}): Quiz {
  return {
    status: input.status ?? QuizStatus.DRAFT,
    sections: (input.sections ?? []).map((section) => ({
      id: { value: section.id },
      items: section.items.map((item) => ({
        id: { value: item.id },
        questionReference: item.questionReference,
      })),
    })),
  } as unknown as Quiz;
}

const item = (
  id: string,
  questionVersionId: string,
  questionId = 'question-1',
  versionNumber = 1,
) => ({
  id,
  questionReference: {
    id: questionVersionId,
    questionId,
    versionNumber,
  },
});

describe('evaluateQuizPublicationReadiness', () => {
  it('rejects a Quiz with no sections', () => {
    const result = evaluateQuizPublicationReadiness(createQuiz({}));

    expect(result.ready).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain(
      QuizPublicationReadinessIssueCode.NO_SECTIONS,
    );
    expect(result.sectionCount).toBe(0);
    expect(result.itemCount).toBe(0);
  });

  it('rejects an empty section', () => {
    const result = evaluateQuizPublicationReadiness(
      createQuiz({
        sections: [{ id: 'section-1', items: [] }],
      }),
    );

    expect(result.ready).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: QuizPublicationReadinessIssueCode.EMPTY_SECTION,
        sectionId: 'section-1',
      }),
    );
  });

  it('accepts a non-empty draft with unique exact QuestionVersion references', () => {
    const result = evaluateQuizPublicationReadiness(
      createQuiz({
        sections: [
          {
            id: 'section-1',
            items: [
              item('item-1', 'version-1'),
              item('item-2', 'version-2', 'question-2', 3),
            ],
          },
        ],
      }),
    );

    expect(result.ready).toBe(true);
    expect(result.issues).toHaveLength(0);
    expect(result.sectionCount).toBe(1);
    expect(result.itemCount).toBe(2);
    expect(result.uniqueQuestionVersionCount).toBe(2);
  });

  it('rejects duplicate exact QuestionVersion identities across sections', () => {
    const result = evaluateQuizPublicationReadiness(
      createQuiz({
        sections: [
          {
            id: 'section-1',
            items: [item('item-1', 'version-1')],
          },
          {
            id: 'section-2',
            items: [item('item-2', 'version-1')],
          },
        ],
      }),
    );

    expect(result.ready).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: QuizPublicationReadinessIssueCode.DUPLICATE_QUESTION_VERSION,
        sectionId: 'section-2',
        itemId: 'item-2',
        questionVersionId: 'version-1',
      }),
    );
  });

  it('rejects a non-DRAFT Quiz', () => {
    const result = evaluateQuizPublicationReadiness(
      createQuiz({
        status: QuizStatus.PUBLISHED,
        sections: [
          {
            id: 'section-1',
            items: [item('item-1', 'version-1')],
          },
        ],
      }),
    );

    expect(result.ready).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toContain(
      QuizPublicationReadinessIssueCode.QUIZ_NOT_DRAFT,
    );
  });

  it('does not mutate the Quiz composition', () => {
    const quiz = createQuiz({
      sections: [
        {
          id: 'section-1',
          items: [item('item-1', 'version-1')],
        },
      ],
    });

    const before = JSON.stringify(quiz);
    evaluateQuizPublicationReadiness(quiz);

    expect(JSON.stringify(quiz)).toBe(before);
  });

  it('returns frozen results and issue collections', () => {
    const result = evaluateQuizPublicationReadiness(createQuiz({}));

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.issues)).toBe(true);
    expect(result.issues.every((issue) => Object.isFrozen(issue))).toBe(true);
  });
});
