import type { QuestionVersionReferenceLookup } from '@gurusthalam/question-bank';

import type {
  QuizQuestionVersionReferenceInput,
  QuestionVersionVerificationResult,
  QuestionVersionVerifier,
} from '@gurusthalam/quiz';

export class QuizQuestionVersionVerifier implements QuestionVersionVerifier {
  constructor(
    private readonly referenceLookup: QuestionVersionReferenceLookup,
  ) {}

  async verify(
    tenantId: string,
    references: readonly QuizQuestionVersionReferenceInput[],
  ): Promise<readonly QuestionVersionVerificationResult[]> {
    if (
      typeof tenantId !== 'string' ||
      tenantId.length === 0 ||
      tenantId.trim() !== tenantId
    ) {
      throw new TypeError('A trusted tenant identifier is required.');
    }

    if (!Array.isArray(references)) {
      throw new TypeError('QuestionVersion references must be an array.');
    }

    const results = await Promise.all(
      references.map(async (reference) => {
        if (
          reference === null ||
          typeof reference !== 'object' ||
          typeof reference.id !== 'string' ||
          reference.id.length === 0 ||
          typeof reference.questionId !== 'string' ||
          reference.questionId.length === 0 ||
          !Number.isSafeInteger(reference.versionNumber) ||
          reference.versionNumber <= 0
        ) {
          throw new TypeError(
            'An invalid QuestionVersion reference was supplied.',
          );
        }

        const found = await this.referenceLookup.findExact(
          tenantId,
          reference.questionId,
          reference.id,
        );

        if (found === null) {
          return Object.freeze({
            valid: false as const,
            reference: Object.freeze({ ...reference }),
            reason: 'NOT_FOUND' as const,
          });
        }

        if (
          found.id !== reference.id ||
          found.questionId !== reference.questionId
        ) {
          return Object.freeze({
            valid: false as const,
            reference: Object.freeze({ ...reference }),
            reason: 'IDENTITY_MISMATCH' as const,
          });
        }

        if (found.versionNumber !== reference.versionNumber) {
          return Object.freeze({
            valid: false as const,
            reference: Object.freeze({ ...reference }),
            reason: 'VERSION_MISMATCH' as const,
          });
        }

        return Object.freeze({
          valid: true as const,
          reference: Object.freeze({
            id: found.id,
            questionId: found.questionId,
            versionNumber: found.versionNumber,
          }),
        });
      }),
    );

    return Object.freeze(results);
  }
}
