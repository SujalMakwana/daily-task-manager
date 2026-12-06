import { NextResponse } from "next/server";
import { db } from "@/db";
import { admins, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser, createSessionToken, setSessionCookie } from "@/lib/auth";
import bcrypt from "bcryptjs";

export async function PUT(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, currentPassword, newPassword } = body;

    const currentUserId = Number(currentUser.id);
    const isAdmin = currentUser.role === "ADMIN";
    const [dbAccount] = isAdmin
      ? await db.select().from(admins).where(eq(admins.id, currentUserId)).limit(1)
      : await db.select().from(users).where(eq(users.id, currentUserId)).limit(1);

    if (!dbAccount) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updates: { name?: string; password?: string } = {};

    if (name && name.trim()) {
      updates.name = name.trim();
    }

    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json({ error: "Current password is required to set new password" }, { status: 400 });
      }

      const isMatch = await bcrypt.compare(currentPassword, dbAccount.password);
      if (!isMatch) {
        return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
      }

      if (newPassword.length < 6) {
        return NextResponse.json({ error: "New password must be at least 6 characters" }, { status: 400 });
      }

      updates.password = await bcrypt.hash(newPassword, 10);
    }

    const [updatedAccount] = isAdmin
      ? await db.update(admins).set(updates).where(eq(admins.id, currentUserId)).returning()
      : await db.update(users).set(updates).where(eq(users.id, currentUserId)).returning();

    const sessionUser = {
      id: updatedAccount.id,
      name: updatedAccount.name,
      email: updatedAccount.email,
      role: (isAdmin ? "ADMIN" : "MEMBER") as "ADMIN" | "MEMBER",
      avatarUrl: updatedAccount.avatarUrl,
    };

    const token = await createSessionToken(sessionUser);
    await setSessionCookie(token);

    return NextResponse.json({ success: true, user: sessionUser });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}

export { PUT as PATCH };
