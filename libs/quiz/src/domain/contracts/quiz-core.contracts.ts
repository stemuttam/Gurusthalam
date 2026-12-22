import { QuizId } from '../identifiers/quiz-id.js';
import { isQuizStatus, type QuizStatus } from '../enums/quiz-status.js';
import {
  createQuizMetadata,
  type QuizMetadata,
} from '../metadata/quiz-metadata.js';

/**
 * Core in-memory domain contract for a Quiz.
 *
 * This contract establishes only the stable identity, lifecycle
 * vocabulary, and core metadata boundary.
 *
 * It is not a persistence entity or a transport DTO.
 * Aggregate mutation, lifecycle transition rules, publication
 * readiness, sections, items, and version creation are implemented
 * by their dedicated domain components.
 */
export interface QuizCoreDescriptor {
  readonly id: QuizId;
  readonly status: QuizStatus;
  readonly metadata: QuizMetadata;
}

/**
 * Runtime input accepted when constructing a Quiz core descriptor.
 */
export interface QuizCoreDescriptorInput {
  readonly id: unknown;
  readonly status: unknown;
  readonly metadata: unknown;
}

/**
 * Creates a detached and immutable Quiz core descriptor.
 *
 * The identity must already be a valid QuizId value object.
 * The status is checked against Quiz's own lifecycle vocabulary.
 * Metadata is reconstructed through its public validation boundary,
 * ensuring that the resulting descriptor does not retain a caller-owned
 * metadata object.
 *
 * @throws TypeError when any core field is invalid.
 */
export function createQuizCoreDescriptor(input: unknown): QuizCoreDescriptor {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new TypeError(
      'Quiz core descriptor must be a non-null, non-array object.',
    );
  }

  const candidate = input as Record<string, unknown>;

  if (!(candidate.id instanceof QuizId)) {
    throw new TypeError('Quiz core descriptor ID must be a QuizId instance.');
  }

  if (!isQuizStatus(candidate.status)) {
    throw new TypeError(
      'Quiz core descriptor status must be a supported QuizStatus.',
    );
  }

  const metadata = createQuizMetadata(candidate.metadata);

  const descriptor: QuizCoreDescriptor = {
    id: candidate.id,
    status: candidate.status,
    metadata,
  };

  return Object.freeze(descriptor);
}
