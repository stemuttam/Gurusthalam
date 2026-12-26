import { describe, expect, it } from 'vitest';

import { QuizVersionNumber } from './quiz-version-number.js';

describe('QuizVersionNumber', () => {
  describe('initial value', () => {
    it('creates the initial version number as 1', () => {
      const number = QuizVersionNumber.initial();

      expect(number.value).toBe(1);
    });

    it('creates a QuizVersionNumber instance', () => {
      expect(QuizVersionNumber.initial()).toBeInstanceOf(QuizVersionNumber);
    });

    it('creates an immutable initial value', () => {
      expect(Object.isFrozen(QuizVersionNumber.initial())).toBe(true);
    });
  });

  describe('rehydration', () => {
    it('rehydrates a valid positive integer', () => {
      expect(QuizVersionNumber.from(1).value).toBe(1);
      expect(QuizVersionNumber.from(2).value).toBe(2);
      expect(QuizVersionNumber.from(100).value).toBe(100);
    });

    it('preserves the exact supplied number', () => {
      const number = QuizVersionNumber.from(42);

      expect(number.value).toBe(42);
    });

    it('accepts Number.MAX_SAFE_INTEGER', () => {
      expect(QuizVersionNumber.from(Number.MAX_SAFE_INTEGER).value).toBe(
        Number.MAX_SAFE_INTEGER,
      );
    });

    it('rejects zero', () => {
      expect(() => QuizVersionNumber.from(0)).toThrow(TypeError);
    });

    it('rejects negative numbers', () => {
      expect(() => QuizVersionNumber.from(-1)).toThrow(TypeError);
    });

    it('rejects fractional numbers', () => {
      expect(() => QuizVersionNumber.from(1.5)).toThrow(TypeError);
    });

    it('rejects NaN', () => {
      expect(() => QuizVersionNumber.from(Number.NaN)).toThrow(TypeError);
    });

    it('rejects positive infinity', () => {
      expect(() => QuizVersionNumber.from(Number.POSITIVE_INFINITY)).toThrow(
        TypeError,
      );
    });

    it('rejects negative infinity', () => {
      expect(() => QuizVersionNumber.from(Number.NEGATIVE_INFINITY)).toThrow(
        TypeError,
      );
    });

    it('rejects numbers above the safe integer range', () => {
      expect(() => QuizVersionNumber.from(Number.MAX_SAFE_INTEGER + 1)).toThrow(
        TypeError,
      );
    });

    it('rejects strings instead of coercing them', () => {
      expect(() => QuizVersionNumber.from('2' as never)).toThrow(TypeError);
    });

    it('rejects null instead of coercing it', () => {
      expect(() => QuizVersionNumber.from(null as never)).toThrow(TypeError);
    });
  });

  describe('validation', () => {
    it('accepts positive safe integers', () => {
      expect(QuizVersionNumber.isValid(1)).toBe(true);
      expect(QuizVersionNumber.isValid(2)).toBe(true);
      expect(QuizVersionNumber.isValid(100)).toBe(true);
      expect(QuizVersionNumber.isValid(Number.MAX_SAFE_INTEGER)).toBe(true);
    });

    it('rejects zero and negative values', () => {
      expect(QuizVersionNumber.isValid(0)).toBe(false);
      expect(QuizVersionNumber.isValid(-1)).toBe(false);
    });

    it('rejects fractional values', () => {
      expect(QuizVersionNumber.isValid(1.5)).toBe(false);
    });

    it('rejects unsafe integers', () => {
      expect(QuizVersionNumber.isValid(Number.MAX_SAFE_INTEGER + 1)).toBe(
        false,
      );
    });

    it('rejects non-finite values', () => {
      expect(QuizVersionNumber.isValid(Number.NaN)).toBe(false);
      expect(QuizVersionNumber.isValid(Number.POSITIVE_INFINITY)).toBe(false);
      expect(QuizVersionNumber.isValid(Number.NEGATIVE_INFINITY)).toBe(false);
    });

    it('rejects non-number values', () => {
      expect(QuizVersionNumber.isValid('1')).toBe(false);
      expect(QuizVersionNumber.isValid(null)).toBe(false);
      expect(QuizVersionNumber.isValid(undefined)).toBe(false);
      expect(QuizVersionNumber.isValid({})).toBe(false);
    });
  });

  describe('sequential successor', () => {
    it('increments the initial version from 1 to 2', () => {
      expect(QuizVersionNumber.initial().next().value).toBe(2);
    });

    it('increments a version number by exactly one', () => {
      expect(QuizVersionNumber.from(7).next().value).toBe(8);
    });

    it('does not mutate the original version number', () => {
      const original = QuizVersionNumber.from(3);
      const next = original.next();

      expect(original.value).toBe(3);
      expect(next.value).toBe(4);
    });

    it('returns a different immutable value object', () => {
      const original = QuizVersionNumber.from(3);
      const next = original.next();

      expect(next).not.toBe(original);
      expect(Object.isFrozen(next)).toBe(true);
    });

    it('rejects incrementing beyond Number.MAX_SAFE_INTEGER', () => {
      const maximum = QuizVersionNumber.from(Number.MAX_SAFE_INTEGER);

      expect(() => maximum.next()).toThrow(RangeError);
    });

    it('preserves the maximum value when successor creation fails', () => {
      const maximum = QuizVersionNumber.from(Number.MAX_SAFE_INTEGER);

      expect(() => maximum.next()).toThrow(RangeError);
      expect(maximum.value).toBe(Number.MAX_SAFE_INTEGER);
    });
  });

  describe('equality and primitive conversion', () => {
    it('compares equal values as equal', () => {
      expect(QuizVersionNumber.from(4).equals(QuizVersionNumber.from(4))).toBe(
        true,
      );
    });

    it('compares different values as unequal', () => {
      expect(QuizVersionNumber.from(4).equals(QuizVersionNumber.from(5))).toBe(
        false,
      );
    });

    it('does not consider a plain object equal', () => {
      expect(QuizVersionNumber.from(4).equals({ value: 4 } as never)).toBe(
        false,
      );
    });

    it('returns the primitive number through toNumber', () => {
      expect(QuizVersionNumber.from(12).toNumber()).toBe(12);
    });

    it('returns the decimal representation through toString', () => {
      expect(QuizVersionNumber.from(12).toString()).toBe('12');
    });

    it('exposes the documented numeric boundaries', () => {
      expect(QuizVersionNumber.INITIAL_VALUE).toBe(1);
      expect(QuizVersionNumber.MAX_VALUE).toBe(Number.MAX_SAFE_INTEGER);
    });
  });
});
