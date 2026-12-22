import { QuizSectionId } from '../identifiers/quiz-section-id.js';
import { QuizCompositionPosition } from './quiz-composition.position.js';
import { QuizItem } from './quiz-item.js';

export interface QuizSectionInput {
  readonly id: QuizSectionId;
  readonly title: string;
  readonly description: string | null;
  readonly position: QuizCompositionPosition;
  readonly items: readonly QuizItem[];
}

export class QuizSection {
  readonly id: QuizSectionId;
  readonly title: string;
  readonly description: string | null;
  readonly position: QuizCompositionPosition;
  readonly items: readonly QuizItem[];

  private constructor(input: QuizSectionInput, items: readonly QuizItem[]) {
    this.id = input.id;
    this.title = input.title;
    this.description = input.description;
    this.position = input.position;
    this.items = items;

    Object.freeze(this);
  }

  static create(input: QuizSectionInput): QuizSection {
    if (input === null || typeof input !== 'object') {
      throw new TypeError('QuizSection input must be an object.');
    }

    const expectedKeys = ['id', 'title', 'description', 'position', 'items'];

    if (
      Object.keys(input).length !== expectedKeys.length ||
      expectedKeys.some((key) => !Object.hasOwn(input, key))
    ) {
      throw new TypeError(
        'QuizSection input must contain exactly id, title, description, position and items.',
      );
    }

    if (!(input.id instanceof QuizSectionId)) {
      throw new TypeError('QuizSection requires a valid QuizSectionId.');
    }

    if (
      typeof input.title !== 'string' ||
      input.title.length === 0 ||
      input.title.trim().length === 0 ||
      input.title.trim() !== input.title
    ) {
      throw new TypeError(
        'QuizSection title must be a non-empty canonical string.',
      );
    }

    if (input.description !== null && typeof input.description !== 'string') {
      throw new TypeError('QuizSection description must be a string or null.');
    }

    if (!(input.position instanceof QuizCompositionPosition)) {
      throw new TypeError(
        'QuizSection requires a valid QuizCompositionPosition.',
      );
    }

    if (!Array.isArray(input.items)) {
      throw new TypeError('QuizSection items must be an array.');
    }

    const items = Array.from(input.items, (item, index) => {
      if (!(item instanceof QuizItem)) {
        throw new TypeError(`QuizSection items[${index}] must be a QuizItem.`);
      }

      return item;
    });

    assertUnique(
      items.map((item) => item.id.value),
      'QuizSection item identities',
    );

    assertUnique(
      items.map((item) => item.position.value),
      'QuizSection item positions',
    );

    const orderedItems = Object.freeze(
      [...items].sort(
        (left, right) => left.position.value - right.position.value,
      ),
    );

    return new QuizSection(input, orderedItems);
  }

  equals(other: QuizSection): boolean {
    if (!(other instanceof QuizSection)) {
      return false;
    }

    if (
      !this.id.equals(other.id) ||
      this.title !== other.title ||
      this.description !== other.description ||
      !this.position.equals(other.position) ||
      this.items.length !== other.items.length
    ) {
      return false;
    }

    return this.items.every((item, index) => {
      const otherItem = other.items[index];

      return otherItem !== undefined && item.equals(otherItem);
    });
  }

  toPrimitives(): Readonly<{
    id: string;
    title: string;
    description: string | null;
    position: number;
    items: readonly ReturnType<QuizItem['toPrimitives']>[];
  }> {
    const items = Object.freeze(this.items.map((item) => item.toPrimitives()));

    return Object.freeze({
      id: this.id.value,
      title: this.title,
      description: this.description,
      position: this.position.value,
      items,
    });
  }
}

function assertUnique<T>(values: readonly T[], field: string): void {
  if (new Set(values).size !== values.length) {
    throw new TypeError(`${field} must be unique within its collection.`);
  }
}
