import { describe, expect, it } from 'vitest';
import { QuestionVersionReference } from './question-version-reference.js';

const validInput = Object.freeze({
  id: 'question-version-001',
  questionId: 'question-001',
  versionNumber: 3,
});

describe('QuestionVersionReference', () => {
  it('creates a valid exact version reference', () => {
    const reference = QuestionVersionReference.create(validInput);

    expect(reference.id).toBe(validInput.id);
    expect(reference.questionId).toBe(validInput.questionId);
    expect(reference.versionNumber).toBe(3);
  });

  it('preserves opaque canonical identifiers without UUID assumptions', () => {
    const reference = QuestionVersionReference.create({
      id: 'legacy-version-42',
      questionId: 'legacy-question-9',
      versionNumber: 1,
    });

    expect(reference.id).toBe('legacy-version-42');
    expect(reference.questionId).toBe('legacy-question-9');
  });

  it('rejects empty version identity', () => {
    expect(() =>
      QuestionVersionReference.create({ ...validInput, id: '' }),
    ).toThrow(TypeError);
  });

  it('rejects whitespace-only version identity', () => {
    expect(() =>
      QuestionVersionReference.create({ ...validInput, id: '   ' }),
    ).toThrow(TypeError);
  });

  it('rejects surrounding whitespace in version identity', () => {
    expect(() =>
      QuestionVersionReference.create({ ...validInput, id: ' version ' }),
    ).toThrow(TypeError);
  });

  it('rejects empty Question identity', () => {
    expect(() =>
      QuestionVersionReference.create({ ...validInput, questionId: '' }),
    ).toThrow(TypeError);
  });

  it('rejects surrounding whitespace in Question identity', () => {
    expect(() =>
      QuestionVersionReference.create({
        ...validInput,
        questionId: ' question ',
      }),
    ).toThrow(TypeError);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid version number %s',
    (versionNumber) => {
      expect(() =>
        QuestionVersionReference.create({
          ...validInput,
          versionNumber,
        }),
      ).toThrow(TypeError);
    },
  );

  it('rejects an unsafe integer version number', () => {
    expect(() =>
      QuestionVersionReference.create({
        ...validInput,
        versionNumber: Number.MAX_SAFE_INTEGER + 1,
      }),
    ).toThrow(TypeError);
  });

  it('rejects extra input properties', () => {
    expect(() =>
      QuestionVersionReference.fromUnknown({
        ...validInput,
        answerKey: { correct: true },
      }),
    ).toThrow(TypeError);
  });

  it('rejects missing input properties', () => {
    expect(() =>
      QuestionVersionReference.fromUnknown({
        id: validInput.id,
        questionId: validInput.questionId,
      }),
    ).toThrow(TypeError);
  });

  it('rejects arrays and null', () => {
    expect(() => QuestionVersionReference.fromUnknown(null)).toThrow(TypeError);

    expect(() => QuestionVersionReference.fromUnknown([])).toThrow(TypeError);
  });

  it('rejects class instances as input records', () => {
    class Input {
      readonly id = validInput.id;
      readonly questionId = validInput.questionId;
      readonly versionNumber = validInput.versionNumber;
    }

    expect(() => QuestionVersionReference.fromUnknown(new Input())).toThrow(
      TypeError,
    );
  });

  it('supports structural equality', () => {
    const first = QuestionVersionReference.create(validInput);
    const second = QuestionVersionReference.create({ ...validInput });

    expect(first.equals(second)).toBe(true);
  });

  it('distinguishes different Question Version identities', () => {
    const first = QuestionVersionReference.create(validInput);
    const second = QuestionVersionReference.create({
      ...validInput,
      id: 'question-version-002',
    });

    expect(first.equals(second)).toBe(false);
  });

  it('distinguishes different Question identities', () => {
    const first = QuestionVersionReference.create(validInput);
    const second = QuestionVersionReference.create({
      ...validInput,
      questionId: 'question-002',
    });

    expect(first.equals(second)).toBe(false);
  });

  it('distinguishes different version numbers', () => {
    const first = QuestionVersionReference.create(validInput);
    const second = QuestionVersionReference.create({
      ...validInput,
      versionNumber: 4,
    });

    expect(first.equals(second)).toBe(false);
  });

  it('returns detached immutable primitive data', () => {
    const reference = QuestionVersionReference.create(validInput);
    const primitives = reference.toPrimitives();

    expect(primitives).toEqual(validInput);
    expect(Object.isFrozen(primitives)).toBe(true);
    expect(Object.isFrozen(reference)).toBe(true);
  });

  it('validates an input without constructing a reference', () => {
    expect(QuestionVersionReference.isValidInput(validInput)).toBe(true);
    expect(
      QuestionVersionReference.isValidInput({
        ...validInput,
        versionNumber: 0,
      }),
    ).toBe(false);
  });
});
