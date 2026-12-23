import { QuizId } from '../identifiers/quiz-id.js';
import { QuizSectionId } from '../identifiers/quiz-section-id.js';
import { QuizItemId } from '../identifiers/quiz-item-id.js';
import { QuizStatus } from '../enums/quiz-status.js';
import {
  createQuizMetadata,
  type QuizMetadata,
} from '../metadata/quiz-metadata.js';
import { QuizSection } from '../composition/quiz-section.js';
import { QuizItem } from '../composition/quiz-item.js';
import { canTransitionQuizLifecycle } from '../lifecycle/quiz-lifecycle.policy.js';

export type QuizAggregateErrorCode =
  | 'QUIZ_NOT_DRAFT'
  | 'INVALID_LIFECYCLE_TRANSITION'
  | 'SECTION_NOT_FOUND'
  | 'ITEM_NOT_FOUND'
  | 'DUPLICATE_SECTION_ID'
  | 'DUPLICATE_SECTION_POSITION'
  | 'DUPLICATE_ITEM_ID';

export class QuizAggregateError extends Error {
  readonly code: QuizAggregateErrorCode;

  constructor(code: QuizAggregateErrorCode, message: string) {
    super(message);
    this.name = 'QuizAggregateError';
    this.code = code;
  }
}

export interface QuizCreateInput {
  readonly metadata: unknown;
  readonly clock?: () => Date;
}

type QuizStateSnapshot = Readonly<{
  id: string;
  status: QuizStatus;
  metadata: QuizMetadata;
  createdAt: Date;
  updatedAt: Date;
  sections: readonly ReturnType<QuizSection['toPrimitives']>[];
}>;

/**
 * Quiz aggregate root.
 *
 * Quiz owns the identity, lifecycle state, metadata and composition
 * of one logical Quiz.
 *
 * Sections and items remain immutable value objects. Mutations replace
 * the aggregate's immutable composition snapshot only after all
 * validation and candidate construction have succeeded.
 *
 * This aggregate deliberately excludes:
 * - persistence and repository concerns;
 * - tenant authorization and access control;
 * - Question Bank retrieval;
 * - publication readiness and QuizVersion creation;
 * - Attempt admission and execution;
 * - domain-event persistence or dispatch.
 */
export class Quiz {
  readonly #id: QuizId;
  readonly #clock: () => Date;

  #status: QuizStatus;
  #metadata: QuizMetadata;
  #sections: readonly QuizSection[];
  #createdAt: Date;
  #updatedAt: Date;

  private constructor(
    id: QuizId,
    metadata: QuizMetadata,
    createdAt: Date,
    clock: () => Date,
  ) {
    this.#id = id;
    this.#status = QuizStatus.DRAFT;
    this.#metadata = metadata;
    this.#sections = Object.freeze([]);
    this.#createdAt = cloneDate(createdAt);
    this.#updatedAt = cloneDate(createdAt);
    this.#clock = clock;
  }

  /**
   * Creates a new Quiz aggregate in DRAFT state.
   *
   * A new Quiz always receives a newly generated identity.
   * Existing identities and historical state belong to the separate
   * rehydration boundary introduced in a later work package.
   *
   * The optional clock is an injectable time source for deterministic
   * testing. It is not retained as externally mutable aggregate state.
   */
  static create(input: unknown): Quiz {
    if (!isPlainRecord(input)) {
      throw new TypeError(
        'Quiz creation input must be a non-null plain object.',
      );
    }

    const keys = Object.keys(input);
    const allowedKeys = ['metadata', 'clock'];

    if (
      !Object.hasOwn(input, 'metadata') ||
      keys.some((key) => !allowedKeys.includes(key))
    ) {
      throw new TypeError(
        'Quiz creation input must contain metadata and may contain clock only.',
      );
    }

    if (Object.hasOwn(input, 'clock') && typeof input.clock !== 'function') {
      throw new TypeError('Quiz creation clock must be a function.');
    }

    const metadata = createQuizMetadata(input.metadata);
    const clock =
      typeof input.clock === 'function'
        ? (input.clock as () => Date)
        : () => new Date();

    const createdAt = readValidClockValue(clock);

    return new Quiz(QuizId.generate(), metadata, createdAt, clock);
  }

  get id(): QuizId {
    return this.#id;
  }

  get status(): QuizStatus {
    return this.#status;
  }

  get metadata(): QuizMetadata {
    return this.#metadata;
  }

