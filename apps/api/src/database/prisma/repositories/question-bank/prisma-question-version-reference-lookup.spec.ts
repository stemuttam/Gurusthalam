import { describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '@gurusthalam/database';

import { PrismaQuestionVersionReferenceLookup } from './prisma-question-version-reference-lookup.js';

function createPrismaMock(
  result: {
    readonly id: string;
    readonly questionId: string;
    readonly versionNumber: number | bigint;
  } | null = {
    id: 'version-1',
    questionId: 'question-1',
    versionNumber: 1,
  },
) {
  const findFirst = vi.fn().mockResolvedValue(result);

  const prisma = {
    questionVersion: {
      findFirst,
    },
  } as unknown as PrismaClient;

  return {
    prisma,
    findFirst,
  };
}

describe('PrismaQuestionVersionReferenceLookup', () => {
  it('returns a minimal identity for an exact completed tenant-scoped version', async () => {
    const { prisma, findFirst } = createPrismaMock();

    const repository = new PrismaQuestionVersionReferenceLookup(prisma);

    const result = await repository.findExact(
      'tenant-1',
      'question-1',
      'version-1',
    );

    expect(result).toEqual({
      id: 'version-1',
      questionId: 'question-1',
      versionNumber: 1,
    });

    expect(Object.isFrozen(result)).toBe(true);

    expect(findFirst).toHaveBeenCalledOnce();

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: 'version-1',
        questionId: 'question-1',
        completedAt: {
          not: null,
        },
        question: {
          is: {
            tenantId: 'tenant-1',
            createdByPrincipalId: {
              not: null,
            },
          },
        },
      },
      select: {
        id: true,
        questionId: true,
        versionNumber: true,
      },
    });
  });

  it('returns null when the exact version does not exist', async () => {
    const { prisma } = createPrismaMock(null);

    const repository = new PrismaQuestionVersionReferenceLookup(prisma);

    const result = await repository.findExact(
      'tenant-1',
      'question-1',
      'missing-version',
    );

    expect(result).toBeNull();
  });

  it('returns null when the tenant-scoped query finds no matching version', async () => {
    const { prisma, findFirst } = createPrismaMock(null);

    const repository = new PrismaQuestionVersionReferenceLookup(prisma);

    const result = await repository.findExact(
      'tenant-2',
      'question-1',
      'version-1',
    );

    expect(result).toBeNull();

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          question: {
            is: expect.objectContaining({
              tenantId: 'tenant-2',
            }),
          },
        }),
      }),
    );
  });

  it('returns null when the version is incomplete', async () => {
    const { prisma, findFirst } = createPrismaMock(null);

    const repository = new PrismaQuestionVersionReferenceLookup(prisma);

    const result = await repository.findExact(
      'tenant-1',
      'question-1',
      'incomplete-version',
    );

    expect(result).toBeNull();

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          completedAt: {
            not: null,
          },
        }),
      }),
    );
  });

  it('converts a valid persisted bigint version number to a number', async () => {
    const { prisma } = createPrismaMock({
      id: 'version-1',
      questionId: 'question-1',
      versionNumber: 3n,
    });

    const repository = new PrismaQuestionVersionReferenceLookup(prisma);

    const result = await repository.findExact(
      'tenant-1',
      'question-1',
      'version-1',
    );

    expect(result).toEqual({
      id: 'version-1',
      questionId: 'question-1',
      versionNumber: 3,
    });
  });

  it.each([
    0,
    -1,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
    0n,
    -1n,
    BigInt(Number.MAX_SAFE_INTEGER) + 1n,
  ])(
    'rejects an invalid persisted version number: %s',
    async (versionNumber) => {
      const { prisma } = createPrismaMock({
        id: 'version-1',
        questionId: 'question-1',
        versionNumber,
      });

      const repository = new PrismaQuestionVersionReferenceLookup(prisma);

      await expect(
        repository.findExact('tenant-1', 'question-1', 'version-1'),
      ).rejects.toThrow(
        'Persisted QuestionVersion number is not a positive safe integer.',
      );
    },
  );

  it('selects only identity fields and excludes protected Question data', async () => {
    const { prisma, findFirst } = createPrismaMock();

    const repository = new PrismaQuestionVersionReferenceLookup(prisma);

    await repository.findExact('tenant-1', 'question-1', 'version-1');

    const query = findFirst.mock.calls[0]?.[0];

    expect(query).toBeDefined();

    if (!query) {
      throw new Error('Expected Prisma findFirst query arguments.');
    }

    expect(query).toHaveProperty('select');

    expect(query.select).toEqual({
      id: true,
      questionId: true,
      versionNumber: true,
    });

    expect(query.select).not.toHaveProperty('content');
    expect(query.select).not.toHaveProperty('answerKey');
    expect(query.select).not.toHaveProperty('question');
  });

  it('propagates Prisma failures through the repository error boundary', async () => {
    const prismaError = new Error('Database unavailable');

    const { prisma, findFirst } = createPrismaMock();

    findFirst.mockRejectedValueOnce(prismaError);

    const repository = new PrismaQuestionVersionReferenceLookup(prisma);

    await expect(
      repository.findExact('tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow();
  });
});
