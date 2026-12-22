import { describe, expect, it } from 'vitest';

import { createQuizMetadata, isValidQuizMetadata } from './quiz-metadata.js';

describe('QuizMetadata', () => {
  const validMetadata = {
    title: 'Introduction to Mathematics',
    description: 'A foundational mathematics quiz.',
    instructions: 'Answer every question carefully.',
  };

  function withoutField(
    input: Record<string, unknown>,
    field: string,
  ): Record<string, unknown> {
    return Object.fromEntries(
      Object.entries(input).filter(([key]) => key !== field),
    );
  }

  it('creates valid metadata', () => {
    expect(createQuizMetadata(validMetadata)).toEqual(validMetadata);
  });

  it('creates an immutable metadata object', () => {
    const metadata = createQuizMetadata(validMetadata);

    expect(Object.isFrozen(metadata)).toBe(true);
  });

  it('creates a detached metadata snapshot', () => {
    const input = {
      ...validMetadata,
    };

    const metadata = createQuizMetadata(input);

    expect(metadata).not.toBe(input);
    expect(metadata).toEqual(input);
  });

  it('preserves nullable description and instructions', () => {
    const metadata = createQuizMetadata({
      title: 'Mathematics Quiz',
      description: null,
      instructions: null,
    });

    expect(metadata.description).toBeNull();
    expect(metadata.instructions).toBeNull();
  });

  it('preserves explicitly supplied descriptive strings', () => {
    const metadata = createQuizMetadata({
      title: 'Mathematics Quiz',
      description: '  Description with intentional spacing.  ',
      instructions: '',
    });

    expect(metadata.description).toBe(
      '  Description with intentional spacing.  ',
    );

    expect(metadata.instructions).toBe('');
  });

  it('rejects null input', () => {
    expect(() => createQuizMetadata(null)).toThrow(TypeError);
  });

  it('rejects undefined input', () => {
    expect(() => createQuizMetadata(undefined)).toThrow(TypeError);
  });

  it('rejects array input', () => {
    expect(() => createQuizMetadata([])).toThrow(TypeError);
  });

  it('rejects primitive input', () => {
    expect(() => createQuizMetadata('invalid')).toThrow(TypeError);
    expect(() => createQuizMetadata(42)).toThrow(TypeError);
    expect(() => createQuizMetadata(true)).toThrow(TypeError);
  });

  it.each(['', ' ', '   ', '\t', '\n'])('rejects invalid title %j', (title) => {
    expect(() =>
      createQuizMetadata({
        ...validMetadata,
        title,
      }),
    ).toThrow(TypeError);
  });

  it('rejects a title with leading whitespace', () => {
    expect(() =>
      createQuizMetadata({
        ...validMetadata,
        title: ' Introduction to Mathematics',
      }),
    ).toThrow(TypeError);
  });

  it('rejects a title with trailing whitespace', () => {
    expect(() =>
      createQuizMetadata({
        ...validMetadata,
        title: 'Introduction to Mathematics ',
      }),
    ).toThrow(TypeError);
  });

  it('rejects a missing title', () => {
    expect(() =>
      createQuizMetadata(withoutField(validMetadata, 'title')),
    ).toThrow(TypeError);
  });

  it('rejects a missing description field', () => {
    expect(() =>
      createQuizMetadata(withoutField(validMetadata, 'description')),
    ).toThrow(TypeError);
  });

  it('rejects a missing instructions field', () => {
    expect(() =>
      createQuizMetadata(withoutField(validMetadata, 'instructions')),
    ).toThrow(TypeError);
  });

  it('rejects a non-string description', () => {
    expect(() =>
      createQuizMetadata({
        ...validMetadata,
        description: 123,
      }),
    ).toThrow(TypeError);
  });

  it('rejects a non-string instructions value', () => {
    expect(() =>
      createQuizMetadata({
        ...validMetadata,
        instructions: {},
      }),
    ).toThrow(TypeError);
  });

  it('rejects unsupported metadata properties', () => {
    expect(() =>
      createQuizMetadata({
        ...validMetadata,
        answerKey: {
          correctAnswer: 'A',
        },
      }),
    ).toThrow(TypeError);
  });

  it('rejects grading policy data', () => {
    expect(() =>
      createQuizMetadata({
        ...validMetadata,
        gradingPolicy: {
          maximumScore: 100,
        },
      }),
    ).toThrow(TypeError);
  });

  it('rejects array metadata properties', () => {
    expect(() =>
      createQuizMetadata({
        ...validMetadata,
        questionVersions: [],
      }),
    ).toThrow(TypeError);
  });

  it('rejects non-plain objects', () => {
    class MetadataInput {
      title = validMetadata.title;
      description = validMetadata.description;
      instructions = validMetadata.instructions;
    }

    expect(() => createQuizMetadata(new MetadataInput())).toThrow(TypeError);
  });

  it('recognizes valid metadata without throwing', () => {
    expect(isValidQuizMetadata(validMetadata)).toBe(true);
  });

  it('rejects invalid metadata without throwing', () => {
    expect(isValidQuizMetadata(null)).toBe(false);

    expect(
      isValidQuizMetadata({
        title: '',
        description: null,
        instructions: null,
      }),
    ).toBe(false);
  });
});
