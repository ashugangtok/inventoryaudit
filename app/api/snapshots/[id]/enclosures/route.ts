import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { animals, enclosureAudits, extraAnimals } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hasIdentifierHint, effectiveLocation } from "@/lib/audit";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const snapshotId = Number((await params).id);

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

  const auditByKey = new Map(
    auditRows.map((a) => [`${a.site}||${a.sectionName}||${a.enclosureName}`, a])
  );
  const extraCountByKey = new Map<string, number>();
  for (const e of extraRows) {
    const key = `${e.site}||${e.sectionName}||${e.enclosureName}`;
    extraCountByKey.set(key, (extraCountByKey.get(key) ?? 0) + 1);
  }

  const groups = new Map<
    string,
    {
      site: string;
      sectionName: string;
      enclosureName: string;
      systemCount: number;
      identifierHintCount: number;
      auditedCount: number;
    }
  >();

  for (const a of animalRows) {
    const { site, sectionName, enclosureName } = effectiveLocation(a);
    const key = `${site}||${sectionName}||${enclosureName}`;
    const existing = groups.get(key) ?? {
      site,
      sectionName,
      enclosureName,
      systemCount: 0,
      identifierHintCount: 0,
      auditedCount: 0,
    };
    existing.systemCount += 1;
    if (hasIdentifierHint(a)) existing.identifierHintCount += 1;
    if (a.auditIdentifierStatus) existing.auditedCount += 1;
    groups.set(key, existing);
  }

  const result = Array.from(groups.entries())
    .map(([key, g]) => {
      const audit = auditByKey.get(key);
      const physicalCount = audit?.physicalCount ?? null;
      const extraAnimalsCount = extraCountByKey.get(key) ?? 0;

      let countStatus: "pending" | "match" | "mismatch" | "reconciled" = "pending";
      if (physicalCount !== null) {
        if (physicalCount === g.systemCount) countStatus = "match";
        else if (physicalCount - g.systemCount === extraAnimalsCount && extraAnimalsCount > 0) {
          countStatus = "reconciled";
        } else {
          countStatus = "mismatch";
        }
      }

      return {
        site: g.site,
        sectionName: g.sectionName,
        enclosureName: g.enclosureName,
        systemCount: g.systemCount,
        identifierHintCount: g.identifierHintCount,
        auditedCount: g.auditedCount,
        totalCount: g.systemCount,
        physicalCount,
        extraAnimalsCount,
        countStatus,
        notes: audit?.notes ?? null,
        auditedAt: audit?.auditedAt ?? null,
      };
    })
    .sort((a, b) =>
      a.site.localeCompare(b.site) ||
      a.sectionName.localeCompare(b.sectionName) ||
      a.enclosureName.localeCompare(b.enclosureName)
    );

  return NextResponse.json(result);
}
