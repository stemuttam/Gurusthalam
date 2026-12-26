import { describe, expect, it, vi } from 'vitest';

import { QuizStatus } from '../enums/quiz-status.js';
import { QuizSectionId } from '../identifiers/quiz-section-id.js';
import { QuizItemId } from '../identifiers/quiz-item-id.js';
import { QuizCompositionPosition } from '../composition/quiz-composition.position.js';
import { QuizSection } from '../composition/quiz-section.js';
import { QuizItem } from '../composition/quiz-item.js';
import { QuestionVersionReference } from '../question-references/question-version-reference.js';
import { QuizSnapshot } from '../snapshots/quiz-snapshot.js';
import { QuizVersion } from '../versions/quiz-version.js';
import { QuizAggregateError, Quiz } from './quiz.js';

const BASE_TIME = '2026-01-01T00:00:00.000Z';
const QUESTION_CREATED_AT = '2025-12-01T00:00:00.000Z';

function createClock(initial = BASE_TIME): () => Date {
  let current = Date.parse(initial);

  return () => {
    current += 1_000;
    return new Date(current);
  };
}

function createQuestionReference(
  overrides: Partial<{
    id: string;
    questionId: string;
    versionNumber: number;
  }> = {},
): QuestionVersionReference {
  return QuestionVersionReference.create({
    id: overrides.id ?? 'question-version-1',
    questionId: overrides.questionId ?? 'question-1',
    versionNumber: overrides.versionNumber ?? 1,
  });
}

function createItem(
  id: string,
  position: number,
  questionReference = createQuestionReference(),
): QuizItem {
  return QuizItem.create({
    id: QuizItemId.from(id),
    position: QuizCompositionPosition.from(position),
    questionReference,
  });
}

function createSection(
  id: string,
  position: number,
  items: readonly QuizItem[],
  title = `Section ${position}`,
): QuizSection {
  return QuizSection.create({
    id: QuizSectionId.from(id),
    title,
    description: null,
    position: QuizCompositionPosition.from(position),
    items,
  });
}

function createQuiz(clock: () => Date = createClock()): Quiz {
  return Quiz.create({
    metadata: {
      title: 'Publication test quiz',
      description: 'A Quiz aggregate publication test.',
      instructions: 'Read each question carefully.',
    },
    clock,
  });
}

