import { NextResponse } from "next/server";
import { db } from "@/db";
import { tasks, clients, modules, users, timeLogs, comments, activities } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { calculateMinutesFromTimes } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const taskId = parseInt(id, 10);
    if (isNaN(taskId)) {
      return NextResponse.json({ error: "Invalid task ID" }, { status: 400 });
    }

    const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const [client] = await db.select().from(clients).where(eq(clients.id, task.clientId)).limit(1);
    const [moduleData] = task.moduleId
      ? await db.select().from(modules).where(eq(modules.id, task.moduleId)).limit(1)
      : [null];
    const [assignee] = task.assigneeId
      ? await db.select().from(users).where(eq(users.id, task.assigneeId)).limit(1)
      : [null];

    const logs = await db
      .select()
      .from(timeLogs)
      .where(eq(timeLogs.taskId, taskId))
      .orderBy(desc(timeLogs.createdAt));

    const taskComments = await db
      .select({
        id: comments.id,
        taskId: comments.taskId,
        userId: comments.userId,
        text: comments.text,
        createdAt: comments.createdAt,
        userName: users.name,
        userEmail: users.email,
        userAvatar: users.avatarUrl,
      })
      .from(comments)
      .leftJoin(users, eq(comments.userId, users.id))
      .where(eq(comments.taskId, taskId))
      .orderBy(desc(comments.createdAt));

    const taskActivities = await db
      .select({
        id: activities.id,
        taskId: activities.taskId,
        userId: activities.userId,
        action: activities.action,
        details: activities.details,
        createdAt: activities.createdAt,
        userName: users.name,
      })
      .from(activities)
      .leftJoin(users, eq(activities.userId, users.id))
      .where(eq(activities.taskId, taskId))
      .orderBy(desc(activities.createdAt));

    return NextResponse.json({
      task: {
        ...task,
        client,
        module: moduleData,
        assignee,
        timeLogs: logs,
        comments: taskComments,
        activities: taskActivities,
      },
    });
  } catch (error) {
    console.error("Fetch task detail error:", error);
    return NextResponse.json({ error: "Failed to fetch task" }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const taskId = parseInt(id, 10);
    if (isNaN(taskId)) {
      return NextResponse.json({ error: "Invalid task ID" }, { status: 400 });
    }

    const user = await getCurrentUser();
    const body = await request.json();

    const [existing] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const {
      title,
      description,
      date,
      clientId,
      moduleId,
      assigneeId,
      status,
      deploy,
      priority,
      issueType,
      storyPoints,
      startTime,
      endTime,
      totalMinutes,
    } = body;

    let computedTotalMinutes = existing.totalMinutes;

    if (totalMinutes !== undefined) {
      computedTotalMinutes = totalMinutes;
    } else if (startTime !== undefined && endTime !== undefined) {
      if (startTime && endTime) {
        computedTotalMinutes = calculateMinutesFromTimes(startTime, endTime);
      }
    }

    const [updated] = await db
      .update(tasks)
      .set({
        ...(title !== undefined && { title: title.trim() }),
        ...(description !== undefined && { description: description ? description.trim() : null }),
        ...(date !== undefined && { date }),
        ...(clientId !== undefined && { clientId: parseInt(clientId, 10) }),
        ...(moduleId !== undefined && { moduleId: moduleId ? parseInt(moduleId, 10) : null }),
        ...(assigneeId !== undefined && { assigneeId: assigneeId ? parseInt(assigneeId, 10) : null }),
        ...(status !== undefined && { status }),
        ...(deploy !== undefined && { deploy: deploy || null }),
        ...(priority !== undefined && { priority }),
        ...(issueType !== undefined && { issueType }),
        ...(storyPoints !== undefined && {
          storyPoints: storyPoints !== null && storyPoints !== "" ? parseInt(String(storyPoints), 10) : null,
        }),
        ...(startTime !== undefined && { startTime }),
        ...(endTime !== undefined && { endTime }),
        totalMinutes: computedTotalMinutes,
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, taskId))
      .returning();

    // Log status change if status changed
    const actorUserId = user?.id ? Number(user.id) : null;
    if (status && status !== existing.status) {
      await db.insert(activities).values({
        taskId,
        userId: actorUserId,
        action: "STATUS_CHANGE",
        details: `Changed status from ${existing.status} to ${status}`,
      });
    }

    // Log deploy change
    if (deploy !== undefined && deploy !== existing.deploy) {
      await db.insert(activities).values({
        taskId,
        userId: actorUserId,
        action: "DEPLOY_CHANGE",
        details: `Changed deploy status from ${existing.deploy || "None"} to ${deploy || "None"}`,
      });
    }

    // Log priority change
    if (priority && priority !== existing.priority) {
      await db.insert(activities).values({
        taskId,
        userId: actorUserId,
        action: "PRIORITY_CHANGE",
        details: `Changed priority from ${existing.priority} to ${priority}`,
      });
    }

    return NextResponse.json({ task: updated });
  } catch (error) {
    console.error("Update task error:", error);
    return NextResponse.json({ error: "Failed to update task" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const taskId = parseInt(id, 10);
    if (isNaN(taskId)) {
      return NextResponse.json({ error: "Invalid task ID" }, { status: 400 });
    }

    const [deleted] = await db.delete(tasks).where(eq(tasks.id, taskId)).returning();
    if (!deleted) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete task error:", error);
    return NextResponse.json({ error: "Failed to delete task" }, { status: 500 });
  }
}
