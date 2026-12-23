import { Module } from '@nestjs/common';

import {
  QuizPublicationReadinessApplicationService,
  type QuestionVersionVerifier,
} from '@gurusthalam/quiz';

import type { QuestionVersionReferenceLookup } from '@gurusthalam/question-bank';

import { QuestionBankPersistenceModule } from '../database/prisma/repositories/question-bank/question-bank-persistence.module.js';

import { QUESTION_VERSION_REFERENCE_LOOKUP } from '../database/prisma/repositories/question-bank/question-bank-repository.tokens.js';

import { QuizQuestionVersionVerifier } from './quiz-question-version-verifier.js';

@Module({
  imports: [QuestionBankPersistenceModule],
  providers: [
    {
      provide: QuizQuestionVersionVerifier,
      inject: [QUESTION_VERSION_REFERENCE_LOOKUP],
      useFactory: (
        lookup: QuestionVersionReferenceLookup,
      ): QuizQuestionVersionVerifier => new QuizQuestionVersionVerifier(lookup),
    },
    {
      provide: QuizPublicationReadinessApplicationService,
      inject: [QuizQuestionVersionVerifier],
      useFactory: (
        verifier: QuestionVersionVerifier,
      ): QuizPublicationReadinessApplicationService =>
        new QuizPublicationReadinessApplicationService(verifier),
    },
  ],
  exports: [QuizPublicationReadinessApplicationService],
})
export class QuizPublicationReadinessModule {}
