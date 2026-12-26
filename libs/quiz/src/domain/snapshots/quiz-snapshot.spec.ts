import { describe, expect, it } from 'vitest';

import {
  QuizSnapshot,
  QuizSnapshotQuestionType,
  QuizSnapshotMatchingMode,
  type QuizSnapshotContent,
} from './index.js';

interface MutableSnapshotQuestionReference {
  id: string;
  questionId: string;
  versionNumber: number;
  questionType: string;
  createdAt: string;
  content: unknown;
}

interface MutableSnapshotItem {
  id: string;
  position: number;
  questionReference: MutableSnapshotQuestionReference;
}

interface MutableSnapshotSection {
  id: string;
  title: string;
  description: string | null;
  position: number;
  items: MutableSnapshotItem[];
}

interface MutableSnapshotInput {
  quizId: string;
  metadata: {
    title: string;
    description: string | null;
    instructions: string | null;
  };
  sections: MutableSnapshotSection[];
}

function reference(content: QuizSnapshotContent, id = 'question-version-001') {
  return {
    id,
    questionId: `question-${id}`,
    versionNumber: 3,
    questionType: content.questionType,
    createdAt: '2026-01-15T10:30:00.000Z',
    content,
  };
}

function createSnapshotInput(): MutableSnapshotInput {
  return {
    quizId: 'quiz-001',
    metadata: {
      title: 'Science Quiz',
      description: 'Foundational science',
      instructions: 'Read each question carefully.',
    },
    sections: [
      {
        id: 'section-001',
        title: 'Section One',
        description: null,
        position: 1,
        items: [
          {
            id: 'item-001',
            position: 1,
            questionReference: {
              ...reference({
                questionType: QuizSnapshotQuestionType.SINGLE_CHOICE,
                prompt: { text: 'Which is a planet?' },
                options: [
                  { id: 'option-001', text: 'Earth' },
                  { id: 'option-002', text: 'Moon' },
                ],
              }),
            },
          },
        ],
      },
    ],
  };
}

function sectionAt(
  input: MutableSnapshotInput,
  index: number,
): MutableSnapshotSection {
  const section = input.sections[index];

  if (section === undefined) {
    throw new Error(`Expected snapshot fixture section at index ${index}.`);
  }

  return section;
}

function firstSection(input: MutableSnapshotInput): MutableSnapshotSection {
  return sectionAt(input, 0);
}

function firstItem(input: MutableSnapshotInput): MutableSnapshotItem {
  const item = firstSection(input).items[0];

  if (item === undefined) {
    throw new Error(
      'Expected the first snapshot section to contain a first item.',
    );
  }

  return item;
}

function createSnapshot() {
  return QuizSnapshot.create(createSnapshotInput());
}

