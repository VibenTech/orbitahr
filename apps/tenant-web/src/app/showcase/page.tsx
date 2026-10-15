"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  Bell,
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  Clock,
  DollarSign,
  Download,
  Heart,
  LayoutDashboard,
  LogIn,
  Menu,
  Moon,
  Plane,
  Plus,
  Search,
  Sparkles,
  Timer,
  UserX,
  Users,
  Wallet,
  Wifi,
  X,
} from "lucide-react";

const VIEWS = ["overview", "people", "attendance", "payroll"] as const;
type View = (typeof VIEWS)[number];
const isView = (value: unknown): value is View =>
  typeof value === "string" && VIEWS.includes(value as View);
const NAV = [
  {
    id: "overview" as View,
    label: "Dashboard",
    group: "Overview",
    icon: LayoutDashboard,
  },
  { id: "people" as View, label: "Employees", group: "People", icon: Users },
  { id: "attendance" as View, label: "Attendance", group: "Time", icon: Clock },
  {
    id: "payroll" as View,
    label: "Payroll",
    group: "Compensation",
    icon: Wallet,
  },
];

type Person = {
  id: string;
  name: string;
  email: string;
  department: string;
  role: string;
  status: "Active" | "On Leave" | "Onboarding";
};
const INITIAL_PEOPLE: Person[] = [
  {
    id: "1",
    name: "Aisha Khan",
    email: "aisha.khan@example.com",
    department: "Design",
    role: "Product Designer",
    status: "Active",
  },
  {
    id: "2",
    name: "James Carter",
    email: "james.carter@example.com",
    department: "Engineering",
    role: "Frontend Engineer",
    status: "Active",
  },
  {
    id: "3",
    name: "Priya Mehta",
    email: "priya.mehta@example.com",
    department: "People",
    role: "People Partner",
    status: "On Leave",
  },
  {
    id: "4",
    name: "Daniel Lee",
    email: "daniel.lee@example.com",
    department: "Operations",
    role: "Operations Lead",
    status: "Active",
  },
  {
    id: "5",
    name: "Maya Patel",
    email: "maya.patel@example.com",
    department: "Finance",
    role: "Payroll Specialist",
    status: "Onboarding",
  },
];
const ATTENDANCE = [
  {
    id: "1",
    name: "Aisha Khan",
    department: "Design",
    checkIn: "09:02",
    checkOut: "17:41",
    status: "Present",
  },
  {
    id: "2",
    name: "James Carter",
    department: "Engineering",
    checkIn: "08:56",
    checkOut: "17:32",
    status: "Present",
  },
  {
    id: "3",
    name: "Priya Mehta",
    department: "People",
    checkIn: "—",
    checkOut: "—",
    status: "On Leave",
  },
  {
    id: "4",
    name: "Daniel Lee",
    department: "Operations",
    checkIn: "09:18",
    checkOut: "17:55",
    status: "Late",
  },
  {
    id: "5",
    name: "Maya Patel",
    department: "Finance",
    checkIn: "09:05",
    checkOut: "17:30",
    status: "Present",
  },
];

function EmployeeDirectory({
  people,
  onSelect,
}: {
  people: Person[];
  onSelect: (person: Person) => void;
}) {
  const columns: Column<Person>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[220px]",
      sortValue: (row) => row.name,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <Avatar
            name={row.name}
            size="sm"
            status={row.status === "Active" ? "online" : "away"}
          />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium">{row.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {row.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      sortValue: (row) => row.department,
      cell: (row) => (
        <Badge variant="secondary" size="sm">
          {row.department}
        </Badge>
      ),
    },
    {
      key: "role",
      header: "Job Title",
      sortValue: (row) => row.role,
      cell: (row) => <span className="text-[13px]">{row.role}</span>,
    },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => row.status,
      cell: (row) => (
        <Badge
          variant={
            row.status === "Active"
              ? "success"
              : row.status === "On Leave"
                ? "warning"
                : "info"
          }
          size="sm"
          dot
        >
          {row.status}
        </Badge>
      ),
    },
  ];
  return (
    <DataTable
      columns={columns}
      data={people}
      getRowId={(row) => row.id}
      onRowClick={onSelect}
      searchKeys={["name", "email", "department", "role"]}
      searchPlaceholder="Search employees by name, role, email..."
      exportable={false}
      pageSize={10}
    />
  );
}

