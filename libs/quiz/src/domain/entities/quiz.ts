import { QuizId } from '../identifiers/quiz-id.js';
import { QuizSectionId } from '../identifiers/quiz-section-id.js';
import { QuizItemId } from '../identifiers/quiz-item-id.js';
import { QuizVersionId } from '../identifiers/quiz-version-id.js';
import { QuizVersionNumber } from '../identifiers/quiz-version-number.js';
import { QuizStatus } from '../enums/quiz-status.js';
import {
  createQuizMetadata,
  type QuizMetadata,
} from '../metadata/quiz-metadata.js';
import { QuizSection } from '../composition/quiz-section.js';
import { QuizItem } from '../composition/quiz-item.js';
import { QuestionVersionReference } from '../question-references/question-version-reference.js';
import { canTransitionQuizLifecycle } from '../lifecycle/quiz-lifecycle.policy.js';
import { evaluateQuizPublicationReadiness } from '../publication-readiness/quiz-publication-readiness.js';
import { QuizSnapshot } from '../snapshots/quiz-snapshot.js';
import { QuizVersion } from '../versions/quiz-version.js';
import { QuizVersionReference } from '../version-references/quiz-version-reference.js';
import { QuizCompositionPosition } from '../composition/quiz-composition.position.js';

export type QuizAggregateErrorCode =
  | 'QUIZ_NOT_DRAFT'
  | 'INVALID_LIFECYCLE_TRANSITION'
  | 'SECTION_NOT_FOUND'
  | 'ITEM_NOT_FOUND'
  | 'DUPLICATE_SECTION_ID'
  | 'DUPLICATE_SECTION_POSITION'
  | 'DUPLICATE_ITEM_ID'
  | 'QUIZ_REVISION_ALREADY_OPEN'
  | 'QUIZ_REVISION_NOT_OPEN'
  | 'QUIZ_NOT_PUBLISHABLE'
  | 'QUIZ_SNAPSHOT_MISMATCH';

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

/** Options for rehydrating an existing Quiz without generating new state. */
export interface QuizRehydrationOptions {
  /** Clock used only by mutations performed after rehydration. */
  readonly clock?: () => Date;
}

export type QuizStateSnapshot = Readonly<{
  id: string;
  status: QuizStatus;
  metadata: QuizMetadata;
  createdAt: Date;
  updatedAt: Date;
  sections: readonly ReturnType<QuizSection['toPrimitives']>[];
  hasOpenDraftRevision: boolean;
  publishedVersions: readonly ReturnType<QuizVersion['toPrimitives']>[];
}>;

