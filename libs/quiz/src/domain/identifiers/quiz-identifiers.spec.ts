import { describe, expect, it } from 'vitest';

import {
  QuizId,
  QuizItemId,
  QuizSectionId,
  QuizVersionId,
  QuizVersionNumber,
} from './index.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('Quiz domain identity contracts', () => {
  describe('QuizId', () => {
    it('generates a UUID-shaped Quiz identity', () => {
      const id = QuizId.generate();

      expect(id).toBeInstanceOf(QuizId);
      expect(id.value).toMatch(UUID_PATTERN);
      expect(QuizId.isValid(id.value)).toBe(true);
      expect(Object.isFrozen(id)).toBe(true);
    });

    it('generates distinct identities', () => {
      const first = QuizId.generate();
      const second = QuizId.generate();

      expect(first.equals(second)).toBe(false);
      expect(first.value).not.toBe(second.value);
    });

    it('rehydrates an opaque canonical identity without normalization', () => {
      const value = 'quiz-2026-001';
      const id = QuizId.from(value);

      expect(id.value).toBe(value);
      expect(id.toString()).toBe(value);
    });

    it('accepts UUID strings as opaque identities', () => {
      const value = '550e8400-e29b-41d4-a716-446655440000';

      expect(QuizId.from(value).value).toBe(value);
    });

    it('rejects empty and whitespace-only values', () => {
      expect(() => QuizId.from('')).toThrow(
        'QuizId must be a non-empty string.',
      );
      expect(() => QuizId.from('   ')).toThrow(
        'QuizId must be a non-empty string.',
      );
    });

    it('rejects leading and trailing whitespace', () => {
      expect(() => QuizId.from(' quiz-001')).toThrow(
        'QuizId must not contain leading or trailing whitespace.',
      );
      expect(() => QuizId.from('quiz-001 ')).toThrow(
        'QuizId must not contain leading or trailing whitespace.',
      );
    });

    it('validates unknown primitive values safely', () => {
      expect(QuizId.isValid('quiz-001')).toBe(true);
      expect(QuizId.isValid('')).toBe(false);
      expect(QuizId.isValid('   ')).toBe(false);
      expect(QuizId.isValid(' quiz-001')).toBe(false);
      expect(QuizId.isValid('quiz-001 ')).toBe(false);
      expect(QuizId.isValid(null)).toBe(false);
      expect(QuizId.isValid(undefined)).toBe(false);
      expect(QuizId.isValid(123)).toBe(false);
      expect(QuizId.isValid({})).toBe(false);
      expect(QuizId.isValid([])).toBe(false);
    });

    it('compares identities by value rather than object reference', () => {
      const first = QuizId.from('quiz-001');
      const second = QuizId.from('quiz-001');
      const different = QuizId.from('quiz-002');

      expect(first).not.toBe(second);
      expect(first.equals(second)).toBe(true);
      expect(first.equals(different)).toBe(false);
      expect(first.equals(first)).toBe(true);
      expect(first.toString()).toBe('quiz-001');
    });

    it('does not equal a differently typed identity with the same value', () => {
      const quizId = QuizId.from('shared-id');
      const versionId = QuizVersionId.from('shared-id');

      expect(quizId.equals(versionId as never)).toBe(false);
    });
  });

  describe('QuizVersionId', () => {
    it('generates a UUID-shaped Quiz version identity', () => {
      const id = QuizVersionId.generate();

      expect(id).toBeInstanceOf(QuizVersionId);
      expect(id.value).toMatch(UUID_PATTERN);
      expect(QuizVersionId.isValid(id.value)).toBe(true);
      expect(Object.isFrozen(id)).toBe(true);
    });

    it('generates distinct version identities', () => {
      const first = QuizVersionId.generate();
      const second = QuizVersionId.generate();

      expect(first.equals(second)).toBe(false);
      expect(first.value).not.toBe(second.value);
    });

    it('rehydrates opaque canonical values', () => {
      const value = 'quiz-version-001';
      const id = QuizVersionId.from(value);

      expect(id.value).toBe(value);
      expect(id.toString()).toBe(value);
    });

    it('rejects empty, blank, and non-canonical values', () => {
      expect(() => QuizVersionId.from('')).toThrow(
        'QuizVersionId must be a non-empty string.',
      );
      expect(() => QuizVersionId.from('   ')).toThrow(
        'QuizVersionId must be a non-empty string.',
      );
      expect(() => QuizVersionId.from(' quiz-version-001')).toThrow(
        'QuizVersionId must not contain leading or trailing whitespace.',
      );
      expect(() => QuizVersionId.from('quiz-version-001 ')).toThrow(
        'QuizVersionId must not contain leading or trailing whitespace.',
      );
    });

    it('validates unknown values safely', () => {
      expect(QuizVersionId.isValid('quiz-version-001')).toBe(true);
      expect(QuizVersionId.isValid('')).toBe(false);
      expect(QuizVersionId.isValid('   ')).toBe(false);
      expect(QuizVersionId.isValid(' quiz-version-001')).toBe(false);
      expect(QuizVersionId.isValid('quiz-version-001 ')).toBe(false);
      expect(QuizVersionId.isValid(null)).toBe(false);
      expect(QuizVersionId.isValid(undefined)).toBe(false);
      expect(QuizVersionId.isValid(1)).toBe(false);
    });

    it('compares version identities by value', () => {
      const first = QuizVersionId.from('version-001');
      const equal = QuizVersionId.from('version-001');
      const different = QuizVersionId.from('version-002');

      expect(first.equals(equal)).toBe(true);
      expect(first.equals(different)).toBe(false);
    });

    it('does not equal a QuizId with the same primitive value', () => {
      const versionId = QuizVersionId.from('shared-id');
      const quizId = QuizId.from('shared-id');

      expect(versionId.equals(quizId as never)).toBe(false);
    });
  });

  describe('QuizVersionNumber', () => {
    it('creates the initial version number as 1', () => {
      const version = QuizVersionNumber.initial();

      expect(version.value).toBe(1);
      expect(version.toNumber()).toBe(1);
      expect(version.toString()).toBe('1');
      expect(Object.isFrozen(version)).toBe(true);
    });

    it('rehydrates valid positive safe integers', () => {
      const version = QuizVersionNumber.from(7);

      expect(version.value).toBe(7);
      expect(version.toNumber()).toBe(7);
      expect(version.toString()).toBe('7');
    });

    it('advances to the next sequential version', () => {
      const first = QuizVersionNumber.initial();
      const second = first.next();
      const third = second.next();

      expect(first.value).toBe(1);
      expect(second.value).toBe(2);
      expect(third.value).toBe(3);
    });

    it('does not mutate the original version when advancing', () => {
      const original = QuizVersionNumber.from(4);
      const next = original.next();

      expect(original.value).toBe(4);
      expect(next.value).toBe(5);
      expect(original).not.toBe(next);
    });

    it('accepts Number.MAX_SAFE_INTEGER', () => {
      const version = QuizVersionNumber.from(Number.MAX_SAFE_INTEGER);

      expect(version.value).toBe(Number.MAX_SAFE_INTEGER);
      expect(version.equals(version)).toBe(true);
    });

    it('rejects zero and negative values', () => {
      expect(() => QuizVersionNumber.from(0)).toThrow(
        'QuizVersionNumber must be a positive safe integer.',
      );
      expect(() => QuizVersionNumber.from(-1)).toThrow(
        'QuizVersionNumber must be a positive safe integer.',
      );
    });

    it('rejects fractional values', () => {
      expect(() => QuizVersionNumber.from(1.5)).toThrow(
        'QuizVersionNumber must be a positive safe integer.',
      );
    });

    it('rejects unsafe integers', () => {
      expect(() => QuizVersionNumber.from(Number.MAX_SAFE_INTEGER + 1)).toThrow(
        'QuizVersionNumber must be a positive safe integer.',
      );
    });

    it('rejects non-finite and non-number values', () => {
      expect(() => QuizVersionNumber.from(Number.NaN)).toThrow(
        'QuizVersionNumber must be a positive safe integer.',
      );
      expect(() => QuizVersionNumber.from(Number.POSITIVE_INFINITY)).toThrow(
        'QuizVersionNumber must be a positive safe integer.',
      );
      expect(QuizVersionNumber.isValid('1')).toBe(false);
      expect(QuizVersionNumber.isValid(null)).toBe(false);
      expect(QuizVersionNumber.isValid(undefined)).toBe(false);
      expect(QuizVersionNumber.isValid({})).toBe(false);
    });

    it('throws when the next value would exceed the safe integer range', () => {
      const maximum = QuizVersionNumber.from(Number.MAX_SAFE_INTEGER);

      expect(() => maximum.next()).toThrow(RangeError);
      expect(() => maximum.next()).toThrow(
        'QuizVersionNumber cannot exceed Number.MAX_SAFE_INTEGER.',
      );
    });

    it('compares version numbers by numeric value', () => {
      const first = QuizVersionNumber.from(3);
      const equal = QuizVersionNumber.from(3);
      const different = QuizVersionNumber.from(4);

      expect(first.equals(equal)).toBe(true);
      expect(first.equals(different)).toBe(false);
    });

    it('exposes stable initial and maximum constants', () => {
      expect(QuizVersionNumber.INITIAL_VALUE).toBe(1);
      expect(QuizVersionNumber.MAX_VALUE).toBe(Number.MAX_SAFE_INTEGER);
      expect(Object.isFrozen(QuizVersionNumber)).toBe(true);
    });
  });

  describe('QuizSectionId', () => {
    it('generates a UUID-shaped section identity', () => {
      const id = QuizSectionId.generate();

      expect(id).toBeInstanceOf(QuizSectionId);
      expect(id.value).toMatch(UUID_PATTERN);
      expect(QuizSectionId.isValid(id.value)).toBe(true);
      expect(Object.isFrozen(id)).toBe(true);
    });

    it('generates distinct section identities', () => {
      const first = QuizSectionId.generate();
      const second = QuizSectionId.generate();

      expect(first.equals(second)).toBe(false);
      expect(first.value).not.toBe(second.value);
    });

    it('rehydrates an opaque canonical identity', () => {
      const value = 'quiz-section-001';
      const id = QuizSectionId.from(value);

      expect(id.value).toBe(value);
      expect(id.toString()).toBe(value);
    });

    it('rejects empty, blank, and non-canonical values', () => {
      expect(() => QuizSectionId.from('')).toThrow(
        'QuizSectionId must be a non-empty string.',
      );
      expect(() => QuizSectionId.from('   ')).toThrow(
        'QuizSectionId must be a non-empty string.',
      );
      expect(() => QuizSectionId.from(' quiz-section-001')).toThrow(
        'QuizSectionId must not contain leading or trailing whitespace.',
      );
      expect(() => QuizSectionId.from('quiz-section-001 ')).toThrow(
        'QuizSectionId must not contain leading or trailing whitespace.',
      );
    });

    it('validates unknown values safely', () => {
      expect(QuizSectionId.isValid('quiz-section-001')).toBe(true);
      expect(QuizSectionId.isValid('')).toBe(false);
      expect(QuizSectionId.isValid('   ')).toBe(false);
      expect(QuizSectionId.isValid(' quiz-section-001')).toBe(false);
      expect(QuizSectionId.isValid('quiz-section-001 ')).toBe(false);
      expect(QuizSectionId.isValid(null)).toBe(false);
      expect(QuizSectionId.isValid(undefined)).toBe(false);
      expect(QuizSectionId.isValid(1)).toBe(false);
    });

    it('compares section identities by value', () => {
      const first = QuizSectionId.from('section-001');
      const equal = QuizSectionId.from('section-001');
      const different = QuizSectionId.from('section-002');

      expect(first.equals(equal)).toBe(true);
      expect(first.equals(different)).toBe(false);
    });

    it('does not equal a QuizItemId with the same primitive value', () => {
      const sectionId = QuizSectionId.from('shared-id');
      const itemId = QuizItemId.from('shared-id');

      expect(sectionId.equals(itemId as never)).toBe(false);
    });
  });

  describe('QuizItemId', () => {
    it('generates a UUID-shaped item identity', () => {
      const id = QuizItemId.generate();

      expect(id).toBeInstanceOf(QuizItemId);
      expect(id.value).toMatch(UUID_PATTERN);
      expect(QuizItemId.isValid(id.value)).toBe(true);
      expect(Object.isFrozen(id)).toBe(true);
    });

    it('generates distinct item identities', () => {
      const first = QuizItemId.generate();
      const second = QuizItemId.generate();

      expect(first.equals(second)).toBe(false);
      expect(first.value).not.toBe(second.value);
    });

    it('rehydrates an opaque canonical identity', () => {
      const value = 'quiz-item-001';
      const id = QuizItemId.from(value);

      expect(id.value).toBe(value);
      expect(id.toString()).toBe(value);
    });

    it('rejects empty, blank, and non-canonical values', () => {
      expect(() => QuizItemId.from('')).toThrow(
        'QuizItemId must be a non-empty string.',
      );
      expect(() => QuizItemId.from('   ')).toThrow(
        'QuizItemId must be a non-empty string.',
      );
      expect(() => QuizItemId.from(' quiz-item-001')).toThrow(
        'QuizItemId must not contain leading or trailing whitespace.',
      );
      expect(() => QuizItemId.from('quiz-item-001 ')).toThrow(
        'QuizItemId must not contain leading or trailing whitespace.',
      );
    });

    it('validates unknown values safely', () => {
      expect(QuizItemId.isValid('quiz-item-001')).toBe(true);
      expect(QuizItemId.isValid('')).toBe(false);
      expect(QuizItemId.isValid('   ')).toBe(false);
      expect(QuizItemId.isValid(' quiz-item-001')).toBe(false);
      expect(QuizItemId.isValid('quiz-item-001 ')).toBe(false);
      expect(QuizItemId.isValid(null)).toBe(false);
      expect(QuizItemId.isValid(undefined)).toBe(false);
      expect(QuizItemId.isValid(1)).toBe(false);
    });

    it('compares item identities by value', () => {
      const first = QuizItemId.from('item-001');
      const equal = QuizItemId.from('item-001');
      const different = QuizItemId.from('item-002');

      expect(first.equals(equal)).toBe(true);
      expect(first.equals(different)).toBe(false);
    });

    it('does not equal a QuizSectionId with the same primitive value', () => {
      const itemId = QuizItemId.from('shared-id');
      const sectionId = QuizSectionId.from('shared-id');

      expect(itemId.equals(sectionId as never)).toBe(false);
    });
  });

  describe('cross-type identity isolation', () => {
    it('does not confuse the five identity types', () => {
      const value = 'shared-primitive-value';

      const quizId = QuizId.from(value);
      const versionId = QuizVersionId.from(value);
      const sectionId = QuizSectionId.from(value);
      const itemId = QuizItemId.from(value);

      expect(quizId.equals(quizId)).toBe(true);
      expect(versionId.equals(versionId)).toBe(true);
      expect(sectionId.equals(sectionId)).toBe(true);
      expect(itemId.equals(itemId)).toBe(true);

      expect(quizId.equals(versionId as never)).toBe(false);
      expect(quizId.equals(sectionId as never)).toBe(false);
      expect(quizId.equals(itemId as never)).toBe(false);

      expect(versionId.equals(sectionId as never)).toBe(false);
      expect(versionId.equals(itemId as never)).toBe(false);

      expect(sectionId.equals(itemId as never)).toBe(false);
    });
  });

  describe('immutability', () => {
    it('freezes every generated identity object', () => {
      expect(Object.isFrozen(QuizId.generate())).toBe(true);
      expect(Object.isFrozen(QuizVersionId.generate())).toBe(true);
      expect(Object.isFrozen(QuizSectionId.generate())).toBe(true);
      expect(Object.isFrozen(QuizItemId.generate())).toBe(true);
      expect(Object.isFrozen(QuizVersionNumber.initial())).toBe(true);
    });

    it('preserves the original primitive identity values', () => {
      const quizId = QuizId.from('quiz-001');
      const versionId = QuizVersionId.from('version-001');
      const sectionId = QuizSectionId.from('section-001');
      const itemId = QuizItemId.from('item-001');

      expect(quizId.value).toBe('quiz-001');
      expect(versionId.value).toBe('version-001');
      expect(sectionId.value).toBe('section-001');
      expect(itemId.value).toBe('item-001');
    });
  });
});
