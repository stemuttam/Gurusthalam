/**
 * Quiz-owned learner-safe snapshot content contracts.
 *
 * These types describe only the content required to present a Question
 * to a learner. They must never contain answer keys, expected answers,
 * private explanations, grading rubrics, scoring rules or evaluation
 * configuration.
 *
 * This contract is deliberately owned by Quiz. Question Bank remains
 * the source of reusable Question content, while Quiz owns the exact
 * immutable content copy embedded in a published QuizVersion.
 */

export const QuizSnapshotQuestionType = Object.freeze({
  SINGLE_CHOICE: 'SINGLE_CHOICE',
  MULTIPLE_CHOICE: 'MULTIPLE_CHOICE',
  TRUE_FALSE: 'TRUE_FALSE',
  SHORT_ANSWER: 'SHORT_ANSWER',
  LONG_ANSWER: 'LONG_ANSWER',
  NUMERIC: 'NUMERIC',
  MATCHING: 'MATCHING',
  ORDERING: 'ORDERING',
  FILL_IN_THE_BLANK: 'FILL_IN_THE_BLANK',
} as const);

export type QuizSnapshotQuestionType =
  (typeof QuizSnapshotQuestionType)[keyof typeof QuizSnapshotQuestionType];

export const QUIZ_SNAPSHOT_QUESTION_TYPES = Object.freeze([
  QuizSnapshotQuestionType.SINGLE_CHOICE,
  QuizSnapshotQuestionType.MULTIPLE_CHOICE,
  QuizSnapshotQuestionType.TRUE_FALSE,
  QuizSnapshotQuestionType.SHORT_ANSWER,
  QuizSnapshotQuestionType.LONG_ANSWER,
  QuizSnapshotQuestionType.NUMERIC,
  QuizSnapshotQuestionType.MATCHING,
  QuizSnapshotQuestionType.ORDERING,
  QuizSnapshotQuestionType.FILL_IN_THE_BLANK,
] as const satisfies readonly QuizSnapshotQuestionType[]);

export interface QuizSnapshotPrompt {
  readonly text: string;
}

export interface QuizSnapshotOption {
  readonly id: string;
  readonly text: string;
}

export interface QuizSnapshotSingleChoiceContent {
  readonly questionType: typeof QuizSnapshotQuestionType.SINGLE_CHOICE;
  readonly prompt: QuizSnapshotPrompt;
  readonly options: readonly QuizSnapshotOption[];
}

export interface QuizSnapshotMultipleChoiceContent {
  readonly questionType: typeof QuizSnapshotQuestionType.MULTIPLE_CHOICE;
  readonly prompt: QuizSnapshotPrompt;
  readonly options: readonly QuizSnapshotOption[];
}

export interface QuizSnapshotTrueFalseContent {
  readonly questionType: typeof QuizSnapshotQuestionType.TRUE_FALSE;
  readonly prompt: QuizSnapshotPrompt;
}

export interface QuizSnapshotShortAnswerContent {
  readonly questionType: typeof QuizSnapshotQuestionType.SHORT_ANSWER;
  readonly prompt: QuizSnapshotPrompt;
}

export interface QuizSnapshotLongAnswerContent {
  readonly questionType: typeof QuizSnapshotQuestionType.LONG_ANSWER;
  readonly prompt: QuizSnapshotPrompt;
}

export interface QuizSnapshotNumericContent {
  readonly questionType: typeof QuizSnapshotQuestionType.NUMERIC;
  readonly prompt: QuizSnapshotPrompt;
  readonly unit: string | null;
}

export const QuizSnapshotMatchingMode = Object.freeze({
  ONE_TO_ONE: 'ONE_TO_ONE',
  MANY_TO_ONE: 'MANY_TO_ONE',
} as const);

export type QuizSnapshotMatchingMode =
  (typeof QuizSnapshotMatchingMode)[keyof typeof QuizSnapshotMatchingMode];

export interface QuizSnapshotMatchingItem {
  readonly id: string;
  readonly text: string;
}

export interface QuizSnapshotMatchingContent {
  readonly questionType: typeof QuizSnapshotQuestionType.MATCHING;
  readonly matchingMode: QuizSnapshotMatchingMode;
  readonly prompt: QuizSnapshotPrompt;
  readonly leftItems: readonly QuizSnapshotMatchingItem[];
  readonly rightItems: readonly QuizSnapshotMatchingItem[];
}

export interface QuizSnapshotOrderingItem {
  readonly id: string;
  readonly text: string;
}

export interface QuizSnapshotOrderingContent {
  readonly questionType: typeof QuizSnapshotQuestionType.ORDERING;
  readonly prompt: QuizSnapshotPrompt;
  readonly items: readonly QuizSnapshotOrderingItem[];
}

export type QuizSnapshotFillInTheBlankSegment =
  | {
      readonly kind: 'TEXT';
      readonly text: string;
    }
  | {
      readonly kind: 'BLANK';
      readonly blankId: string;
    };

export interface QuizSnapshotFillInTheBlankContent {
  readonly questionType: typeof QuizSnapshotQuestionType.FILL_IN_THE_BLANK;
  readonly prompt: {
    readonly segments: readonly QuizSnapshotFillInTheBlankSegment[];
  };
}

export type QuizSnapshotContent =
  | QuizSnapshotSingleChoiceContent
  | QuizSnapshotMultipleChoiceContent
  | QuizSnapshotTrueFalseContent
  | QuizSnapshotShortAnswerContent
  | QuizSnapshotLongAnswerContent
  | QuizSnapshotNumericContent
  | QuizSnapshotMatchingContent
  | QuizSnapshotOrderingContent
  | QuizSnapshotFillInTheBlankContent;
