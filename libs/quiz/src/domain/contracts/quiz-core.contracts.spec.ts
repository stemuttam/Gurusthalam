import { describe, expect, it } from 'vitest';

import { QuizId } from '../identifiers/quiz-id.js';
import { QuizStatus } from '../enums/quiz-status.js';
import {
  createQuizCoreDescriptor,
  type QuizCoreDescriptorInput,
} from './quiz-core.contracts.js';

describe('QuizCoreDescriptor', () => {
  const createValidInput = (): QuizCoreDescriptorInput => ({
    id: QuizId.generate(),
    status: QuizStatus.DRAFT,
    metadata: {
      title: 'Introduction to Mathematics',
      description: 'A foundational mathematics quiz.',
      instructions: 'Answer every question carefully.',
    },
  });

  it('creates a valid Quiz core descriptor', () => {
    const input = createValidInput();

    const descriptor = createQuizCoreDescriptor(input);

    expect(descriptor.id).toBe(input.id);
    expect(descriptor.status).toBe(QuizStatus.DRAFT);
    expect(descriptor.metadata).toEqual(input.metadata);
  });

  it('creates an immutable descriptor', () => {
    const descriptor = createQuizCoreDescriptor(createValidInput());

    expect(Object.isFrozen(descriptor)).toBe(true);
  });

  it('creates detached immutable metadata', () => {
    const input = createValidInput();

    const descriptor = createQuizCoreDescriptor(input);

    expect(descriptor.metadata).not.toBe(input.metadata);
    expect(Object.isFrozen(descriptor.metadata)).toBe(true);
  });

  it('preserves Quiz identity without replacing it', () => {
    const id = QuizId.from('quiz-core-contract-001');

    const descriptor = createQuizCoreDescriptor({
      id,
      status: QuizStatus.DRAFT,
      metadata: {
        title: 'Core Contract Quiz',
        description: null,
        instructions: null,
      },
    });

    expect(descriptor.id).toBe(id);
    expect(descriptor.id.equals(id)).toBe(true);
  });

  it.each([QuizStatus.DRAFT, QuizStatus.PUBLISHED, QuizStatus.ARCHIVED])(
    'accepts supported Quiz status %s',
    (status) => {
      const input = createValidInput();

      const descriptor = createQuizCoreDescriptor({
        ...input,
        status,
      });

      expect(descriptor.status).toBe(status);
    },
  );

  it('rejects null input', () => {
    expect(() => createQuizCoreDescriptor(null)).toThrow(TypeError);
  });

  it('rejects array input', () => {
    expect(() => createQuizCoreDescriptor([])).toThrow(TypeError);
  });

  it('rejects an invalid Quiz ID', () => {
    const input = createValidInput();

    expect(() =>
      createQuizCoreDescriptor({
        ...input,
        id: 'not-a-QuizId-instance',
      }),
    ).toThrow(TypeError);
  });

  it('rejects an unsupported lifecycle status', () => {
    const input = createValidInput();

    expect(() =>
      createQuizCoreDescriptor({
        ...input,
        status: 'IN_REVIEW',
      }),
    ).toThrow(TypeError);
  });

  it('rejects invalid metadata', () => {
    const input = createValidInput();

    expect(() =>
      createQuizCoreDescriptor({
        ...input,
        metadata: {
          title: '',
          description: null,
          instructions: null,
        },
      }),
    ).toThrow(TypeError);
  });

  it('does not accept answer keys through metadata', () => {
    const input = createValidInput();

    expect(() =>
      createQuizCoreDescriptor({
        ...input,
        metadata: {
          title: 'Protected Metadata Test',
          description: null,
          instructions: null,
          answerKey: {
            correctAnswer: 'A',
          },
        },
      }),
    ).toThrow(TypeError);
  });

  it('does not accept grading policy through metadata', () => {
    const input = createValidInput();

    expect(() =>
      createQuizCoreDescriptor({
        ...input,
        metadata: {
          title: 'Protected Metadata Test',
          description: null,
          instructions: null,
          gradingPolicy: {
            maximumScore: 100,
          },
        },
      }),
    ).toThrow(TypeError);
  });
});
