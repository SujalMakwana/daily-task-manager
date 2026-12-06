import { NextResponse } from "next/server";
import { db } from "@/db";
import { tasks, timeLogs, activities } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentTimeHHMM } from "@/lib/utils";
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
    const body = await request.json();
    const { action } = body; // "start" or "stop"

    const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const currentTime = getCurrentTimeHHMM();

    if (action === "start") {
      const updates: Partial<typeof tasks.$inferInsert> = {
        isTimerRunning: true,
        timerStartedAt: new Date(),
        updatedAt: new Date(),
      };

      if (!task.startTime) {
        updates.startTime = currentTime;
      }

      if (task.status === "TODO") {
        updates.status = "IN_PROGRESS";
      }

      const [updated] = await db.update(tasks).set(updates).where(eq(tasks.id, taskId)).returning();

      await db.insert(activities).values({
        taskId,
        userId: user?.id ? Number(user.id) : null,
        action: "TIMER_STARTED",
        details: `Started timer at ${currentTime}`,
      });

      return NextResponse.json({ task: updated });
    } else if (action === "stop") {
      if (!task.isTimerRunning) {
        return NextResponse.json({ task });
      }

      const startedAt = task.timerStartedAt ? new Date(task.timerStartedAt) : new Date();
      const now = new Date();
      const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000));
      // At least 1 minute if run for > 15s, or exact minutes
      const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));

      const startTimeStr = task.startTime || currentTime;
      const endTimeStr = currentTime;

      const newTotal = (task.totalMinutes || 0) + elapsedMinutes;

      const [updated] = await db
        .update(tasks)
        .set({
          isTimerRunning: false,
          timerStartedAt: null,
          endTime: endTimeStr,
          totalMinutes: newTotal,
          updatedAt: new Date(),
        })
        .where(eq(tasks.id, taskId))
        .returning();

      const [log] = await db
        .insert(timeLogs)
        .values({
          taskId,
          startTime: startTimeStr,
          endTime: endTimeStr,
          minutes: elapsedMinutes,
          note: `Timer session (${elapsedMinutes}m)`,
        })
        .returning();

      await db.insert(activities).values({
        taskId,
        userId: user?.id ? Number(user.id) : null,
        action: "TIMER_STOPPED",
        details: `Stopped timer: added ${elapsedMinutes}m to total time`,
      });

      return NextResponse.json({ task: updated, timeLog: log });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Timer error:", error);
    return NextResponse.json({ error: "Failed to update timer" }, { status: 500 });
  }
}
