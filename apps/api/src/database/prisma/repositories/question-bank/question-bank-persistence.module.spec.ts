import { describe, expect, it } from 'vitest';

import { Test } from '@nestjs/testing';

import type {
  QuestionLifecycleRepository,
  QuestionVersionLearnerContentLookup,
  QuestionVersionReferenceLookup,
  QuestionVersionRepository,
} from '@gurusthalam/question-bank';

import { PrismaService } from '../../prisma.service.js';

import {
  QUESTION_LIFECYCLE_REPOSITORY,
  QUESTION_VERSION_LEARNER_CONTENT_LOOKUP,
  QUESTION_VERSION_REFERENCE_LOOKUP,
  QUESTION_VERSION_REPOSITORY,
  PrismaQuestionLifecycleRepository,
  PrismaQuestionVersionLearnerContentLookup,
  PrismaQuestionVersionReferenceLookup,
  PrismaQuestionVersionRepository,
  QuestionBankPersistenceModule,
} from './index.js';

describe('QuestionBankPersistenceModule', () => {
  const createTestingModule = async () => {
    const prisma = {} as PrismaService;

    const moduleRef = await Test.createTestingModule({
      imports: [QuestionBankPersistenceModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    return { moduleRef, prisma };
  };

  it('resolves the QuestionVersion repository using its exported token', async () => {
    const { moduleRef } = await createTestingModule();

    try {
      const repository = moduleRef.get<QuestionVersionRepository>(
        QUESTION_VERSION_REPOSITORY,
      );

      expect(repository).toBeInstanceOf(PrismaQuestionVersionRepository);
    } finally {
      await moduleRef.close();
    }
  });

  it('resolves the Question lifecycle repository using its exported token', async () => {
    const { moduleRef } = await createTestingModule();

    try {
      const repository = moduleRef.get<QuestionLifecycleRepository>(
        QUESTION_LIFECYCLE_REPOSITORY,
      );

      expect(repository).toBeInstanceOf(PrismaQuestionLifecycleRepository);
    } finally {
      await moduleRef.close();
    }
  });

  it('resolves the QuestionVersion reference lookup using its exported token', async () => {
    const { moduleRef } = await createTestingModule();

    try {
      const repository = moduleRef.get<QuestionVersionReferenceLookup>(
        QUESTION_VERSION_REFERENCE_LOOKUP,
      );

      expect(repository).toBeInstanceOf(PrismaQuestionVersionReferenceLookup);
    } finally {
      await moduleRef.close();
    }
  });

  it('resolves the learner-safe QuestionVersion lookup using its exported token', async () => {
    const { moduleRef } = await createTestingModule();

    try {
      const lookup = moduleRef.get<QuestionVersionLearnerContentLookup>(
        QUESTION_VERSION_LEARNER_CONTENT_LOOKUP,
      );

      expect(lookup).toBeInstanceOf(PrismaQuestionVersionLearnerContentLookup);
    } finally {
      await moduleRef.close();
    }
  });

  it('resolves the QuestionVersion repository as a singleton', async () => {
    const { moduleRef } = await createTestingModule();

    try {
      const first = moduleRef.get<QuestionVersionRepository>(
        QUESTION_VERSION_REPOSITORY,
      );

      const second = moduleRef.get<QuestionVersionRepository>(
        QUESTION_VERSION_REPOSITORY,
      );

      expect(first).toBe(second);
    } finally {
      await moduleRef.close();
    }
  });

  it('resolves the QuestionVersion reference lookup as a singleton', async () => {
    const { moduleRef } = await createTestingModule();

    try {
      const first = moduleRef.get<QuestionVersionReferenceLookup>(
        QUESTION_VERSION_REFERENCE_LOOKUP,
      );

      const second = moduleRef.get<QuestionVersionReferenceLookup>(
        QUESTION_VERSION_REFERENCE_LOOKUP,
      );

      expect(first).toBe(second);
    } finally {
      await moduleRef.close();
    }
  });

  it('resolves the learner-safe QuestionVersion lookup as a singleton', async () => {
    const { moduleRef } = await createTestingModule();

    try {
      const first = moduleRef.get<QuestionVersionLearnerContentLookup>(
        QUESTION_VERSION_LEARNER_CONTENT_LOOKUP,
      );

      const second = moduleRef.get<QuestionVersionLearnerContentLookup>(
        QUESTION_VERSION_LEARNER_CONTENT_LOOKUP,
      );

      expect(first).toBe(second);
    } finally {
      await moduleRef.close();
    }
  });

  it('uses the PrismaService provider registered by DatabaseModule', async () => {
    const { moduleRef, prisma } = await createTestingModule();

    try {
      const injectedPrisma = moduleRef.get(PrismaService);

      expect(injectedPrisma).toBe(prisma);

      const repository = moduleRef.get<QuestionVersionRepository>(
        QUESTION_VERSION_REPOSITORY,
      );

      const referenceLookup = moduleRef.get<QuestionVersionReferenceLookup>(
        QUESTION_VERSION_REFERENCE_LOOKUP,
      );

      const learnerContentLookup =
        moduleRef.get<QuestionVersionLearnerContentLookup>(
          QUESTION_VERSION_LEARNER_CONTENT_LOOKUP,
        );

      expect(repository).toBeInstanceOf(PrismaQuestionVersionRepository);
      expect(referenceLookup).toBeInstanceOf(
        PrismaQuestionVersionReferenceLookup,
      );
      expect(learnerContentLookup).toBeInstanceOf(
        PrismaQuestionVersionLearnerContentLookup,
      );
    } finally {
      await moduleRef.close();
    }
  });
});
