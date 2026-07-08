import type Database from "better-sqlite3";

function ensureColumn(sqlite: Database.Database, table: string, column: string, type: string) {
  const existing = sqlite.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!existing.some((c) => c.name === column)) {
    sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
}

export function ensureSchema(sqlite: Database.Database) {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      uploaded_at TEXT NOT NULL,
      row_count INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS animals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      snapshot_id INTEGER NOT NULL REFERENCES snapshots(id),
      antz_animal_id TEXT,
      micro_chip TEXT,
      ring_number TEXT,
      scientific_name TEXT,
      common_name TEXT,
      gender TEXT,
      identifier_type TEXT,
      identifier_value TEXT,
      type_of_animal TEXT,
      animal_count INTEGER,
      site TEXT,
      section_name TEXT,
      enclosure_name TEXT,
      organization_name TEXT,
      breed_name TEXT,
      morph_name TEXT,
      weight_raw TEXT,
      age_raw TEXT,
      accession_date TEXT,
      accession_type TEXT,
      birth_date TEXT,
      added_on_antz TEXT,
      class TEXT,
      "order" TEXT,
      family TEXT,
      genus TEXT,
      audit_identifier_status TEXT,
      audit_remarks TEXT,
      audited_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_animals_snapshot ON animals(snapshot_id);
    CREATE INDEX IF NOT EXISTS idx_animals_enclosure ON animals(snapshot_id, site, section_name, enclosure_name);

    CREATE TABLE IF NOT EXISTS enclosure_audits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      snapshot_id INTEGER NOT NULL REFERENCES snapshots(id),
      site TEXT NOT NULL,
      section_name TEXT NOT NULL,
      enclosure_name TEXT NOT NULL,
      physical_count INTEGER,
      notes TEXT,
      audited_at TEXT,
      UNIQUE(snapshot_id, site, section_name, enclosure_name)
    );

    CREATE TABLE IF NOT EXISTS extra_animals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      snapshot_id INTEGER NOT NULL REFERENCES snapshots(id),
      site TEXT NOT NULL,
      section_name TEXT NOT NULL,
      enclosure_name TEXT NOT NULL,
      common_name TEXT,
      gender TEXT,
      identifier_notes TEXT,
      remarks TEXT,
      recorded_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_extra_animals_enclosure ON extra_animals(snapshot_id, site, section_name, enclosure_name);
  `);

  ensureColumn(sqlite, "animals", "transfer_site", "TEXT");
  ensureColumn(sqlite, "animals", "transfer_section_name", "TEXT");
  ensureColumn(sqlite, "animals", "transfer_enclosure_name", "TEXT");
  ensureColumn(sqlite, "animals", "transfer_remarks", "TEXT");
  ensureColumn(sqlite, "animals", "transferred_at", "TEXT");
}
