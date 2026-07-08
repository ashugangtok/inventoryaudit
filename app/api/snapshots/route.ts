import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { snapshots } from "@/db/schema";
import { desc } from "drizzle-orm";
import { ingestCsv } from "@/lib/csv/parseCsv";

export async function GET() {
  const rows = db.select().from(snapshots).orderBy(desc(snapshots.id)).all();
  return NextResponse.json(rows);
}

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  const csvText = await file.text();
  if (!csvText.trim()) {
    return NextResponse.json({ error: "File is empty" }, { status: 400 });
  }

  const result = ingestCsv(csvText, file.name);
  return NextResponse.json(result);
}
