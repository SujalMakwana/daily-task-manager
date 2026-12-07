"use client";

import React, { useState, useEffect, useCallback } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { useToast } from "@/components/ui/toast";
import { useModalClose } from "@/lib/use-modal-close";
import { FormInput } from "@/components/ui/form-field";
import {
  EmployeeAssignmentItem,
  SafeUser,
  DepartmentItem,
  ProjectItem,
} from "@/lib/types";
import { ThemedDatePicker } from "@/components/ui/date-picker";
import SingleSelect from "@/components/ui/single-select";
import {
  FileSpreadsheet,
  Download,
  Printer,
  Search,
  Loader2,
  Users,
  X,
} from "lucide-react";

type GroupMode = "none" | "employee" | "project" | "client";

export default function AssignmentReportPage() {
  const { success, error } = useToast();
  const [assignments, setAssignments] = useState<EmployeeAssignmentItem[]>([]);
  const [employees, setEmployees] = useState<SafeUser[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("ALL");
  const [projectId, setProjectId] = useState("ALL");
  const [clientId, setClientId] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [groupBy, setGroupBy] = useState<GroupMode>("none");

  // Employee summary modal
  const [selectedEmployee, setSelectedEmployee] = useState<{
    id: string;
    name: string;
    rows: EmployeeAssignmentItem[];
  } | null>(null);
  const { handleBackdropMouseDown } = useModalClose(Boolean(selectedEmployee), () =>
    setSelectedEmployee(null)
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/users"),
      fetch("/api/departments"),
      fetch("/api/projects"),
      fetch("/api/clients"),
    ])
      .then(async ([uRes, dRes, pRes, cRes]) => {
        if (uRes.ok) setEmployees((await uRes.json()).users || []);
        if (dRes.ok) setDepartments((await dRes.json()).departments || []);
        if (pRes.ok) setProjects((await pRes.json()).projects || []);
        if (cRes.ok) setClients((await cRes.json()).clients || []);
      })
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (departmentId !== "ALL") params.set("departmentId", departmentId);
      if (projectId !== "ALL") params.set("projectId", projectId);
      if (clientId !== "ALL") params.set("clientId", clientId);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      const res = await fetch(`/api/assignments?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setAssignments(data.assignments || []);
      }
    } catch {
      error("Error", "Failed to load assignment report");
    } finally {
      setLoading(false);
    }
  }, [search, departmentId, projectId, clientId, statusFilter, dateFrom, dateTo, error]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCSV = () => {
    const rows: string[][] = [
      [
        "Employee Name",
        "Employee ID",
        "Department",
        "Project",
        "Client",
        "Module",
        "Assigned Date",
        "Status",
        "Assigned By",
      ],
      ...assignments.map((a) => [
        `"${a.employeeName}"`,
        `"${a.employeeId}"`,
        `"${a.departmentName}"`,
        `"${a.projectName}"`,
        `"${a.clientName}"`,
        `"${a.moduleName}"`,
        `"${a.assignedDate}"`,
        `"${a.status}"`,
        `"${a.assignedByName}"`,
      ]),
    ];
    const csv = "data:text/csv;charset=utf-8," + rows.map((r) => r.join(",")).join("\n");
    const link = document.createElement("a");
    link.href = encodeURI(csv);
    link.download = `employee_assignment_report_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    success("CSV Exported", "Assignment report downloaded.");
  };

  const handleExportExcel = () => {
    const headers = [
      "Employee Name",
      "Employee ID",
      "Department",
      "Project",
      "Client",
      "Module",
      "Assigned Date",
      "Status",
      "Assigned By",
    ];
    const html = `<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${assignments
      .map(
        (a) =>
          `<tr><td>${a.employeeName}</td><td>${a.employeeId}</td><td>${a.departmentName}</td><td>${a.projectName}</td><td>${a.clientName}</td><td>${a.moduleName}</td><td>${a.assignedDate}</td><td>${a.status}</td><td>${a.assignedByName}</td></tr>`
      )
      .join("")}</tbody></table>`;
    const blob = new Blob([`\ufeff<html><head><meta charset="UTF-8" /></head><body>${html}</body></html>`], {
      type: "application/vnd.ms-excel",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `employee_assignment_report_${new Date().toISOString().split("T")[0]}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    success("Excel Exported", "Assignment report downloaded.");
  };

  const groupedData = React.useMemo(() => {
    if (groupBy === "none") return [{ key: "All Assignments", rows: assignments }];
    const map = new Map<string, EmployeeAssignmentItem[]>();
    assignments.forEach((a) => {
      const key =
        groupBy === "employee"
          ? a.employeeName
          : groupBy === "project"
          ? `${a.projectKey} • ${a.projectName}`
          : a.clientName;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(a);
    });
    return Array.from(map.entries()).map(([key, rows]) => ({ key, rows }));
  }, [assignments, groupBy]);

  return (
    <AppShell>
      <div className="w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Users className="w-6 h-6 text-blue-600" />
              <span>Employee Project &amp; Module Assignment Report</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              View every employee&apos;s assigned projects, clients, and modules. Click any employee to inspect summary.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 print:hidden">
          <FormInput
            type="text"
            leftIcon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee, project, client..."
            className="py-1.5 text-xs"
          />
          <SingleSelect
            options={[
              { value: "ALL", label: "All Departments" },
              ...departments.map((d) => ({ value: d.id, label: d.name })),
            ]}
            value={departmentId}
            onChange={(val) => setDepartmentId(String(val))}
            isSearch
            placeholder="All Departments"
            selectStyle="py-1.5 text-xs"
          />
          <SingleSelect
            options={[
              { value: "ALL", label: "All Projects" },
              ...projects.map((p) => ({ value: p.id, label: `${p.projectKey} • ${p.name}` })),
            ]}
            value={projectId}
            onChange={(val) => setProjectId(String(val))}
            isSearch
            placeholder="All Projects"
            selectStyle="py-1.5 text-xs"
          />
          <SingleSelect
            options={[
              { value: "ALL", label: "All Clients" },
              ...clients.map((c) => ({ value: c.id, label: c.name })),
            ]}
            value={clientId}
            onChange={(val) => setClientId(String(val))}
            isSearch
            placeholder="All Clients"
            selectStyle="py-1.5 text-xs"
          />
          <SingleSelect
            options={[
              { value: "ALL", label: "All Statuses" },
              { value: "ACTIVE", label: "ACTIVE" },
              { value: "INACTIVE", label: "INACTIVE" },
            ]}
            value={statusFilter}
            onChange={(val) => setStatusFilter(String(val))}
            isSearch
            placeholder="All Statuses"
            selectStyle="py-1.5 text-xs"
          />
          <ThemedDatePicker value={dateFrom} onChange={(v) => setDateFrom(v)} compact isClearable placeholder="From Date" />
          <ThemedDatePicker value={dateTo} onChange={(v) => setDateTo(v)} compact isClearable placeholder="To Date" />
          <SingleSelect
            options={[
              { value: "none", label: "Group By: None" },
              { value: "employee", label: "Group By: Employee" },
              { value: "project", label: "Group By: Project" },
              { value: "client", label: "Group By: Client" },
            ]}
            value={groupBy}
            onChange={(val) => setGroupBy(String(val) as GroupMode)}
            isSearch
            placeholder="Group By"
            selectStyle="py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800"
          />
        </div>

        {/* Report Tables */}
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          </div>
        ) : (
          <div className="space-y-4">
            {groupedData.map((group) => (
              <div
                key={group.key}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                    {group.key}
                  </h2>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {group.rows.length} assignment{group.rows.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                        <th className="py-2.5 px-4 font-semibold">Employee</th>
                        <th className="py-2.5 px-4 font-semibold">Department</th>
                        <th className="py-2.5 px-4 font-semibold">Project</th>
                        <th className="py-2.5 px-4 font-semibold">Client</th>
                        <th className="py-2.5 px-4 font-semibold">Module</th>
                        <th className="py-2.5 px-4 font-semibold">Assigned Date</th>
                        <th className="py-2.5 px-4 font-semibold">Status</th>
                        <th className="py-2.5 px-4 font-semibold">Assigned By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {group.rows.map((a) => (
                        <tr
                          key={a.id}
                          onClick={() =>
                            setSelectedEmployee({
                              id: a.employeeId,
                              name: a.employeeName,
                              rows: assignments.filter((row) => row.employeeId === a.employeeId),
                            })
                          }
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                        >
                          <td className="py-2.5 px-4">
                            <p className="font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                              {a.employeeName}
                            </p>
                            <p className="text-[10px] font-mono text-slate-400">{a.employeeId}</p>
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                            {a.departmentName}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                            {a.projectKey} &bull; {a.projectName}
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                            {a.clientName}
                          </td>
                          <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                            {a.moduleName}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-slate-500">{a.assignedDate}</td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                a.status === "ACTIVE"
                                  ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                              }`}
                            >
                              {a.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-slate-500">{a.assignedByName}</td>
                        </tr>
                      ))}
                      {group.rows.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                            No matching employee assignments found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Employee Summary Modal */}
        {selectedEmployee && (
          <div
            onMouseDown={handleBackdropMouseDown}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          >
            <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Assignment Summary &bull; {selectedEmployee.name}
                </h3>
                <button onClick={() => setSelectedEmployee(null)} className="p-1 text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 overflow-y-auto space-y-3 text-xs">
                {selectedEmployee.rows.map((r) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {r.projectKey} &bull; {r.projectName}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">
                        Client: <strong>{r.clientName}</strong> &rarr; Module: <strong>{r.moduleName}</strong>
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">{r.assignedDate}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
