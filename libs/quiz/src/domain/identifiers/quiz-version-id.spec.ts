import { describe, expect, it } from 'vitest';

import { QuizVersionId } from './quiz-version-id.js';

describe('QuizVersionId', () => {
  describe('generation', () => {
    it('generates a valid QuizVersionId', () => {
      const id = QuizVersionId.generate();

      expect(id).toBeInstanceOf(QuizVersionId);
      expect(QuizVersionId.isValid(id.value)).toBe(true);
    });

    it('generates distinct identities', () => {
      const first = QuizVersionId.generate();
      const second = QuizVersionId.generate();

      expect(first.equals(second)).toBe(false);
    });

    it('generates UUID-formatted values', () => {
      const id = QuizVersionId.generate();

      expect(id.value).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    });
  });

  describe('rehydration', () => {
    it('rehydrates an existing canonical identity', () => {
      const id = QuizVersionId.from('quiz-version-001');

      expect(id.value).toBe('quiz-version-001');
    });

    it('preserves an existing UUID identity exactly', () => {
      const value = 'a1234567-b123-4c23-8d23-e123456789ab';

      expect(QuizVersionId.from(value).value).toBe(value);
    });

    it('does not restrict rehydrated identities to UUID syntax', () => {
      expect(QuizVersionId.from('legacy-version-001').value).toBe(
        'legacy-version-001',
      );
    });

    it('rejects an empty identity', () => {
      expect(() => QuizVersionId.from('')).toThrow(TypeError);
    });

    it('rejects whitespace-only identity', () => {
      expect(() => QuizVersionId.from('   ')).toThrow(TypeError);
    });

    it('rejects leading whitespace', () => {
      expect(() => QuizVersionId.from(' version-1')).toThrow(TypeError);
    });

    it('rejects trailing whitespace', () => {
      expect(() => QuizVersionId.from('version-1 ')).toThrow(TypeError);
    });

    it('rejects a non-string identity at runtime', () => {
      expect(() => QuizVersionId.from(123 as never)).toThrow(TypeError);
    });
  });

  describe('validation', () => {
    it('accepts valid canonical strings', () => {
      expect(QuizVersionId.isValid('version-1')).toBe(true);
      expect(QuizVersionId.isValid('legacy-version-001')).toBe(true);
    });

    it('rejects empty strings', () => {
      expect(QuizVersionId.isValid('')).toBe(false);
    });

    it('rejects whitespace-only strings', () => {
      expect(QuizVersionId.isValid('   ')).toBe(false);
    });

    it('rejects strings with surrounding whitespace', () => {
      expect(QuizVersionId.isValid(' version-1 ')).toBe(false);
    });

    it('rejects non-string values', () => {
      expect(QuizVersionId.isValid(null)).toBe(false);
      expect(QuizVersionId.isValid(undefined)).toBe(false);
      expect(QuizVersionId.isValid(1)).toBe(false);
      expect(QuizVersionId.isValid({})).toBe(false);
    });
  });

  describe('immutability and equality', () => {
    it('is immutable', () => {
      const id = QuizVersionId.from('version-1');

      expect(Object.isFrozen(id)).toBe(true);
    });

    it('compares equal identities', () => {
      const first = QuizVersionId.from('version-1');
      const second = QuizVersionId.from('version-1');

      expect(first.equals(second)).toBe(true);
    });

    it('compares different identities as unequal', () => {
      const first = QuizVersionId.from('version-1');
      const second = QuizVersionId.from('version-2');

      expect(first.equals(second)).toBe(false);
    });

    it('does not consider another value-object type equal', () => {
      const id = QuizVersionId.from('version-1');

      expect(id.equals({ value: 'version-1' } as never)).toBe(false);
    });

    it('returns its primitive value through toString', () => {
      const id = QuizVersionId.from('version-1');

      expect(id.toString()).toBe('version-1');
    });
  });
});
