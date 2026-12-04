import { User, Client, Module, Task, TimeLog, Comment, Activity } from "@/db/schema";

import type { TaskStatusValue, DeployValue } from "./constants";

export type TaskStatus = TaskStatusValue | string;
export type TaskDeploy = DeployValue | string;
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type TaskIssueType = "TASK" | "BUG" | "STORY" | "IMPROVEMENT";
export type UserRole = "ADMIN" | "MEMBER";

export interface SafeUser {
  id: number;
  name: string;
  email: string;
  role: UserRole | string;
  avatarUrl?: string | null;
}

export interface TaskWithRelations extends Task {
  client?: Client;
  module?: Module | null;
  assignee?: SafeUser | null;
  timeLogs?: TimeLog[];
  comments?: (Comment & { user?: User; userName?: string; userEmail?: string; userAvatar?: string | null })[];
  activities?: (Activity & { userName?: string })[];
}

export interface ClientWithStats extends Client {
  modules?: Module[];
  taskCount?: number;
  totalMinutes?: number;
}

export interface ModuleWithStats extends Module {
  client?: Client;
  taskCount?: number;
  totalMinutes?: number;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string | null;
}
