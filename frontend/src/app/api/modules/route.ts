import { NextResponse } from "next/server";
import { db } from "@/db";
import { modules, clients, tasks } from "@/db/schema";
import { asc, eq } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientIdParam = searchParams.get("clientId");

    let query = db.select().from(modules).orderBy(asc(modules.id));
    if (clientIdParam) {
      const cId = parseInt(clientIdParam, 10);
      if (!isNaN(cId)) {
        // @ts-expect-error drizzle where chaining
        query = query.where(eq(modules.clientId, cId));
      }
    }

    const allModules = await query;
    const allClients = await db.select().from(clients);
    const allTasks = await db.select().from(tasks);

    const clientMap = new Map(allClients.map((c) => [c.id, c]));

    const moduleData = allModules.map((m) => {
      const modTasks = allTasks.filter((t) => t.moduleId === m.id);
      const totalMinutes = modTasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);
      return {
        ...m,
        client: m.clientId ? clientMap.get(m.clientId) || null : null,
        taskCount: modTasks.length,
        totalMinutes,
      };
    });

    return NextResponse.json({ modules: moduleData });
  } catch (error) {
    console.error("Fetch modules error:", error);
    return NextResponse.json({ error: "Failed to fetch modules" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, description, clientId, isActive } = body;

    if (!name) {
      return NextResponse.json({ error: "Module name is required" }, { status: 400 });
    }

    const [newModule] = await db
      .insert(modules)
      .values({
        name: name.trim(),
        description: description ? description.trim() : null,
        clientId: clientId ? parseInt(clientId, 10) : null,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
      })
      .returning();

    return NextResponse.json({ module: newModule }, { status: 201 });
  } catch (error) {
    console.error("Create module error:", error);
    return NextResponse.json({ error: "Failed to create module" }, { status: 500 });
  }
}