function Overview({
  people,
  approved,
  onApprove,
  go,
}: {
  people: Person[];
  approved: boolean;
  onApprove: () => void;
  go: (view: View) => void;
}) {
  return (
    <ModuleScaffold>
      <PageHeader
        title="Dashboard"
        description="Personalized for your workspace · 8 panels"
        icon={<LayoutDashboard className="h-5 w-5" />}
        breadcrumbs={[{ label: "Overview" }, { label: "Dashboard" }]}
      />
      <div className="mt-4 space-y-6">
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-warning text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                Good morning, OrbitaHR <span aria-hidden="true">👋</span>
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Here&apos;s what&apos;s happening with your team today.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 gap-2"
            onClick={() => go("attendance")}
          >
            <CalendarDays className="h-4 w-4" /> Attendance
          </Button>
        </Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard
            label="Org Health Score"
            value="100"
            icon={Heart}
            tone="success"
            footer={
              <span className="text-xs text-muted-foreground">
                attendance + engagement
              </span>
            }
          />
          <StatCard
            label="Attendance Today"
            value="80%"
            icon={Clock}
            tone="info"
            footer={
              <span className="text-xs text-muted-foreground">
                4 of 5 checked in · 1 late
              </span>
            }
          />
          <StatCard
            label="Employees"
            value={people.length}
            icon={Users}
            tone="primary"
          />
          <StatCard
            label="Pending Requests"
            value={approved ? "0" : "1"}
            icon={CalendarDays}
            tone="warning"
          />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Needs your attention</CardTitle>
            </CardHeader>
            <CardContent>
              {approved ? (
                <div className="flex items-center gap-2 text-sm text-success">
                  <Check className="h-4 w-4" /> All caught up. The sample
                  request is approved.
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <Avatar name="Priya Mehta" size="sm" />
                    <div>
                      <p className="text-sm font-medium">Priya Mehta</p>
                      <p className="text-xs text-muted-foreground">
                        Annual leave · 2 days
                      </p>
                    </div>
                  </div>
                  <p className="my-4 text-sm text-muted-foreground">
                    The team calendar is ready for your review.
                  </p>
                  <Button size="sm" onClick={onApprove}>
                    Approve sample request
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Your team today</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {ATTENDANCE.slice(0, 3).map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between border-b border-border pb-3 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={row.name} size="xs" />
                    <span className="text-sm">{row.name}</span>
                  </div>
                  <Badge
                    size="sm"
                    variant={row.status === "On Leave" ? "warning" : "success"}
                  >
                    {row.status}
                  </Badge>
                </div>
              ))}
              <Button
                variant="ghost"
                size="sm"
                className="px-0 text-primary"
                onClick={() => go("people")}
              >
                View employees <ChevronRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleScaffold>
  );
}

