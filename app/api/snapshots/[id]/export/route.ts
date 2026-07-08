import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { db } from "@/db/client";
import { animals, enclosureAudits, extraAnimals, snapshots } from "@/db/schema";
import { eq } from "drizzle-orm";
import { CSV_COLUMN_MAP } from "@/lib/csv/columnMap";
import { effectiveLocation } from "@/lib/audit";

const FILL = {
  green: { type: "pattern", pattern: "solid", fgColor: { argb: "FFC6EFCE" } } as const,
  red: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFC7CE" } } as const,
  yellow: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFEB9C" } } as const,
  gray: { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0E0E0" } } as const,
  blue: { type: "pattern", pattern: "solid", fgColor: { argb: "FFBDD7EE" } } as const,
  orange: { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFD8A8" } } as const,
  purple: { type: "pattern", pattern: "solid", fgColor: { argb: "FFE4C7F1" } } as const,
};

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const snapshotId = Number((await params).id);

  const snapshot = db.select().from(snapshots).where(eq(snapshots.id, snapshotId)).get();
  if (!snapshot) {
    return NextResponse.json({ error: "Snapshot not found" }, { status: 404 });
  }

  const animalRows = db.select().from(animals).where(eq(animals.snapshotId, snapshotId)).all();
  const auditRows = db
    .select()
    .from(enclosureAudits)
    .where(eq(enclosureAudits.snapshotId, snapshotId))
    .all();
  const extraRows = db
    .select()
    .from(extraAnimals)
    .where(eq(extraAnimals.snapshotId, snapshotId))
    .all();

  const systemCountByKey = new Map<string, number>();
  for (const a of animalRows) {
    const { site, sectionName, enclosureName } = effectiveLocation(a);
    const key = `${site}||${sectionName}||${enclosureName}`;
    systemCountByKey.set(key, (systemCountByKey.get(key) ?? 0) + 1);
  }
  const auditByKey = new Map(
    auditRows.map((a) => [`${a.site}||${a.sectionName}||${a.enclosureName}`, a])
  );
  const extraCountByKey = new Map<string, number>();
  for (const e of extraRows) {
    const key = `${e.site}||${e.sectionName}||${e.enclosureName}`;
    extraCountByKey.set(key, (extraCountByKey.get(key) ?? 0) + 1);
  }

  function resolveCountStatus(systemCount: number, physicalCount: number | null, extraCount: number) {
    if (physicalCount === null) return "Pending";
    if (physicalCount === systemCount) return "Match";
    if (physicalCount - systemCount === extraCount && extraCount > 0) return "Reconciled";
    return "Mismatch";
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Animal Audit");

  const originalHeaders = Object.keys(CSV_COLUMN_MAP);
  const fieldByHeader = CSV_COLUMN_MAP as Record<string, string>;
  const headerByField = Object.fromEntries(
    Object.entries(CSV_COLUMN_MAP).map(([header, field]) => [field, header])
  ) as Record<string, string>;
  const auditHeaders = [
    "Enclosure System Count",
    "Enclosure Physical Count",
    "Count Status",
    "Identifier Audit Status",
    "Audit Remarks",
    "Audited At",
    "Transferred From",
  ];

  sheet.addRow([...originalHeaders, ...auditHeaders]);
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).eachCell((cell) => (cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9D9D9" } }));

  for (const a of animalRows) {
    const loc = effectiveLocation(a);
    const key = `${loc.site}||${loc.sectionName}||${loc.enclosureName}`;
    const systemCount = systemCountByKey.get(key) ?? 0;
    const enclosureAudit = auditByKey.get(key);
    const physicalCount = enclosureAudit?.physicalCount ?? null;
    const extraCount = extraCountByKey.get(key) ?? 0;
    const countStatus = resolveCountStatus(systemCount, physicalCount, extraCount);
    const wasTransferred = Boolean(a.transferEnclosureName);

    const rowValues = originalHeaders.map((header) => {
      if (wasTransferred) {
        if (header === headerByField.site) return loc.site;
        if (header === headerByField.sectionName) return loc.sectionName;
        if (header === headerByField.enclosureName) return loc.enclosureName;
      }
      const field = fieldByHeader[header] as keyof typeof a;
      return (a[field] ?? "") as string | number | null;
    });

    const identifierStatusLabel =
      a.auditIdentifierStatus === "present"
        ? "Present"
        : a.auditIdentifierStatus === "missing"
        ? "Missing"
        : a.auditIdentifierStatus === "not_applicable"
        ? "Not Applicable"
        : "Not Reviewed";

    const transferredFromLabel = wasTransferred
      ? `${a.enclosureName ?? "?"} (${a.sectionName ?? "?"}, ${a.site ?? "?"})`
      : "";

    rowValues.push(
      systemCount,
      physicalCount ?? "",
      countStatus,
      identifierStatusLabel,
      a.auditRemarks ?? "",
      a.auditedAt ?? "",
      transferredFromLabel
    );

    const row = sheet.addRow(rowValues);

    const countStatusCell = row.getCell(originalHeaders.length + 3);
    if (countStatus === "Match") countStatusCell.fill = FILL.green;
    else if (countStatus === "Mismatch") countStatusCell.fill = FILL.red;
    else if (countStatus === "Reconciled") countStatusCell.fill = FILL.blue;
    else countStatusCell.fill = FILL.yellow;

    const identifierCell = row.getCell(originalHeaders.length + 4);
    if (identifierStatusLabel === "Present") identifierCell.fill = FILL.green;
    else if (identifierStatusLabel === "Missing") identifierCell.fill = FILL.red;
    else if (identifierStatusLabel === "Not Applicable") identifierCell.fill = FILL.gray;
    else identifierCell.fill = FILL.yellow;

    if (wasTransferred) {
      const transferredFromCell = row.getCell(originalHeaders.length + 7);
      transferredFromCell.fill = FILL.purple;
      [headerByField.site, headerByField.sectionName, headerByField.enclosureName].forEach((header) => {
        const colIndex = originalHeaders.indexOf(header) + 1;
        row.getCell(colIndex).fill = FILL.purple;
      });
    }
  }

  // Animals found physically but never in the Antz export — appended so the
  // audited file fully accounts for every animal seen on-site, not just the
  // ones the system already knew about.
  for (const e of extraRows) {
    const rowValues = originalHeaders.map((header) => {
      if (header === headerByField.site) return e.site;
      if (header === headerByField.sectionName) return e.sectionName;
      if (header === headerByField.enclosureName) return e.enclosureName;
      if (header === headerByField.commonName) return e.commonName ?? "";
      if (header === headerByField.gender) return e.gender ?? "";
      if (header === headerByField.antzAnimalId) return `EXTRA-${e.id}`;
      return "";
    });

    rowValues.push("", "", "Extra (not in system)", e.identifierNotes ?? "", e.remarks ?? "", e.recordedAt, "");

    const row = sheet.addRow(rowValues);
    row.eachCell((cell) => (cell.fill = FILL.orange));
  }

  sheet.columns.forEach((col) => {
    col.width = 18;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const safeName = snapshot.filename.replace(/\.[^.]+$/, "");

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${safeName}_audited.xlsx"`,
    },
  });
}
