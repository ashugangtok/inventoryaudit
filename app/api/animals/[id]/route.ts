import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { animals } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const animalId = Number((await params).id);
  const body = await request.json();

  const updates: Partial<typeof animals.$inferInsert> = {};

  if ("auditIdentifierStatus" in body) {
    const status: string | null = body.auditIdentifierStatus ?? null;
    if (status !== null && !["present", "missing", "not_applicable"].includes(status)) {
      return NextResponse.json({ error: "Invalid auditIdentifierStatus" }, { status: 400 });
    }
    updates.auditIdentifierStatus = status as "present" | "missing" | "not_applicable" | null;
    updates.auditedAt = new Date().toISOString();
  }

  if ("auditRemarks" in body) {
    updates.auditRemarks = body.auditRemarks ?? null;
  }

  if ("transfer" in body) {
    const transfer = body.transfer as
      | { site: string; sectionName: string; enclosureName: string; remarks: string | null }
      | null;
    if (transfer) {
      updates.transferSite = transfer.site;
      updates.transferSectionName = transfer.sectionName;
      updates.transferEnclosureName = transfer.enclosureName;
      updates.transferRemarks = transfer.remarks ?? null;
      updates.transferredAt = new Date().toISOString();
    } else {
      updates.transferSite = null;
      updates.transferSectionName = null;
      updates.transferEnclosureName = null;
      updates.transferRemarks = null;
      updates.transferredAt = null;
    }
  }

  if (Object.keys(updates).length > 0) {
    db.update(animals).set(updates).where(eq(animals.id, animalId)).run();
  }

  return NextResponse.json({ ok: true });
}