function People({
  people,
  onSelect,
  onAdd,
}: {
  people: Person[];
  onSelect: (person: Person) => void;
  onAdd: () => void;
}) {
  return (
    <ModuleScaffold>
      <PageHeader
        title="Employees"
        description={`${people.length} employees across 5 departments`}
        icon={<Users className="h-5 w-5" />}
        breadcrumbs={[{ label: "People" }, { label: "Employees" }]}
        actions={
          <Button size="sm" className="gap-1.5" onClick={onAdd}>
            <Plus className="h-4 w-4" /> Add employee
          </Button>
        }
      />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Employees"
          value={people.length}
          icon={Users}
          tone="primary"
        />
        <StatCard
          label="Active"
          value={people.filter((p) => p.status === "Active").length}
          icon={Check}
          tone="success"
        />
        <StatCard
          label="On Leave"
          value={people.filter((p) => p.status === "On Leave").length}
          icon={CalendarDays}
          tone="warning"
        />
      </div>
      <Card className="mt-6 p-4">
        <Tabs defaultValue="all">
          <TabsList scrollable>
            <TabsTrigger value="all">
              All{" "}
              <Badge size="sm" variant="secondary">
                {people.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="directory">Directory</TabsTrigger>
            <TabsTrigger value="dept">By Department</TabsTrigger>
            <TabsTrigger value="onboarding">Onboarding</TabsTrigger>
            <TabsTrigger value="dob">DOB this month</TabsTrigger>
          </TabsList>
          <TabsContent value="all">
            <EmployeeDirectory people={people} onSelect={onSelect} />
          </TabsContent>
          <TabsContent value="directory">
            <EmployeeDirectory
              people={people.filter((p) => p.status !== "Onboarding")}
              onSelect={onSelect}
            />
          </TabsContent>
          <TabsContent value="dept">
            <EmployeeDirectory people={people} onSelect={onSelect} />
          </TabsContent>
          <TabsContent value="onboarding">
            <EmployeeDirectory
              people={people.filter((p) => p.status === "Onboarding")}
              onSelect={onSelect}
            />
          </TabsContent>
          <TabsContent value="dob">
            <Card className="p-6 text-sm text-muted-foreground">
              No birthdays in this sample month.
            </Card>
          </TabsContent>
        </Tabs>
      </Card>
    </ModuleScaffold>
  );
}

function Attendance() {
  const [status, setStatus] = React.useState("all");
  const [clockedIn, setClockedIn] = React.useState(false);
  const visible =
    status === "all"
      ? ATTENDANCE
      : ATTENDANCE.filter((row) => row.status === status);
  const columns: Column<(typeof ATTENDANCE)[number]>[] = [
    {
      key: "name",
      header: "Employee",
      width: "min-w-[200px]",
      sortValue: (row) => row.name,
      cell: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.name} size="sm" />
          <span className="text-[13px] font-medium">{row.name}</span>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      sortValue: (row) => row.department,
      cell: (row) => <span className="text-[13px]">{row.department}</span>,
    },
    {
      key: "checkIn",
      header: "Check In",
      sortValue: (row) => row.checkIn,
      cell: (row) => (
        <span className="font-mono text-[13px]">{row.checkIn}</span>
      ),
    },
    {
      key: "checkOut",
      header: "Check Out",
      sortValue: (row) => row.checkOut,
      cell: (row) => (
        <span className="font-mono text-[13px]">{row.checkOut}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => row.status,
      cell: (row) => (
        <Badge
          size="sm"
          dot
          variant={
            row.status === "Present"
              ? "success"
              : row.status === "Late"
                ? "warning"
                : "info"
          }
        >
          {row.status}
        </Badge>
      ),
    },
  ];
  return (
    <ModuleScaffold>
      <PageHeader
        title="Attendance"
        description="Real-time attendance & time tracking"
        icon={<Clock className="h-5 w-5" />}
        breadcrumbs={[{ label: "Time" }, { label: "Attendance" }]}
      />
      <Card className="mt-4">
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div
              className={cn(
                "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                clockedIn
                  ? "bg-success/10 text-success"
                  : "bg-muted text-muted-foreground",
              )}
            >
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold">My attendance today</p>
                <Badge
                  size="sm"
                  dot
                  variant={clockedIn ? "success" : "secondary"}
                >
                  {clockedIn ? "Clocked in" : "Not clocked in"}
                </Badge>
              </div>
              <p className="text-[12px] text-muted-foreground">
                In {clockedIn ? "9:02 AM" : "—"} · Out — · Worked{" "}
                {clockedIn ? "2h 14m" : "0h 00m"}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => setClockedIn((value) => !value)}
          >
            <LogIn className="h-4 w-4" /> {clockedIn ? "Clock out" : "Clock in"}
          </Button>
        </CardContent>
      </Card>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Present Today" value="3" icon={Check} tone="success" />
        <StatCard label="Late Arrivals" value="1" icon={Timer} tone="warning" />
        <StatCard label="On Leave" value="1" icon={Plane} tone="info" />
        <StatCard label="Absent" value="0" icon={UserX} tone="destructive" />
      </div>
      <Tabs defaultValue="today" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="today">
            <Clock className="h-3.5 w-3.5" /> Today
          </TabsTrigger>
          <TabsTrigger value="live">
            <Wifi className="h-3.5 w-3.5" /> Live View
          </TabsTrigger>
          <TabsTrigger value="timesheets">
            <CalendarDays className="h-3.5 w-3.5" /> Timesheets
          </TabsTrigger>
          <TabsTrigger value="reports">
            <Download className="h-3.5 w-3.5" /> Reports
          </TabsTrigger>
          <TabsTrigger value="exceptions">
            <AlertTriangle className="h-3.5 w-3.5" /> Exceptions
          </TabsTrigger>
        </TabsList>
        <TabsContent value="today">
          <Card className="p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Attendance Records</h2>
                <p className="text-xs text-muted-foreground">
                  Today&apos;s check-ins and status
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Status{" "}
                <select
                  className="h-9 rounded-lg border border-border bg-background px-3 text-foreground"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  <option value="all">All</option>
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </label>
            </div>
            <DataTable
              columns={columns}
              data={visible}
              getRowId={(row) => row.id}
              searchKeys={["name", "department"]}
              searchPlaceholder="Search attendance records..."
              exportable={false}
              pageSize={5}
            />
          </Card>
        </TabsContent>
        <TabsContent value="live">
          <Card className="p-6">
            <h2 className="font-semibold">Live attendance</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              4 of 5 sample team members have checked in today.
            </p>
          </Card>
        </TabsContent>
        <TabsContent value="timesheets">
          <Card className="p-6">
            <h2 className="font-semibold">Timesheets</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Review daily hours and attendance status for the sample team.
            </p>
          </Card>
        </TabsContent>
        <TabsContent value="reports">
          <Card className="p-6">
            <h2 className="font-semibold">Attendance reports</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Explore patterns in punctuality, leave and worked time.
            </p>
          </Card>
        </TabsContent>
        <TabsContent value="exceptions">
          <Card className="p-6">
            <h2 className="font-semibold">Exceptions</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Daniel Lee arrived at 09:18 and is marked late.
            </p>
          </Card>
        </TabsContent>
      </Tabs>
    </ModuleScaffold>
  );
}

