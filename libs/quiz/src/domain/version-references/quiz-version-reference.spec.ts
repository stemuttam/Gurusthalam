import { describe, expect, it } from 'vitest';

import { QuizId } from '../identifiers/quiz-id.js';
import { QuizVersionId } from '../identifiers/quiz-version-id.js';
import { QuizVersionNumber } from '../identifiers/quiz-version-number.js';
import { QuizVersionReference } from './quiz-version-reference.js';

function createReference(): QuizVersionReference {
  return QuizVersionReference.create({
    id: QuizVersionId.from('quiz-version-001'),
    quizId: QuizId.from('quiz-001'),
    versionNumber: QuizVersionNumber.from(1),
  });
}

describe('QuizVersionReference', () => {
  describe('creation', () => {
    it('creates an exact QuizVersion reference', () => {
      const reference = createReference();

      expect(reference.id.value).toBe('quiz-version-001');
      expect(reference.quizId.value).toBe('quiz-001');
      expect(reference.versionNumber.value).toBe(1);
    });

    it('preserves the supplied identity value objects', () => {
      const id = QuizVersionId.from('quiz-version-001');
      const quizId = QuizId.from('quiz-001');
      const versionNumber = QuizVersionNumber.from(1);

      const reference = QuizVersionReference.create({
        id,
        quizId,
        versionNumber,
      });

      expect(reference.id).toBe(id);
      expect(reference.quizId).toBe(quizId);
      expect(reference.versionNumber).toBe(versionNumber);
    });

    it('creates an immutable reference', () => {
      expect(Object.isFrozen(createReference())).toBe(true);
    });

    it('rejects null input', () => {
      expect(() => QuizVersionReference.create(null)).toThrow(TypeError);
    });

    it('rejects undefined input', () => {
      expect(() => QuizVersionReference.create(undefined)).toThrow(TypeError);
    });

    it('rejects primitive input', () => {
      expect(() => QuizVersionReference.create('invalid')).toThrow(TypeError);
      expect(() => QuizVersionReference.create(1)).toThrow(TypeError);
    });

    it('rejects array input', () => {
      expect(() => QuizVersionReference.create([])).toThrow(TypeError);
    });

    it('rejects a non-plain object', () => {
      expect(() => QuizVersionReference.create(new Date() as never)).toThrow(
        TypeError,
      );
    });

    it('rejects missing properties', () => {
      expect(() =>
        QuizVersionReference.create({
          id: QuizVersionId.from('quiz-version-001'),
          quizId: QuizId.from('quiz-001'),
        }),
      ).toThrow(TypeError);
    });

    it('rejects additional properties', () => {
      expect(() =>
        QuizVersionReference.create({
          id: QuizVersionId.from('quiz-version-001'),
          quizId: QuizId.from('quiz-001'),
          versionNumber: QuizVersionNumber.from(1),
          extra: true,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a primitive string instead of QuizVersionId', () => {
      expect(() =>
        QuizVersionReference.create({
          id: 'quiz-version-001',
          quizId: QuizId.from('quiz-001'),
          versionNumber: QuizVersionNumber.from(1),
        }),
      ).toThrow(TypeError);
    });

    it('rejects a primitive string instead of QuizId', () => {
      expect(() =>
        QuizVersionReference.create({
          id: QuizVersionId.from('quiz-version-001'),
          quizId: 'quiz-001',
          versionNumber: QuizVersionNumber.from(1),
        }),
      ).toThrow(TypeError);
    });

    it('rejects a primitive number instead of QuizVersionNumber', () => {
      expect(() =>
        QuizVersionReference.create({
          id: QuizVersionId.from('quiz-version-001'),
          quizId: QuizId.from('quiz-001'),
          versionNumber: 1,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a value from another identity type', () => {
      expect(() =>
        QuizVersionReference.create({
          id: QuizId.from('quiz-version-001') as never,
          quizId: QuizId.from('quiz-001'),
          versionNumber: QuizVersionNumber.from(1),
        }),
      ).toThrow(TypeError);
    });
  });

  describe('primitive rehydration', () => {
    it('rehydrates an exact existing reference', () => {
      const reference = QuizVersionReference.fromPrimitives({
        id: 'quiz-version-001',
        quizId: 'quiz-001',
        versionNumber: 1,
      });

      expect(reference.id.value).toBe('quiz-version-001');
      expect(reference.quizId.value).toBe('quiz-001');
      expect(reference.versionNumber.value).toBe(1);
    });

    it('preserves a historical version number without incrementing it', () => {
      const reference = QuizVersionReference.fromPrimitives({
        id: 'quiz-version-007',
        quizId: 'quiz-001',
        versionNumber: 7,
      });

      expect(reference.versionNumber.value).toBe(7);
    });

    it('preserves non-UUID historical identifiers', () => {
      const reference = QuizVersionReference.fromPrimitives({
        id: 'legacy-version-001',
        quizId: 'legacy-quiz-001',
        versionNumber: 1,
      });

      expect(reference.id.value).toBe('legacy-version-001');
      expect(reference.quizId.value).toBe('legacy-quiz-001');
    });

    it('rejects a missing version identity', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          quizId: 'quiz-001',
          versionNumber: 1,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a missing owning Quiz identity', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: 'quiz-version-001',
          versionNumber: 1,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a missing version number', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: 'quiz-version-001',
          quizId: 'quiz-001',
        }),
      ).toThrow(TypeError);
    });

    it('rejects an additional property', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: 'quiz-version-001',
          quizId: 'quiz-001',
          versionNumber: 1,
          status: 'PUBLISHED',
        }),
      ).toThrow(TypeError);
    });

    it('rejects an empty version identity', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: '',
          quizId: 'quiz-001',
          versionNumber: 1,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a non-canonical version identity', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: ' quiz-version-001',
          quizId: 'quiz-001',
          versionNumber: 1,
        }),
      ).toThrow(TypeError);
    });

    it('rejects an empty owning Quiz identity', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: 'quiz-version-001',
          quizId: '',
          versionNumber: 1,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a zero version number', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: 'quiz-version-001',
          quizId: 'quiz-001',
          versionNumber: 0,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a negative version number', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: 'quiz-version-001',
          quizId: 'quiz-001',
          versionNumber: -1,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a fractional version number', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: 'quiz-version-001',
          quizId: 'quiz-001',
          versionNumber: 1.5,
        }),
      ).toThrow(TypeError);
    });

    it('rejects an unsafe version number', () => {
      expect(() =>
        QuizVersionReference.fromPrimitives({
          id: 'quiz-version-001',
          quizId: 'quiz-001',
          versionNumber: Number.MAX_SAFE_INTEGER + 1,
        }),
      ).toThrow(TypeError);
    });
  });

  describe('primitive validation', () => {
    it('accepts valid primitive references', () => {
      expect(
        QuizVersionReference.isValidPrimitives({
          id: 'quiz-version-001',
          quizId: 'quiz-001',
          versionNumber: 1,
        }),
      ).toBe(true);
    });

    it('rejects null', () => {
      expect(QuizVersionReference.isValidPrimitives(null)).toBe(false);
    });

    it('rejects arrays', () => {
      expect(QuizVersionReference.isValidPrimitives([])).toBe(false);
    });

    it('rejects additional properties', () => {
      expect(
        QuizVersionReference.isValidPrimitives({
          id: 'quiz-version-001',
          quizId: 'quiz-001',
          versionNumber: 1,
          extra: true,
        }),
      ).toBe(false);
    });

    it('rejects invalid version identity', () => {
      expect(
        QuizVersionReference.isValidPrimitives({
          id: ' ',
          quizId: 'quiz-001',
          versionNumber: 1,
        }),
      ).toBe(false);
    });

    it('rejects invalid Quiz identity', () => {
      expect(
        QuizVersionReference.isValidPrimitives({
          id: 'quiz-version-001',
          quizId: ' ',
          versionNumber: 1,
        }),
      ).toBe(false);
    });

    it('rejects invalid version number', () => {
      expect(
        QuizVersionReference.isValidPrimitives({
          id: 'quiz-version-001',
          quizId: 'quiz-001',
          versionNumber: 0,
        }),
      ).toBe(false);
    });
  });

  describe('equality', () => {
    it('compares identical references as equal', () => {
      expect(createReference().equals(createReference())).toBe(true);
    });

    it('detects a different QuizVersionId', () => {
      const first = createReference();

      const second = QuizVersionReference.create({
        id: QuizVersionId.from('quiz-version-002'),
        quizId: QuizId.from('quiz-001'),
        versionNumber: QuizVersionNumber.from(1),
      });

      expect(first.equals(second)).toBe(false);
    });

    it('detects a different owning QuizId', () => {
      const first = createReference();

      const second = QuizVersionReference.create({
        id: QuizVersionId.from('quiz-version-001'),
        quizId: QuizId.from('quiz-002'),
        versionNumber: QuizVersionNumber.from(1),
      });

      expect(first.equals(second)).toBe(false);
    });

    it('detects a different version number', () => {
      const first = createReference();

      const second = QuizVersionReference.create({
        id: QuizVersionId.from('quiz-version-001'),
        quizId: QuizId.from('quiz-001'),
        versionNumber: QuizVersionNumber.from(2),
      });

      expect(first.equals(second)).toBe(false);
    });

    it('does not consider a plain object equal', () => {
      expect(
        createReference().equals({
          id: QuizVersionId.from('quiz-version-001'),
          quizId: QuizId.from('quiz-001'),
          versionNumber: QuizVersionNumber.from(1),
        } as never),
      ).toBe(false);
    });
  });

  describe('primitive conversion', () => {
    it('returns the complete primitive reference', () => {
      expect(createReference().toPrimitives()).toEqual({
        id: 'quiz-version-001',
        quizId: 'quiz-001',
        versionNumber: 1,
      });
    });

    it('returns a frozen primitive object', () => {
      expect(Object.isFrozen(createReference().toPrimitives())).toBe(true);
    });

    it('does not expose the original domain value objects', () => {
      const reference = createReference();
      const primitives = reference.toPrimitives();

      expect(primitives.id).toBe(reference.id.value);
      expect(primitives.quizId).toBe(reference.quizId.value);
      expect(primitives.versionNumber).toBe(reference.versionNumber.value);
      expect(primitives.id).not.toBe(reference.id);
    });

    it('supports an exact primitive round trip', () => {
      const original = createReference();
      const restored = QuizVersionReference.fromPrimitives(
        original.toPrimitives(),
      );

      expect(restored.equals(original)).toBe(true);
      expect(restored.toPrimitives()).toEqual(original.toPrimitives());
    });
  });
});
