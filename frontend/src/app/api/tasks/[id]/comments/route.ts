import { NextResponse } from "next/server";
import { db } from "@/db";
import { comments, activities, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const taskId = parseInt(id, 10);
    if (isNaN(taskId)) {
      return NextResponse.json({ error: "Invalid task ID" }, { status: 400 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { text } = body;
    if (!text || !text.trim()) {
      return NextResponse.json({ error: "Comment text cannot be empty" }, { status: 400 });
    }

    const userIdNum = Number(user.id);
    const [comment] = await db
      .insert(comments)
      .values({
        taskId,
        userId: userIdNum,
        text: text.trim(),
      })
      .returning();

    await db.insert(activities).values({
      taskId,
      userId: userIdNum,
      action: "COMMENT_ADDED",
      details: `Added a comment: "${text.trim().slice(0, 40)}..."`,
    });

    const [commentUser] = await db.select().from(users).where(eq(users.id, userIdNum)).limit(1);

    return NextResponse.json({
      comment: {
        ...comment,
        userName: commentUser?.name || user.name,
        userEmail: commentUser?.email || user.email,
        userAvatar: commentUser?.avatarUrl || user.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Create comment error:", error);
    return NextResponse.json({ error: "Failed to add comment" }, { status: 500 });
  }
}