/**
 * Quiz aggregate root.
 *
 * Quiz owns:
 * - stable Quiz identity;
 * - lifecycle status;
 * - editable draft revision state;
 * - Quiz metadata and composition;
 * - sequential QuizVersion numbering;
 * - immutable published QuizVersion history.
 *
 * Question Bank retrieval is deliberately outside this aggregate.
 * Publication receives a fully constructed learner-safe QuizSnapshot
 * from the application boundary and validates that it exactly matches
 * the current aggregate revision.
 *
 * This aggregate deliberately excludes:
 * - persistence and repository concerns;
 * - tenant authorization and access control;
 * - Question Bank retrieval and I/O;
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

  #hasOpenDraftRevision: boolean;
  #publishedVersions: readonly QuizVersion[];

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

    this.#hasOpenDraftRevision = true;
    this.#publishedVersions = Object.freeze([]);
  }

  /**
   * Reconstructs an existing aggregate from its complete primitive snapshot.
   * No identity, timestamp, version number, or clock value is generated/read
   * during this operation. All nested historical versions use their own
   * strict rehydration boundary.
   */
  static fromPrimitives(
    value: unknown,
    options: QuizRehydrationOptions = {},
  ): Quiz {
    const record = requireExactRecord(
      value,
      [
        'id',
        'status',
        'metadata',
        'createdAt',
        'updatedAt',
        'sections',
        'hasOpenDraftRevision',
        'publishedVersions',
      ],
      'Quiz primitives',
    );
    const optionRecord = requireExactRecord(
      options,
      options.clock === undefined ? [] : ['clock'],
      'Quiz rehydration options',
    );
    if (
      optionRecord.clock !== undefined &&
      typeof optionRecord.clock !== 'function'
    ) {
      throw new TypeError('Quiz rehydration clock must be a function.');
    }

    const id = QuizId.from(requireString(record.id, 'Quiz primitives id'));
    const status = record.status;
    if (!Object.values(QuizStatus).includes(status as QuizStatus)) {
      throw new TypeError('Quiz primitives status is invalid.');
    }
    const metadata = createQuizMetadata(record.metadata);
    const createdAt = requireDate(
      record.createdAt,
      'Quiz primitives createdAt',
    );
    const updatedAt = requireDate(
      record.updatedAt,
      'Quiz primitives updatedAt',
    );
    if (createdAt.getTime() > updatedAt.getTime()) {
      throw new TypeError('Quiz createdAt must not be later than updatedAt.');
    }
    if (typeof record.hasOpenDraftRevision !== 'boolean') {
      throw new TypeError('Quiz hasOpenDraftRevision must be a boolean.');
    }
    if (!Array.isArray(record.sections)) {
      throw new TypeError('Quiz sections must be an array.');
    }
    if (!Array.isArray(record.publishedVersions)) {
      throw new TypeError('Quiz publishedVersions must be an array.');
    }

    const sections: QuizSection[] = [];
    const sectionIds = new Set<string>();
    const sectionPositions = new Set<number>();
    const itemIds = new Set<string>();
    for (const [sectionIndex, sectionValue] of record.sections.entries()) {
      const section = requireExactRecord(
        sectionValue,
        ['id', 'title', 'description', 'position', 'items'],
        `Quiz sections[${sectionIndex}]`,
      );
      const sectionId = QuizSectionId.from(
        requireString(section.id, 'section id'),
      );
      const position = QuizCompositionPosition.from(
        requireNumber(section.position, 'section position'),
      );
      if (
        sectionIds.has(sectionId.value) ||
        sectionPositions.has(position.value)
      ) {
        throw new TypeError(
          'Quiz section identities and positions must be unique.',
        );
      }
      if (!Array.isArray(section.items)) {
        throw new TypeError(
          `Quiz sections[${sectionIndex}].items must be an array.`,
        );
      }
      const items: QuizItem[] = [];
      for (const [itemIndex, itemValue] of section.items.entries()) {
        const item = requireExactRecord(
          itemValue,
          ['id', 'questionReference', 'position'],
          `Quiz sections[${sectionIndex}].items[${itemIndex}]`,
        );
        const itemId = QuizItemId.from(requireString(item.id, 'item id'));
        if (itemIds.has(itemId.value)) {
          throw new TypeError(
            'Quiz item identities must be unique across the aggregate.',
          );
        }
        const reference = requireExactRecord(
          item.questionReference,
          ['id', 'questionId', 'versionNumber'],
          'QuestionVersion reference primitives',
        );
        const questionReference = awaitlessQuestionReference(reference);
        const itemPosition = QuizCompositionPosition.from(
          requireNumber(item.position, 'item position'),
        );
        itemIds.add(itemId.value);
        items.push(
          QuizItem.create({
            id: itemId,
            questionReference,
            position: itemPosition,
          }),
        );
      }
      const builtSection = QuizSection.create({
        id: sectionId,
        title: requireString(section.title, 'section title'),
        description:
          section.description === null
            ? null
            : requireString(section.description, 'section description'),
        position,
        items,
      });
      // Factories sort; reject non-canonical serialized order rather than repair it.
      if (builtSection.items.some((item, index) => item !== items[index])) {
        throw new TypeError(
          'Quiz section items must already be in ascending position order.',
        );
      }
      sectionIds.add(sectionId.value);
      sectionPositions.add(position.value);
      sections.push(builtSection);
    }
    const orderedSections = sortSections(sections);
    if (orderedSections.some((section, index) => section !== sections[index])) {
      throw new TypeError(
        'Quiz sections must already be in ascending position order.',
      );
    }

    const versions: QuizVersion[] = [];
    const versionIds = new Set<string>();
    const versionNumbers = new Set<number>();
    let previousPublishedAt = createdAt.getTime();
    for (const [index, versionValue] of record.publishedVersions.entries()) {
      const version = QuizVersion.fromPrimitives(versionValue);
      if (
        version.reference.quizId.value !== id.value ||
        version.snapshot.quizId !== id.value
      ) {
        throw new TypeError(
          `Published version ${index + 1} belongs to a different Quiz.`,
        );
      }
      const versionId = version.reference.id.value;
      const versionNumber = version.reference.versionNumber.value;
      if (versionIds.has(versionId) || versionNumbers.has(versionNumber)) {
        throw new TypeError(
          'Published version identities and numbers must be unique.',
        );
      }
      if (versionNumber !== index + 1) {
        throw new TypeError(
          'Published version numbers must be sequential starting at 1.',
        );
      }
      const publishedAt = Date.parse(version.publishedAt);
      if (
        publishedAt < previousPublishedAt ||
        publishedAt > updatedAt.getTime()
      ) {
        throw new TypeError(
          'Published version timestamps must be chronological and within the Quiz lifetime.',
        );
      }
      previousPublishedAt = publishedAt;
      versionIds.add(versionId);
      versionNumbers.add(versionNumber);
      versions.push(version);
    }

    const hasOpenDraftRevision = record.hasOpenDraftRevision;
    if (
      status === QuizStatus.DRAFT &&
      (versions.length !== 0 || !hasOpenDraftRevision)
    ) {
      throw new TypeError(
        'A DRAFT Quiz must have no published versions and an open initial revision.',
      );
    }
    if (status === QuizStatus.PUBLISHED && versions.length === 0) {
      throw new TypeError(
        'A PUBLISHED Quiz must have at least one published version.',
      );
    }
    if (
      status === QuizStatus.ARCHIVED &&
      (versions.length === 0 || hasOpenDraftRevision)
    ) {
      throw new TypeError(
        'An ARCHIVED Quiz must have published history and no open draft revision.',
      );
    }

    const clock =
      optionRecord.clock === undefined
        ? () => new Date()
        : (optionRecord.clock as () => Date);
    const quiz = new Quiz(id, metadata, createdAt, clock);
    quiz.#status = status as QuizStatus;
    quiz.#sections = Object.freeze(sections);
    quiz.#createdAt = cloneDate(createdAt);
    quiz.#updatedAt = cloneDate(updatedAt);
    quiz.#hasOpenDraftRevision = hasOpenDraftRevision;
    quiz.#publishedVersions = Object.freeze(versions);
    return quiz;
  }

  /** Returns false for every malformed or historically inconsistent snapshot. */
  static isValidPrimitives(value: unknown): value is QuizStateSnapshot {
    try {
      Quiz.fromPrimitives(value);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Creates a new Quiz aggregate in DRAFT state.
   *
   * A new Quiz always receives a newly generated identity.
   * Historical identities and state are handled by a separate
   * rehydration boundary.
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

  get hasOpenDraftRevision(): boolean {
    return this.#hasOpenDraftRevision;
  }

  /**
   * Returns immutable published versions in ascending version order.
   *
   * The collection itself is frozen and each QuizVersion is immutable.
   */
  get publishedVersions(): readonly QuizVersion[] {
    return this.#publishedVersions;
  }

  /**
   * Returns the most recently published version, if one exists.
   */
  get currentPublishedVersion(): QuizVersion | null {
    return this.#publishedVersions.at(-1) ?? null;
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
   * Opens a new editable revision of an already-published Quiz.
   *
   * The Quiz lifecycle remains PUBLISHED. Its current immutable
   * published version remains available while the new revision
   * is being edited.
   *
   * The initial DRAFT revision is already open and cannot be
   * reopened through this method.
   */
  beginRevision(): void {
    if (this.#status !== QuizStatus.PUBLISHED) {
      throw new QuizAggregateError(
        'INVALID_LIFECYCLE_TRANSITION',
        'A new draft revision can only be opened for a PUBLISHED Quiz.',
      );
    }

    if (this.#hasOpenDraftRevision) {
      throw new QuizAggregateError(
        'QUIZ_REVISION_ALREADY_OPEN',
        'The Quiz already has an open draft revision.',
      );
    }

    const updatedAt = this.nextTimestamp();

    this.#hasOpenDraftRevision = true;
    this.#updatedAt = updatedAt;
  }

  /**
   * Publishes the current editable revision as a new immutable
   * QuizVersion.
   *
   * The operation is atomic with respect to in-memory aggregate state:
   * all readiness checks, snapshot matching, timestamp calculation,
   * identity generation, and QuizVersion construction complete before
   * any aggregate field is changed.
   *
   * A failed operation therefore:
   * - does not change lifecycle status;
   * - does not close the draft revision;
   * - does not append a QuizVersion;
   * - does not consume a version number;
   * - does not advance updatedAt.
   *
   * Persistence and outbox atomicity belong to the application/
   * infrastructure transaction boundary.
   */
  publish(snapshot: QuizSnapshot): QuizVersion {
    this.assertRevisionOpen();

    const readiness = evaluateQuizPublicationReadiness(this);

    if (!readiness.ready) {
      throw new QuizAggregateError(
        'QUIZ_NOT_PUBLISHABLE',
        `Quiz publication readiness failed: ${readiness.issues
          .map((issue) => issue.message)
          .join(' ')}`,
      );
    }

    if (!(snapshot instanceof QuizSnapshot)) {
      throw new TypeError(
        'Quiz publication requires a validated QuizSnapshot instance.',
      );
    }

    this.assertSnapshotMatchesCurrentRevision(snapshot);

    const nextVersionNumber =
      this.#publishedVersions.length === 0
        ? QuizVersionNumber.initial()
        : this.getLastPublishedVersion().reference.versionNumber.next();

    const updatedAt = this.nextTimestamp();
    const publishedAt = updatedAt.toISOString();

    /*
     * Defense in depth:
     * QuizVersion.create also enforces this invariant. Checking it
     * here ensures the publication candidate is rejected before
     * generating its identity.
     */
    for (const section of snapshot.sections) {
      for (const item of section.items) {
        if (
          Date.parse(item.questionReference.createdAt) > updatedAt.getTime()
        ) {
          throw new TypeError(
            'Quiz publication cannot precede embedded QuestionVersion creation.',
          );
        }
      }
    }

    const reference = QuizVersionReference.create({
      id: QuizVersionId.generate(),
      quizId: this.#id,
      versionNumber: nextVersionNumber,
    });

    const candidateVersion = QuizVersion.create({
      reference,
      snapshot,
      publishedAt,
    });

    /*
     * Candidate history is fully constructed before aggregate mutation.
     * The frozen candidate collection is the single history replacement.
     */
    const candidateHistory = Object.freeze([
      ...this.#publishedVersions,
      candidateVersion,
    ]);

    this.#publishedVersions = candidateHistory;
    this.#status = QuizStatus.PUBLISHED;
    this.#hasOpenDraftRevision = false;
    this.#updatedAt = updatedAt;

    return candidateVersion;
  }

  /**
   * Replaces core metadata while an editable revision is open.
   *
   * Returns false when the supplied metadata is equivalent to the
   * current metadata. A no-op does not advance updatedAt.
   */
  updateMetadata(input: unknown): boolean {
    this.assertRevisionEditable();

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
   * Adds an immutable section to the current editable revision.
   *
   * Section identity and position must both be unique across the
   * aggregate's section collection. Item identities must also remain
   * unique across all sections.
   */
  addSection(section: QuizSection): void {
    this.assertRevisionEditable();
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
   * Its position must not collide with another section, and its item
   * identities must not collide with items in other sections.
   */
  updateSection(section: QuizSection): void {
    this.assertRevisionEditable();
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
   */
  removeSection(sectionId: QuizSectionId): QuizSection {
    this.assertRevisionEditable();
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
    this.assertRevisionEditable();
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
   * between sections is intentionally not implicit.
   */
  updateItem(sectionId: QuizSectionId, item: QuizItem): void {
    this.assertRevisionEditable();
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
    this.assertRevisionEditable();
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
   * Archival closes any open draft revision but preserves all immutable
   * published QuizVersions. An archived Quiz is terminal.
   */
  archive(): void {
    if (this.#status !== QuizStatus.PUBLISHED) {
      throw new QuizAggregateError(
        'INVALID_LIFECYCLE_TRANSITION',
        'Only a PUBLISHED Quiz can be archived.',
      );
    }

    if (!canTransitionQuizLifecycle(this.#status, QuizStatus.ARCHIVED)) {
      throw new QuizAggregateError(
        'INVALID_LIFECYCLE_TRANSITION',
        `Quiz lifecycle transition from ${this.#status} to ${QuizStatus.ARCHIVED} is not allowed.`,
      );
    }

    const updatedAt = this.nextTimestamp();

    this.#status = QuizStatus.ARCHIVED;
    this.#hasOpenDraftRevision = false;
    this.#updatedAt = updatedAt;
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

    const publishedVersions = Object.freeze(
      this.#publishedVersions.map((version) => version.toPrimitives()),
    );

    return Object.freeze({
      id: this.#id.value,
      status: this.#status,
      metadata: createQuizMetadata(this.#metadata),
      createdAt: cloneDate(this.#createdAt),
      updatedAt: cloneDate(this.#updatedAt),
      sections,
      hasOpenDraftRevision: this.#hasOpenDraftRevision,
      publishedVersions,
    });
  }

  /**
   * Verifies that the supplied learner-safe snapshot represents
   * precisely the aggregate's current editable composition.
   *
   * Matching is identity- and provenance-sensitive. It does not permit
   * implicit substitution of a newer QuestionVersion.
   */
  private assertSnapshotMatchesCurrentRevision(snapshot: QuizSnapshot): void {
    if (snapshot.quizId !== this.#id.value) {
      throw new QuizAggregateError(
        'QUIZ_SNAPSHOT_MISMATCH',
        'QuizSnapshot quizId does not match the owning Quiz.',
      );
    }

    if (!metadataEquals(this.#metadata, snapshot.metadata)) {
      throw new QuizAggregateError(
        'QUIZ_SNAPSHOT_MISMATCH',
        'QuizSnapshot metadata does not match the current Quiz revision.',
      );
    }

    if (snapshot.sections.length !== this.#sections.length) {
      throw new QuizAggregateError(
        'QUIZ_SNAPSHOT_MISMATCH',
        'QuizSnapshot section count does not match the current Quiz revision.',
      );
    }

    for (
      let sectionIndex = 0;
      sectionIndex < this.#sections.length;
      sectionIndex += 1
    ) {
      const section = this.#sections[sectionIndex];
      const snapshotSection = snapshot.sections[sectionIndex];

      if (section === undefined || snapshotSection === undefined) {
        throw new QuizAggregateError(
          'QUIZ_SNAPSHOT_MISMATCH',
          'QuizSnapshot section ordering does not match the current Quiz revision.',
        );
      }

      if (
        section.id.value !== snapshotSection.id ||
        section.title !== snapshotSection.title ||
        section.description !== snapshotSection.description ||
        section.position.value !== snapshotSection.position
      ) {
        throw new QuizAggregateError(
          'QUIZ_SNAPSHOT_MISMATCH',
          `QuizSnapshot section ${sectionIndex + 1} does not match the current Quiz revision.`,
        );
      }

      if (section.items.length !== snapshotSection.items.length) {
        throw new QuizAggregateError(
          'QUIZ_SNAPSHOT_MISMATCH',
          `QuizSnapshot item count does not match section ${section.id.value}.`,
        );
      }

      for (
        let itemIndex = 0;
        itemIndex < section.items.length;
        itemIndex += 1
      ) {
        const item = section.items[itemIndex];
        const snapshotItem = snapshotSection.items[itemIndex];

        if (item === undefined || snapshotItem === undefined) {
          throw new QuizAggregateError(
            'QUIZ_SNAPSHOT_MISMATCH',
            `QuizSnapshot item ordering does not match section ${section.id.value}.`,
          );
        }

        const reference = item.questionReference;
        const snapshotReference = snapshotItem.questionReference;

        if (
          item.id.value !== snapshotItem.id ||
          item.position.value !== snapshotItem.position ||
          reference.id !== snapshotReference.id ||
          reference.questionId !== snapshotReference.questionId ||
          reference.versionNumber !== snapshotReference.versionNumber
        ) {
          throw new QuizAggregateError(
            'QUIZ_SNAPSHOT_MISMATCH',
            `QuizSnapshot item ${item.id.value} does not match the exact QuestionVersion reference in the current Quiz revision.`,
          );
        }
      }
    }
  }

  private getLastPublishedVersion(): QuizVersion {
    const version = this.#publishedVersions.at(-1);

    if (version === undefined) {
      throw new Error(
        'Quiz published-version history is inconsistent with its version count.',
      );
    }

    return version;
  }

  private assertRevisionEditable(): void {
    if (
      (this.#status !== QuizStatus.DRAFT &&
        this.#status !== QuizStatus.PUBLISHED) ||
      !this.#hasOpenDraftRevision
    ) {
      throw new QuizAggregateError(
        'QUIZ_NOT_DRAFT',
        'Quiz composition and metadata can only be mutated while an editable draft revision is open.',
      );
    }
  }

  private assertRevisionOpen(): void {
    if (
      (this.#status !== QuizStatus.DRAFT &&
        this.#status !== QuizStatus.PUBLISHED) ||
      !this.#hasOpenDraftRevision
    ) {
      throw new QuizAggregateError(
        'QUIZ_REVISION_NOT_OPEN',
        'Quiz publication requires an open editable draft revision.',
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
   * Clock failures or invalid clock values therefore occur before
   * aggregate state is changed.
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

function requireExactRecord(
  value: unknown,
  expectedKeys: readonly string[],
  path: string,
): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${path} must be a non-null plain object.`);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(`${path} must be a plain object.`);
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== expectedKeys.length ||
    keys.some(
      (key) => typeof key !== 'string' || !expectedKeys.includes(key),
    ) ||
    expectedKeys.some((key) => !Object.hasOwn(value, key))
  ) {
    throw new TypeError(
      `${path} must contain exactly: ${expectedKeys.join(', ')}.`,
    );
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== 'string')
    throw new TypeError(`${path} must be a string.`);
  return value;
}

function requireNumber(value: unknown, path: string): number {
  if (typeof value !== 'number')
    throw new TypeError(`${path} must be a number.`);
  return value;
}

function requireDate(value: unknown, path: string): Date {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new TypeError(`${path} must be a valid Date instance.`);
  }
  return cloneDate(value);
}

function awaitlessQuestionReference(value: Record<string, unknown>) {
  // QuestionVersionReference is intentionally reconstructed through its domain factory.
  return QuestionVersionReference.create({
    id: requireString(value.id, 'QuestionVersion reference id'),
    questionId: requireString(
      value.questionId,
      'QuestionVersion reference questionId',
    ),
    versionNumber: requireNumber(
      value.versionNumber,
      'QuestionVersion reference versionNumber',
    ),
  });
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
