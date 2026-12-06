import { NextResponse } from "next/server";
import { db } from "@/db";
import { admins, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (currentUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
    }

    const { id } = await params;
    const targetId = Number(id);
    const body = await request.json();
    const { role } = body;

    if (role !== "ADMIN" && role !== "MEMBER") {
      return NextResponse.json({ error: "Role must be ADMIN or MEMBER" }, { status: 400 });
    }

    if (role === "MEMBER") {
      const [adminRecord] = await db
        .select()
        .from(admins)
        .where(eq(admins.id, targetId))
        .limit(1);

      if (!adminRecord) {
        return NextResponse.json({ error: "Admin not found" }, { status: 404 });
      }
      if (adminRecord.email === currentUser.email) {
        return NextResponse.json({ error: "You cannot remove your own admin access" }, { status: 400 });
      }
      const allAdmins = await db.select().from(admins);
      if (allAdmins.length <= 1) {
        return NextResponse.json({ error: "At least one admin must remain in the workspace" }, { status: 400 });
      }

      const [createdUser] = await db
        .insert(users)
        .values({
          name: adminRecord.name,
          email: adminRecord.email,
          password: adminRecord.password,
          role: "MEMBER",
          avatarUrl: adminRecord.avatarUrl,
        })
        .returning();

      await db.delete(admins).where(eq(admins.id, targetId));

      return NextResponse.json({
        user: {
          id: createdUser.id,
          name: createdUser.name,
          email: createdUser.email,
          role: "MEMBER",
          avatarUrl: createdUser.avatarUrl,
        },
      });
    }

    const [userRecord] = await db
      .select()
      .from(users)
      .where(eq(users.id, targetId))
      .limit(1);

    if (!userRecord) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const [createdAdmin] = await db
      .insert(admins)
      .values({
        name: userRecord.name,
        email: userRecord.email,
        password: userRecord.password,
        avatarUrl: userRecord.avatarUrl,
      })
      .returning();

    await db.delete(users).where(eq(users.id, targetId));

    return NextResponse.json({
      user: {
        id: createdAdmin.id,
        name: createdAdmin.name,
        email: createdAdmin.email,
        role: "ADMIN",
        avatarUrl: createdAdmin.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Update user role error:", error);
    return NextResponse.json({ error: "Failed to update user role" }, { status: 500 });
  }
}
