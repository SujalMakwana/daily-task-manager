import { NextResponse } from "next/server";
import { db } from "@/db";
import { modules } from "@/db/schema";
import { eq } from "drizzle-orm";

interface Params {
  params: Promise<{ id: string }>;
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const moduleId = parseInt(id, 10);
    if (isNaN(moduleId)) {
      return NextResponse.json({ error: "Invalid module ID" }, { status: 400 });
    }

    const body = await request.json();
    const { name, description, clientId, isActive } = body;

    const [updated] = await db
      .update(modules)
      .set({
        ...(name !== undefined && { name: name.trim() }),
        ...(description !== undefined && { description: description ? description.trim() : null }),
        ...(clientId !== undefined && { clientId: parseInt(clientId, 10) }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      })
      .where(eq(modules.id, moduleId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }

    return NextResponse.json({ module: updated });
  } catch (error) {
    console.error("Update module error:", error);
    return NextResponse.json({ error: "Failed to update module" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const moduleId = parseInt(id, 10);
    if (isNaN(moduleId)) {
      return NextResponse.json({ error: "Invalid module ID" }, { status: 400 });
    }

    const [deleted] = await db.delete(modules).where(eq(modules.id, moduleId)).returning();
    if (!deleted) {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete module error:", error);
    return NextResponse.json({ error: "Failed to delete module" }, { status: 500 });
  }
}
