import { describe, expect, it } from 'vitest';

import { Quiz } from './quiz.js';
import { QuizAggregateError } from './quiz.js';
import { QuizId } from '../identifiers/quiz-id.js';
import { QuizSectionId } from '../identifiers/quiz-section-id.js';
import { QuizItemId } from '../identifiers/quiz-item-id.js';
import { QuizStatus } from '../enums/quiz-status.js';
import { QuizCompositionPosition } from '../composition/quiz-composition.position.js';
import { QuestionVersionReference } from '../question-references/question-version-reference.js';
import { QuizItem } from '../composition/quiz-item.js';
import { QuizSection } from '../composition/quiz-section.js';

const validMetadata = {
  title: 'Mathematics Fundamentals',
  description: 'A foundational mathematics quiz.',
  instructions: 'Answer every question carefully.',
};

function createClock(initial = 1_800_000_000_000): () => Date {
  let current = initial;

  return () => {
    const result = new Date(current);
    current += 1;
    return result;
  };
}

function createQuiz(clock: () => Date = createClock()): Quiz {
  return Quiz.create({
    metadata: validMetadata,
    clock,
  });
}

function createItem(
  id: string,
  position: number,
  questionVersionId = `question-version-${id}`,
): QuizItem {
  return QuizItem.create({
    id: QuizItemId.from(id),
    questionReference: QuestionVersionReference.create({
      id: questionVersionId,
      questionId: `question-${id}`,
      versionNumber: 1,
    }),
    position: QuizCompositionPosition.from(position),
  });
}

function createSection(
  id: string,
  position: number,
  items: readonly QuizItem[] = [],
  title = `Section ${id}`,
): QuizSection {
  return QuizSection.create({
    id: QuizSectionId.from(id),
    title,
    description: null,
    position: QuizCompositionPosition.from(position),
    items,
  });
}

function expectAggregateError(
  action: () => unknown,
  code: QuizAggregateError['code'],
): void {
  try {
    action();
    throw new Error(`Expected QuizAggregateError with code ${code}.`);
  } catch (error) {
    expect(error).toBeInstanceOf(QuizAggregateError);

    if (!(error instanceof QuizAggregateError)) {
      throw error;
    }

    expect(error.code).toBe(code);
  }
}

