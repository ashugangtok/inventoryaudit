import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { extraAnimals } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const extraAnimalId = Number((await params).id);
  db.delete(extraAnimals).where(eq(extraAnimals.id, extraAnimalId)).run();
  return NextResponse.json({ ok: true });
}
