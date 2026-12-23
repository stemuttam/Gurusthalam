export interface QuestionVersionReferenceLookupInput {
  readonly id: string;
  readonly questionId: string;
  readonly versionNumber: number;
}

export interface QuestionVersionReferenceLookup {
  /**
   * Finds one completed exact QuestionVersion in the supplied tenant.
   *
   * Returns only identity and version provenance. Implementations must
   * not return question content, answer keys, or grading material.
   *
   * Returns null for a missing, incomplete, cross-tenant, or mismatched
   * QuestionVersion.
   */
  findExact(
    tenantId: string,
    questionId: string,
    versionId: string,
  ): Promise<QuestionVersionReferenceLookupInput | null>;
}
