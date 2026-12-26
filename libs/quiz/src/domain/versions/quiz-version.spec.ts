import { describe, expect, it } from 'vitest';

import { QuizId } from '../identifiers/quiz-id.js';
import { QuizVersionId } from '../identifiers/quiz-version-id.js';
import { QuizVersionNumber } from '../identifiers/quiz-version-number.js';
import { QuizSnapshot, QuizSnapshotQuestionType } from '../snapshots/index.js';
import { QuizVersionReference } from '../version-references/index.js';

import { QuizVersion } from './quiz-version.js';

const PUBLISHED_AT = '2026-02-01T12:00:00.000Z';
const QUESTION_CREATED_AT = '2026-01-15T10:30:00.000Z';

function createReference(
  quizId = 'quiz-001',
  versionId = 'quiz-version-001',
  versionNumber = 1,
): QuizVersionReference {
  return QuizVersionReference.create({
    id: QuizVersionId.from(versionId),
    quizId: QuizId.from(quizId),
    versionNumber: QuizVersionNumber.from(versionNumber),
  });
}

function createSnapshot(quizId = 'quiz-001'): QuizSnapshot {
  return QuizSnapshot.create({
    quizId,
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
              id: 'question-version-001',
              questionId: 'question-001',
              versionNumber: 3,
              questionType: QuizSnapshotQuestionType.SINGLE_CHOICE,
              createdAt: QUESTION_CREATED_AT,
              content: {
                questionType: QuizSnapshotQuestionType.SINGLE_CHOICE,
                prompt: { text: 'Which is a planet?' },
                options: [
                  { id: 'option-001', text: 'Earth' },
                  { id: 'option-002', text: 'Moon' },
                ],
              },
            },
          },
        ],
      },
    ],
  });
}

function createVersion() {
  return QuizVersion.create({
    reference: createReference(),
    snapshot: createSnapshot(),
    publishedAt: PUBLISHED_AT,
  });
}

