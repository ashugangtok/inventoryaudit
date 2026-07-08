export interface IdentifierFields {
  microChip: string | null;
  ringNumber: string | null;
  identifierType: string | null;
  identifierValue: string | null;
}

/** Best-guess suggestion from the raw data — the human auditor confirms or overrides this. */
export function hasIdentifierHint(animal: IdentifierFields): boolean {
  return Boolean(
    animal.microChip || animal.ringNumber || animal.identifierType || animal.identifierValue
  );
}

export interface LocationFields {
  site: string | null;
  sectionName: string | null;
  enclosureName: string | null;
  transferSite: string | null;
  transferSectionName: string | null;
  transferEnclosureName: string | null;
}

/** The animal's current location — the transfer destination if it's been moved, otherwise its original Antz location. */
export function effectiveLocation(animal: LocationFields) {
  return {
    site: animal.transferSite ?? animal.site ?? "(No Site)",
    sectionName: animal.transferSectionName ?? animal.sectionName ?? "(No Section)",
    enclosureName: animal.transferEnclosureName ?? animal.enclosureName ?? "(No Enclosure)",
  };
}
