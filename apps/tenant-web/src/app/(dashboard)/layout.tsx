"use client";

import { Sidebar, Topbar, CommandPalette, AIAssistant, NotificationsPanel, ChatDock, ModalHost, EmployeeProfileSheet, EmployeeImportSheet, OneOnOneCalendarSheet, BiometricDeviceSheet, AttendanceRulesSheet, SuccessionPlanDetailSheet, RouteGuard } from "@/components/shell";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          <RouteGuard>{children}</RouteGuard>
        </main>
      </div>
      <CommandPalette />
      <AIAssistant />
      <NotificationsPanel />
      <ChatDock />
      <ModalHost />
      <EmployeeProfileSheet />
      <EmployeeImportSheet />
      <OneOnOneCalendarSheet />
      <BiometricDeviceSheet />
      <AttendanceRulesSheet />
      <SuccessionPlanDetailSheet />
    </div>
  );
}