describe('Quiz aggregate', () => {
  describe('creation and initial state', () => {
    it('creates a Quiz aggregate with a generated QuizId', () => {
      const quiz = createQuiz();

      expect(quiz.id).toBeInstanceOf(QuizId);
      expect(QuizId.isValid(quiz.id.value)).toBe(true);
    });

    it('generates distinct identities for separate Quiz aggregates', () => {
      const first = createQuiz();
      const second = createQuiz();

      expect(first.id.equals(second.id)).toBe(false);
    });

    it('starts in DRAFT lifecycle state', () => {
      expect(createQuiz().status).toBe(QuizStatus.DRAFT);
    });

    it('creates immutable metadata', () => {
      const quiz = createQuiz();

      expect(quiz.metadata).toEqual(validMetadata);
      expect(Object.isFrozen(quiz.metadata)).toBe(true);
    });

    it('starts with an empty immutable composition', () => {
      const quiz = createQuiz();

      expect(quiz.sections).toEqual([]);
      expect(Object.isFrozen(quiz.sections)).toBe(true);
    });

    it('sets createdAt and updatedAt to the creation time', () => {
      const expected = new Date(1_800_000_000_000);
      const quiz = Quiz.create({
        metadata: validMetadata,
        clock: () => new Date(expected.getTime()),
      });

      expect(quiz.createdAt).toEqual(expected);
      expect(quiz.updatedAt).toEqual(expected);
    });

    it('preserves caller metadata independently', () => {
      const metadata = { ...validMetadata };
      const quiz = Quiz.create({
        metadata,
        clock: createClock(),
      });

      expect(quiz.metadata).not.toBe(metadata);
      expect(quiz.metadata).toEqual(metadata);
    });

    it('rejects null creation input', () => {
      expect(() => Quiz.create(null)).toThrow(TypeError);
    });

    it('rejects undefined creation input', () => {
      expect(() => Quiz.create(undefined)).toThrow(TypeError);
    });

    it('rejects primitive creation input', () => {
      expect(() => Quiz.create('invalid')).toThrow(TypeError);
      expect(() => Quiz.create(42)).toThrow(TypeError);
    });

    it('rejects array creation input', () => {
      expect(() => Quiz.create([])).toThrow(TypeError);
    });

    it('rejects creation input without metadata', () => {
      expect(() => Quiz.create({ clock: createClock() })).toThrow(TypeError);
    });

    it('rejects unsupported creation properties', () => {
      expect(() =>
        Quiz.create({
          metadata: validMetadata,
          status: QuizStatus.PUBLISHED,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a non-function clock', () => {
      expect(() =>
        Quiz.create({
          metadata: validMetadata,
          clock: 'invalid',
        }),
      ).toThrow(TypeError);
    });

    it('rejects an invalid clock result', () => {
      expect(() =>
        Quiz.create({
          metadata: validMetadata,
          clock: () => new Date(Number.NaN),
        }),
      ).toThrow(TypeError);
    });

    it('does not accept an externally supplied aggregate identity', () => {
      expect(() =>
        Quiz.create({
          id: QuizId.from('quiz-external'),
          metadata: validMetadata,
        }),
      ).toThrow(TypeError);
    });
  });

  describe('metadata mutation', () => {
    it('updates metadata while the Quiz is a draft', () => {
      const quiz = createQuiz();

      const changed = quiz.updateMetadata({
        title: 'Advanced Mathematics',
        description: 'An advanced mathematics quiz.',
        instructions: 'Show your working.',
      });

      expect(changed).toBe(true);
      expect(quiz.metadata.title).toBe('Advanced Mathematics');
      expect(quiz.status).toBe(QuizStatus.DRAFT);
    });

    it('returns false for an equivalent metadata update', () => {
      const quiz = createQuiz();
      const before = quiz.updatedAt;

      const changed = quiz.updateMetadata({ ...validMetadata });

      expect(changed).toBe(false);
      expect(quiz.updatedAt).toEqual(before);
    });

    it('rejects invalid metadata without mutating aggregate state', () => {
      const quiz = createQuiz();
      const before = quiz.toPrimitives();

      expect(() =>
        quiz.updateMetadata({
          title: '',
          description: null,
          instructions: null,
        }),
      ).toThrow(TypeError);

      expect(quiz.toPrimitives()).toEqual(before);
    });

    it('preserves nullable metadata values', () => {
      const quiz = createQuiz();

      quiz.updateMetadata({
        title: 'Mathematics',
        description: null,
        instructions: null,
      });

      expect(quiz.metadata.description).toBeNull();
      expect(quiz.metadata.instructions).toBeNull();
    });
  });

  describe('section mutation', () => {
    it('adds a section to the Quiz', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      expect(quiz.sections).toHaveLength(1);
      expect(quiz.sections[0]?.equals(section)).toBe(true);
    });

    it('keeps sections ordered by their explicit positions', () => {
      const quiz = createQuiz();

      quiz.addSection(createSection('section-003', 3));
      quiz.addSection(createSection('section-001', 1));
      quiz.addSection(createSection('section-002', 2));

      expect(quiz.sections.map((section) => section.position.value)).toEqual([
        1, 2, 3,
      ]);
    });

    it('does not mutate a caller-owned section collection', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      expect(section.id.value).toBe('section-001');
      expect(section.position.value).toBe(1);
    });

    it('rejects a duplicate section identity', () => {
      const quiz = createQuiz();

      quiz.addSection(createSection('section-001', 1));

      expectAggregateError(
        () => quiz.addSection(createSection('section-001', 2)),
        'DUPLICATE_SECTION_ID',
      );
    });

    it('rejects a duplicate section position', () => {
      const quiz = createQuiz();

      quiz.addSection(createSection('section-001', 1));

      expectAggregateError(
        () => quiz.addSection(createSection('section-002', 1)),
        'DUPLICATE_SECTION_POSITION',
      );
    });

    it('rejects a non-section value', () => {
      const quiz = createQuiz();

      expect(() => quiz.addSection({} as never)).toThrow(TypeError);
      expect(quiz.sections).toHaveLength(0);
    });

    it('updates an existing section', () => {
      const quiz = createQuiz();

      quiz.addSection(createSection('section-001', 1));

      const replacement = createSection('section-001', 1, [], 'Updated title');

      quiz.updateSection(replacement);

      expect(quiz.sections[0]?.title).toBe('Updated title');
    });

    it('allows section reordering without changing section identity', () => {
      const quiz = createQuiz();
      const first = createSection('section-001', 1);
      const second = createSection('section-002', 2);

      quiz.addSection(first);
      quiz.addSection(second);

      // Move the first section to an unused position before moving the second.
      quiz.updateSection(createSection('section-001', 3));
      quiz.updateSection(createSection('section-002', 1));

      expect(quiz.sections.map((section) => section.id.value)).toEqual([
        'section-002',
        'section-001',
      ]);

      expect(quiz.sections.some((section) => section.id.equals(first.id))).toBe(
        true,
      );
    });

    it('rejects updating a section that does not exist', () => {
      const quiz = createQuiz();

      expectAggregateError(
        () => quiz.updateSection(createSection('missing', 1)),
        'SECTION_NOT_FOUND',
      );
    });

    it('rejects an update that collides with another section position', () => {
      const quiz = createQuiz();

      quiz.addSection(createSection('section-001', 1));
      quiz.addSection(createSection('section-002', 2));

      expectAggregateError(
        () => quiz.updateSection(createSection('section-001', 2)),
        'DUPLICATE_SECTION_POSITION',
      );

      expect(quiz.sections.map((section) => section.position.value)).toEqual([
        1, 2,
      ]);
    });

    it('does not advance updatedAt for an equivalent section update', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      const before = quiz.updatedAt;

      quiz.updateSection(createSection('section-001', 1));

      expect(quiz.updatedAt).toEqual(before);
    });

    it('removes an existing section', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      const removed = quiz.removeSection(section.id);

      expect(removed.equals(section)).toBe(true);
      expect(quiz.sections).toHaveLength(0);
    });

    it('rejects removing a section that does not exist', () => {
      const quiz = createQuiz();

      expectAggregateError(
        () => quiz.removeSection(QuizSectionId.from('missing')),
        'SECTION_NOT_FOUND',
      );
    });

    it('does not partially remove a section on failure', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      const before = quiz.toPrimitives();

      expectAggregateError(
        () => quiz.removeSection(QuizSectionId.from('missing')),
        'SECTION_NOT_FOUND',
      );

      expect(quiz.toPrimitives()).toEqual(before);
    });
  });

  describe('item mutation', () => {
    it('adds an item to an existing section', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      const item = createItem('item-001', 1);

      quiz.addItem(section.id, item);

      expect(quiz.sections[0]?.items).toHaveLength(1);
      expect(quiz.sections[0]?.items[0]?.equals(item)).toBe(true);
    });

    it('orders items by their explicit positions', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);
      quiz.addItem(section.id, createItem('item-003', 3));
      quiz.addItem(section.id, createItem('item-001', 1));
      quiz.addItem(section.id, createItem('item-002', 2));

      expect(
        quiz.sections[0]?.items.map((item) => item.position.value),
      ).toEqual([1, 2, 3]);
    });

    it('rejects adding an item to a missing section', () => {
      const quiz = createQuiz();

      expectAggregateError(
        () =>
          quiz.addItem(
            QuizSectionId.from('missing'),
            createItem('item-001', 1),
          ),
        'SECTION_NOT_FOUND',
      );
    });

    it('rejects duplicate item identities across sections', () => {
      const quiz = createQuiz();
      const first = createSection('section-001', 1);
      const second = createSection('section-002', 2);

      quiz.addSection(first);
      quiz.addSection(second);
      quiz.addItem(first.id, createItem('item-001', 1));

      expectAggregateError(
        () => quiz.addItem(second.id, createItem('item-001', 1)),
        'DUPLICATE_ITEM_ID',
      );
    });

    it('rejects duplicate item positions within one section', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);
      quiz.addItem(section.id, createItem('item-001', 1));

      expect(() => quiz.addItem(section.id, createItem('item-002', 1))).toThrow(
        TypeError,
      );

      expect(quiz.sections[0]?.items).toHaveLength(1);
    });

    it('allows the same item position in different sections', () => {
      const quiz = createQuiz();
      const first = createSection('section-001', 1);
      const second = createSection('section-002', 2);

      quiz.addSection(first);
      quiz.addSection(second);

      quiz.addItem(first.id, createItem('item-001', 1));
      quiz.addItem(second.id, createItem('item-002', 1));

      expect(quiz.sections[0]?.items[0]?.position.value).toBe(1);
      expect(quiz.sections[1]?.items[0]?.position.value).toBe(1);
    });

    it('updates an existing item without changing its identity', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);
      quiz.addItem(section.id, createItem('item-001', 1));

      const replacement = createItem('item-001', 2, 'question-version-revised');

      quiz.updateItem(section.id, replacement);

      const updated = quiz.sections[0]?.items[0];

      expect(updated?.id.value).toBe('item-001');
      expect(updated?.questionReference.id).toBe('question-version-revised');
      expect(updated?.position.value).toBe(2);
    });

    it('rejects updating an item that does not exist', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      expectAggregateError(
        () => quiz.updateItem(section.id, createItem('missing', 1)),
        'ITEM_NOT_FOUND',
      );
    });

    it('rejects an item update with a conflicting position', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);
      quiz.addItem(section.id, createItem('item-001', 1));
      quiz.addItem(section.id, createItem('item-002', 2));

      expect(() =>
        quiz.updateItem(section.id, createItem('item-002', 1)),
      ).toThrow(TypeError);

      expect(
        quiz.sections[0]?.items.map((item) => item.position.value),
      ).toEqual([1, 2]);
    });

    it('does not advance updatedAt for an equivalent item update', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);
      const item = createItem('item-001', 1);

      quiz.addSection(section);
      quiz.addItem(section.id, item);

      const before = quiz.updatedAt;

      quiz.updateItem(section.id, createItem('item-001', 1));

      expect(quiz.updatedAt).toEqual(before);
    });

    it('removes an existing item', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);
      const item = createItem('item-001', 1);

      quiz.addSection(section);
      quiz.addItem(section.id, item);

      const removed = quiz.removeItem(section.id, item.id);

      expect(removed.equals(item)).toBe(true);
      expect(quiz.sections[0]?.items).toHaveLength(0);
    });

    it('rejects removing an item that does not exist', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      expectAggregateError(
        () => quiz.removeItem(section.id, QuizItemId.from('missing')),
        'ITEM_NOT_FOUND',
      );
    });

    it('does not mutate state when item removal fails', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);
      quiz.addItem(section.id, createItem('item-001', 1));

      const before = quiz.toPrimitives();

      expectAggregateError(
        () => quiz.removeItem(section.id, QuizItemId.from('missing')),
        'ITEM_NOT_FOUND',
      );

      expect(quiz.toPrimitives()).toEqual(before);
    });
  });

  describe('timestamp and atomicity guarantees', () => {
    it('advances updatedAt after every successful state mutation', () => {
      const quiz = createQuiz();
      const initial = quiz.updatedAt;

      quiz.updateMetadata({
        title: 'Updated Mathematics',
        description: null,
        instructions: null,
      });

      expect(quiz.updatedAt.getTime()).toBeGreaterThan(initial.getTime());

      const afterMetadata = quiz.updatedAt;

      quiz.addSection(createSection('section-001', 1));

      expect(quiz.updatedAt.getTime()).toBeGreaterThan(afterMetadata.getTime());
    });

    it('keeps updatedAt strictly increasing when the clock moves backwards', () => {
      const quiz = Quiz.create({
        metadata: validMetadata,
        clock: () => new Date(1_800_000_000_000),
      });

      const initial = quiz.updatedAt;

      quiz.updateMetadata({
        title: 'Changed title',
        description: null,
        instructions: null,
      });

      expect(quiz.updatedAt.getTime()).toBe(initial.getTime() + 1);
    });

    it('does not change timestamps for a no-op metadata update', () => {
      const quiz = createQuiz();
      const before = quiz.updatedAt;

      quiz.updateMetadata({ ...validMetadata });

      expect(quiz.updatedAt).toEqual(before);
    });

    it('returns detached timestamp instances', () => {
      const quiz = createQuiz();
      const createdAt = quiz.createdAt;
      const updatedAt = quiz.updatedAt;

      createdAt.setTime(0);
      updatedAt.setTime(0);

      expect(quiz.createdAt.getTime()).not.toBe(0);
      expect(quiz.updatedAt.getTime()).not.toBe(0);
    });

    it('does not mutate aggregate state when the clock fails', () => {
      let calls = 0;

      const quiz = Quiz.create({
        metadata: validMetadata,
        clock: () => {
          calls += 1;

          if (calls > 1) {
            throw new Error('Clock unavailable.');
          }

          return new Date(1_800_000_000_000);
        },
      });

      const before = quiz.toPrimitives();

      expect(() =>
        quiz.updateMetadata({
          title: 'Changed title',
          description: null,
          instructions: null,
        }),
      ).toThrow('Clock unavailable.');

      expect(quiz.toPrimitives()).toEqual(before);
    });

    it('does not mutate state when section construction fails', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      const before = quiz.toPrimitives();

      expect(() =>
        quiz.addItem(section.id, createItem('item-001', 1)),
      ).not.toThrow();

      const afterSuccessfulAdd = quiz.toPrimitives();

      expect(() => quiz.addItem(section.id, createItem('item-002', 1))).toThrow(
        TypeError,
      );

      expect(quiz.toPrimitives()).toEqual(afterSuccessfulAdd);
      expect(quiz.toPrimitives()).not.toEqual(before);
    });
  });

  describe('lifecycle and immutability boundaries', () => {
    it('does not permit direct publication through the aggregate', () => {
      const quiz = createQuiz();

      expectAggregateError(
        () => quiz.archive(),
        'INVALID_LIFECYCLE_TRANSITION',
      );

      expect(quiz.status).toBe(QuizStatus.DRAFT);
    });

    it('keeps the aggregate composition collection immutable to callers', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1);

      quiz.addSection(section);

      expect(Object.isFrozen(quiz.sections)).toBe(true);

      expect(() => {
        (quiz.sections as QuizSection[]).push(createSection('section-002', 2));
      }).toThrow(TypeError);

      expect(quiz.sections).toHaveLength(1);
    });

    it('returns a detached immutable primitive snapshot', () => {
      const quiz = createQuiz();
      const section = createSection('section-001', 1, [
        createItem('item-001', 1),
      ]);

      quiz.addSection(section);

      const snapshot = quiz.toPrimitives();

      expect(snapshot.id).toBe(quiz.id.value);
      expect(snapshot.status).toBe(QuizStatus.DRAFT);
      expect(snapshot.sections).toHaveLength(1);
      expect(Object.isFrozen(snapshot)).toBe(true);
      expect(Object.isFrozen(snapshot.sections)).toBe(true);
      expect(Object.isFrozen(snapshot.metadata)).toBe(true);
      expect(Object.isFrozen(snapshot.sections[0])).toBe(true);
      expect(Object.isFrozen(snapshot.sections[0]?.items)).toBe(true);
    });

    it('does not expose mutable aggregate state through snapshots', () => {
      const quiz = createQuiz();
      const snapshot = quiz.toPrimitives();

      expect(snapshot.metadata).not.toBe(quiz.metadata);
      expect(snapshot.createdAt).not.toBe(quiz.createdAt);
      expect(snapshot.updatedAt).not.toBe(quiz.updatedAt);
    });
  });
});
