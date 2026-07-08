import Papa from "papaparse";
import { db } from "@/db/client";
import { snapshots, animals } from "@/db/schema";
import { CSV_COLUMN_MAP } from "./columnMap";

function blankToNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export interface IngestResult {
  snapshotId: number;
  rowCount: number;
}

export function ingestCsv(csvText: string, filename: string): IngestResult {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const rows = parsed.data;
  const now = new Date().toISOString();

  const snapshotId = db.transaction((tx) => {
    const [snapshot] = tx
      .insert(snapshots)
      .values({ filename, uploadedAt: now, rowCount: rows.length })
      .returning({ id: snapshots.id })
      .all();

    for (const rawRow of rows) {
      const mapped: Record<string, string | null> = {};
      for (const [csvHeader, field] of Object.entries(CSV_COLUMN_MAP)) {
        mapped[field] = blankToNull(rawRow[csvHeader]);
      }
      const animalCount = mapped.animalCount ? parseInt(mapped.animalCount, 10) : null;

      tx.insert(animals)
        .values({
          snapshotId: snapshot.id,
          antzAnimalId: mapped.antzAnimalId,
          microChip: mapped.microChip,
          ringNumber: mapped.ringNumber,
          scientificName: mapped.scientificName,
          commonName: mapped.commonName,
          gender: mapped.gender,
          identifierType: mapped.identifierType,
          identifierValue: mapped.identifierValue,
          typeOfAnimal: mapped.typeOfAnimal,
          animalCount: Number.isFinite(animalCount) ? animalCount : null,
          site: mapped.site,
          sectionName: mapped.sectionName,
          enclosureName: mapped.enclosureName,
          organizationName: mapped.organizationName,
          breedName: mapped.breedName,
          morphName: mapped.morphName,
          weightRaw: mapped.weightRaw,
          ageRaw: mapped.ageRaw,
          accessionDate: mapped.accessionDate,
          accessionType: mapped.accessionType,
          birthDate: mapped.birthDate,
          addedOnAntz: mapped.addedOnAntz,
          class: mapped.class,
          order: mapped.order,
          family: mapped.family,
          genus: mapped.genus,
        })
        .run();
    }

    return snapshot.id;
  });

  return { snapshotId, rowCount: rows.length };
}
