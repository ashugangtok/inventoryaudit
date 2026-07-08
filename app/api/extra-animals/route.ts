import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { extraAnimals } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const snapshotId = Number(searchParams.get("snapshotId"));
  const site = searchParams.get("site") ?? "";
  const sectionName = searchParams.get("section") ?? "";
  const enclosureName = searchParams.get("enclosure") ?? "";

  const rows = db
    .select()
    .from(extraAnimals)
    .where(
      and(
        eq(extraAnimals.snapshotId, snapshotId),
        eq(extraAnimals.site, site),
        eq(extraAnimals.sectionName, sectionName),
        eq(extraAnimals.enclosureName, enclosureName)
      )
    )
    .all();

  return NextResponse.json(rows);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { snapshotId, site, sectionName, enclosureName, commonName, gender, identifierNotes, remarks } =
    body as {
      snapshotId: number;
      site: string;
      sectionName: string;
      enclosureName: string;
      commonName: string | null;
      gender: string | null;
      identifierNotes: string | null;
      remarks: string | null;
    };

  const [row] = db
    .insert(extraAnimals)
    .values({
      snapshotId,
      site,
      sectionName,
      enclosureName,
      commonName: commonName || null,
      gender: gender || null,
      identifierNotes: identifierNotes || null,
      remarks: remarks || null,
      recordedAt: new Date().toISOString(),
    })
    .returning()
    .all();

  return NextResponse.json(row);
}
