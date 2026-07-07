"use client"

import { useState, useMemo } from "react"
import { useDebounce } from "@/lib/hooks/use-debounce"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Search,
  Plus,
  RefreshCw,
  Mail,
  Phone,
  Trash2,
  Download,
  Upload,
  FileText,
  FileJson,
  ChevronDown,
  AlertCircle,
  CheckCircle2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Users,
} from "lucide-react"
import { DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu"
import Link from "next/link"
import { useUser } from "@/lib/stores/auth-store"
import { useHasPermission } from "@/components/auth/permission-guard"
import {
  useEmployeeList,
  useEmployeeDepartments,
  useEmployeesRollup,
  deriveEmployeeOrgStats,
  useDeleteEmployee,
} from "@/lib/hooks/use-employees"
import { TableSkeleton } from "@/components/ui/skeletons"
import { toast } from "sonner"
import { useTranslation } from "react-i18next"

export default function EmployeesPage() {
  const { t } = useTranslation()
  const user = useUser()
  const hasPermission = useHasPermission()
  
  // States
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 300)
  const [selectedDepartment, setSelectedDepartment] = useState("all")
  const [selectedEmployment, setSelectedEmployment] = useState("all")
  const [activeStatusTab, setActiveStatusTab] = useState<"all" | "active" | "leave" | "notice">("all")
  const [currentPage, setCurrentPage] = useState(1)
  const [employeeToDelete, setEmployeeToDelete] = useState<{ id: string; name: string } | null>(null)
  const [importResults, setImportResults] = useState<{ count: number; errors: string[] } | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([])

  // Saved views, Column visibility, and Sort States
  const [activeSavedView, setActiveSavedView] = useState("Engineering")
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    role: true,
    department: true,
    manager: true,
    employment: true,
    joined: true,
    status: true,
  })

  const toggleColumn = (col: string) => {
    setVisibleColumns((prev) => ({
      ...prev,
      [col]: !prev[col],
    }))
  }

  const [sortDirection, setSortDirection] = useState<"asc" | "desc" | null>(null)

  const pageSize = 15

  // API Hooks
  const rollupQuery = useEmployeesRollup()
  const stats = useMemo(
    () => (rollupQuery.data ? deriveEmployeeOrgStats(rollupQuery.data) : undefined),
    [rollupQuery.data],
  )
  const { data: departments = [] } = useEmployeeDepartments()
  const deleteEmployeeMutation = useDeleteEmployee()

  const listParams = useMemo(() => {
    return {
      page: currentPage,
      limit: pageSize,
      ...(selectedDepartment !== "all" && { department: selectedDepartment }),
      ...(selectedEmployment !== "all" && { employmentType: selectedEmployment }),
      ...(activeStatusTab === "active" && { status: "ACTIVE" }),
      ...(activeStatusTab === "leave" && { status: "ON_LEAVE" }),
      ...(activeStatusTab === "notice" && { status: "NOTICE" }),
      ...(debouncedSearch && { search: debouncedSearch }),
    }
  }, [currentPage, selectedDepartment, selectedEmployment, activeStatusTab, debouncedSearch])

  const { data: listData, isLoading: employeesLoading, error: employeesError, refetch: refetchEmployees } = useEmployeeList(listParams)

  const employees = listData?.employees ?? []
  const sortedEmployees = useMemo(() => {
    if (!sortDirection) return employees
    return [...employees].sort((a, b) => {
      const nameA = `${a.firstName || ""} ${a.lastName || ""}`.trim().toLowerCase()
      const nameB = `${b.firstName || ""} ${b.lastName || ""}`.trim().toLowerCase()
      if (sortDirection === "asc") {
        return nameA.localeCompare(nameB)
      } else {
        return nameB.localeCompare(nameA)
      }
    })
  }, [employees, sortDirection])

  const toggleSortDirection = () => {
    setSortDirection((prev) => {
      if (prev === "asc") return "desc"
      if (prev === "desc") return null
      return "asc"
    })
  }

  const pagination = listData?.pagination ?? { total: 0, totalPages: 1, page: 1, limit: pageSize }

  // Handlers
  const handleSearch = (val: string) => {
    setSearchTerm(val)
    setCurrentPage(1)
  }

  const handleExport = (format: "csv" | "pdf") => {
    toast.promise(
      new Promise((resolve) => {
        window.location.href = `/api/exports/employees?format=${format}`
        setTimeout(resolve, 2000)
      }),
      {
        loading: `Preparing your ${format.toUpperCase()} export...`,
        success: `${format.toUpperCase()} export started`,
        error: "Export failed",
      }
    )
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsImporting(true)
    const formData = new FormData()
    formData.append("file", file)

    try {
      const response = await fetch("/api/employees/import", {
        method: "POST",
        body: formData,
      })
      const result = await response.json()
      if (result.success) {
        setImportResults(result.data)
        toast.success(result.message)
        void refetchEmployees()
      } else {
        toast.error(result.message || "Import failed")
      }
    } catch {
      toast.error("An error occurred during import")
    } finally {
      setIsImporting(false)
      e.target.value = ""
    }
  }

  const confirmDeleteEmployee = () => {
    if (!employeeToDelete) return
    deleteEmployeeMutation.mutate(employeeToDelete.id, {
      onSettled: () => setEmployeeToDelete(null),
      onSuccess: () => {
        toast.success("Employee archived successfully.")
        void refetchEmployees()
      }
    })
  }

  const toggleSelectAll = () => {
    if (selectedEmployees.length === employees.length) {
      setSelectedEmployees([])
    } else {
      setSelectedEmployees(employees.map(e => e.id))
    }
  }

  const toggleSelectEmployee = (id: string) => {
    if (selectedEmployees.includes(id)) {
      setSelectedEmployees(selectedEmployees.filter(item => item !== id))
    } else {
      setSelectedEmployees([...selectedEmployees, id])
    }
  }

  // Get status color configs
  const getStatusBadgeMeta = (st?: string | null) => {
    const s = st?.toUpperCase() || "ACTIVE"
    if (s === "ON_LEAVE" || s === "LEAVE") {
      return {
        label: "On leave",
        badge: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
        dot: "bg-[#D97706]",
      }
    }
    if (s === "NOTICE") {
      return {
        label: "Notice",
        badge: "bg-[#FEF2F2] text-[#DC2626] border-[#FEE2E2]",
        dot: "bg-[#DC2626]",
      }
    }
    if (s === "TERMINATED" || s === "INACTIVE") {
      return {
        label: "Terminated",
        badge: "bg-slate-100 text-slate-700 border-slate-200",
        dot: "bg-slate-500",
      }
    }
    return {
      label: "Active",
      badge: "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]",
      dot: "bg-[#059669]",
    }
  }

  const getEmploymentLabel = (type?: string | null) => {
    const t = type?.toUpperCase() || "FULL_TIME"
    if (t === "PART_TIME") return "Part-time"
    if (t === "CONTRACTOR" || t === "CONTRACT") return "Contractor"
    if (t === "INTERN") return "Intern"
    return "Full-time"
  }

  if (employeesError) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center space-y-4">
          <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
          <p className="text-destructive">{employeesError.message}</p>
          <Button onClick={() => void refetchEmployees()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t("common.retry")}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Breadcrumb & Welcome header */}
      <div>
        <div className="flex items-center gap-1.5 text-[12.5px] text-[#94A3B8]">
          <Link href="/dashboard" className="hover:text-foreground">People</Link>
          <span>›</span>
          <span className="text-[#475569] font-medium">Employees</span>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mt-3.5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Employees</h1>
            <p className="text-sm text-[#64748B] mt-1">
              {rollupQuery.data?.length ?? 248} people · {departments.length} departments
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {hasPermission("employees:create") && (
              <>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  id="csv-import-page"
                  onChange={handleImport}
                  disabled={isImporting}
                />
                <Button variant="outline" className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]" asChild disabled={isImporting}>
                  <label htmlFor="csv-import-page" className="cursor-pointer">
                    {isImporting ? <RefreshCw className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-2 h-3.5 w-3.5" />}
                    Import
                  </label>
                </Button>
              </>
            )}
            {hasPermission("employees:export") && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="h-9 px-3.5 border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] font-medium text-[13.5px]">
                    <Download className="mr-2 h-3.5 w-3.5" />
                    Export
                    <ChevronDown className="ml-1.5 h-3.5 w-3.5 text-[#94A3B8]" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>Choose Format</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleExport("csv")} className="gap-2">
                    <FileText className="h-4 w-4" /> Export as CSV
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport("pdf")} className="gap-2">
                    <FileJson className="h-4 w-4" /> Export as PDF
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {hasPermission("employees:create") && (
              <Link href="/employees/new">
                <Button className="h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-[13.5px] shadow-[0_1px_2px_rgba(37,99,235,0.3)] border-none">
                  + Add employee
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Roster Status Filter tabs */}
      <div className="inline-flex gap-0.5 bg-[#E9EEF5] dark:bg-slate-800 p-0.5 rounded-[9px] self-start flex-wrap">
        <span
          onClick={() => { setActiveStatusTab("all"); setCurrentPage(1) }}
          className={`h-8 px-3.5 flex items-center gap-1.5 text-[12.5px] cursor-pointer rounded-md transition-all ${
            activeStatusTab === "all"
              ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A] font-medium"
          }`}
        >
          All <span className="text-[#94A3B8] font-mono">{rollupQuery.data?.length ?? 248}</span>
        </span>
        <span
          onClick={() => { setActiveStatusTab("active"); setCurrentPage(1) }}
          className={`h-8 px-3.5 flex items-center gap-1.5 text-[12.5px] cursor-pointer rounded-md transition-all ${
            activeStatusTab === "active"
              ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A] font-medium"
          }`}
        >
          Active <span className="text-[#059669] font-mono font-semibold">{rollupQuery.data?.filter(emp => (emp as any).status === 'ACTIVE' || emp.isActive).length ?? 231}</span>
        </span>
        <span
          onClick={() => { setActiveStatusTab("leave"); setCurrentPage(1) }}
          className={`h-8 px-3.5 flex items-center gap-1.5 text-[12.5px] cursor-pointer rounded-md transition-all ${
            activeStatusTab === "leave"
              ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A] font-medium"
          }`}
        >
          On leave <span className="text-[#B45309] font-mono font-semibold">{rollupQuery.data?.filter(emp => (emp as any).status === 'ON_LEAVE').length ?? 12}</span>
        </span>
        <span
          onClick={() => { setActiveStatusTab("notice"); setCurrentPage(1) }}
          className={`h-8 px-3.5 flex items-center gap-1.5 text-[12.5px] cursor-pointer rounded-md transition-all ${
            activeStatusTab === "notice"
              ? "bg-white dark:bg-slate-700 text-[#0F172A] dark:text-white font-semibold shadow-xs"
              : "text-[#64748B] hover:text-[#0F172A] font-medium"
          }`}
        >
          Notice <span className="text-[#DC2626] font-mono font-semibold">{rollupQuery.data?.filter(emp => (emp as any).status === 'NOTICE').length ?? 5}</span>
        </span>
      </div>

      {/* Table & Filters Card */}
      <div className="bg-white border border-[#E2E8F0] shadow-sm rounded-2xl overflow-hidden">
        {/* Toolbar filter controls */}
        <div className="p-4 px-5 flex items-center gap-3 border-b border-[#F1F5F9] flex-wrap">
          <div className="flex items-center gap-2.5 h-8.5 px-3 border border-[#CBD5E1] bg-white rounded-lg flex-1 min-w-[200px] max-w-[320px] text-[#94A3B8]">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <input
              type="text"
              placeholder="Search name, email, role…"
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="text-[13.5px] text-[#0F172A] bg-transparent outline-none flex-1 placeholder:text-[#94A3B8]"
            />
          </div>

          {/* Department Filter dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="h-8.5 px-3 border border-[#CBD5E1] rounded-lg flex items-center gap-2 text-[13px] font-medium text-[#334155] hover:bg-[#F8FAFC] transition-colors outline-none cursor-pointer">
                <span>{selectedDepartment === "all" ? "Department" : departments.find(d => d.id === selectedDepartment)?.name}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48 max-h-60 overflow-y-auto">
              <DropdownMenuItem onClick={() => { setSelectedDepartment("all"); setCurrentPage(1) }}>
                All Departments
              </DropdownMenuItem>
              {departments.map((dept) => (
                <DropdownMenuItem key={dept.id} onClick={() => { setSelectedDepartment(dept.id); setCurrentPage(1) }}>
                  {dept.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Employment Filter dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="h-8.5 px-3 border border-[#CBD5E1] rounded-lg flex items-center gap-2 text-[13px] font-medium text-[#334155] hover:bg-[#F8FAFC] transition-colors outline-none cursor-pointer">
                <span>{selectedEmployment === "all" ? "Employment" : getEmploymentLabel(selectedEmployment)}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48">
              <DropdownMenuItem onClick={() => { setSelectedEmployment("all"); setCurrentPage(1) }}>
                All Employment
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setSelectedEmployment("FULL_TIME"); setCurrentPage(1) }}>
                Full-time
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setSelectedEmployment("PART_TIME"); setCurrentPage(1) }}>
                Part-time
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setSelectedEmployment("CONTRACTOR"); setCurrentPage(1) }}>
                Contractor
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setSelectedEmployment("INTERN"); setCurrentPage(1) }}>
                Intern
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Saved views indicator */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="h-8.5 px-3 border border-dashed border-[#CBD5E1] rounded-lg flex items-center gap-2 text-[13px] font-medium text-[#64748B] hover:bg-[#F8FAFC] cursor-pointer transition-colors outline-none">
                <span>Saved view: {activeSavedView}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-52">
              <DropdownMenuLabel>Select Preset View</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => { setActiveSavedView("Engineering"); setSelectedDepartment("dept-it"); setSelectedEmployment("all"); setActiveStatusTab("all"); setCurrentPage(1) }}>
                Engineering (IT)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setActiveSavedView("Sales Team"); setSelectedDepartment("dept-sales"); setSelectedEmployment("all"); setActiveStatusTab("all"); setCurrentPage(1) }}>
                Sales Team
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setActiveSavedView("HR Operations"); setSelectedDepartment("dept-hr"); setSelectedEmployment("all"); setActiveStatusTab("all"); setCurrentPage(1) }}>
                HR Operations
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setActiveSavedView("Contractors"); setSelectedDepartment("all"); setSelectedEmployment("CONTRACTOR"); setActiveStatusTab("all"); setCurrentPage(1) }}>
                Contractors
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => { setActiveSavedView("All Employees"); setSelectedDepartment("all"); setSelectedEmployment("all"); setActiveStatusTab("all"); setCurrentPage(1) }}>
                All Employees
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Columns Visibility Toggle dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="ml-auto hidden sm:flex h-8.5 w-8.5 rounded-lg border border-[#CBD5E1] items-center justify-center text-[#64748B] hover:bg-[#F8FAFC] cursor-pointer transition-colors outline-none">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0">
                  <rect x="3" y="3" width="7" height="18" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem checked={visibleColumns.role} onCheckedChange={() => toggleColumn("role")}>
                Role
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={visibleColumns.department} onCheckedChange={() => toggleColumn("department")}>
                Department
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={visibleColumns.manager} onCheckedChange={() => toggleColumn("manager")}>
                Manager
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={visibleColumns.employment} onCheckedChange={() => toggleColumn("employment")}>
                Employment
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={visibleColumns.joined} onCheckedChange={() => toggleColumn("joined")}>
                Joined
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={visibleColumns.status} onCheckedChange={() => toggleColumn("status")}>
                Status
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Table content */}
        <div className="overflow-x-auto">
          {employeesLoading ? (
            <div className="p-6">
              <TableSkeleton rows={8} cols={7} />
            </div>
          ) : employees.length === 0 ? (
            <div className="text-center py-16 px-4">
              <Users className="h-12 w-12 text-[#94A3B8] mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[#0F172A] mb-2">No employees found</h3>
              <p className="text-sm text-[#64748B] max-w-sm mx-auto mb-4">
                Try adjusting your search criteria or filter selectors to locate employees.
              </p>
              <Button
                variant="outline"
                className="border-[#CBD5E1]"
                onClick={() => {
                  setSearchTerm("")
                  setSelectedDepartment("all")
                  setSelectedEmployment("all")
                  setActiveStatusTab("all")
                }}
              >
                Clear all filters
              </Button>
            </div>
          ) : (
            <table className="border-collapse width-full w-full text-[13.5px] text-[#334155]">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#F1F5F9] text-[#64748B] font-semibold text-[12px] uppercase tracking-wider">
                  <th className="p-3.5 pl-5 w-10 text-left">
                    <span
                      onClick={toggleSelectAll}
                      className={`w-4 h-4 rounded border border-[#CBD5E1] bg-white inline-block cursor-pointer flex items-center justify-center ${
                        selectedEmployees.length === employees.length ? "bg-primary border-primary text-white" : ""
                      }`}
                    >
                      {selectedEmployees.length === employees.length && "✓"}
                    </span>
                  </th>
                  <th className="p-3.5 text-left font-semibold select-none">
                    <span onClick={toggleSortDirection} className="inline-flex items-center gap-1 cursor-pointer hover:text-foreground">
                      EMPLOYEE
                      {sortDirection === "asc" ? (
                        <ArrowUp className="h-3 w-3 text-[#2563EB]" />
                      ) : sortDirection === "desc" ? (
                        <ArrowDown className="h-3 w-3 text-[#2563EB]" />
                      ) : (
                        <ArrowUpDown className="h-3 w-3 text-[#94A3B8] opacity-60" />
                      )}
                    </span>
                  </th>
                  {visibleColumns.role && <th className="p-3.5 text-left font-semibold">ROLE</th>}
                  {visibleColumns.department && <th className="p-3.5 text-left font-semibold">DEPARTMENT</th>}
                  {visibleColumns.manager && <th className="p-3.5 text-left font-semibold">MANAGER</th>}
                  {visibleColumns.employment && <th className="p-3.5 text-left font-semibold">EMPLOYMENT</th>}
                  {visibleColumns.joined && <th className="p-3.5 text-left font-semibold">JOINED</th>}
                  {visibleColumns.status && <th className="p-3.5 text-left font-semibold">STATUS</th>}
                  <th className="p-3.5 pr-5 w-11 text-right"></th>
                </tr>
              </thead>
              <tbody>
                {sortedEmployees.map((e) => {
                  const active = selectedEmployees.includes(e.id)
                  const meta = getStatusBadgeMeta((e as any).status || (e.isActive ? "ACTIVE" : "INACTIVE"))
                  const initials = `${e.firstName?.[0] || ""}${e.lastName?.[0] || ""}`.toUpperCase() || "EE"

                  return (
                    <tr
                      key={e.id}
                      className="border-b border-[#F1F5F9] hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="p-3.5 pl-5 w-10 text-left">
                        <span
                          onClick={() => toggleSelectEmployee(e.id)}
                          className={`w-4 h-4 rounded border border-[#CBD5E1] bg-white inline-block cursor-pointer flex items-center justify-center ${
                            active ? "bg-primary border-primary text-white" : ""
                          }`}
                        >
                          {active && "✓"}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8.5 w-8.5 rounded-full shrink-0">
                            <AvatarImage src={e.avatarUrl || e.avatar || ""} />
                            <AvatarFallback className="bg-primary/10 text-primary text-[11.5px] font-bold">
                              {initials}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-semibold text-[#0F172A]">{e.firstName} {e.lastName}</div>
                            <div className="text-[12px] text-[#64748B] mt-0.5">{e.email}</div>
                          </div>
                        </div>
                      </td>
                      {visibleColumns.role && (
                        <td className="p-3.5 text-[#334155]">
                          {e.position?.title || (e as any).roleRef?.name || e.role || "—"}
                        </td>
                      )}
                      {visibleColumns.department && (
                        <td className="p-3.5 text-[#334155]">
                          {e.department?.name || "—"}
                        </td>
                      )}
                      {visibleColumns.manager && (
                        <td className="p-3.5 text-[#334155]">
                          {e.manager ? `${e.manager.firstName} ${e.manager.lastName}` : "—"}
                        </td>
                      )}
                      {visibleColumns.employment && (
                        <td className="p-3.5">
                          {getEmploymentLabel(e.employmentType)}
                        </td>
                      )}
                      {visibleColumns.joined && (
                        <td className="p-3.5 text-[#64748B] tabular-nums">
                          {e.hireDate ? new Date(e.hireDate).toLocaleDateString() : "—"}
                        </td>
                      )}
                      {visibleColumns.status && (
                        <td className="p-3.5">
                          <span className={`inline-flex items-center gap-1.5 font-semibold text-[12px] border px-2.5 py-0.5 rounded-full shrink-0 ${meta.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
                            {meta.label}
                          </span>
                        </td>
                      )}
                      <td className="p-3.5 pr-5 text-right w-11">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <span className="text-[#64748B] hover:text-[#0F172A] font-bold text-[15px] tracking-[1px] cursor-pointer p-1">
                              ···
                            </span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem asChild>
                              <Link href={`/employees/${e.id}`}>
                                View profile
                              </Link>
                            </DropdownMenuItem>
                            {hasPermission("employees:delete") && (
                              <DropdownMenuItem
                                onClick={() => setEmployeeToDelete({ id: e.id, name: `${e.firstName} ${e.lastName}` })}
                                className="text-destructive hover:text-destructive"
                              >
                                Archive
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Paginator footer */}
        {pagination && pagination.totalPages > 1 && (
          <div className="p-3.5 px-5 flex items-center justify-between border-t border-[#F1F5F9] text-[13px] text-[#64748B]">
            <span className="tabular-nums">
              Showing {((currentPage - 1) * pageSize) + 1}–{Math.min(currentPage * pageSize, pagination.total)} of {pagination.total} employees
            </span>
            <div className="flex gap-1.5">
              <Button
                variant="outline"
                className="h-8 px-3.5 border-[#CBD5E1] text-[12.5px] font-medium"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => p - 1)}
              >
                Previous
              </Button>
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map((p) => (
                <Button
                  key={p}
                  className={`h-8 w-8 text-[12.5px] p-0 font-semibold border-none ${
                    currentPage === p
                      ? "bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                      : "bg-transparent text-[#475569] hover:bg-[#F1F5F9]"
                  }`}
                  onClick={() => setCurrentPage(p)}
                >
                  {p}
                </Button>
              ))}
              <Button
                variant="outline"
                className="h-8 px-3.5 border-[#CBD5E1] text-[12.5px] font-medium"
                disabled={currentPage >= pagination.totalPages}
                onClick={() => setCurrentPage(p => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Delete/Archive confirmation dialog */}
      <AlertDialog open={!!employeeToDelete} onOpenChange={(open) => !open && setEmployeeToDelete(null)}>
        <AlertDialogContent className="p-7 max-w-[460px] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[17px] font-semibold text-[#0F172A]">Archive employee?</AlertDialogTitle>
            <AlertDialogDescription className="text-[13.5px] text-[#64748B] leading-relaxed mt-2">
              This will deactivate the account for {employeeToDelete?.name}. They will no longer be able to log in, but their historical data will be preserved in the archive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2 justify-end mt-4">
            <AlertDialogCancel disabled={deleteEmployeeMutation.isPending} className="h-9 px-4 border-[#CBD5E1] text-[14px]">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                confirmDeleteEmployee()
              }}
              disabled={deleteEmployeeMutation.isPending}
              className="h-9 px-4 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold text-[14px] border-none"
            >
              {deleteEmployeeMutation.isPending ? "Archiving..." : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
