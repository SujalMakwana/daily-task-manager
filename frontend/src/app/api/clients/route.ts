import { NextResponse } from "next/server";
import { db } from "@/db";
import { clients, modules, tasks } from "@/db/schema";
import { asc } from "drizzle-orm";

export async function GET() {
  try {
    const allClients = await db.select().from(clients).orderBy(asc(clients.id));
    const allModules = await db.select().from(modules);
    const allTasks = await db.select().from(tasks);

    const clientData = allClients.map((client) => {
      const clientMods = allModules.filter((m) => m.clientId === client.id);
      const clientTasks = allTasks.filter((t) => t.clientId === client.id);
      const totalMinutes = clientTasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);

      return {
        ...client,
        modules: clientMods,
        taskCount: clientTasks.length,
        totalMinutes,
      };
    });

    return NextResponse.json({ clients: clientData });
  } catch (error) {
    console.error("Fetch clients error:", error);
    return NextResponse.json({ error: "Failed to fetch clients" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, company, email, phone, isActive } = body;

    if (!name || !company) {
      return NextResponse.json({ error: "Name and company are required" }, { status: 400 });
    }

    const [newClient] = await db
      .insert(clients)
      .values({
        name: name.trim(),
        company: company.trim(),
        email: email ? email.trim() : null,
        phone: phone ? phone.trim() : null,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
      })
      .returning();

    return NextResponse.json({ client: newClient }, { status: 201 });
  } catch (error) {
    console.error("Create client error:", error);
    return NextResponse.json({ error: "Failed to create client" }, { status: 500 });
  }
}
