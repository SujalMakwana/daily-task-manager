import { NextResponse } from "next/server";
import { db } from "@/db";
import { tasks, timeLogs, activities } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { calculateMinutesFromTimes, formatMinutes } from "@/lib/utils";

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
    const body = await request.json();
    const { startTime, endTime, minutes: customMinutes, note } = body;

    let minutes = customMinutes;
    if ((minutes === undefined || minutes === null) && startTime && endTime) {
      minutes = calculateMinutesFromTimes(startTime, endTime);
    }

    if (!minutes || minutes <= 0) {
      return NextResponse.json({ error: "Valid minutes or start/end time required" }, { status: 400 });
    }

    const [log] = await db
      .insert(timeLogs)
      .values({
        taskId,
        startTime: startTime || "--:--",
        endTime: endTime || "--:--",
        minutes: parseInt(minutes, 10),
        note: note ? note.trim() : null,
      })
      .returning();

    // Recalculate total minutes for this task
    const allLogs = await db.select().from(timeLogs).where(eq(timeLogs.taskId, taskId));
    const newTotalMinutes = allLogs.reduce((sum, l) => sum + (l.minutes || 0), 0);

    const [updatedTask] = await db
      .update(tasks)
      .set({
        totalMinutes: newTotalMinutes,
        updatedAt: new Date(),
      })
      .where(eq(tasks.id, taskId))
      .returning();

    await db.insert(activities).values({
      taskId,
      userId: user?.id ? Number(user.id) : null,
      action: "TIME_LOGGED",
      details: `Logged ${formatMinutes(minutes)}${note ? ` (${note})` : ""}`,
    });

    return NextResponse.json({ timeLog: log, task: updatedTask });
  } catch (error) {
    console.error("Create time log error:", error);
    return NextResponse.json({ error: "Failed to log time" }, { status: 500 });
  }
}
