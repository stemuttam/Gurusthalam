import { describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '@gurusthalam/database';

import { PrismaQuestionVersionLearnerContentLookup } from './prisma-question-version-learner-content-lookup.js';

const CREATED_AT = new Date('2026-01-01T12:00:00.000Z');

function createBaseContent(
  questionType: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    id: 'content-1',
    questionVersionId: 'version-1',
    questionType,
    promptText: 'Sample prompt',
    numericUnit: null,
    matchingMode: null,
    options: [],
    matchingLeftItems: [],
    matchingRightItems: [],
    orderingItems: [],
    fillBlankSegments: [],
    ...overrides,
  };
}

function createRecord(
  questionType: string,
  content: ReturnType<typeof createBaseContent>,
  overrides: Record<string, unknown> = {},
) {
  return {
    id: 'version-1',
    questionId: 'question-1',
    versionNumber: 2n,
    questionType,
    createdAt: new Date(CREATED_AT),
    content,
    ...overrides,
  };
}

function createPrismaMock(result: unknown = null) {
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

describe('PrismaQuestionVersionLearnerContentLookup', () => {
  it('returns an exact completed tenant-scoped learner-safe version', async () => {
    const record = createRecord(
      'SINGLE_CHOICE',
      createBaseContent('SINGLE_CHOICE', {
        options: [
          { id: 'option-a', text: 'Option A', position: 0 },
          { id: 'option-b', text: 'Option B', position: 1 },
        ],
      }),
    );

    const { prisma, findFirst } = createPrismaMock(record);

    const lookup = new PrismaQuestionVersionLearnerContentLookup(prisma);

    const result = await lookup.findExactLearnerContent(
      'tenant-1',
      'question-1',
      'version-1',
    );

    expect(result).not.toBeNull();

    expect(result).toMatchObject({
      id: 'version-1',
      questionId: 'question-1',
      versionNumber: 2,
      questionType: 'SINGLE_CHOICE',
      content: {
        questionType: 'SINGLE_CHOICE',
        prompt: {
          text: 'Sample prompt',
        },
        options: [
          { id: 'option-a', text: 'Option A' },
          { id: 'option-b', text: 'Option B' },
        ],
      },
    });

    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result?.content)).toBe(true);

    if (
      result?.content.questionType === 'SINGLE_CHOICE' ||
      result?.content.questionType === 'MULTIPLE_CHOICE'
    ) {
      expect(Object.isFrozen(result.content.options)).toBe(true);
    }

    expect(findFirst).toHaveBeenCalledOnce();
  });

  it('returns null when the exact version is not found', async () => {
    const { prisma } = createPrismaMock(null);

    const lookup = new PrismaQuestionVersionLearnerContentLookup(prisma);

    await expect(
      lookup.findExactLearnerContent(
        'tenant-1',
        'question-1',
        'missing-version',
      ),
    ).resolves.toBeNull();
  });

  it('filters by exact version, Question and trusted tenant', async () => {
    const { prisma, findFirst } = createPrismaMock(null);

    const lookup = new PrismaQuestionVersionLearnerContentLookup(prisma);

    await lookup.findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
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
      }),
    );
  });

  it('does not use a latest-version fallback', async () => {
    const { prisma, findFirst } = createPrismaMock(null);

    const lookup = new PrismaQuestionVersionLearnerContentLookup(prisma);

    await lookup.findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    const query = findFirst.mock.calls[0]?.[0];

    expect(query).toBeDefined();
    expect(query).toHaveProperty('where.id', 'version-1');
    expect(query).not.toHaveProperty('orderBy');
  });

  it('maps MULTIPLE_CHOICE content', async () => {
    const record = createRecord(
      'MULTIPLE_CHOICE',
      createBaseContent('MULTIPLE_CHOICE', {
        options: [
          { id: 'a', text: 'Alpha', position: 0 },
          { id: 'b', text: 'Beta', position: 1 },
        ],
      }),
    );

    const { prisma } = createPrismaMock(record);

    const result = await new PrismaQuestionVersionLearnerContentLookup(
      prisma,
    ).findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    expect(result?.content).toEqual({
      questionType: 'MULTIPLE_CHOICE',
      prompt: {
        text: 'Sample prompt',
      },
      options: [
        { id: 'a', text: 'Alpha' },
        { id: 'b', text: 'Beta' },
      ],
    });
  });

  it.each([
    ['TRUE_FALSE', 'TRUE_FALSE'],
    ['SHORT_ANSWER', 'SHORT_ANSWER'],
    ['LONG_ANSWER', 'LONG_ANSWER'],
  ])('maps %s prompt content', async (questionType, expectedType) => {
    const record = createRecord(questionType, createBaseContent(questionType));

    const { prisma } = createPrismaMock(record);

    const result = await new PrismaQuestionVersionLearnerContentLookup(
      prisma,
    ).findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    expect(result?.content).toEqual({
      questionType: expectedType,
      prompt: {
        text: 'Sample prompt',
      },
    });
  });

  it('maps NUMERIC content and nullable unit', async () => {
    const record = createRecord(
      'NUMERIC',
      createBaseContent('NUMERIC', {
        numericUnit: 'cm',
      }),
    );

    const { prisma } = createPrismaMock(record);

    const result = await new PrismaQuestionVersionLearnerContentLookup(
      prisma,
    ).findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    expect(result?.content).toEqual({
      questionType: 'NUMERIC',
      prompt: {
        text: 'Sample prompt',
      },
      unit: 'cm',
    });
  });

  it('maps MATCHING content with both ordered item collections', async () => {
    const record = createRecord(
      'MATCHING',
      createBaseContent('MATCHING', {
        matchingMode: 'ONE_TO_ONE',
        matchingLeftItems: [
          { id: 'left-1', text: 'Left 1', position: 0 },
          { id: 'left-2', text: 'Left 2', position: 1 },
        ],
        matchingRightItems: [
          { id: 'right-1', text: 'Right 1', position: 0 },
          { id: 'right-2', text: 'Right 2', position: 1 },
        ],
      }),
    );

    const { prisma } = createPrismaMock(record);

    const result = await new PrismaQuestionVersionLearnerContentLookup(
      prisma,
    ).findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    expect(result?.content).toEqual({
      questionType: 'MATCHING',
      matchingMode: 'ONE_TO_ONE',
      prompt: {
        text: 'Sample prompt',
      },
      leftItems: [
        { id: 'left-1', text: 'Left 1' },
        { id: 'left-2', text: 'Left 2' },
      ],
      rightItems: [
        { id: 'right-1', text: 'Right 1' },
        { id: 'right-2', text: 'Right 2' },
      ],
    });
  });

  it('maps ORDERING content', async () => {
    const record = createRecord(
      'ORDERING',
      createBaseContent('ORDERING', {
        orderingItems: [
          { id: 'first', text: 'First', position: 0 },
          { id: 'second', text: 'Second', position: 1 },
        ],
      }),
    );

    const { prisma } = createPrismaMock(record);

    const result = await new PrismaQuestionVersionLearnerContentLookup(
      prisma,
    ).findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    expect(result?.content).toEqual({
      questionType: 'ORDERING',
      prompt: {
        text: 'Sample prompt',
      },
      items: [
        { id: 'first', text: 'First' },
        { id: 'second', text: 'Second' },
      ],
    });
  });

  it('maps FILL_IN_THE_BLANK content without exposing blank answers', async () => {
    const record = createRecord(
      'FILL_IN_THE_BLANK',
      createBaseContent('FILL_IN_THE_BLANK', {
        promptText: null,
        fillBlankSegments: [
          {
            id: 'segment-1',
            kind: 'TEXT',
            text: 'The capital is ',
            blankId: null,
            position: 0,
          },
          {
            id: 'segment-2',
            kind: 'BLANK',
            text: null,
            blankId: 'capital',
            position: 1,
          },
          {
            id: 'segment-3',
            kind: 'TEXT',
            text: '.',
            blankId: null,
            position: 2,
          },
        ],
      }),
    );

    const { prisma } = createPrismaMock(record);

    const result = await new PrismaQuestionVersionLearnerContentLookup(
      prisma,
    ).findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    expect(result?.content).toEqual({
      questionType: 'FILL_IN_THE_BLANK',
      prompt: {
        segments: [
          {
            kind: 'TEXT',
            text: 'The capital is ',
          },
          {
            kind: 'BLANK',
            blankId: 'capital',
          },
          {
            kind: 'TEXT',
            text: '.',
          },
        ],
      },
    });
  });

  it('returns a defensive createdAt Date copy', async () => {
    const record = createRecord('TRUE_FALSE', createBaseContent('TRUE_FALSE'));

    const { prisma } = createPrismaMock(record);

    const result = await new PrismaQuestionVersionLearnerContentLookup(
      prisma,
    ).findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    if (result === null) {
      throw new Error('Expected learner content snapshot.');
    }

    const exposed = result.createdAt;
    exposed.setUTCFullYear(2040);

    expect(result.createdAt.toISOString()).toBe(CREATED_AT.toISOString());
  });

  it('rejects non-contiguous option positions', async () => {
    const record = createRecord(
      'SINGLE_CHOICE',
      createBaseContent('SINGLE_CHOICE', {
        options: [
          { id: 'a', text: 'A', position: 0 },
          { id: 'b', text: 'B', position: 2 },
        ],
      }),
    );

    const { prisma } = createPrismaMock(record);

    await expect(
      new PrismaQuestionVersionLearnerContentLookup(
        prisma,
      ).findExactLearnerContent('tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow(/contiguous and zero-based/);
  });

  it('rejects duplicate child positions', async () => {
    const record = createRecord(
      'ORDERING',
      createBaseContent('ORDERING', {
        orderingItems: [
          { id: 'a', text: 'A', position: 0 },
          { id: 'b', text: 'B', position: 0 },
        ],
      }),
    );

    const { prisma } = createPrismaMock(record);

    await expect(
      new PrismaQuestionVersionLearnerContentLookup(
        prisma,
      ).findExactLearnerContent('tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow(/duplicate position/);
  });

  it('rejects content belonging to another version', async () => {
    const record = createRecord('TRUE_FALSE', {
      ...createBaseContent('TRUE_FALSE'),
      questionVersionId: 'another-version',
    });

    const { prisma } = createPrismaMock(record);

    await expect(
      new PrismaQuestionVersionLearnerContentLookup(
        prisma,
      ).findExactLearnerContent('tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow(/belongs to another QuestionVersion/);
  });

  it('rejects a content discriminator mismatch', async () => {
    const record = createRecord(
      'TRUE_FALSE',
      createBaseContent('SHORT_ANSWER'),
    );

    const { prisma } = createPrismaMock(record);

    await expect(
      new PrismaQuestionVersionLearnerContentLookup(
        prisma,
      ).findExactLearnerContent('tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow(/discriminator does not match/);
  });

  it('rejects a missing content relation', async () => {
    const record = createRecord('TRUE_FALSE', null as never);

    const { prisma } = createPrismaMock({
      ...record,
      content: null,
    });

    await expect(
      new PrismaQuestionVersionLearnerContentLookup(
        prisma,
      ).findExactLearnerContent('tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow(/must contain learner-facing content/);
  });

  it('rejects invalid version numbers', async () => {
    const record = createRecord('TRUE_FALSE', createBaseContent('TRUE_FALSE'), {
      versionNumber: BigInt(Number.MAX_SAFE_INTEGER) + 1n,
    });

    const { prisma } = createPrismaMock(record);

    await expect(
      new PrismaQuestionVersionLearnerContentLookup(
        prisma,
      ).findExactLearnerContent('tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow(/safe-integer range/);
  });

  it('rejects an invalid persisted creation timestamp', async () => {
    const record = createRecord('TRUE_FALSE', createBaseContent('TRUE_FALSE'), {
      createdAt: new Date(Number.NaN),
    });

    const { prisma } = createPrismaMock(record);

    await expect(
      new PrismaQuestionVersionLearnerContentLookup(
        prisma,
      ).findExactLearnerContent('tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow(/createdAt must be a valid Date/);
  });

  it('rejects non-canonical lookup identifiers before querying Prisma', async () => {
    const { prisma, findFirst } = createPrismaMock(null);

    const lookup = new PrismaQuestionVersionLearnerContentLookup(prisma);

    await expect(
      lookup.findExactLearnerContent(' tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow(/tenantId must be a non-empty canonical string/);

    expect(findFirst).not.toHaveBeenCalled();
  });

  it('does not select answer keys or protected answer-key child relations', async () => {
    const { prisma, findFirst } = createPrismaMock(null);

    const lookup = new PrismaQuestionVersionLearnerContentLookup(prisma);

    await lookup.findExactLearnerContent('tenant-1', 'question-1', 'version-1');

    const query = findFirst.mock.calls[0]?.[0];

    expect(query).toBeDefined();

    if (!query) {
      throw new Error('Expected Prisma query arguments.');
    }

    expect(query).toHaveProperty('select');

    const select = query.select as Record<string, unknown>;

    expect(select).toHaveProperty('content');
    expect(select).not.toHaveProperty('answerKey');

    const contentSelect = (
      select.content as {
        select: Record<string, unknown>;
      }
    ).select;

    expect(contentSelect).toHaveProperty('options');
    expect(contentSelect).toHaveProperty('matchingLeftItems');
    expect(contentSelect).toHaveProperty('matchingRightItems');
    expect(contentSelect).toHaveProperty('orderingItems');
    expect(contentSelect).toHaveProperty('fillBlankSegments');

    expect(contentSelect).not.toHaveProperty('optionAnswers');
    expect(contentSelect).not.toHaveProperty('acceptedAnswers');
    expect(contentSelect).not.toHaveProperty('matchingPairs');
    expect(contentSelect).not.toHaveProperty('orderingAnswers');
    expect(contentSelect).not.toHaveProperty('blankAnswers');
  });

  it('translates Prisma failures through the repository error boundary', async () => {
    const { prisma, findFirst } = createPrismaMock(null);

    findFirst.mockRejectedValueOnce(new Error('Database unavailable'));

    const lookup = new PrismaQuestionVersionLearnerContentLookup(prisma);

    await expect(
      lookup.findExactLearnerContent('tenant-1', 'question-1', 'version-1'),
    ).rejects.toThrow();
  });
});