function Payroll({ people }: { people: Person[] }) {
  const [selectedRun, setSelectedRun] = React.useState(false);
  const runs = [
    {
      id: "oct",
      period: "October 2026",
      runDate: "Oct 28, 2026",
      employees: people.length,
      net: "$39,300",
      status: "Processing",
    },
  ];
  const columns: Column<(typeof runs)[number]>[] = [
    {
      key: "period",
      header: "Period",
      sortValue: (row) => row.period,
      cell: (row) => (
        <span className="text-[13px] font-medium">{row.period}</span>
      ),
    },
    {
      key: "runDate",
      header: "Run Date",
      sortValue: (row) => row.runDate,
      cell: (row) => <span className="text-[13px]">{row.runDate}</span>,
    },
    {
      key: "employees",
      header: "Employees",
      sortValue: (row) => row.employees,
      cell: (row) => <span className="text-[13px]">{row.employees}</span>,
    },
    {
      key: "net",
      header: "Net Pay",
      cell: (row) => <span className="text-[13px] font-medium">{row.net}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant="info" size="sm" dot>
          {row.status}
        </Badge>
      ),
    },
  ];
  return (
    <ModuleScaffold>
      <PageHeader
        title="Payroll"
        description="Runs, salary and compensation"
        icon={<Wallet className="h-5 w-5" />}
        breadcrumbs={[{ label: "Compensation" }, { label: "Payroll" }]}
      />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Next Run"
          value="Oct 28, 2026"
          icon={CalendarDays}
          tone="primary"
          footer={
            <Badge variant="info" size="sm" dot>
              Processing
            </Badge>
          }
        />
        <StatCard
          label="Net (Active Runs)"
          value="$39.3K"
          icon={DollarSign}
          tone="success"
        />
        <StatCard
          label="Processed"
          value={people.length}
          icon={Users}
          tone="info"
        />
        <StatCard label="Total Runs" value="1" icon={Wallet} tone="warning" />
      </div>
      <Tabs defaultValue="runs" className="mt-6">
        <TabsList scrollable>
          <TabsTrigger value="runs">Runs</TabsTrigger>
          <TabsTrigger value="salary">Salary Details</TabsTrigger>
          <TabsTrigger value="structures">Structures</TabsTrigger>
          <TabsTrigger value="components">Components</TabsTrigger>
          <TabsTrigger value="tax">Tax</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        <TabsContent value="runs">
          <Card className="p-4">
            <DataTable
              columns={columns}
              data={runs}
              getRowId={(row) => row.id}
              onRowClick={() => setSelectedRun(true)}
              searchKeys={["period", "status"]}
              searchPlaceholder="Search payroll runs..."
              exportable={false}
            />
          </Card>
        </TabsContent>
        <TabsContent value="salary">
          <Card className="p-4">
            <h2 className="mb-4 font-semibold">Salary Details</h2>
            {people.map((person, index) => (
              <div
                key={person.id}
                className="flex items-center justify-between border-t border-border py-3 text-sm"
              >
                <span>{person.name}</span>
                <span className="font-medium tabular-nums">
                  ${(7800 + index * 350).toLocaleString()}
                </span>
              </div>
            ))}
          </Card>
        </TabsContent>
        <TabsContent value="structures">
          <Card className="p-6">
            <h2 className="font-semibold">Salary Structures</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Monthly salary · Base pay, allowances and deductions.
            </p>
          </Card>
        </TabsContent>
        <TabsContent value="components">
          <Card className="p-6">
            <h2 className="font-semibold">Pay Components</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge>Base Pay</Badge>
              <Badge>Housing Allowance</Badge>
              <Badge variant="secondary">Tax</Badge>
            </div>
          </Card>
        </TabsContent>
        <TabsContent value="tax">
          <Card className="p-6">
            <h2 className="font-semibold">Tax Schemes</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Sample income tax settings for the payroll cycle.
            </p>
          </Card>
        </TabsContent>
        <TabsContent value="history">
          <Card className="p-6">
            <h2 className="font-semibold">Payroll History</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              October 2026 is the sample workspace&apos;s first payroll run.
            </p>
          </Card>
        </TabsContent>
      </Tabs>
      <Dialog open={selectedRun} onOpenChange={setSelectedRun}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>October 2026 payroll</DialogTitle>
            <DialogDescription>Sample payroll run details</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Employees</p>
              <p className="font-semibold">{people.length}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Net pay</p>
              <p className="font-semibold">$39,300</p>
            </div>
          </div>
          <Badge variant="info" dot className="w-fit">
            Processing
          </Badge>
        </DialogContent>
      </Dialog>
    </ModuleScaffold>
  );
}

