import { describe, expect, it, vi } from 'vitest';

import type { Quiz } from '../domain/entities/quiz.js';
import { QuizStatus } from '../domain/enums/quiz-status.js';

import type {
  QuestionVersionVerificationResult,
  QuestionVersionVerifier,
} from './question-version-verification.contract.js';

import { QuizPublicationReadinessApplicationService } from './quiz-publication-readiness.application.service.js';

function createQuiz(input?: {
  readonly sections?: readonly {
    readonly id: string;
    readonly items: readonly {
      readonly id: string;
      readonly reference: {
        readonly id: string;
        readonly questionId: string;
        readonly versionNumber: number;
      };
    }[];
  }[];
  readonly status?: string;
}): Quiz {
  return {
    status: input?.status ?? QuizStatus.DRAFT,
    sections: (
      input?.sections ?? [
        {
          id: 'section-1',
          items: [
            {
              id: 'item-1',
              reference: {
                id: 'version-1',
                questionId: 'question-1',
                versionNumber: 1,
              },
            },
          ],
        },
      ]
    ).map((section) => ({
      id: { value: section.id },
      items: section.items.map((item) => ({
        id: { value: item.id },
        questionReference: {
          toPrimitives: () => item.reference,
          ...item.reference,
        },
      })),
    })),
  } as unknown as Quiz;
}

const validResult: QuestionVersionVerificationResult = {
  valid: true,
  reference: {
    id: 'version-1',
    questionId: 'question-1',
    versionNumber: 1,
  },
};

describe('QuizPublicationReadinessApplicationService', () => {
  it('returns ready when local and external checks succeed', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => [validResult]),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    const result = await service.evaluate(createQuiz(), 'tenant-1');

    expect(result.ready).toBe(true);
    expect(result.local.ready).toBe(true);
    expect(result.externalIssues).toHaveLength(0);

    expect(verifier.verify).toHaveBeenCalledWith('tenant-1', [
      {
        id: 'version-1',
        questionId: 'question-1',
        versionNumber: 1,
      },
    ]);
  });

  it('does not call Question Bank when local readiness fails', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => [validResult]),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    const result = await service.evaluate(
      createQuiz({ sections: [] }),
      'tenant-1',
    );

    expect(result.ready).toBe(false);
    expect(verifier.verify).not.toHaveBeenCalled();
  });

  it('fails readiness when an exact version is not found', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => [
        {
          valid: false as const,
          reference: validResult.reference,
          reason: 'NOT_FOUND' as const,
        },
      ]),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    const result = await service.evaluate(createQuiz(), 'tenant-1');

    expect(result.ready).toBe(false);
    expect(result.externalIssues[0]?.code).toBe('QUESTION_VERSION_NOT_FOUND');
  });

  it('fails readiness when the Question identity does not match', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => [
        {
          valid: false as const,
          reference: validResult.reference,
          reason: 'IDENTITY_MISMATCH' as const,
        },
      ]),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    const result = await service.evaluate(createQuiz(), 'tenant-1');

    expect(result.ready).toBe(false);
    expect(result.externalIssues[0]?.code).toBe(
      'QUESTION_VERSION_IDENTITY_MISMATCH',
    );
  });

  it('fails readiness when the version number does not match', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => [
        {
          valid: false as const,
          reference: validResult.reference,
          reason: 'VERSION_MISMATCH' as const,
        },
      ]),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    const result = await service.evaluate(createQuiz(), 'tenant-1');

    expect(result.ready).toBe(false);
    expect(result.externalIssues[0]?.code).toBe(
      'QUESTION_VERSION_NUMBER_MISMATCH',
    );
  });

  it('fails closed when Question Bank verification throws', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => {
        throw new Error('database unavailable');
      }),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    const result = await service.evaluate(createQuiz(), 'tenant-1');

    expect(result.ready).toBe(false);
    expect(result.externalIssues).toHaveLength(1);
    expect(result.externalIssues[0]?.code).toBe(
      'QUESTION_VERSION_VERIFICATION_FAILED',
    );
  });

  it('fails when the verifier omits a requested reference', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => []),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    const result = await service.evaluate(createQuiz(), 'tenant-1');

    expect(result.ready).toBe(false);
    expect(result.externalIssues[0]?.code).toBe('QUESTION_VERSION_NOT_FOUND');
  });

  it('rejects unexpected QuestionVersion verification results', async () => {
    const unexpectedResult: QuestionVersionVerificationResult = {
      valid: true,
      reference: {
        id: 'version-unrequested',
        questionId: 'question-unrequested',
        versionNumber: 1,
      },
    };

    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => [validResult, unexpectedResult]),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    await expect(service.evaluate(createQuiz(), 'tenant-1')).rejects.toThrow(
      'Question Bank returned an unexpected QuestionVersion result.',
    );
  });

  it('rejects duplicate QuestionVersion verification results', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => [validResult, validResult]),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    await expect(service.evaluate(createQuiz(), 'tenant-1')).rejects.toThrow(
      'Question Bank returned duplicate verification results.',
    );
  });

  it('rejects an invalid trusted tenant identifier', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => [validResult]),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    await expect(service.evaluate(createQuiz(), ' ')).rejects.toThrow(
      'A trusted canonical tenant identifier is required.',
    );

    expect(verifier.verify).not.toHaveBeenCalled();
  });

  it('does not expose Question Bank answer-key data in its result', async () => {
    const verifier: QuestionVersionVerifier = {
      verify: vi.fn(async () => [validResult]),
    };

    const service = new QuizPublicationReadinessApplicationService(verifier);

    const result = await service.evaluate(createQuiz(), 'tenant-1');

    expect(JSON.stringify(result)).not.toContain('answerKey');
    expect(JSON.stringify(result)).not.toContain('correctOptionId');
    expect(JSON.stringify(result)).not.toContain('acceptedAnswers');
  });
});