function createValidSnapshot(
  quiz: Quiz,
  options: {
    readonly questionCreatedAt?: string;
    readonly questionVersionId?: string;
    readonly questionId?: string;
    readonly versionNumber?: number;
    readonly sectionId?: string;
    readonly itemId?: string;
    readonly title?: string;
  } = {},
): QuizSnapshot {
  const section = quiz.sections[0];

  if (section === undefined) {
    throw new Error('The test Quiz must contain a section.');
  }

  const item = section.items[0];

  if (item === undefined) {
    throw new Error('The test Quiz must contain an item.');
  }

  const questionReference = item.questionReference;

  return QuizSnapshot.create({
    quizId: quiz.id.value,
    metadata: quiz.metadata,
    sections: [
      {
        id: options.sectionId ?? section.id.value,
        title: options.title ?? section.title,
        description: section.description,
        position: section.position.value,
        items: [
          {
            id: options.itemId ?? item.id.value,
            position: item.position.value,
            questionReference: {
              id: options.questionVersionId ?? questionReference.id,
              questionId: options.questionId ?? questionReference.questionId,
              versionNumber:
                options.versionNumber ?? questionReference.versionNumber,
              questionType: 'SINGLE_CHOICE',
              createdAt: options.questionCreatedAt ?? QUESTION_CREATED_AT,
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

function addOneSectionAndItem(
  quiz: Quiz,
  options: {
    readonly sectionId?: string;
    readonly itemId?: string;
    readonly questionReference?: QuestionVersionReference;
  } = {},
): void {
  const sectionId = options.sectionId ?? 'section-1';
  const itemId = options.itemId ?? 'item-1';

  quiz.addSection(
    createSection(sectionId, 1, [
      createItem(
        itemId,
        1,
        options.questionReference ?? createQuestionReference(),
      ),
    ]),
  );
}

describe('Quiz publication and immutable version history', () => {
  it('starts with an open draft revision and no published versions', () => {
    const quiz = createQuiz();

    expect(quiz.status).toBe(QuizStatus.DRAFT);
    expect(quiz.hasOpenDraftRevision).toBe(true);
    expect(quiz.publishedVersions).toHaveLength(0);
    expect(quiz.currentPublishedVersion).toBeNull();
  });

  it('publishes the initial draft as immutable QuizVersion 1', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const snapshot = createValidSnapshot(quiz);
    const published = quiz.publish(snapshot);

    expect(quiz.status).toBe(QuizStatus.PUBLISHED);
    expect(quiz.hasOpenDraftRevision).toBe(false);
    expect(quiz.publishedVersions).toHaveLength(1);

    expect(published).toBeInstanceOf(QuizVersion);
    expect(published.reference.quizId.value).toBe(quiz.id.value);
    expect(published.reference.versionNumber.value).toBe(1);
    expect(published.snapshot.quizId).toBe(quiz.id.value);

    expect(quiz.currentPublishedVersion?.equals(published)).toBe(true);
  });

  it('preserves the published version after opening another draft revision', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const firstVersion = quiz.publish(createValidSnapshot(quiz));

    quiz.beginRevision();

    expect(quiz.status).toBe(QuizStatus.PUBLISHED);
    expect(quiz.hasOpenDraftRevision).toBe(true);
    expect(quiz.publishedVersions).toHaveLength(1);
    expect(quiz.currentPublishedVersion?.equals(firstVersion)).toBe(true);
  });

  it('allows editing while a published Quiz has an open draft revision', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    quiz.publish(createValidSnapshot(quiz));
    quiz.beginRevision();

    expect(
      quiz.updateMetadata({
        title: 'Updated draft title',
        description: 'Updated description.',
        instructions: 'Updated instructions.',
      }),
    ).toBe(true);

    expect(quiz.metadata.title).toBe('Updated draft title');
    expect(quiz.status).toBe(QuizStatus.PUBLISHED);
    expect(quiz.hasOpenDraftRevision).toBe(true);
    expect(quiz.publishedVersions).toHaveLength(1);
  });

  it('publishes a later revision with the next sequential version number', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const firstVersion = quiz.publish(createValidSnapshot(quiz));

    quiz.beginRevision();

    quiz.updateMetadata({
      title: 'Second publication',
      description: 'Second revision.',
      instructions: 'Second revision instructions.',
    });

    const secondVersion = quiz.publish(createValidSnapshot(quiz));

    expect(firstVersion.reference.versionNumber.value).toBe(1);
    expect(secondVersion.reference.versionNumber.value).toBe(2);
    expect(quiz.publishedVersions).toHaveLength(2);
    expect(quiz.currentPublishedVersion?.equals(secondVersion)).toBe(true);
    expect(quiz.hasOpenDraftRevision).toBe(false);
    expect(quiz.status).toBe(QuizStatus.PUBLISHED);
  });

  it('creates a new QuizVersion identity for each successful publication', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const first = quiz.publish(createValidSnapshot(quiz));

    quiz.beginRevision();

    quiz.updateMetadata({
      title: 'Another title',
      description: 'Another description.',
      instructions: 'Another instruction.',
    });

    const second = quiz.publish(createValidSnapshot(quiz));

    expect(first.reference.id.value).not.toBe(second.reference.id.value);
    expect(first.reference.quizId.value).toBe(second.reference.quizId.value);
  });

  it('does not allow a second publication without opening a new revision', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    quiz.publish(createValidSnapshot(quiz));

    expect(() => quiz.publish(createValidSnapshot(quiz))).toThrow(
      QuizAggregateError,
    );

    expect(quiz.publishedVersions).toHaveLength(1);
    expect(quiz.hasOpenDraftRevision).toBe(false);
  });

  it('does not allow opening a second revision while one is already open', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    quiz.publish(createValidSnapshot(quiz));
    quiz.beginRevision();

    expect(() => quiz.beginRevision()).toThrow(QuizAggregateError);
    expect(quiz.hasOpenDraftRevision).toBe(true);
  });

  it('does not allow editing a published Quiz without an open revision', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    quiz.publish(createValidSnapshot(quiz));

    expect(() =>
      quiz.updateMetadata({
        title: 'Not allowed',
        description: null,
        instructions: null,
      }),
    ).toThrow(QuizAggregateError);
  });

  it('rejects publication when the Quiz has no sections', () => {
    const quiz = createQuiz();
    const otherQuiz = createQuiz();

    addOneSectionAndItem(otherQuiz);

    const foreignSnapshot = createValidSnapshot(otherQuiz);

    expect(() => quiz.publish(foreignSnapshot)).toThrow(QuizAggregateError);
    expect(quiz.status).toBe(QuizStatus.DRAFT);
    expect(quiz.publishedVersions).toHaveLength(0);
  });

  it('rejects publication when a section is empty', () => {
    const quiz = createQuiz();
    quiz.addSection(createSection('section-1', 1, []));

    const otherQuiz = createQuiz();
    addOneSectionAndItem(otherQuiz);

    expect(() => quiz.publish(createValidSnapshot(otherQuiz))).toThrow(
      QuizAggregateError,
    );

    expect(quiz.status).toBe(QuizStatus.DRAFT);
    expect(quiz.publishedVersions).toHaveLength(0);
  });

  it('rejects a snapshot belonging to another Quiz', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const otherQuiz = createQuiz();
    addOneSectionAndItem(otherQuiz);

    expect(() => quiz.publish(createValidSnapshot(otherQuiz))).toThrow(
      QuizAggregateError,
    );

    expect(quiz.status).toBe(QuizStatus.DRAFT);
    expect(quiz.publishedVersions).toHaveLength(0);
  });

  it('rejects a snapshot whose metadata does not match the draft', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const snapshot = QuizSnapshot.create({
      ...createValidSnapshot(quiz).toPrimitives(),
      metadata: {
        title: 'Different title',
        description: 'Different description.',
        instructions: 'Different instructions.',
      },
    });

    expect(() => quiz.publish(snapshot)).toThrow(QuizAggregateError);
    expect(quiz.publishedVersions).toHaveLength(0);
  });

  it('rejects a snapshot whose section identity does not match the draft', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const snapshot = createValidSnapshot(quiz, {
      sectionId: 'different-section',
    });

    expect(() => quiz.publish(snapshot)).toThrow(QuizAggregateError);
    expect(quiz.publishedVersions).toHaveLength(0);
  });

  it('rejects a snapshot whose item identity does not match the draft', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const snapshot = createValidSnapshot(quiz, {
      itemId: 'different-item',
    });

    expect(() => quiz.publish(snapshot)).toThrow(QuizAggregateError);
    expect(quiz.publishedVersions).toHaveLength(0);
  });

  it('rejects a snapshot with a different exact QuestionVersion reference', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const snapshot = createValidSnapshot(quiz, {
      questionVersionId: 'different-question-version',
    });

    expect(() => quiz.publish(snapshot)).toThrow(QuizAggregateError);
    expect(quiz.publishedVersions).toHaveLength(0);
  });

  it('rejects a snapshot with a different Question identity', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const snapshot = createValidSnapshot(quiz, {
      questionId: 'different-question',
    });

    expect(() => quiz.publish(snapshot)).toThrow(QuizAggregateError);
    expect(quiz.publishedVersions).toHaveLength(0);
  });

  it('rejects a snapshot with a different Question version number', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const snapshot = createValidSnapshot(quiz, {
      versionNumber: 2,
    });

    expect(() => quiz.publish(snapshot)).toThrow(QuizAggregateError);
    expect(quiz.publishedVersions).toHaveLength(0);
  });

  it('rejects publication when QuestionVersion creation is after publication time', () => {
    const clock = vi.fn(() => new Date(BASE_TIME));
    const quiz = createQuiz(clock);
    addOneSectionAndItem(quiz);

    const snapshot = createValidSnapshot(quiz, {
      questionCreatedAt: '2027-01-01T00:00:00.000Z',
    });

    expect(() => quiz.publish(snapshot)).toThrow(TypeError);
    expect(quiz.status).toBe(QuizStatus.DRAFT);
    expect(quiz.publishedVersions).toHaveLength(0);
    expect(quiz.hasOpenDraftRevision).toBe(true);
  });

  it('does not mutate aggregate state when the clock fails during publication', () => {
    let calls = 0;

    const clock = () => {
      calls += 1;

      if (calls === 3) {
        throw new Error('Clock unavailable.');
      }

      return new Date(BASE_TIME);
    };

    const quiz = createQuiz(clock);
    addOneSectionAndItem(quiz);

    const before = quiz.toPrimitives();

    expect(() => quiz.publish(createValidSnapshot(quiz))).toThrow(
      'Clock unavailable.',
    );

    expect(quiz.status).toBe(QuizStatus.DRAFT);
    expect(quiz.hasOpenDraftRevision).toBe(true);
    expect(quiz.publishedVersions).toHaveLength(0);
    expect(quiz.toPrimitives().updatedAt).toEqual(before.updatedAt);
  });

  it('does not consume a version number when publication fails', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const invalidSnapshot = createValidSnapshot(quiz, {
      itemId: 'wrong-item',
    });

    expect(() => quiz.publish(invalidSnapshot)).toThrow(QuizAggregateError);
    expect(quiz.publishedVersions).toHaveLength(0);

    const validVersion = quiz.publish(createValidSnapshot(quiz));

    expect(validVersion.reference.versionNumber.value).toBe(1);
  });

  it('does not append a partial version when publication fails', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const before = quiz.toPrimitives();

    expect(() =>
      quiz.publish(
        createValidSnapshot(quiz, {
          sectionId: 'mismatched-section',
        }),
      ),
    ).toThrow(QuizAggregateError);

    expect(quiz.publishedVersions).toHaveLength(0);
    expect(quiz.status).toBe(before.status);
    expect(quiz.hasOpenDraftRevision).toBe(true);
    expect(quiz.toPrimitives().updatedAt).toEqual(before.updatedAt);
  });

  it('keeps earlier published versions unchanged after later draft edits', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const first = quiz.publish(createValidSnapshot(quiz));
    const firstPrimitives = first.toPrimitives();

    quiz.beginRevision();

    quiz.updateMetadata({
      title: 'Changed later',
      description: 'Changed later description.',
      instructions: 'Changed later instructions.',
    });

    expect(first.toPrimitives()).toEqual(firstPrimitives);
    expect(first.snapshot.metadata.title).toBe('Publication test quiz');
  });

  it('returns immutable published version history', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    quiz.publish(createValidSnapshot(quiz));

    expect(Object.isFrozen(quiz.publishedVersions)).toBe(true);
    expect(Object.isFrozen(quiz.publishedVersions[0])).toBe(true);
    expect(() => {
      (quiz.publishedVersions as unknown as QuizVersion[]).push(
        quiz.publishedVersions[0] as QuizVersion,
      );
    }).toThrow();
  });

  it('returns a detached primitive state snapshot including publication state', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    quiz.publish(createValidSnapshot(quiz));

    const primitives = quiz.toPrimitives();

    expect(primitives.hasOpenDraftRevision).toBe(false);
    expect(primitives.publishedVersions).toHaveLength(1);
    expect(Object.isFrozen(primitives)).toBe(true);
    expect(Object.isFrozen(primitives.publishedVersions)).toBe(true);
  });

  it('archives a published Quiz without deleting its immutable history', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const published = quiz.publish(createValidSnapshot(quiz));

    quiz.archive();

    expect(quiz.status).toBe(QuizStatus.ARCHIVED);
    expect(quiz.hasOpenDraftRevision).toBe(false);
    expect(quiz.publishedVersions).toHaveLength(1);
    expect(quiz.currentPublishedVersion?.equals(published)).toBe(true);
  });

  it('does not allow a new revision after archival', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    quiz.publish(createValidSnapshot(quiz));
    quiz.archive();

    expect(() => quiz.beginRevision()).toThrow(QuizAggregateError);
    expect(quiz.status).toBe(QuizStatus.ARCHIVED);
    expect(quiz.publishedVersions).toHaveLength(1);
  });

  it('does not allow publication after archival', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    quiz.publish(createValidSnapshot(quiz));
    quiz.archive();

    expect(() => quiz.publish(createValidSnapshot(quiz))).toThrow(
      QuizAggregateError,
    );
  });

  it('does not allow archiving an unpublished draft', () => {
    const quiz = createQuiz();

    expect(() => quiz.archive()).toThrow(QuizAggregateError);
    expect(quiz.status).toBe(QuizStatus.DRAFT);
  });

  it('keeps the published snapshot independent of later aggregate state', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const published = quiz.publish(createValidSnapshot(quiz));
    const publishedSnapshot = published.snapshot.toPrimitives();

    quiz.beginRevision();

    quiz.updateMetadata({
      title: 'New draft title',
      description: 'New draft description.',
      instructions: 'New draft instructions.',
    });

    expect(published.snapshot.toPrimitives()).toEqual(publishedSnapshot);
    expect(published.snapshot.metadata.title).toBe('Publication test quiz');
  });

  it('keeps version numbering sequential across multiple revisions', () => {
    const quiz = createQuiz();
    addOneSectionAndItem(quiz);

    const versions: QuizVersion[] = [];

    versions.push(quiz.publish(createValidSnapshot(quiz)));

    for (let index = 2; index <= 4; index += 1) {
      quiz.beginRevision();

      quiz.updateMetadata({
        title: `Revision ${index}`,
        description: `Description ${index}`,
        instructions: `Instructions ${index}`,
      });

      versions.push(quiz.publish(createValidSnapshot(quiz)));
    }

    expect(
      versions.map((version) => version.reference.versionNumber.value),
    ).toEqual([1, 2, 3, 4]);

    expect(
      new Set(versions.map((version) => version.reference.id.value)).size,
    ).toBe(4);

    expect(quiz.publishedVersions).toHaveLength(4);
  });
});
