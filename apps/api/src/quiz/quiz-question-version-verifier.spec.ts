import { describe, expect, it, vi } from 'vitest';

import type { QuestionVersionReferenceLookup } from '@gurusthalam/question-bank';

import { QuizQuestionVersionVerifier } from './quiz-question-version-verifier.js';

describe('QuizQuestionVersionVerifier', () => {
  it('returns a minimal verified identity result', async () => {
    const lookup: QuestionVersionReferenceLookup = {
      findExact: vi.fn(async () => ({
        id: 'version-1',
        questionId: 'question-1',
        versionNumber: 2,
      })),
    };

    const verifier = new QuizQuestionVersionVerifier(lookup);

    const result = await verifier.verify('tenant-1', [
      {
        id: 'version-1',
        questionId: 'question-1',
        versionNumber: 2,
      },
    ]);

    expect(result).toEqual([
      {
        valid: true,
        reference: {
          id: 'version-1',
          questionId: 'question-1',
          versionNumber: 2,
        },
      },
    ]);

    expect(lookup.findExact).toHaveBeenCalledWith(
      'tenant-1',
      'question-1',
      'version-1',
    );
  });

  it('returns NOT_FOUND for an absent or cross-tenant version', async () => {
    const lookup: QuestionVersionReferenceLookup = {
      findExact: vi.fn(async () => null),
    };

    const verifier = new QuizQuestionVersionVerifier(lookup);

    const result = await verifier.verify('tenant-1', [
      {
        id: 'version-1',
        questionId: 'question-1',
        versionNumber: 1,
      },
    ]);

    expect(result[0]).toMatchObject({
      valid: false,
      reason: 'NOT_FOUND',
    });
  });

  it('returns VERSION_MISMATCH for a different persisted version number', async () => {
    const lookup: QuestionVersionReferenceLookup = {
      findExact: vi.fn(async () => ({
        id: 'version-1',
        questionId: 'question-1',
        versionNumber: 3,
      })),
    };

    const verifier = new QuizQuestionVersionVerifier(lookup);

    const result = await verifier.verify('tenant-1', [
      {
        id: 'version-1',
        questionId: 'question-1',
        versionNumber: 2,
      },
    ]);

    expect(result[0]).toMatchObject({
      valid: false,
      reason: 'VERSION_MISMATCH',
    });
  });

  it('rejects an invalid tenant identifier', async () => {
    const lookup: QuestionVersionReferenceLookup = {
      findExact: vi.fn(async () => null),
    };

    const verifier = new QuizQuestionVersionVerifier(lookup);

    await expect(
      verifier.verify(' ', [
        {
          id: 'version-1',
          questionId: 'question-1',
          versionNumber: 1,
        },
      ]),
    ).rejects.toThrow('A trusted tenant identifier is required.');
  });

  it('does not return Question content or answer-key material', async () => {
    const lookup: QuestionVersionReferenceLookup = {
      findExact: vi.fn(async () => ({
        id: 'version-1',
        questionId: 'question-1',
        versionNumber: 1,
      })),
    };

    const verifier = new QuizQuestionVersionVerifier(lookup);

    const result = await verifier.verify('tenant-1', [
      {
        id: 'version-1',
        questionId: 'question-1',
        versionNumber: 1,
      },
    ]);

    expect(JSON.stringify(result)).not.toContain('answerKey');
    expect(JSON.stringify(result)).not.toContain('correctOptionId');
    expect(JSON.stringify(result)).not.toContain('content');
  });
});
