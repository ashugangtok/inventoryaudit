import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const snapshots = sqliteTable("snapshots", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  filename: text("filename").notNull(),
  uploadedAt: text("uploaded_at").notNull(),
  rowCount: integer("row_count").notNull(),
});

export const animals = sqliteTable("animals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  snapshotId: integer("snapshot_id")
    .notNull()
    .references(() => snapshots.id),
  antzAnimalId: text("antz_animal_id"),
  microChip: text("micro_chip"),
  ringNumber: text("ring_number"),
  scientificName: text("scientific_name"),
  commonName: text("common_name"),
  gender: text("gender"),
  identifierType: text("identifier_type"),
  identifierValue: text("identifier_value"),
  typeOfAnimal: text("type_of_animal"),
  animalCount: integer("animal_count"),
  site: text("site"),
  sectionName: text("section_name"),
  enclosureName: text("enclosure_name"),
  organizationName: text("organization_name"),
  breedName: text("breed_name"),
  morphName: text("morph_name"),
  weightRaw: text("weight_raw"),
  ageRaw: text("age_raw"),
  accessionDate: text("accession_date"),
  accessionType: text("accession_type"),
  birthDate: text("birth_date"),
  addedOnAntz: text("added_on_antz"),
  class: text("class"),
  order: text("order"),
  family: text("family"),
  genus: text("genus"),
  // Audit marks — set by the human reviewer, null until reviewed
  auditIdentifierStatus: text("audit_identifier_status", {
    enum: ["present", "missing", "not_applicable"],
  }),
  auditRemarks: text("audit_remarks"),
  auditedAt: text("audited_at"),
  // Set when the auditor records a physical transfer to a different enclosure.
  // The animal's "effective" location (used for counts) is this if present,
  // otherwise falls back to the original site/sectionName/enclosureName above.
  transferSite: text("transfer_site"),
  transferSectionName: text("transfer_section_name"),
  transferEnclosureName: text("transfer_enclosure_name"),
  transferRemarks: text("transfer_remarks"),
  transferredAt: text("transferred_at"),
});

export const enclosureAudits = sqliteTable("enclosure_audits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  snapshotId: integer("snapshot_id")
    .notNull()
    .references(() => snapshots.id),
  site: text("site").notNull(),
  sectionName: text("section_name").notNull(),
  enclosureName: text("enclosure_name").notNull(),
  physicalCount: integer("physical_count"),
  notes: text("notes"),
  auditedAt: text("audited_at"),
});

// Animals found physically in an enclosure that aren't in the Antz export at
// all — recorded so a count mismatch is explained by who was actually found.
export const extraAnimals = sqliteTable("extra_animals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  snapshotId: integer("snapshot_id")
    .notNull()
    .references(() => snapshots.id),
  site: text("site").notNull(),
  sectionName: text("section_name").notNull(),
  enclosureName: text("enclosure_name").notNull(),
  commonName: text("common_name"),
  gender: text("gender"),
  identifierNotes: text("identifier_notes"),
  remarks: text("remarks"),
  recordedAt: text("recorded_at").notNull(),
});
