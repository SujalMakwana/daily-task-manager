import { User, Client, Module, Task, TimeLog, Comment, Activity } from "@/db/schema";

import type { TaskStatusValue, ProjectStatusValue } from "./constants";

export type TaskStatus = TaskStatusValue | string;
export type ProjectStatus = ProjectStatusValue | string;
export type TaskDeploy = string;
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type TaskIssueType = "TASK" | "BUG" | "STORY" | "IMPROVEMENT";
export type UserRole = "ADMIN" | "MANAGER" | "EMPLOYEE" | "MEMBER";

export interface SafeUser {
  id: number | string;
  name: string;
  email: string;
  role: UserRole | string;
  departmentId?: string | null;
  departmentName?: string | null;
  designation?: string;
  managerId?: string | null;
  managerName?: string | null;
  phone?: string;
  isActive?: boolean;
  avatarUrl?: string | null;
}

export interface DepartmentItem {
  id: string;
  name: string;
  description?: string;
  workingDays: string[];
  managerId?: string | null;
  managerName?: string | null;
  employeeCount?: number;
  isActive: boolean;
}

export interface ProjectClientAssignment {
  projectClientId?: string;
  clientId: string;
  client?: { id: string; name: string; company: string } | null;
  moduleIds: string[];
  modules?: ModuleWithStats[];
}

export interface ProjectItem {
  id: string;
  projectKey: string;
  name: string;
  description?: string;
  clientId?: string | null;
  client?: { id: string; name: string; company: string } | null;
  clients?: ProjectClientAssignment[];
  clientName?: string | null;
  managerId?: string | null;
  manager?: SafeUser | null;
  teamMemberIds: string[];
  teamMembers?: SafeUser[];
  startDate?: string | null;
  deadline?: string | null;
  priority?: TaskPriority;
  status: ProjectStatus;
  clientCount?: number;
  moduleCount?: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks?: number;
  overdueTasks: number;
  overallProgress: number;
}

export interface EmployeeAssignmentItem {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeEmail: string;
  departmentId?: string | null;
  departmentName: string;
  projectId: string;
  projectName: string;
  projectKey: string;
  clientId: string;
  clientName: string;
  clientModuleId: string;
  moduleName: string;
  moduleCode?: string;
  assignedBy?: string | null;
  assignedByName: string;
  assignedDate: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface TaskAttachment {
  name: string;
  url: string;
  size?: number;
  uploadedAt?: string;
}

export interface TaskWithRelations extends Task {
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  projectId?: string | null;
  project?: ProjectItem | null;
  departmentId?: string | null;
  department?: DepartmentItem | null;
  estimatedHours?: number;
  actualHours?: number;
  completionPercentage?: number;
  employeeRemarks?: string | null;
  managerComments?: string | null;
  attachments?: TaskAttachment[];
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
  moduleCode?: string | null;
  projectId?: string | null;
  project?: ProjectItem | null;
  projectCount?: number;
  clientIds?: string[];
  clients?: Client[];
  client?: Client;
  taskCount?: number;
  totalTasks?: number;
  completedTasks?: number;
  pendingTasks?: number;
  inProgressTasks?: number;
  overdueTasks?: number;
  progress?: number;
  totalMinutes?: number;
}

export interface DailyReportItem {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  userRole?: string;
  departmentId?: string | null;
  departmentName?: string | null;
  date: string;
  completedWork: string;
  inProgressWork?: string;
  pendingTasks?: string;
  challenges?: string;
  plannedTomorrow?: string;
  totalHours: number;
  remarks?: string;
  status: "SUBMITTED" | "REVIEWED";
  managerFeedback?: string;
  reviewerName?: string | null;
  createdAt?: string;
}

export interface AppNotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt?: string;
}

export interface SessionUser {
  id: number | string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string | null;
}
