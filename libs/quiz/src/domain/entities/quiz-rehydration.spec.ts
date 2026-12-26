import { describe, expect, it, vi } from 'vitest';

import { QuizStatus } from '../enums/quiz-status.js';
import { QuizSectionId } from '../identifiers/quiz-section-id.js';
import { QuizItemId } from '../identifiers/quiz-item-id.js';
import { QuizCompositionPosition } from '../composition/quiz-composition.position.js';
import { QuizSection } from '../composition/quiz-section.js';
import { QuizItem } from '../composition/quiz-item.js';
import { QuestionVersionReference } from '../question-references/question-version-reference.js';
import { QuizSnapshot } from '../snapshots/quiz-snapshot.js';
import { Quiz } from './quiz.js';

const CREATED_AT = new Date('2026-01-01T00:00:00.000Z');
const QUESTION_CREATED_AT = '2025-12-01T00:00:00.000Z';

function createDraft(): Quiz {
  return Quiz.create({
    metadata: {
      title: 'Rehydration',
      description: 'Historical rehydration test.',
      instructions: 'Read each question carefully.',
    },
    clock: () => new Date(CREATED_AT),
  });
}

function createQuestionReference(): QuestionVersionReference {
  return QuestionVersionReference.create({
    id: 'question-version-1',
    questionId: 'question-1',
    versionNumber: 1,
  });
}

function createQuizItem(): QuizItem {
  return QuizItem.create({
    id: QuizItemId.from('item-1'),
    position: QuizCompositionPosition.from(1),
    questionReference: createQuestionReference(),
  });
}

function createQuizSection(): QuizSection {
  return QuizSection.create({
    id: QuizSectionId.from('section-1'),
    title: 'Section 1',
    description: null,
    position: QuizCompositionPosition.from(1),
    items: [createQuizItem()],
  });
}

function createValidSnapshot(quiz: Quiz): QuizSnapshot {
  const section = quiz.sections[0];

  if (section === undefined) {
    throw new Error('Expected the test Quiz to contain a section.');
  }

  const item = section.items[0];

  if (item === undefined) {
    throw new Error('Expected the test section to contain an item.');
  }

  const reference = item.questionReference;

  return QuizSnapshot.create({
    quizId: quiz.id.value,
    metadata: quiz.metadata,
    sections: [
      {
        id: section.id.value,
        title: section.title,
        description: section.description,
        position: section.position.value,
        items: [
          {
            id: item.id.value,
            position: item.position.value,
            questionReference: {
              id: reference.id,
              questionId: reference.questionId,
              versionNumber: reference.versionNumber,
              questionType: 'SINGLE_CHOICE',
              createdAt: QUESTION_CREATED_AT,
              content: {
                questionType: 'SINGLE_CHOICE',
                prompt: {
                  text: 'Which option is correct?',
                },
                options: [
                  {
                    id: 'option-1',
                    text: 'Option A',
                  },
                  {
                    id: 'option-2',
                    text: 'Option B',
                  },
                ],
              },
            },
          },
        ],
      },
    ],
  });
}

function createPublishedQuiz(): Quiz {
  const quiz = createDraft();

  quiz.addSection(createQuizSection());
  quiz.publish(createValidSnapshot(quiz));

  return quiz;
}

function publishSecondVersion(quiz: Quiz): void {
  quiz.beginRevision();

  quiz.updateMetadata({
    title: 'Second publication',
    description: 'Updated historical revision.',
    instructions: 'Updated instructions.',
  });

  quiz.publish(createValidSnapshot(quiz));
}