describe('QuizSnapshot', () => {
  describe('creation', () => {
    it('creates a complete learner-safe snapshot', () => {
      const snapshot = createSnapshot();

      expect(snapshot.quizId).toBe('quiz-001');
      expect(snapshot.metadata.title).toBe('Science Quiz');
      expect(snapshot.sections).toHaveLength(1);
      expect(snapshot.sections[0]?.items).toHaveLength(1);
    });

    it('preserves exact QuestionVersion identity and provenance', () => {
      const snapshot = createSnapshot();
      const questionReference =
        snapshot.sections[0]?.items[0]?.questionReference;

      expect(questionReference).toMatchObject({
        id: 'question-version-001',
        questionId: 'question-question-version-001',
        versionNumber: 3,
        questionType: 'SINGLE_CHOICE',
        createdAt: '2026-01-15T10:30:00.000Z',
      });
    });

    it('creates frozen root, metadata and nested collections', () => {
      const snapshot = createSnapshot();
      const section = snapshot.sections[0];
      const item = section?.items[0];
      const referenceValue = item?.questionReference;
      const content = referenceValue?.content;

      expect(Object.isFrozen(snapshot)).toBe(true);
      expect(Object.isFrozen(snapshot.metadata)).toBe(true);
      expect(Object.isFrozen(snapshot.sections)).toBe(true);
      expect(Object.isFrozen(section)).toBe(true);
      expect(Object.isFrozen(section?.items)).toBe(true);
      expect(Object.isFrozen(item)).toBe(true);
      expect(Object.isFrozen(referenceValue)).toBe(true);
      expect(Object.isFrozen(content)).toBe(true);
    });

    it('rejects null input', () => {
      expect(() => QuizSnapshot.create(null)).toThrow(TypeError);
    });

    it('rejects undefined input', () => {
      expect(() => QuizSnapshot.create(undefined)).toThrow(TypeError);
    });

    it('rejects array input', () => {
      expect(() => QuizSnapshot.create([])).toThrow(TypeError);
    });

    it('rejects non-plain root objects', () => {
      expect(() => QuizSnapshot.create(new Date())).toThrow(TypeError);
    });

    it('rejects missing root properties', () => {
      expect(() =>
        QuizSnapshot.create({
          quizId: 'quiz-001',
          metadata: createSnapshotInput().metadata,
        }),
      ).toThrow(TypeError);
    });

    it('rejects unexpected root properties', () => {
      expect(() =>
        QuizSnapshot.create({
          ...createSnapshotInput(),
          answerKey: { correct: 'option-001' },
        }),
      ).toThrow(TypeError);
    });

    it('rejects non-canonical Quiz identity', () => {
      const input = createSnapshotInput();
      input.quizId = ' quiz-001';

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects a snapshot with no sections', () => {
      const input = createSnapshotInput();
      input.sections = [];

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects an empty section', () => {
      const input = createSnapshotInput();
      firstSection(input).items = [];

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });
  });

  describe('all supported Question types', () => {
    const contentCases: readonly QuizSnapshotContent[] = [
      {
        questionType: QuizSnapshotQuestionType.SINGLE_CHOICE,
        prompt: { text: 'Choose one.' },
        options: [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
        ],
      },
      {
        questionType: QuizSnapshotQuestionType.MULTIPLE_CHOICE,
        prompt: { text: 'Choose all.' },
        options: [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
        ],
      },
      {
        questionType: QuizSnapshotQuestionType.TRUE_FALSE,
        prompt: { text: 'The Earth orbits the Sun.' },
      },
      {
        questionType: QuizSnapshotQuestionType.SHORT_ANSWER,
        prompt: { text: 'Name the gas plants absorb.' },
      },
      {
        questionType: QuizSnapshotQuestionType.LONG_ANSWER,
        prompt: { text: 'Explain photosynthesis.' },
      },
      {
        questionType: QuizSnapshotQuestionType.NUMERIC,
        prompt: { text: 'How many metres are in a kilometre?' },
        unit: 'm',
      },
      {
        questionType: QuizSnapshotQuestionType.MATCHING,
        matchingMode: QuizSnapshotMatchingMode.ONE_TO_ONE,
        prompt: { text: 'Match each item.' },
        leftItems: [{ id: 'left-1', text: 'One' }],
        rightItems: [{ id: 'right-1', text: 'Uno' }],
      },
      {
        questionType: QuizSnapshotQuestionType.ORDERING,
        prompt: { text: 'Arrange in order.' },
        items: [
          { id: 'step-1', text: 'First' },
          { id: 'step-2', text: 'Second' },
        ],
      },
      {
        questionType: QuizSnapshotQuestionType.FILL_IN_THE_BLANK,
        prompt: {
          segments: [
            { kind: 'TEXT', text: 'The ' },
            { kind: 'BLANK', blankId: 'blank-1' },
            { kind: 'TEXT', text: ' is a star.' },
          ],
        },
      },
    ];

    it.each(contentCases)(
      'accepts and preserves $questionType content',
      (content) => {
        const input = createSnapshotInput();
        firstItem(input).questionReference = reference(content);

        const snapshot = QuizSnapshot.create(input);
        const actual =
          snapshot.sections[0]?.items[0]?.questionReference.content;

        expect(actual).toEqual(content);
        expect(actual?.questionType).toBe(content.questionType);
      },
    );

    it('preserves MANY_TO_ONE matching mode', () => {
      const input = createSnapshotInput();

      firstItem(input).questionReference = reference({
        questionType: QuizSnapshotQuestionType.MATCHING,
        matchingMode: QuizSnapshotMatchingMode.MANY_TO_ONE,
        prompt: { text: 'Match the items.' },
        leftItems: [{ id: 'left-1', text: 'One' }],
        rightItems: [{ id: 'right-1', text: 'Uno' }],
      });

      const snapshot = QuizSnapshot.create(input);

      expect(
        snapshot.sections[0]?.items[0]?.questionReference.content,
      ).toMatchObject({
        questionType: 'MATCHING',
        matchingMode: 'MANY_TO_ONE',
      });
    });
  });

  describe('nested validation', () => {
    it('rejects an unsupported Question type', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.questionType = 'ESSAY' as never;
      firstItem(input).questionReference.content = {
        questionType: 'ESSAY',
      } as never;

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects a content discriminator mismatch', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.questionType = 'TRUE_FALSE';

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects unexpected content properties', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'TRUE_FALSE',
        prompt: { text: 'Question?' },
        answerKey: { correct: true },
      } as never;

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects missing nested prompt text', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'TRUE_FALSE',
        prompt: {},
      } as never;

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects an empty choice options array', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'SINGLE_CHOICE',
        prompt: { text: 'Choose one.' },
        options: [],
      };

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects duplicate option identities', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'SINGLE_CHOICE',
        prompt: { text: 'Choose one.' },
        options: [
          { id: 'same', text: 'A' },
          { id: 'same', text: 'B' },
        ],
      };

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects an unsupported matching mode', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'MATCHING',
        matchingMode: 'MANY_TO_MANY',
        prompt: { text: 'Match.' },
        leftItems: [{ id: 'left-1', text: 'A' }],
        rightItems: [{ id: 'right-1', text: 'B' }],
      } as never;

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects duplicate matching item identities on one side', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'MATCHING',
        matchingMode: 'ONE_TO_ONE',
        prompt: { text: 'Match.' },
        leftItems: [
          { id: 'same', text: 'A' },
          { id: 'same', text: 'B' },
        ],
        rightItems: [{ id: 'right-1', text: 'C' }],
      };

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects an empty ordering items array', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'ORDERING',
        prompt: { text: 'Order these.' },
        items: [],
      };

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects fill-in-the-blank content without a blank segment', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'FILL_IN_THE_BLANK',
        prompt: {
          segments: [{ kind: 'TEXT', text: 'Only text.' }],
        },
      };

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects duplicate blank identities', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'FILL_IN_THE_BLANK',
        prompt: {
          segments: [
            { kind: 'BLANK', blankId: 'same' },
            { kind: 'BLANK', blankId: 'same' },
          ],
        },
      };

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects malformed fill-in-the-blank segments', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.content = {
        questionType: 'FILL_IN_THE_BLANK',
        prompt: {
          segments: [{ kind: 'BLANK', text: 'invalid' }],
        },
      } as never;

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects a non-canonical QuestionVersion creation timestamp', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.createdAt = '2026-01-15T10:30:00Z';

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects an invalid QuestionVersion number', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.versionNumber = 0;

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });
  });

  describe('identity and composition integrity', () => {
    it('rejects duplicate section identities', () => {
      const input = createSnapshotInput();
      input.sections.push({
        ...firstSection(input),
        position: 2,
      });

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects duplicate section positions', () => {
      const input = createSnapshotInput();
      input.sections.push({
        ...firstSection(input),
        id: 'section-002',
      });

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects duplicate item identities across sections', () => {
      const input = createSnapshotInput();
      input.sections.push({
        id: 'section-002',
        title: 'Section Two',
        description: null,
        position: 2,
        items: [
          {
            ...firstItem(input),
            position: 1,
          },
        ],
      });

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects duplicate exact QuestionVersion identities', () => {
      const input = createSnapshotInput();
      firstSection(input).items.push({
        id: 'item-002',
        position: 2,
        questionReference: {
          ...firstItem(input).questionReference,
        },
      });

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('rejects duplicate item positions within a section', () => {
      const input = createSnapshotInput();
      firstSection(input).items.push({
        id: 'item-002',
        position: 1,
        questionReference: reference(
          {
            questionType: QuizSnapshotQuestionType.TRUE_FALSE,
            prompt: { text: 'Another question?' },
          },
          'question-version-002',
        ),
      });

      expect(() => QuizSnapshot.create(input)).toThrow(TypeError);
    });

    it('orders sections and items by their explicit positions', () => {
      const input = createSnapshotInput();

      firstSection(input).items.push({
        id: 'item-002',
        position: 2,
        questionReference: reference(
          {
            questionType: QuizSnapshotQuestionType.TRUE_FALSE,
            prompt: { text: 'Another question?' },
          },
          'question-version-002',
        ),
      });

      input.sections.push({
        id: 'section-002',
        title: 'Section Two',
        description: null,
        position: 2,
        items: [
          {
            id: 'item-003',
            position: 1,
            questionReference: reference(
              {
                questionType: QuizSnapshotQuestionType.SHORT_ANSWER,
                prompt: { text: 'A short question?' },
              },
              'question-version-003',
            ),
          },
        ],
      });

      input.sections.reverse();
      sectionAt(input, 1).items.reverse();

      const snapshot = QuizSnapshot.create(input);

      expect(snapshot.sections.map((section) => section.position)).toEqual([
        1, 2,
      ]);
      expect(snapshot.sections[0]?.items.map((item) => item.position)).toEqual([
        1, 2,
      ]);
    });
  });

  describe('immutability and detached primitives', () => {
    it('does not retain references to caller-owned input objects', () => {
      const input = createSnapshotInput();
      const snapshot = QuizSnapshot.create(input);

      input.metadata.title = 'Mutated title';
      firstSection(input).title = 'Mutated section';
      firstItem(input).questionReference.content = {
        questionType: 'TRUE_FALSE',
        prompt: { text: 'Mutated prompt' },
      };

      expect(snapshot.metadata.title).toBe('Science Quiz');
      expect(snapshot.sections[0]?.title).toBe('Section One');
      expect(
        snapshot.sections[0]?.items[0]?.questionReference.content,
      ).toMatchObject({
        questionType: 'SINGLE_CHOICE',
        prompt: { text: 'Which is a planet?' },
      });
    });

    it('returns detached primitive objects', () => {
      const snapshot = createSnapshot();
      const first = snapshot.toPrimitives();
      const second = snapshot.toPrimitives();

      expect(first).toEqual(second);
      expect(first).not.toBe(second);
      expect(first.sections).not.toBe(second.sections);
      expect(first.sections[0]).not.toBe(second.sections[0]);
    });

    it('deep-freezes returned primitive structures', () => {
      const primitives = createSnapshot().toPrimitives();
      const section = primitives.sections[0];
      const item = section?.items[0];
      const content = item?.questionReference.content;

      expect(Object.isFrozen(primitives)).toBe(true);
      expect(Object.isFrozen(primitives.metadata)).toBe(true);
      expect(Object.isFrozen(primitives.sections)).toBe(true);
      expect(Object.isFrozen(section)).toBe(true);
      expect(Object.isFrozen(section?.items)).toBe(true);
      expect(Object.isFrozen(item)).toBe(true);
      expect(Object.isFrozen(content)).toBe(true);
    });

    it('deeply freezes choice options and prompt objects', () => {
      const snapshot = createSnapshot();
      const content = snapshot.sections[0]?.items[0]?.questionReference.content;

      expect(content?.questionType).toBe('SINGLE_CHOICE');

      if (content?.questionType === 'SINGLE_CHOICE') {
        expect(Object.isFrozen(content.prompt)).toBe(true);
        expect(Object.isFrozen(content.options)).toBe(true);
        expect(Object.isFrozen(content.options[0])).toBe(true);
      }
    });

    it('deeply freezes fill-in-the-blank segments', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference = reference({
        questionType: QuizSnapshotQuestionType.FILL_IN_THE_BLANK,
        prompt: {
          segments: [
            { kind: 'TEXT', text: 'The ' },
            { kind: 'BLANK', blankId: 'blank-1' },
          ],
        },
      });

      const snapshot = QuizSnapshot.create(input);
      const content = snapshot.sections[0]?.items[0]?.questionReference.content;

      if (content?.questionType === 'FILL_IN_THE_BLANK') {
        expect(Object.isFrozen(content.prompt)).toBe(true);
        expect(Object.isFrozen(content.prompt.segments)).toBe(true);
        expect(Object.isFrozen(content.prompt.segments[0])).toBe(true);
      } else {
        throw new Error('Expected FILL_IN_THE_BLANK content.');
      }
    });
  });

  describe('historical rehydration', () => {
    it('rehydrates a valid historical snapshot', () => {
      const original = createSnapshot();
      const restored = QuizSnapshot.fromPrimitives(original.toPrimitives());

      expect(restored.toPrimitives()).toEqual(original.toPrimitives());
    });

    it('preserves historical QuestionVersion provenance exactly', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.versionNumber = 7;
      firstItem(input).questionReference.createdAt = '2024-05-10T08:15:30.000Z';

      const restored = QuizSnapshot.fromPrimitives(input);
      const questionReference =
        restored.sections[0]?.items[0]?.questionReference;

      expect(questionReference?.versionNumber).toBe(7);
      expect(questionReference?.createdAt).toBe('2024-05-10T08:15:30.000Z');
    });

    it('does not repair malformed historical snapshots', () => {
      const input = createSnapshotInput();
      firstItem(input).questionReference.versionNumber = 0;

      expect(() => QuizSnapshot.fromPrimitives(input)).toThrow(TypeError);
    });

    it('validates primitives without throwing', () => {
      expect(QuizSnapshot.isValidPrimitives(createSnapshotInput())).toBe(true);
      expect(QuizSnapshot.isValidPrimitives(null)).toBe(false);
      expect(QuizSnapshot.isValidPrimitives({})).toBe(false);
    });
  });
});
