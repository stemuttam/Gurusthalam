import { describe, expect, it } from 'vitest';
import { QuizItemId } from '../identifiers/quiz-item-id.js';
import { QuizSectionId } from '../identifiers/quiz-section-id.js';
import { QuestionVersionReference } from '../question-references/question-version-reference.js';
import { QuizCompositionPosition } from './quiz-composition.position.js';
import { QuizItem } from './quiz-item.js';
import { QuizSection } from './quiz-section.js';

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

function createSection(items: readonly QuizItem[] = []): QuizSection {
  return QuizSection.create({
    id: QuizSectionId.from('quiz-section-001'),
    title: 'Introduction',
    description: 'First section',
    position: QuizCompositionPosition.from(1),
    items,
  });
}

describe('QuizSection', () => {
  it('creates a section with its core properties', () => {
    const section = createSection();

    expect(section.id.value).toBe('quiz-section-001');
    expect(section.title).toBe('Introduction');
    expect(section.description).toBe('First section');
    expect(section.position.value).toBe(1);
    expect(section.items).toEqual([]);
  });

  it('allows an empty section in draft composition', () => {
    expect(createSection().items).toHaveLength(0);
  });

  it('allows a null description', () => {
    const section = QuizSection.create({
      id: QuizSectionId.from('quiz-section-001'),
      title: 'Introduction',
      description: null,
      position: QuizCompositionPosition.from(1),
      items: [],
    });

    expect(section.description).toBeNull();
  });

  it('rejects null input', () => {
    expect(() => QuizSection.create(null as never)).toThrow(TypeError);
  });

  it('rejects an invalid section identity', () => {
    expect(() =>
      QuizSection.create({
        id: 'quiz-section-001' as never,
        title: 'Introduction',
        description: null,
        position: QuizCompositionPosition.from(1),
        items: [],
      }),
    ).toThrow(TypeError);
  });

  it.each(['', '   ', ' Introduction', 'Introduction '])(
    'rejects invalid title %s',
    (title) => {
      expect(() =>
        QuizSection.create({
          id: QuizSectionId.from('quiz-section-001'),
          title,
          description: null,
          position: QuizCompositionPosition.from(1),
          items: [],
        }),
      ).toThrow(TypeError);
    },
  );

  it('rejects a non-string description', () => {
    expect(() =>
      QuizSection.create({
        id: QuizSectionId.from('quiz-section-001'),
        title: 'Introduction',
        description: 12 as never,
        position: QuizCompositionPosition.from(1),
        items: [],
      }),
    ).toThrow(TypeError);
  });

  it('rejects an invalid position', () => {
    expect(() =>
      QuizSection.create({
        id: QuizSectionId.from('quiz-section-001'),
        title: 'Introduction',
        description: null,
        position: 0 as never,
        items: [],
      }),
    ).toThrow(TypeError);
  });

  it('rejects a non-array items collection', () => {
    expect(() =>
      QuizSection.create({
        id: QuizSectionId.from('quiz-section-001'),
        title: 'Introduction',
        description: null,
        position: QuizCompositionPosition.from(1),
        items: {} as never,
      }),
    ).toThrow(TypeError);
  });

  it('rejects non-QuizItem collection members', () => {
    expect(() => createSection([{ id: 'not-an-item' } as never])).toThrow(
      TypeError,
    );
  });

  it('orders items by their explicit position', () => {
    const section = createSection([
      createItem('item-003', 3),
      createItem('item-001', 1),
      createItem('item-002', 2),
    ]);

    expect(section.items.map((item) => item.id.value)).toEqual([
      'item-001',
      'item-002',
      'item-003',
    ]);
  });

  it('does not mutate the caller-provided array', () => {
    const source = [createItem('item-002', 2), createItem('item-001', 1)];

    createSection(source);

    expect(source.map((item) => item.id.value)).toEqual([
      'item-002',
      'item-001',
    ]);
  });

  it('rejects duplicate item identities within a section', () => {
    expect(() =>
      createSection([
        createItem('item-001', 1),
        createItem('item-001', 2, 'question-version-other'),
      ]),
    ).toThrow(TypeError);
  });

  it('rejects duplicate item positions within a section', () => {
    expect(() =>
      createSection([createItem('item-001', 1), createItem('item-002', 1)]),
    ).toThrow(TypeError);
  });

  it('allows the same position in different sections', () => {
    const first = createSection([createItem('item-001', 1)]);

    const second = QuizSection.create({
      id: QuizSectionId.from('quiz-section-002'),
      title: 'Second section',
      description: null,
      position: QuizCompositionPosition.from(2),
      items: [createItem('item-002', 1)],
    });

    const firstItem = first.items[0];
    const secondItem = second.items[0];

    expect(firstItem).toBeDefined();
    expect(secondItem).toBeDefined();

    if (firstItem === undefined || secondItem === undefined) {
      throw new Error('Expected both sections to contain an item.');
    }

    expect(firstItem.position.value).toBe(1);
    expect(secondItem.position.value).toBe(1);
  });

  it('allows an item to reference a pinned Question Version', () => {
    const section = createSection([createItem('item-001', 1)]);
    const item = section.items[0];

    expect(item).toBeDefined();

    if (item === undefined) {
      throw new Error('Expected the section to contain an item.');
    }

    expect(item.questionReference.versionNumber).toBe(1);
  });

  it('is immutable, including its item collection', () => {
    const section = createSection([createItem('item-001', 1)]);
    const item = section.items[0];

    expect(Object.isFrozen(section)).toBe(true);
    expect(Object.isFrozen(section.items)).toBe(true);
    expect(item).toBeDefined();

    if (item === undefined) {
      throw new Error('Expected the section to contain an item.');
    }

    expect(Object.isFrozen(item)).toBe(true);
  });

  it('returns immutable primitive data', () => {
    const primitives = createSection([
      createItem('item-001', 1),
    ]).toPrimitives();

    expect(primitives).toEqual({
      id: 'quiz-section-001',
      title: 'Introduction',
      description: 'First section',
      position: 1,
      items: [
        {
          id: 'item-001',
          questionReference: {
            id: 'question-version-item-001',
            questionId: 'question-item-001',
            versionNumber: 1,
          },
          position: 1,
        },
      ],
    });

    const primitiveItem = primitives.items[0];

    expect(Object.isFrozen(primitives)).toBe(true);
    expect(Object.isFrozen(primitives.items)).toBe(true);
    expect(primitiveItem).toBeDefined();

    if (primitiveItem === undefined) {
      throw new Error('Expected primitive item data.');
    }

    expect(Object.isFrozen(primitiveItem)).toBe(true);
    expect(Object.isFrozen(primitiveItem.questionReference)).toBe(true);
  });

  it('supports equality for equivalent sections', () => {
    const first = createSection([createItem('item-001', 1)]);
    const second = createSection([createItem('item-001', 1)]);

    expect(first.equals(second)).toBe(true);
  });

  it('detects non-equivalent sections', () => {
    const first = createSection([createItem('item-001', 1)]);

    const second = QuizSection.create({
      id: QuizSectionId.from('quiz-section-001'),
      title: 'Different title',
      description: 'First section',
      position: QuizCompositionPosition.from(1),
      items: [createItem('item-001', 1)],
    });

    expect(first.equals(second)).toBe(false);
  });

  it('returns false when compared with a non-section value', () => {
    const section = createSection();

    expect(section.equals(null as never)).toBe(false);
    expect(section.equals({} as never)).toBe(false);
  });
});