describe('Quiz historical rehydration', () => {
  describe('initial DRAFT reconstruction', () => {
    it('round-trips a new DRAFT aggregate without changing its state', () => {
      const original = createDraft();

      const restored = Quiz.fromPrimitives(original.toPrimitives());

      expect(restored.toPrimitives()).toEqual(original.toPrimitives());
      expect(restored.status).toBe(QuizStatus.DRAFT);
      expect(restored.hasOpenDraftRevision).toBe(true);
      expect(restored.publishedVersions).toHaveLength(0);
    });

    it('does not invoke the supplied clock during rehydration', () => {
      const original = createDraft();

      const clock = vi.fn(() => new Date('2026-02-01T00:00:00.000Z'));

      Quiz.fromPrimitives(original.toPrimitives(), { clock });

      expect(clock).not.toHaveBeenCalled();
    });

    it('rejects missing, extra and malformed root properties', () => {
      const snapshot = createDraft().toPrimitives();

      expect(Quiz.isValidPrimitives(snapshot)).toBe(true);

      expect(
        Quiz.isValidPrimitives({
          ...snapshot,
          unexpected: true,
        }),
      ).toBe(false);

      const missingHistory = Object.fromEntries(
        Object.entries(snapshot).filter(([key]) => key !== 'publishedVersions'),
      );

      expect(Quiz.isValidPrimitives(missingHistory)).toBe(false);
    });

    it('rejects invalid timestamp ordering', () => {
      const snapshot = createDraft().toPrimitives();

      expect(
        Quiz.isValidPrimitives({
          ...snapshot,
          updatedAt: new Date('2025-12-31T23:59:59.999Z'),
        }),
      ).toBe(false);
    });

    it('rejects an inconsistent DRAFT history/revision combination', () => {
      const snapshot = createDraft().toPrimitives();

      expect(
        Quiz.isValidPrimitives({
          ...snapshot,
          hasOpenDraftRevision: false,
        }),
      ).toBe(false);
    });
  });

  describe('PUBLISHED aggregate reconstruction', () => {
    it('rehydrates a published Quiz and preserves its complete version history', () => {
      const original = createPublishedQuiz();
      const before = original.toPrimitives();

      const restored = Quiz.fromPrimitives(before);

      expect(restored.toPrimitives()).toEqual(before);
      expect(restored.status).toBe(QuizStatus.PUBLISHED);
      expect(restored.hasOpenDraftRevision).toBe(false);
      expect(restored.publishedVersions).toHaveLength(1);

      expect(restored.publishedVersions[0]?.toPrimitives()).toEqual(
        before.publishedVersions[0],
      );
    });

    it('preserves an open draft revision alongside published history', () => {
      const original = createPublishedQuiz();

      original.beginRevision();

      original.updateMetadata({
        title: 'Updated unpublished revision',
        description: 'Unpublished changes.',
        instructions: 'New draft instructions.',
      });

      const before = original.toPrimitives();
      const restored = Quiz.fromPrimitives(before);

      expect(restored.toPrimitives()).toEqual(before);
      expect(restored.status).toBe(QuizStatus.PUBLISHED);
      expect(restored.hasOpenDraftRevision).toBe(true);
      expect(restored.publishedVersions).toHaveLength(1);

      expect(restored.metadata.title).toBe('Updated unpublished revision');

      expect(restored.currentPublishedVersion?.snapshot.metadata.title).toBe(
        'Rehydration',
      );
    });

    it('preserves multiple historical versions and their original identities', () => {
      const original = createPublishedQuiz();

      publishSecondVersion(original);

      const before = original.toPrimitives();
      const restored = Quiz.fromPrimitives(before);

      expect(restored.toPrimitives()).toEqual(before);
      expect(restored.publishedVersions).toHaveLength(2);

      expect(
        restored.publishedVersions.map(
          (version) => version.reference.versionNumber.value,
        ),
      ).toEqual([1, 2]);

      expect(
        restored.publishedVersions.map((version) => version.reference.id.value),
      ).toEqual(
        before.publishedVersions.map((version) => version.reference.id),
      );

      expect(
        restored.publishedVersions.map((version) => version.publishedAt),
      ).toEqual(before.publishedVersions.map((version) => version.publishedAt));
    });

    it('preserves each historical snapshot independently of current metadata', () => {
      const original = createPublishedQuiz();

      const firstVersion = original.publishedVersions[0];

      if (firstVersion === undefined) {
        throw new Error('Expected the first published version.');
      }

      const firstSnapshot = firstVersion.snapshot.toPrimitives();

      publishSecondVersion(original);

      const restored = Quiz.fromPrimitives(original.toPrimitives());

      expect(restored.publishedVersions[0]?.snapshot.toPrimitives()).toEqual(
        firstSnapshot,
      );

      expect(restored.metadata.title).toBe('Second publication');

      expect(restored.publishedVersions[0]?.snapshot.metadata.title).toBe(
        'Rehydration',
      );

      expect(restored.publishedVersions[1]?.snapshot.metadata.title).toBe(
        'Second publication',
      );
    });
  });

  describe('ARCHIVED aggregate reconstruction', () => {
    it('rehydrates an archived Quiz without losing published history', () => {
      const original = createPublishedQuiz();

      original.archive();

      const before = original.toPrimitives();
      const restored = Quiz.fromPrimitives(before);

      expect(restored.toPrimitives()).toEqual(before);
      expect(restored.status).toBe(QuizStatus.ARCHIVED);
      expect(restored.hasOpenDraftRevision).toBe(false);
      expect(restored.publishedVersions).toHaveLength(1);
    });

    it('preserves unpublished composition independently of published history after archival', () => {
      const original = createPublishedQuiz();

      original.beginRevision();

      original.updateMetadata({
        title: 'Unpublished archived changes',
        description: 'Changes never published.',
        instructions: 'Archived draft instructions.',
      });

      original.archive();

      const before = original.toPrimitives();
      const restored = Quiz.fromPrimitives(before);

      expect(restored.toPrimitives()).toEqual(before);
      expect(restored.status).toBe(QuizStatus.ARCHIVED);
      expect(restored.hasOpenDraftRevision).toBe(false);

      expect(restored.metadata.title).toBe('Unpublished archived changes');

      expect(restored.currentPublishedVersion?.snapshot.metadata.title).toBe(
        'Rehydration',
      );
    });
  });

  describe('historical integrity validation', () => {
    it('rejects a published version belonging to another Quiz', () => {
      const original = createPublishedQuiz();
      const foreignQuiz = createPublishedQuiz();

      const foreignHistory = foreignQuiz.toPrimitives().publishedVersions;

      expect(
        Quiz.isValidPrimitives({
          ...original.toPrimitives(),
          publishedVersions: foreignHistory,
        }),
      ).toBe(false);
    });

    it('rejects duplicate published version identities', () => {
      const original = createPublishedQuiz();

      publishSecondVersion(original);

      const snapshot = original.toPrimitives();
      const first = snapshot.publishedVersions[0];
      const second = snapshot.publishedVersions[1];

      if (first === undefined || second === undefined) {
        throw new Error('Expected two published versions.');
      }

      const malformedHistory = [
        first,
        {
          ...second,
          reference: {
            ...second.reference,
            id: first.reference.id,
          },
        },
      ];

      expect(
        Quiz.isValidPrimitives({
          ...snapshot,
          publishedVersions: malformedHistory,
        }),
      ).toBe(false);
    });

    it('rejects duplicate published version numbers', () => {
      const original = createPublishedQuiz();

      publishSecondVersion(original);

      const snapshot = original.toPrimitives();
      const first = snapshot.publishedVersions[0];
      const second = snapshot.publishedVersions[1];

      if (first === undefined || second === undefined) {
        throw new Error('Expected two published versions.');
      }

      const malformedHistory = [
        first,
        {
          ...second,
          reference: {
            ...second.reference,
            versionNumber: first.reference.versionNumber,
          },
        },
      ];

      expect(
        Quiz.isValidPrimitives({
          ...snapshot,
          publishedVersions: malformedHistory,
        }),
      ).toBe(false);
    });

    it('rejects gaps in sequential published version numbers', () => {
      const original = createPublishedQuiz();

      publishSecondVersion(original);

      const snapshot = original.toPrimitives();
      const first = snapshot.publishedVersions[0];
      const second = snapshot.publishedVersions[1];

      if (first === undefined || second === undefined) {
        throw new Error('Expected two published versions.');
      }

      const malformedHistory = [
        first,
        {
          ...second,
          reference: {
            ...second.reference,
            versionNumber: 3,
          },
        },
      ];

      expect(
        Quiz.isValidPrimitives({
          ...snapshot,
          publishedVersions: malformedHistory,
        }),
      ).toBe(false);
    });

    it('rejects publication timestamps later than aggregate updatedAt', () => {
      const original = createPublishedQuiz();

      const snapshot = original.toPrimitives();
      const first = snapshot.publishedVersions[0];

      if (first === undefined) {
        throw new Error('Expected a published version.');
      }

      const malformedHistory = [
        {
          ...first,
          publishedAt: '2026-01-02T00:00:00.000Z',
        },
      ];

      expect(
        Quiz.isValidPrimitives({
          ...snapshot,
          publishedVersions: malformedHistory,
        }),
      ).toBe(false);
    });

    it('rejects non-chronological publication history', () => {
      const original = createPublishedQuiz();

      publishSecondVersion(original);

      const snapshot = original.toPrimitives();
      const first = snapshot.publishedVersions[0];
      const second = snapshot.publishedVersions[1];

      if (first === undefined || second === undefined) {
        throw new Error('Expected two published versions.');
      }

      const malformedHistory = [
        {
          ...first,
          publishedAt: '2026-01-01T00:00:00.004Z',
        },
        {
          ...second,
          publishedAt: '2026-01-01T00:00:00.003Z',
        },
      ];

      expect(
        Quiz.isValidPrimitives({
          ...snapshot,
          publishedVersions: malformedHistory,
        }),
      ).toBe(false);
    });

    it('rejects a PUBLISHED Quiz with no published history', () => {
      const original = createPublishedQuiz();

      expect(
        Quiz.isValidPrimitives({
          ...original.toPrimitives(),
          publishedVersions: [],
        }),
      ).toBe(false);
    });

    it('rejects an ARCHIVED Quiz with an open draft revision', () => {
      const original = createPublishedQuiz();

      original.archive();

      expect(
        Quiz.isValidPrimitives({
          ...original.toPrimitives(),
          hasOpenDraftRevision: true,
        }),
      ).toBe(false);
    });

    it('rejects an ARCHIVED Quiz without published history', () => {
      const original = createPublishedQuiz();

      original.archive();

      expect(
        Quiz.isValidPrimitives({
          ...original.toPrimitives(),
          publishedVersions: [],
        }),
      ).toBe(false);
    });
  });
});