describe('QuizVersion', () => {
  describe('creation', () => {
    it('creates an immutable QuizVersion', () => {
      const version = createVersion();

      expect(version).toBeInstanceOf(QuizVersion);
      expect(Object.isFrozen(version)).toBe(true);
    });

    it('preserves the exact QuizVersion identity', () => {
      const version = createVersion();

      expect(version.reference.id.value).toBe('quiz-version-001');
    });

    it('preserves the owning Quiz identity', () => {
      const version = createVersion();

      expect(version.reference.quizId.value).toBe('quiz-001');
      expect(version.snapshot.quizId).toBe('quiz-001');
    });

    it('preserves the sequential version number', () => {
      const version = createVersion();

      expect(version.reference.versionNumber.value).toBe(1);
    });

    it('preserves the publication timestamp exactly', () => {
      const version = createVersion();

      expect(version.publishedAt).toBe(PUBLISHED_AT);
    });

    it('preserves the supplied immutable snapshot', () => {
      const snapshot = createSnapshot();

      const version = QuizVersion.create({
        reference: createReference(),
        snapshot,
        publishedAt: PUBLISHED_AT,
      });

      expect(version.snapshot).toBe(snapshot);
      expect(version.snapshot.toPrimitives()).toEqual(snapshot.toPrimitives());
    });

    it('does not generate or replace the supplied version identity', () => {
      const reference = createReference(
        'quiz-001',
        'existing-version-opaque-id',
        8,
      );

      const version = QuizVersion.create({
        reference,
        snapshot: createSnapshot(),
        publishedAt: PUBLISHED_AT,
      });

      expect(version.reference.id.value).toBe('existing-version-opaque-id');
      expect(version.reference.versionNumber.value).toBe(8);
    });

    it('rejects null input', () => {
      expect(() => QuizVersion.create(null)).toThrow(TypeError);
    });

    it('rejects undefined input', () => {
      expect(() => QuizVersion.create(undefined)).toThrow(TypeError);
    });

    it('rejects array input', () => {
      expect(() => QuizVersion.create([])).toThrow(TypeError);
    });

    it('rejects a non-plain input object', () => {
      expect(() => QuizVersion.create(new Date())).toThrow(TypeError);
    });

    it('rejects missing properties', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference(),
          snapshot: createSnapshot(),
        }),
      ).toThrow(TypeError);
    });

    it('rejects unexpected properties', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference(),
          snapshot: createSnapshot(),
          publishedAt: PUBLISHED_AT,
          answerKey: { correct: 'option-001' },
        }),
      ).toThrow(TypeError);
    });

    it('rejects a plain reference object instead of a domain reference', () => {
      expect(() =>
        QuizVersion.create({
          reference: {
            id: 'quiz-version-001',
            quizId: 'quiz-001',
            versionNumber: 1,
          },
          snapshot: createSnapshot(),
          publishedAt: PUBLISHED_AT,
        }),
      ).toThrow(TypeError);
    });

    it('rejects a plain snapshot object instead of a domain snapshot', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference(),
          snapshot: createSnapshot().toPrimitives(),
          publishedAt: PUBLISHED_AT,
        }),
      ).toThrow(TypeError);
    });
  });

  describe('reference and snapshot consistency', () => {
    it('rejects a reference belonging to another Quiz', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference('quiz-002'),
          snapshot: createSnapshot('quiz-001'),
          publishedAt: PUBLISHED_AT,
        }),
      ).toThrow(
        'QuizVersion reference quizId must match the QuizSnapshot quizId.',
      );
    });

    it('accepts a reference and snapshot belonging to the same Quiz', () => {
      const version = QuizVersion.create({
        reference: createReference('quiz-002'),
        snapshot: createSnapshot('quiz-002'),
        publishedAt: PUBLISHED_AT,
      });

      expect(version.reference.quizId.value).toBe(version.snapshot.quizId);
    });

    it('does not require a globally unique version number', () => {
      const first = QuizVersion.create({
        reference: createReference('quiz-001', 'version-a', 1),
        snapshot: createSnapshot('quiz-001'),
        publishedAt: PUBLISHED_AT,
      });

      const second = QuizVersion.create({
        reference: createReference('quiz-002', 'version-b', 1),
        snapshot: createSnapshot('quiz-002'),
        publishedAt: PUBLISHED_AT,
      });

      expect(first.reference.versionNumber.value).toBe(1);
      expect(second.reference.versionNumber.value).toBe(1);
      expect(first.reference.quizId.equals(second.reference.quizId)).toBe(
        false,
      );
    });

    it('rejects publication before the embedded QuestionVersion creation time', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference(),
          snapshot: createSnapshot(),
          publishedAt: '2026-01-01T00:00:00.000Z',
        }),
      ).toThrow(
        'QuizVersion publishedAt must not precede QuestionVersion creation.',
      );
    });

    it('accepts publication at the exact QuestionVersion creation time', () => {
      const version = QuizVersion.create({
        reference: createReference(),
        snapshot: createSnapshot(),
        publishedAt: QUESTION_CREATED_AT,
      });

      expect(version.publishedAt).toBe(QUESTION_CREATED_AT);
    });
  });

  describe('publication timestamp validation', () => {
    it('rejects a Date object instead of a canonical string', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference(),
          snapshot: createSnapshot(),
          publishedAt: new Date(PUBLISHED_AT),
        }),
      ).toThrow(TypeError);
    });

    it('rejects an invalid timestamp', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference(),
          snapshot: createSnapshot(),
          publishedAt: 'not-a-date',
        }),
      ).toThrow(TypeError);
    });

    it('rejects a timestamp without canonical milliseconds and UTC suffix', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference(),
          snapshot: createSnapshot(),
          publishedAt: '2026-02-01T12:00:00Z',
        }),
      ).toThrow(TypeError);
    });

    it('rejects a timestamp with a non-UTC offset representation', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference(),
          snapshot: createSnapshot(),
          publishedAt: '2026-02-01T13:00:00.000+01:00',
        }),
      ).toThrow(TypeError);
    });

    it('rejects an empty timestamp', () => {
      expect(() =>
        QuizVersion.create({
          reference: createReference(),
          snapshot: createSnapshot(),
          publishedAt: '',
        }),
      ).toThrow(TypeError);
    });
  });

  describe('immutability', () => {
    it('exposes a frozen reference', () => {
      const version = createVersion();

      expect(Object.isFrozen(version.reference)).toBe(true);
    });

    it('exposes a frozen snapshot', () => {
      const version = createVersion();

      expect(Object.isFrozen(version.snapshot)).toBe(true);
      expect(Object.isFrozen(version.snapshot.sections)).toBe(true);
    });

    it('preserves immutable nested snapshot content', () => {
      const version = createVersion();
      const content =
        version.snapshot.sections[0]?.items[0]?.questionReference.content;

      expect(Object.isFrozen(content)).toBe(true);

      if (content?.questionType === 'SINGLE_CHOICE') {
        expect(Object.isFrozen(content.prompt)).toBe(true);
        expect(Object.isFrozen(content.options)).toBe(true);
      } else {
        throw new Error('Expected SINGLE_CHOICE snapshot content.');
      }
    });

    it('returns detached primitive representations on each call', () => {
      const version = createVersion();

      const first = version.toPrimitives();
      const second = version.toPrimitives();

      expect(first).toEqual(second);
      expect(first).not.toBe(second);
      expect(first.reference).not.toBe(second.reference);
      expect(first.snapshot).not.toBe(second.snapshot);
    });

    it('deep-freezes primitive output', () => {
      const primitives = createVersion().toPrimitives();

      expect(Object.isFrozen(primitives)).toBe(true);
      expect(Object.isFrozen(primitives.reference)).toBe(true);
      expect(Object.isFrozen(primitives.snapshot)).toBe(true);
      expect(Object.isFrozen(primitives.snapshot.metadata)).toBe(true);
      expect(Object.isFrozen(primitives.snapshot.sections)).toBe(true);
    });

    it('does not expose a mutable Date instance for publication time', () => {
      const version = createVersion();

      expect(typeof version.publishedAt).toBe('string');
      expect(version.publishedAt).toBe(PUBLISHED_AT);
    });
  });

  describe('historical rehydration', () => {
    it('rehydrates a valid historical QuizVersion', () => {
      const original = createVersion();
      const restored = QuizVersion.fromPrimitives(original.toPrimitives());

      expect(restored).toBeInstanceOf(QuizVersion);
      expect(restored.toPrimitives()).toEqual(original.toPrimitives());
    });

    it('preserves historical QuizVersion identity', () => {
      const original = createVersion();
      const restored = QuizVersion.fromPrimitives(original.toPrimitives());

      expect(restored.reference.id.value).toBe(original.reference.id.value);
    });

    it('preserves historical version number', () => {
      const original = QuizVersion.create({
        reference: createReference('quiz-001', 'quiz-version-008', 8),
        snapshot: createSnapshot(),
        publishedAt: PUBLISHED_AT,
      });

      const restored = QuizVersion.fromPrimitives(original.toPrimitives());

      expect(restored.reference.versionNumber.value).toBe(8);
    });

    it('preserves historical publication timestamp', () => {
      const original = createVersion();
      const restored = QuizVersion.fromPrimitives(original.toPrimitives());

      expect(restored.publishedAt).toBe(PUBLISHED_AT);
    });

    it('preserves historical QuestionVersion provenance', () => {
      const original = createVersion();
      const restored = QuizVersion.fromPrimitives(original.toPrimitives());

      expect(
        restored.snapshot.sections[0]?.items[0]?.questionReference,
      ).toEqual(original.snapshot.sections[0]?.items[0]?.questionReference);
    });

    it('rejects a historical reference and snapshot Quiz mismatch', () => {
      const primitives = createVersion().toPrimitives();

      const invalid = {
        ...primitives,
        reference: {
          ...primitives.reference,
          quizId: 'another-quiz',
        },
      };

      expect(() => QuizVersion.fromPrimitives(invalid)).toThrow(
        'QuizVersion reference quizId must match the QuizSnapshot quizId.',
      );
    });

    it('rejects malformed historical reference data', () => {
      const primitives = createVersion().toPrimitives();

      const invalid = {
        ...primitives,
        reference: {
          ...primitives.reference,
          versionNumber: 0,
        },
      };

      expect(() => QuizVersion.fromPrimitives(invalid)).toThrow(TypeError);
    });

    it('rejects malformed historical snapshot data', () => {
      const primitives = createVersion().toPrimitives();

      const invalid = {
        ...primitives,
        snapshot: {
          ...primitives.snapshot,
          sections: [],
        },
      };

      expect(() => QuizVersion.fromPrimitives(invalid)).toThrow(TypeError);
    });

    it('rejects malformed historical publication timestamp', () => {
      const primitives = createVersion().toPrimitives();

      const invalid = {
        ...primitives,
        publishedAt: 'invalid',
      };

      expect(() => QuizVersion.fromPrimitives(invalid)).toThrow(TypeError);
    });

    it('rejects unexpected historical root properties', () => {
      const primitives = createVersion().toPrimitives();

      const invalid = {
        ...primitives,
        answerKey: { correct: 'option-001' },
      };

      expect(() => QuizVersion.fromPrimitives(invalid)).toThrow(TypeError);
    });

    it('does not silently repair invalid historical QuestionVersion provenance', () => {
      const primitives = createVersion().toPrimitives();
      const firstSection = primitives.snapshot.sections[0];

      if (firstSection === undefined) {
        throw new Error('Expected historical snapshot section.');
      }

      const firstItem = firstSection.items[0];

      if (firstItem === undefined) {
        throw new Error('Expected historical snapshot item.');
      }

      const invalid = {
        ...primitives,
        snapshot: {
          ...primitives.snapshot,
          sections: [
            {
              ...firstSection,
              items: [
                {
                  ...firstItem,
                  questionReference: {
                    ...firstItem.questionReference,
                    versionNumber: 0,
                  },
                },
              ],
            },
          ],
        },
      };

      expect(() => QuizVersion.fromPrimitives(invalid)).toThrow(TypeError);
    });

    it('validates historical primitives without throwing', () => {
      const valid = createVersion().toPrimitives();

      expect(QuizVersion.isValidPrimitives(valid)).toBe(true);
      expect(QuizVersion.isValidPrimitives(null)).toBe(false);
      expect(QuizVersion.isValidPrimitives({})).toBe(false);
    });
  });

  describe('identity equality', () => {
    it('considers two instances with the same exact reference equal', () => {
      const first = createVersion();
      const second = QuizVersion.fromPrimitives(first.toPrimitives());

      expect(first.equals(second)).toBe(true);
    });

    it('considers different QuizVersion identities unequal', () => {
      const first = createVersion();

      const second = QuizVersion.create({
        reference: createReference('quiz-001', 'quiz-version-002', 2),
        snapshot: createSnapshot(),
        publishedAt: PUBLISHED_AT,
      });

      expect(first.equals(second)).toBe(false);
    });

    it('does not consider a non-QuizVersion object equal', () => {
      const version = createVersion();

      expect(version.equals({} as QuizVersion)).toBe(false);
    });
  });
});
