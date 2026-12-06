"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { useToast } from "@/components/ui/toast";
import { SafeUser, DepartmentItem, SessionUser } from "@/lib/types";
import SingleSelect from "@/components/ui/single-select";
import {
  Users,
  Plus,
  Search,
  Edit2,
  ShieldCheck,
  UserCheck,
  UserCog,
  Loader2,
  X,
  CheckCircle2,
  XCircle,
} from "lucide-react";

export default function EmployeesPage() {
  const { success, error } = useToast();
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Create / Edit modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<SafeUser | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"EMPLOYEE" | "MANAGER">("EMPLOYEE");
  const [departmentId, setDepartmentId] = useState("");
  const [designation, setDesignation] = useState("");
  const [managerId, setManagerId] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const isAdmin = currentUser?.role === "ADMIN";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, uRes, dRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/users"),
        fetch("/api/departments"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setCurrentUser(me.user || null);
      }
      if (uRes.ok) {
        const ud = await uRes.json();
        setUsers(ud.users || []);
      }
      if (dRes.ok) {
        const dd = await dRes.json();
        setDepartments(dd.departments || []);
      }
    } catch {
      error("Error", "Failed to load employees");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingUser(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("EMPLOYEE");
    setDepartmentId("");
    setDesignation("");
    setManagerId("");
    setPhone("");
    setIsModalOpen(true);
  };

  const openEdit = (u: SafeUser) => {
    setEditingUser(u);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setRole(u.role === "MANAGER" ? "MANAGER" : "EMPLOYEE");
    setDepartmentId(u.departmentId || "");
    setDesignation(u.designation || "");
    setManagerId(u.managerId || "");
    setPhone(u.phone || "");
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (editingUser) {
        const res = await fetch(`/api/users/${editingUser.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            departmentId: departmentId || null,
            designation: designation.trim(),
            managerId: managerId || null,
            phone: phone.trim(),
            ...(password.trim() ? { newPassword: password.trim() } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update employee");
        success("Employee Updated", `Updated ${name.trim()}`);
      } else {
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            password,
            role,
            departmentId: departmentId || null,
            designation: designation.trim(),
            managerId: managerId || null,
            phone: phone.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create employee");
        success("Employee Created", `Created account for ${email.trim()}`);
      }
      setIsModalOpen(false);
      loadData();
    } catch (err: unknown) {
      error("Error", err instanceof Error ? err.message : "Operation failed");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u: SafeUser) => {
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: u.isActive === false }),
      });
      if (!res.ok) throw new Error("Failed to toggle status");
      success("Status Updated", `${u.name} is now ${u.isActive === false ? "Active" : "Inactive"}`);
      loadData();
    } catch {
      error("Error", "Could not change employee status");
    }
  };

  const handleRoleChange = async (u: SafeUser, newRole: "ADMIN" | "MANAGER" | "EMPLOYEE") => {
    try {
      const res = await fetch(`/api/users/${u.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update role");
      success("Role Updated", `${u.name} is now ${newRole}`);
      loadData();
    } catch (err: unknown) {
      error("Error", err instanceof Error ? err.message : "Could not update role");
    }
  };

  const managers = users.filter((u) => u.role === "MANAGER" || u.role === "ADMIN");
  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.designation && u.designation.toLowerCase().includes(q)) ||
      (u.departmentName && u.departmentName.toLowerCase().includes(q))
    );
  });

  return (
    <AppShell>
      <div className="w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Users className="w-6 h-6 text-blue-600" />
              <span>{isAdmin ? "Employees & Team Access" : "My Team Members"}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {isAdmin
                ? "Create employee accounts, assign departments and reporting managers, and manage roles."
                : "View employees assigned to your team and monitor their departments."}
            </p>
          </div>

          {isAdmin && (
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors self-start sm:self-auto cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Employee</span>
            </button>
          )}
        </div>

        {/* Search */}
        <div className="max-w-md relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, department, designation..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Table */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
          {loading ? (
            <div className="py-16 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                    <th className="py-3 px-4 font-semibold">Employee</th>
                    <th className="py-3 px-4 font-semibold">Department &amp; Designation</th>
                    <th className="py-3 px-4 font-semibold">Reporting Manager</th>
                    <th className="py-3 px-4 font-semibold">Role</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    {isAdmin && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filtered.map((u) => (
                    <tr key={`${u.role}-${u.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{u.name}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {u.departmentName || "Unassigned"}
                        </p>
                        {u.designation && (
                          <p className="text-[11px] text-slate-500">{u.designation}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {u.managerName || "—"}
                      </td>
                      <td className="py-3 px-4">
                        {isAdmin && u.email !== currentUser?.email ? (
                          <div className="w-32">
                            <SingleSelect
                              options={["EMPLOYEE", "MANAGER", "ADMIN"]}
                              value={u.role === "MEMBER" ? "EMPLOYEE" : u.role}
                              onChange={(val) =>
                                handleRoleChange(u, String(val) as "ADMIN" | "MANAGER" | "EMPLOYEE")
                              }
                              isSearch
                              selectStyle="py-1 text-xs font-semibold"
                            />
                          </div>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              u.role === "ADMIN"
                                ? "bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300"
                                : u.role === "MANAGER"
                                ? "bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {u.role === "ADMIN" ? (
                              <ShieldCheck className="w-3 h-3" />
                            ) : u.role === "MANAGER" ? (
                              <UserCog className="w-3 h-3" />
                            ) : (
                              <UserCheck className="w-3 h-3" />
                            )}
                            {u.role}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {u.role === "ADMIN" ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Active
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!isAdmin}
                            onClick={() => isAdmin && handleToggleActive(u)}
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              u.isActive !== false
                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                            } ${isAdmin ? "cursor-pointer" : ""}`}
                          >
                            {u.isActive !== false ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <XCircle className="w-3 h-3" />
                            )}
                            <span>{u.isActive !== false ? "Active" : "Inactive"}</span>
                          </button>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => openEdit(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={isAdmin ? 6 : 5} className="py-10 text-center text-xs text-slate-400">
                        No employees found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create / Edit Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {editingUser ? `Edit Employee: ${editingUser.name}` : "Create Employee Account"}
                </h2>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      disabled={Boolean(editingUser)}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">
                      {editingUser ? "Reset Password (optional)" : "Login Password *"}
                    </label>
                    <input
                      type="password"
                      required={!editingUser}
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={editingUser ? "Leave blank to keep current" : "Min 6 characters"}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm"
                    />
                  </div>
                  {!editingUser && (
                    <div>
                      <label className="block font-semibold mb-1">Role</label>
                      <SingleSelect
                        options={[
                          { value: "EMPLOYEE", label: "Employee" },
                          { value: "MANAGER", label: "Manager / Team Leader" },
                        ]}
                        value={role}
                        onChange={(val) => setRole(String(val) as "EMPLOYEE" | "MANAGER")}
                        isSearch
                        selectStyle="py-2 text-sm"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Department</label>
                    <SingleSelect
                      options={[
                        { value: "", label: "-- Select Department --" },
                        ...departments.map((d) => ({ value: d.id, label: d.name })),
                      ]}
                      value={departmentId}
                      onChange={(val) => setDepartmentId(String(val))}
                      isSearch
                      placeholder="-- Select Department --"
                      selectStyle="py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Designation</label>
                    <input
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g. Software Engineer"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Reporting Manager</label>
                    <SingleSelect
                      options={[
                        { value: "", label: "-- None --" },
                        ...managers
                          .filter((m) => String(m.id) !== String(editingUser?.id))
                          .map((m) => ({
                            value: String(m.id),
                            label: `${m.name} (${m.role})`,
                          })),
                      ]}
                      value={managerId}
                      onChange={(val) => setManagerId(String(val))}
                      isSearch
                      placeholder="-- None --"
                      selectStyle="py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Phone</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingUser ? "Save Changes" : "Create Account"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
