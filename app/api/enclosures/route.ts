import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { enclosureAudits } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function PATCH(request: NextRequest) {
  const body = await request.json();
  const { snapshotId, site, sectionName, enclosureName, physicalCount, notes } = body as {
    snapshotId: number;
    site: string;
    sectionName: string;
    enclosureName: string;
    physicalCount: number | null;
    notes: string | null;
  };

  const now = new Date().toISOString();

  const existing = db
    .select({ id: enclosureAudits.id })
    .from(enclosureAudits)
    .where(
      and(
        eq(enclosureAudits.snapshotId, snapshotId),
        eq(enclosureAudits.site, site),
        eq(enclosureAudits.sectionName, sectionName),
        eq(enclosureAudits.enclosureName, enclosureName)
      )
    )
    .get();

  if (existing) {
    db.update(enclosureAudits)
      .set({ physicalCount, notes, auditedAt: now })
      .where(eq(enclosureAudits.id, existing.id))
      .run();
  } else {
    db.insert(enclosureAudits)
      .values({ snapshotId, site, sectionName, enclosureName, physicalCount, notes, auditedAt: now })
      .run();
  }

  return NextResponse.json({ ok: true });
}
