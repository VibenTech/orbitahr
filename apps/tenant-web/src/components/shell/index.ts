// App shell — the chrome that wraps the authenticated dashboard: sidebar, topbar,
// command palette, AI assistant, notifications panel, modal host, and the shared
// employee profile sheet. Rendered once by the (dashboard) layout.
export { Sidebar } from "./sidebar";
export { Topbar } from "./topbar";
export { CommandPalette } from "./command-palette";
export { AIAssistant } from "./ai-assistant";
export { ChatDock } from "./chat-dock";
export { NotificationsPanel } from "./notifications-panel";
export { ModalHost } from "./modal-host";
export { EmployeeProfileSheet, openEmployeeProfile } from "./employee-profile-sheet";
export { EmployeeImportSheet, openEmployeeImport } from "./employee-import-sheet";
export { OneOnOneCalendarSheet, openOneOnOneCalendar } from "./one-on-one-calendar-sheet";
export { BiometricDeviceSheet, openDeviceSheet } from "./biometric-device-sheet";
export { AttendanceRulesSheet, openAttendanceRulesSheet } from "./attendance-rules-sheet";
export { SuccessionPlanDetailSheet, openSuccessionPlanDetail } from "./succession-plan-detail-sheet";
export { RouteGuard } from "./route-guard";
export { NotAuthorized } from "./not-authorized";
