export interface QuizQuestionVersionReferenceInput {
  readonly id: string;
  readonly questionId: string;
  readonly versionNumber: number;
}

export type QuestionVersionVerificationFailureReason =
  'NOT_FOUND' | 'IDENTITY_MISMATCH' | 'VERSION_MISMATCH';

export type QuestionVersionVerificationResult =
  | {
      readonly valid: true;
      readonly reference: QuizQuestionVersionReferenceInput;
    }
  | {
      readonly valid: false;
      readonly reference: QuizQuestionVersionReferenceInput;
      readonly reason: QuestionVersionVerificationFailureReason;
    };

export interface QuestionVersionVerifier {
  verify(
    tenantId: string,
    references: readonly QuizQuestionVersionReferenceInput[],
  ): Promise<readonly QuestionVersionVerificationResult[]>;
}
