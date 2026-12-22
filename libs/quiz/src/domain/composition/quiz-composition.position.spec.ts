import { describe, expect, it } from 'vitest';
import { QuizCompositionPosition } from './quiz-composition.position.js';

describe('QuizCompositionPosition', () => {
  it('creates the first position as one', () => {
    expect(QuizCompositionPosition.first().value).toBe(1);
  });

  it.each([1, 2, 10, Number.MAX_SAFE_INTEGER])(
    'accepts valid position %s',
    (value) => {
      expect(QuizCompositionPosition.from(value).value).toBe(value);
    },
  );

  it.each([
    0,
    -1,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
    '1',
    null,
    undefined,
    {},
  ])('rejects invalid position %s', (value) => {
    expect(() => QuizCompositionPosition.from(value as number)).toThrow(
      TypeError,
    );
  });

  it('supports equality', () => {
    expect(
      QuizCompositionPosition.from(2).equals(QuizCompositionPosition.from(2)),
    ).toBe(true);

    expect(
      QuizCompositionPosition.from(2).equals(QuizCompositionPosition.from(3)),
    ).toBe(false);
  });

  it('returns the primitive number and string representations', () => {
    const position = QuizCompositionPosition.from(7);

    expect(position.toNumber()).toBe(7);
    expect(position.toString()).toBe('7');
  });

  it('is immutable', () => {
    const position = QuizCompositionPosition.from(1);

    expect(Object.isFrozen(position)).toBe(true);
  });
});
