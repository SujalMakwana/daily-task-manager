import { NextResponse } from "next/server";
import { db } from "@/db";
import { admins, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [allAdmins, allUsers] = await Promise.all([
      db.select().from(admins),
      db.select().from(users),
    ]);

    const safeUsers = [
      ...allAdmins.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        role: "ADMIN" as const,
        avatarUrl: a.avatarUrl,
      })),
      ...allUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: "MEMBER" as const,
        avatarUrl: u.avatarUrl,
      })),
    ];

    return NextResponse.json({ users: safeUsers });
  } catch (error) {
    console.error("Fetch users error:", error);
    return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
  }
}
