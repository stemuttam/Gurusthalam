import { QuizItemId } from '../identifiers/quiz-item-id.js';
import { QuizCompositionPosition } from './quiz-composition.position.js';
import { QuestionVersionReference } from '../question-references/question-version-reference.js';

export interface QuizItemInput {
  readonly id: QuizItemId;
  readonly questionReference: QuestionVersionReference;
  readonly position: QuizCompositionPosition;
}

export class QuizItem {
  readonly id: QuizItemId;
  readonly questionReference: QuestionVersionReference;
  readonly position: QuizCompositionPosition;

  private constructor(input: QuizItemInput) {
    this.id = input.id;
    this.questionReference = input.questionReference;
    this.position = input.position;

    Object.freeze(this);
  }

  static create(input: QuizItemInput): QuizItem {
    if (input === null || typeof input !== 'object') {
      throw new TypeError('QuizItem input must be an object.');
    }

    if (!(input.id instanceof QuizItemId)) {
      throw new TypeError('QuizItem requires a valid QuizItemId.');
    }

    if (!(input.questionReference instanceof QuestionVersionReference)) {
      throw new TypeError(
        'QuizItem requires an exact QuestionVersionReference.',
      );
    }

    if (!(input.position instanceof QuizCompositionPosition)) {
      throw new TypeError('QuizItem requires a valid QuizCompositionPosition.');
    }

    return new QuizItem(input);
  }

  equals(other: QuizItem): boolean {
    return (
      other instanceof QuizItem &&
      this.id.equals(other.id) &&
      this.questionReference.equals(other.questionReference) &&
      this.position.equals(other.position)
    );
  }

  toPrimitives(): Readonly<{
    id: string;
    questionReference: Readonly<{
      id: string;
      questionId: string;
      versionNumber: number;
    }>;
    position: number;
  }> {
    return Object.freeze({
      id: this.id.value,
      questionReference: this.questionReference.toPrimitives(),
      position: this.position.value,
    });
  }
}