  /**
   * Returns the immutable, position-ordered section collection.
   */
  get sections(): readonly QuizSection[] {
    return this.#sections;
  }

  /**
   * Returns a detached Date instance so callers cannot mutate
   * aggregate-owned timestamps.
   */
  get createdAt(): Date {
    return cloneDate(this.#createdAt);
  }

  get updatedAt(): Date {
    return cloneDate(this.#updatedAt);
  }

  /**
   * Replaces core metadata while the Quiz remains a draft.
   *
   * Returns false when the supplied metadata is equivalent to the
   * current metadata. A no-op does not advance updatedAt.
   */
  updateMetadata(input: unknown): boolean {
    this.assertDraft();

    const candidate = createQuizMetadata(input);

    if (metadataEquals(this.#metadata, candidate)) {
      return false;
    }

    const updatedAt = this.nextTimestamp();

    this.#metadata = candidate;
    this.#updatedAt = updatedAt;

    return true;
  }

  /**
   * Adds an immutable section to the Quiz composition.
   *
   * Section identity and position must both be unique across the
   * aggregate's section collection. Item identities must also remain
   * unique across all sections.
   */
  addSection(section: QuizSection): void {
    this.assertDraft();
    this.assertSectionInstance(section);

    if (this.#sections.some((existing) => existing.id.equals(section.id))) {
      throw new QuizAggregateError(
        'DUPLICATE_SECTION_ID',
        `Quiz section ${section.id.value} already exists.`,
      );
    }

    if (
      this.#sections.some(
        (existing) => existing.position.value === section.position.value,
      )
    ) {
      throw new QuizAggregateError(
        'DUPLICATE_SECTION_POSITION',
        `Quiz section position ${section.position.value} is already in use.`,
      );
    }

    this.assertItemIdentitiesAvailable(section.items);

    const candidate = sortSections([...this.#sections, section]);
    const updatedAt = this.nextTimestamp();

    this.#sections = candidate;
    this.#updatedAt = updatedAt;
  }

  /**
   * Replaces an existing section while preserving its identity.
   *
   * The supplied section is already an immutable validated value object.
   * Its position must not collide with another section, and its item
   * identities must not collide with items in other sections.
   */
  updateSection(section: QuizSection): void {
    this.assertDraft();
    this.assertSectionInstance(section);

    const index = this.#sections.findIndex((existing) =>
      existing.id.equals(section.id),
    );

    if (index < 0) {
      throw new QuizAggregateError(
        'SECTION_NOT_FOUND',
        `Quiz section ${section.id.value} does not exist.`,
      );
    }

    const conflictingPosition = this.#sections.find(
      (existing) =>
        !existing.id.equals(section.id) &&
        existing.position.value === section.position.value,
    );

    if (conflictingPosition !== undefined) {
      throw new QuizAggregateError(
        'DUPLICATE_SECTION_POSITION',
        `Quiz section position ${section.position.value} is already in use.`,
      );
    }

    const otherSections = this.#sections.filter(
      (existing) => !existing.id.equals(section.id),
    );

    this.assertItemIdentitiesAvailable(
      section.items,
      otherSections.flatMap((existing) => existing.items),
    );

    const current = this.#sections[index];

    if (current === undefined) {
      throw new Error('Quiz aggregate section index became inconsistent.');
    }

    if (current.equals(section)) {
      return;
    }

    const candidateSections = [...this.#sections];
    candidateSections[index] = section;

    const candidate = sortSections(candidateSections);
    const updatedAt = this.nextTimestamp();

    this.#sections = candidate;
    this.#updatedAt = updatedAt;
  }

  /**
   * Removes a section and all of its composition items.
   *
   * Historical published-version preservation is handled by the
   * immutable QuizVersion boundary, not by this draft mutation method.
   */
  removeSection(sectionId: QuizSectionId): QuizSection {
    this.assertDraft();
    this.assertSectionId(sectionId);

    const index = this.#sections.findIndex((section) =>
      section.id.equals(sectionId),
    );

    if (index < 0) {
      throw new QuizAggregateError(
        'SECTION_NOT_FOUND',
        `Quiz section ${sectionId.value} does not exist.`,
      );
    }

    const removed = this.#sections[index];

    if (removed === undefined) {
      throw new Error('Quiz aggregate section index became inconsistent.');
    }

    const candidate = Object.freeze(
      this.#sections.filter((section) => !section.id.equals(sectionId)),
    );

    const updatedAt = this.nextTimestamp();

    this.#sections = candidate;
    this.#updatedAt = updatedAt;

    return removed;
  }

  /**
   * Adds an item to an existing section.
   *
   * Item identity is unique across the entire Quiz aggregate.
   * Item position uniqueness is enforced by QuizSection.
   */
  addItem(sectionId: QuizSectionId, item: QuizItem): void {
    this.assertDraft();
    this.assertSectionId(sectionId);
    this.assertItemInstance(item);

    const section = this.findSection(sectionId);

    if (this.containsItemId(item.id)) {
      throw new QuizAggregateError(
        'DUPLICATE_ITEM_ID',
        `Quiz item ${item.id.value} already exists in this Quiz.`,
      );
    }

    const candidateSection = QuizSection.create({
      id: section.id,
      title: section.title,
      description: section.description,
      position: section.position,
      items: [...section.items, item],
    });

    this.replaceSection(section, candidateSection);
  }

  /**
   * Replaces an existing item within its current section.
   *
   * Item identity cannot be changed by this operation. Moving an item
   * between sections is intentionally not implicit; a future explicit
   * move operation can preserve identity while validating both sides.
   */
  updateItem(sectionId: QuizSectionId, item: QuizItem): void {
    this.assertDraft();
    this.assertSectionId(sectionId);
    this.assertItemInstance(item);

    const section = this.findSection(sectionId);
    const index = section.items.findIndex((existing) =>
      existing.id.equals(item.id),
    );

    if (index < 0) {
      throw new QuizAggregateError(
        'ITEM_NOT_FOUND',
        `Quiz item ${item.id.value} does not exist in section ${sectionId.value}.`,
      );
    }

    const current = section.items[index];

    if (current === undefined) {
      throw new Error('Quiz aggregate item index became inconsistent.');
    }

    if (current.equals(item)) {
      return;
    }

    const candidateItems = [...section.items];
    candidateItems[index] = item;

    const candidateSection = QuizSection.create({
      id: section.id,
      title: section.title,
      description: section.description,
      position: section.position,
      items: candidateItems,
    });

    this.replaceSection(section, candidateSection);
  }

  /**
   * Removes an item from its owning section.
   */
  removeItem(sectionId: QuizSectionId, itemId: QuizItemId): QuizItem {
    this.assertDraft();
    this.assertSectionId(sectionId);
    this.assertItemId(itemId);

    const section = this.findSection(sectionId);
    const index = section.items.findIndex((item) => item.id.equals(itemId));

    if (index < 0) {
      throw new QuizAggregateError(
        'ITEM_NOT_FOUND',
        `Quiz item ${itemId.value} does not exist in section ${sectionId.value}.`,
      );
    }

    const removed = section.items[index];

    if (removed === undefined) {
      throw new Error('Quiz aggregate item index became inconsistent.');
    }

    const candidateSection = QuizSection.create({
      id: section.id,
      title: section.title,
      description: section.description,
      position: section.position,
      items: section.items.filter((item) => !item.id.equals(itemId)),
    });

    this.replaceSection(section, candidateSection);

    return removed;
  }

  /**
   * Archives a published Quiz using the canonical lifecycle policy.
   *
   * Publication itself is intentionally not exposed here. The DRAFT
   * to PUBLISHED transition must be integrated with publication
   * readiness in Phase 5.15-D-F.
   */
  archive(): void {
    this.transitionLifecycle(QuizStatus.ARCHIVED);
  }

  /**
   * Produces a detached immutable primitive snapshot of current state.
   *
   * This is a domain snapshot, not a persistence schema or transport DTO.
   */
  toPrimitives(): QuizStateSnapshot {
    const sections = Object.freeze(
      this.#sections.map((section) => section.toPrimitives()),
    );

    return Object.freeze({
      id: this.#id.value,
      status: this.#status,
      metadata: createQuizMetadata(this.#metadata),
      createdAt: cloneDate(this.#createdAt),
      updatedAt: cloneDate(this.#updatedAt),
      sections,
    });
  }

  private transitionLifecycle(nextStatus: QuizStatus): void {
    if (!canTransitionQuizLifecycle(this.#status, nextStatus)) {
      throw new QuizAggregateError(
        'INVALID_LIFECYCLE_TRANSITION',
        `Quiz lifecycle transition from ${this.#status} to ${nextStatus} is not allowed.`,
      );
    }

    const updatedAt = this.nextTimestamp();

    this.#status = nextStatus;
    this.#updatedAt = updatedAt;
  }

  private assertDraft(): void {
    if (this.#status !== QuizStatus.DRAFT) {
      throw new QuizAggregateError(
        'QUIZ_NOT_DRAFT',
        'Quiz composition and metadata can only be mutated while the Quiz is in DRAFT state.',
      );
    }
  }

  private assertSectionInstance(section: QuizSection): void {
    if (!(section instanceof QuizSection)) {
      throw new TypeError('Quiz aggregate requires a QuizSection instance.');
    }
  }

  private assertItemInstance(item: QuizItem): void {
    if (!(item instanceof QuizItem)) {
      throw new TypeError('Quiz aggregate requires a QuizItem instance.');
    }
  }

  private assertSectionId(sectionId: QuizSectionId): void {
    if (!(sectionId instanceof QuizSectionId)) {
      throw new TypeError('Quiz aggregate requires a QuizSectionId.');
    }
  }

  private assertItemId(itemId: QuizItemId): void {
    if (!(itemId instanceof QuizItemId)) {
      throw new TypeError('Quiz aggregate requires a QuizItemId.');
    }
  }

  private findSection(sectionId: QuizSectionId): QuizSection {
    const section = this.#sections.find((candidate) =>
      candidate.id.equals(sectionId),
    );

    if (section === undefined) {
      throw new QuizAggregateError(
        'SECTION_NOT_FOUND',
        `Quiz section ${sectionId.value} does not exist.`,
      );
    }

    return section;
  }

  private containsItemId(itemId: QuizItemId): boolean {
    return this.#sections.some((section) =>
      section.items.some((item) => item.id.equals(itemId)),
    );
  }

  private assertItemIdentitiesAvailable(
    candidateItems: readonly QuizItem[],
    existingItems: readonly QuizItem[] = this.#sections.flatMap(
      (section) => section.items,
    ),
  ): void {
    const existingIds = new Set(existingItems.map((item) => item.id.value));

    const candidateIds = new Set<string>();

    for (const item of candidateItems) {
      if (existingIds.has(item.id.value) || candidateIds.has(item.id.value)) {
        throw new QuizAggregateError(
          'DUPLICATE_ITEM_ID',
          `Quiz item ${item.id.value} already exists in this Quiz.`,
        );
      }

      candidateIds.add(item.id.value);
    }
  }

  private replaceSection(current: QuizSection, replacement: QuizSection): void {
    const index = this.#sections.findIndex((section) =>
      section.id.equals(current.id),
    );

    if (index < 0) {
      throw new QuizAggregateError(
        'SECTION_NOT_FOUND',
        `Quiz section ${current.id.value} does not exist.`,
      );
    }

    const candidateSections = [...this.#sections];
    candidateSections[index] = replacement;

    const candidate = sortSections(candidateSections);
    const updatedAt = this.nextTimestamp();

    this.#sections = candidate;
    this.#updatedAt = updatedAt;
  }

  /**
   * Computes a strictly increasing timestamp without mutating state.
   *
   * Clock failures or invalid clock values therefore occur before the
   * aggregate's state is changed.
   */
  private nextTimestamp(): Date {
    const clockValue = readValidClockValue(this.#clock);
    const minimumNextValue = this.#updatedAt.getTime() + 1;

    if (!Number.isSafeInteger(minimumNextValue)) {
      throw new RangeError(
        'Quiz updatedAt cannot advance beyond the supported timestamp range.',
      );
    }

    const nextValue = Math.max(clockValue.getTime(), minimumNextValue);
    const candidate = new Date(nextValue);

    if (!Number.isFinite(candidate.getTime())) {
      throw new RangeError('Quiz updatedAt candidate is outside Date range.');
    }

    return candidate;
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

function readValidClockValue(clock: () => Date): Date {
  const value = clock();

  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new TypeError('Quiz clock must return a valid Date instance.');
  }

  return cloneDate(value);
}

function cloneDate(value: Date): Date {
  return new Date(value.getTime());
}

function metadataEquals(left: QuizMetadata, right: QuizMetadata): boolean {
  return (
    left.title === right.title &&
    left.description === right.description &&
    left.instructions === right.instructions
  );
}

function sortSections(
  sections: readonly QuizSection[],
): readonly QuizSection[] {
  return Object.freeze(
    [...sections].sort(
      (left, right) => left.position.value - right.position.value,
    ),
  );
}
