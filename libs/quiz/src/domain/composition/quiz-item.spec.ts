import { describe, expect, it } from 'vitest';
import { QuizItemId } from '../identifiers/quiz-item-id.js';
import { QuizCompositionPosition } from './quiz-composition.position.js';
import { QuizItem } from './quiz-item.js';
import { QuestionVersionReference } from '../question-references/question-version-reference.js';

function createReference(): QuestionVersionReference {
  return QuestionVersionReference.create({
    id: 'question-version-001',
    questionId: 'question-001',
    versionNumber: 2,
  });
}

function createItem(): QuizItem {
  return QuizItem.create({
    id: QuizItemId.from('quiz-item-001'),
    questionReference: createReference(),
    position: QuizCompositionPosition.from(1),
  });
}

describe('QuizItem', () => {
  it('creates an item with an exact Question Version reference', () => {
    const item = createItem();

    expect(item.id.value).toBe('quiz-item-001');
    expect(item.questionReference.id).toBe('question-version-001');
    expect(item.questionReference.questionId).toBe('question-001');
    expect(item.questionReference.versionNumber).toBe(2);
    expect(item.position.value).toBe(1);
  });

  it('rejects null input', () => {
    expect(() => QuizItem.create(null as never)).toThrow(TypeError);
  });

  it('rejects a missing or invalid item identity', () => {
    expect(() =>
      QuizItem.create({
        id: 'quiz-item-001' as never,
        questionReference: createReference(),
        position: QuizCompositionPosition.from(1),
      }),
    ).toThrow(TypeError);
  });

  it('rejects a missing Question Version reference', () => {
    expect(() =>
      QuizItem.create({
        id: QuizItemId.from('quiz-item-001'),
        questionReference: null as never,
        position: QuizCompositionPosition.from(1),
      }),
    ).toThrow(TypeError);
  });

  it('rejects a non-reference object', () => {
    expect(() =>
      QuizItem.create({
        id: QuizItemId.from('quiz-item-001'),
        questionReference: {
          id: 'question-version-001',
          questionId: 'question-001',
          versionNumber: 1,
        } as never,
        position: QuizCompositionPosition.from(1),
      }),
    ).toThrow(TypeError);
  });

  it('rejects an invalid position', () => {
    expect(() =>
      QuizItem.create({
        id: QuizItemId.from('quiz-item-001'),
        questionReference: createReference(),
        position: 1 as never,
      }),
    ).toThrow(TypeError);
  });

  it('allows distinct Quiz items to reference the same exact Question Version', () => {
    const reference = createReference();

    const first = QuizItem.create({
      id: QuizItemId.from('quiz-item-001'),
      questionReference: reference,
      position: QuizCompositionPosition.from(1),
    });

    const second = QuizItem.create({
      id: QuizItemId.from('quiz-item-002'),
      questionReference: reference,
      position: QuizCompositionPosition.from(2),
    });

    expect(first.questionReference.equals(second.questionReference)).toBe(true);
    expect(first.id.equals(second.id)).toBe(false);
  });

  it('preserves the exact pinned version instead of substituting a later version', () => {
    const item = createItem();

    expect(item.questionReference.versionNumber).toBe(2);
    expect(item.questionReference.id).toBe('question-version-001');
  });

  it('supports equality', () => {
    const first = createItem();

    const second = QuizItem.create({
      id: QuizItemId.from('quiz-item-001'),
      questionReference: createReference(),
      position: QuizCompositionPosition.from(1),
    });

    expect(first.equals(second)).toBe(true);
  });

  it('detects different item identities', () => {
    const first = createItem();

    const second = QuizItem.create({
      id: QuizItemId.from('quiz-item-002'),
      questionReference: createReference(),
      position: QuizCompositionPosition.from(1),
    });

    expect(first.equals(second)).toBe(false);
  });

  it('detects different positions', () => {
    const first = createItem();

    const second = QuizItem.create({
      id: QuizItemId.from('quiz-item-001'),
      questionReference: createReference(),
      position: QuizCompositionPosition.from(2),
    });

    expect(first.equals(second)).toBe(false);
  });

  it('is immutable', () => {
    const item = createItem();

    expect(Object.isFrozen(item)).toBe(true);
    expect(Object.isFrozen(item.questionReference)).toBe(true);
    expect(Object.isFrozen(item.position)).toBe(true);
  });

  it('returns immutable primitive data', () => {
    const primitives = createItem().toPrimitives();

    expect(primitives).toEqual({
      id: 'quiz-item-001',
      questionReference: {
        id: 'question-version-001',
        questionId: 'question-001',
        versionNumber: 2,
      },
      position: 1,
    });

    expect(Object.isFrozen(primitives)).toBe(true);
    expect(Object.isFrozen(primitives.questionReference)).toBe(true);
  });
});
