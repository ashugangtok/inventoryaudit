import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { animals } from "@/db/schema";
import { eq } from "drizzle-orm";
import { effectiveLocation } from "@/lib/audit";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const snapshotId = Number((await params).id);
  const { searchParams } = new URL(request.url);
  const site = searchParams.get("site") ?? "";
  const sectionName = searchParams.get("section") ?? "";
  const enclosureName = searchParams.get("enclosure") ?? "";

  const rows = db.select().from(animals).where(eq(animals.snapshotId, snapshotId)).all();

  const matching = rows.filter((a) => {
    const loc = effectiveLocation(a);
    return loc.site === site && loc.sectionName === sectionName && loc.enclosureName === enclosureName;
  });

  return NextResponse.json(matching);
}
