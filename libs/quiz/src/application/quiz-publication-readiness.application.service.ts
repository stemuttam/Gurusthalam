import type { Quiz } from '../domain/entities/quiz.js';

import {
  evaluateQuizPublicationReadiness,
  type QuizPublicationReadinessResult,
} from '../domain/publication-readiness/quiz-publication-readiness.js';

import type {
  QuizQuestionVersionReferenceInput,
  QuestionVersionVerificationResult,
  QuestionVersionVerifier,
} from './question-version-verification.contract.js';

export type QuizPublicationExternalIssueCode =
  | 'QUESTION_VERSION_NOT_FOUND'
  | 'QUESTION_VERSION_IDENTITY_MISMATCH'
  | 'QUESTION_VERSION_NUMBER_MISMATCH'
  | 'QUESTION_VERSION_VERIFICATION_FAILED';

export interface QuizPublicationExternalIssue {
  readonly code: QuizPublicationExternalIssueCode;
  readonly sectionId: string;
  readonly itemId: string;
  readonly questionVersionId: string;
  readonly message: string;
}

export interface QuizPublicationReadinessApplicationResult {
  readonly ready: boolean;
  readonly local: QuizPublicationReadinessResult;
  readonly externalIssues: readonly QuizPublicationExternalIssue[];
}

interface RequestedReference {
  readonly sectionId: string;
  readonly itemId: string;
  readonly reference: QuizQuestionVersionReferenceInput;
}

export class QuizPublicationReadinessApplicationService {
  constructor(
    private readonly questionVersionVerifier: QuestionVersionVerifier,
  ) {}

  async evaluate(
    quiz: Quiz,
    trustedTenantId: string,
  ): Promise<QuizPublicationReadinessApplicationResult> {
    if (
      typeof trustedTenantId !== 'string' ||
      trustedTenantId.length === 0 ||
      trustedTenantId.trim() !== trustedTenantId
    ) {
      throw new TypeError('A trusted canonical tenant identifier is required.');
    }

    const local = evaluateQuizPublicationReadiness(quiz);

    if (!local.ready) {
      return Object.freeze({
        ready: false,
        local,
        externalIssues: Object.freeze([]),
      });
    }

    const requestedReferences: RequestedReference[] = [];

    for (const section of quiz.sections) {
      for (const item of section.items) {
        requestedReferences.push({
          sectionId: section.id.value,
          itemId: item.id.value,
          reference: item.questionReference.toPrimitives(),
        });
      }
    }

    const references = requestedReferences.map(({ reference }) => reference);

    let verificationResults: readonly QuestionVersionVerificationResult[];

    try {
      verificationResults = await this.questionVersionVerifier.verify(
        trustedTenantId,
        references,
      );
    } catch {
      return Object.freeze({
        ready: false,
        local,
        externalIssues: Object.freeze(
          requestedReferences.map(({ sectionId, itemId, reference }) =>
            Object.freeze({
              code: 'QUESTION_VERSION_VERIFICATION_FAILED' as const,
              sectionId,
              itemId,
              questionVersionId: reference.id,
              message: 'Question Bank verification could not be completed.',
            }),
          ),
        ),
      });
    }

    if (!Array.isArray(verificationResults)) {
      throw new TypeError(
        'Question Bank returned an invalid verification result collection.',
      );
    }

    const requestedVersionIds = new Set(
      requestedReferences.map(({ reference }) => reference.id),
    );

    const resultByVersionId = new Map<
      string,
      QuestionVersionVerificationResult
    >();

    for (const result of verificationResults) {
      if (
        result === null ||
        typeof result !== 'object' ||
        result.reference === null ||
        typeof result.reference !== 'object' ||
        typeof result.reference.id !== 'string' ||
        result.reference.id.length === 0
      ) {
        throw new TypeError(
          'Question Bank returned an invalid verification result.',
        );
      }

      const versionId = result.reference.id;

      if (!requestedVersionIds.has(versionId)) {
        throw new TypeError(
          'Question Bank returned an unexpected QuestionVersion result.',
        );
      }

      if (resultByVersionId.has(versionId)) {
        throw new TypeError(
          'Question Bank returned duplicate verification results.',
        );
      }

      resultByVersionId.set(versionId, result);
    }

    const externalIssues: QuizPublicationExternalIssue[] = [];

    for (const requested of requestedReferences) {
      const result = resultByVersionId.get(requested.reference.id);

      if (!result) {
        externalIssues.push(
          Object.freeze({
            code: 'QUESTION_VERSION_NOT_FOUND',
            sectionId: requested.sectionId,
            itemId: requested.itemId,
            questionVersionId: requested.reference.id,
            message: 'The referenced QuestionVersion could not be verified.',
          }),
        );

        continue;
      }

      if (result.reference.questionId !== requested.reference.questionId) {
        externalIssues.push(
          Object.freeze({
            code: 'QUESTION_VERSION_IDENTITY_MISMATCH',
            sectionId: requested.sectionId,
            itemId: requested.itemId,
            questionVersionId: requested.reference.id,
            message:
              'The QuestionVersion does not belong to the referenced Question.',
          }),
        );

        continue;
      }

      if (
        result.reference.versionNumber !== requested.reference.versionNumber
      ) {
        externalIssues.push(
          Object.freeze({
            code: 'QUESTION_VERSION_NUMBER_MISMATCH',
            sectionId: requested.sectionId,
            itemId: requested.itemId,
            questionVersionId: requested.reference.id,
            message:
              'The QuestionVersion number does not match the pinned version.',
          }),
        );

        continue;
      }

      if (!result.valid) {
        const issueCode: QuizPublicationExternalIssueCode =
          result.reason === 'NOT_FOUND'
            ? 'QUESTION_VERSION_NOT_FOUND'
            : result.reason === 'IDENTITY_MISMATCH'
              ? 'QUESTION_VERSION_IDENTITY_MISMATCH'
              : 'QUESTION_VERSION_NUMBER_MISMATCH';

        externalIssues.push(
          Object.freeze({
            code: issueCode,
            sectionId: requested.sectionId,
            itemId: requested.itemId,
            questionVersionId: requested.reference.id,
            message: 'The referenced QuestionVersion failed verification.',
          }),
        );
      }
    }

    const frozenIssues = Object.freeze(externalIssues);

    return Object.freeze({
      ready: local.ready && frozenIssues.length === 0,
      local,
      externalIssues: frozenIssues,
    });
  }
}