function ShowcaseScreen() {
  const params = useSearchParams();
  const [view, setView] = React.useState<View>("overview");
  const [people, setPeople] = React.useState(INITIAL_PEOPLE);
  const [approved, setApproved] = React.useState(false);
  const [selectedPerson, setSelectedPerson] = React.useState<Person | null>(
    null,
  );
  const [addOpen, setAddOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [mobileNav, setMobileNav] = React.useState(false);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [assistantOpen, setAssistantOpen] = React.useState(false);
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    const value = params.get("view");
    if (isView(value)) setView(value);
  }, [params]);
  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.data?.type === "orbita-showcase-view" &&
        isView(event.data.view)
      )
        setView(event.data.view);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  const navigate = React.useCallback((next: View) => {
    setView(next);
    setMobileNav(false);
    window.history.replaceState(null, "", `/showcase?view=${next}`);
    window.parent?.postMessage(
      { type: "orbita-showcase-view", view: next },
      "*",
    );
  }, []);
  const addPerson = () => {
    const name = newName.trim();
    if (!name) return;
    setPeople((current) => [
      ...current,
      {
        id: `sample-${current.length + 1}`,
        name,
        email: `${name.toLowerCase().replaceAll(/\s+/g, ".")}@example.com`,
        department: "People",
        role: "Team Member",
        status: "Onboarding",
      },
    ]);
    setNewName("");
    setAddOpen(false);
    navigate("people");
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <aside className="hidden w-60 shrink-0 border-r border-sidebar-border bg-sidebar lg:flex lg:flex-col">
        <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-4">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <strong className="text-sm">OrbitaHR</strong>
            <p className="text-[11px] text-muted-foreground">
              Preview workspace
            </p>
          </div>
        </div>
        <nav aria-label="Preview modules" className="flex-1 p-3">
          {NAV.map((item, index) => {
            const Icon = item.icon;
            return (
              <React.Fragment key={item.id}>
                {(index === 0 || NAV[index - 1].group !== item.group) && (
                  <p className="px-3 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {item.group}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition-colors hover:bg-sidebar-accent",
                    view === item.id
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
        <div className="flex items-center gap-3 border-t border-sidebar-border p-4">
          <Avatar name="OrbitaHR Demo" size="sm" />
          <div className="text-xs">
            <strong>OrbitaHR Demo</strong>
            <p className="text-muted-foreground">Preview workspace</p>
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur-xl sm:px-5">
          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            aria-label="Open preview navigation"
            onClick={() => setMobileNav((value) => !value)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          <button
            type="button"
            aria-label="Search preview"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 max-w-md flex-1 items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 text-sm text-muted-foreground hover:bg-muted"
          >
            <Search className="h-4 w-4" /> Search{" "}
            <span className="hidden sm:inline">employees, modules...</span>
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              variant="gradient"
              size="sm"
              className="hidden gap-1.5 sm:inline-flex"
              onClick={() => setAddOpen(true)}
            >
              <Plus className="h-4 w-4" /> Create
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              className="hidden sm:inline-flex"
              aria-label="Preview assistant"
              onClick={() => setAssistantOpen(true)}
            >
              <Sparkles className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Notifications"
              onClick={() => setNotificationsOpen((value) => !value)}
            >
              <Bell className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              className="hidden sm:inline-flex"
              aria-label="Toggle preview theme"
              onClick={() => {
                document.documentElement.classList.toggle("dark", !dark);
                setDark(!dark);
              }}
            >
              <Moon className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              className="hidden sm:inline-flex"
              aria-label="Preview help"
              onClick={() => setHelpOpen(true)}
            >
              <CircleHelp className="h-4 w-4" />
            </Button>
            <Avatar name="OrbitaHR Demo" size="sm" status="online" />
          </div>
        </header>
        {mobileNav && (
          <nav
            aria-label="Preview navigation"
            className="absolute left-3 top-16 z-40 w-56 rounded-xl border border-border bg-card p-2 shadow-lg lg:hidden"
          >
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-muted",
                    view === item.id && "bg-primary/10 text-primary",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
        {notificationsOpen && (
          <div className="absolute right-5 top-16 z-40 w-72 rounded-xl border border-border bg-card p-4 shadow-lg">
            <div className="flex justify-between">
              <strong className="text-sm">Notifications</strong>
              <button
                aria-label="Close notifications"
                onClick={() => setNotificationsOpen(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {approved
                ? "Priya’s leave request was approved."
                : "Priya’s leave request needs your review."}
            </p>
          </div>
        )}
        <main className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          {view === "overview" ? (
            <Overview
              people={people}
              approved={approved}
              onApprove={() => setApproved(true)}
              go={navigate}
            />
          ) : view === "people" ? (
            <People
              people={people}
              onSelect={setSelectedPerson}
              onAdd={() => setAddOpen(true)}
            />
          ) : view === "attendance" ? (
            <Attendance />
          ) : (
            <Payroll people={people} />
          )}
        </main>
      </div>
      <Dialog
        open={Boolean(selectedPerson)}
        onOpenChange={(open) => !open && setSelectedPerson(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Employee profile</DialogTitle>
            <DialogDescription>Sample employee record</DialogDescription>
          </DialogHeader>
          {selectedPerson && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar name={selectedPerson.name} size="lg" />
                <div>
                  <strong>{selectedPerson.name}</strong>
                  <p className="text-sm text-muted-foreground">
                    {selectedPerson.role}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Department</p>
                  <strong>{selectedPerson.department}</strong>
                </div>
                <div>
                  <p className="text-muted-foreground">Status</p>
                  <Badge variant="success">{selectedPerson.status}</Badge>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                {selectedPerson.email}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add employee</DialogTitle>
            <DialogDescription>
              Create a sample record in this preview.
            </DialogDescription>
          </DialogHeader>
          <label className="space-y-2 text-sm font-medium">
            Full name
            <Input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="e.g. Alex Rivera"
              onKeyDown={(event) => event.key === "Enter" && addPerson()}
            />
          </label>
          <Button onClick={addPerson} disabled={!newName.trim()}>
            Add sample employee
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Search the workspace</DialogTitle>
            <DialogDescription>
              Open a module or search employees in the directory.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {NAV.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="flex w-full items-center gap-3 rounded-lg p-3 text-sm hover:bg-muted"
                  onClick={() => {
                    navigate(item.id);
                    setSearchOpen(false);
                  }}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                  <ChevronRight className="ml-auto h-4 w-4" />
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={assistantOpen} onOpenChange={setAssistantOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>OrbitaHR assistant</DialogTitle>
            <DialogDescription>
              The tenant app can help you find people, records and next steps.
              This preview uses sample data.
            </DialogDescription>
          </DialogHeader>
          <Button
            variant="outline"
            onClick={() => {
              navigate("people");
              setAssistantOpen(false);
            }}
          >
            Explore employees
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Explore the product preview</DialogTitle>
            <DialogDescription>
              Use the navigation, search, filters and sample actions to see how
              the tenant workspace feels.
            </DialogDescription>
          </DialogHeader>
          <Button variant="outline" onClick={() => setHelpOpen(false)}>
            Got it
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ShowcasePage() {
  return (
    <React.Suspense
      fallback={
        <div className="grid h-screen place-items-center text-sm text-muted-foreground">
          Opening product preview…
        </div>
      }
    >
      <ShowcaseScreen />
    </React.Suspense>
  );
}
